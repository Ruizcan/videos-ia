"""Genera la voz con Gemini (Google AI Studio).

Necesita GEMINI_API_KEY en el archivo .env (ver .env.example).
Gemini devuelve audio PCM 16 bits, 24 kHz, mono; aquí se guarda como .wav.

La actuación se dirige como en un set de grabación (guía oficial de prompting de Gemini TTS):
  PERFIL      quién habla (personaje, edad, carácter)
  ESCENA      dónde está y qué está pasando
  NOTAS       notas de director: emoción, ritmo, acento, qué palabras golpear
  TRANSCRIPT  el texto exacto, con [etiquetas] de actuación dentro
"""
import os
import time
import wave

# Se prueban en orden si el anterior falla (Google cambia nombres y límites seguido).
MODELOS_POR_DEFECTO = [
    "gemini-3.8-flash-tts",
    "gemini-3.1-flash-tts-preview",
    "gemini-2.5-flash-preview-tts",
]


def armar_prompt(texto, cfg):
    if not any(cfg.get(k) for k in ("perfil", "escena", "notas")):
        return f"{cfg.get('estilo', 'Lee en español latino, con tono natural')}:\n{texto}"
    # Sin esta instrucción algunas voces (Fenrir, Puck) leen en voz alta las notas de director.
    partes = [
        "Speak ONLY the text under '# TRANSCRIPT', word for word, in Spanish. "
        "The AUDIO PROFILE, THE SCENE and DIRECTOR'S NOTES sections are acting directions: "
        "never read them aloud."
    ]
    if cfg.get("perfil"):
        partes.append(f"# AUDIO PROFILE\n{cfg['perfil']}")
    if cfg.get("escena"):
        partes.append(f"# THE SCENE\n{cfg['escena']}")
    if cfg.get("notas"):
        partes.append(f"# DIRECTOR'S NOTES\n{cfg['notas']}")
    partes.append(f"# TRANSCRIPT\n{texto}")
    return "\n\n".join(partes)


def generar(texto, cfg, ruta_wav, voz=None):
    from google import genai
    from google.genai import types

    clave = os.environ.get("GEMINI_API_KEY")
    if not clave:
        raise SystemExit("Falta GEMINI_API_KEY. Copia .env.example a .env y pega tu API key de Google AI Studio.")

    # La voz (speech_config) solo existe en v1beta; las versiones nuevas del SDK usan otra por defecto.
    cliente = genai.Client(api_key=clave, http_options=types.HttpOptions(api_version="v1beta"))
    voz = voz or cfg.get("voz", "Fenrir")
    modelos = [cfg["modelo"]] if cfg.get("modelo") else MODELOS_POR_DEFECTO
    prompt = armar_prompt(texto, cfg)

    ultimo_error = None
    for modelo in modelos:
        for intento in range(3):
            try:
                resp = cliente.models.generate_content(
                    model=modelo,
                    contents=prompt,
                    config=types.GenerateContentConfig(
                        response_modalities=["AUDIO"],
                        speech_config=types.SpeechConfig(
                            voice_config=types.VoiceConfig(
                                prebuilt_voice_config=types.PrebuiltVoiceConfig(voice_name=voz)
                            )
                        ),
                    ),
                )
                cand = resp.candidates[0] if resp.candidates else None
                if cand is None or cand.content is None or not cand.content.parts:
                    raise RuntimeError(f"Gemini respondió sin audio (motivo: {getattr(cand, 'finish_reason', None)})")
                pcm = cand.content.parts[0].inline_data.data
                with wave.open(str(ruta_wav), "wb") as w:
                    w.setnchannels(1)
                    w.setsampwidth(2)
                    w.setframerate(24000)
                    w.writeframes(pcm)
                print(f"  voz lista con {modelo} ({voz})")
                return ruta_wav
            except Exception as e:  # límite de uso, modelo inexistente, etc.
                ultimo_error = e
                msg = str(e)
                print(f"  {modelo} falló (intento {intento + 1}): {msg[:160]}")
                if "429" in msg or "RESOURCE_EXHAUSTED" in msg:
                    time.sleep(20)
                elif "404" in msg or "not found" in msg.lower() or "not supported" in msg.lower():
                    break  # este modelo no existe o no aplica: probar el siguiente
                else:
                    time.sleep(3)
    raise SystemExit(f"No se pudo generar la voz: {ultimo_error}")


def duracion_wav(ruta_wav):
    with wave.open(str(ruta_wav), "rb") as w:
        return w.getnframes() / w.getframerate()
