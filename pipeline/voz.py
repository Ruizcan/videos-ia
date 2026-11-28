"""Genera la voz con Gemini (Google AI Studio).

Necesita GEMINI_API_KEY en el archivo .env (ver .env.example).
Gemini devuelve audio PCM 16 bits, 24 kHz, mono; aquí se guarda como .wav.
"""
import os
import time
import wave

# Modelos que se prueban en orden si el anterior falla (Google cambia nombres y límites seguido).
MODELOS_POR_DEFECTO = [
    "gemini-3.1-flash-tts-preview",
    "gemini-2.5-flash-preview-tts",
]


def generar(texto, cfg, ruta_wav):
    from google import genai
    from google.genai import types

    clave = os.environ.get("GEMINI_API_KEY")
    if not clave:
        raise SystemExit("Falta GEMINI_API_KEY. Copia .env.example a .env y pega tu API key de Google AI Studio.")

    cliente = genai.Client(api_key=clave)
    voz = cfg.get("voz", "Charon")
    estilo = cfg.get("estilo", "Lee en español latino, con tono natural")
    modelos = [cfg["modelo"]] if cfg.get("modelo") else MODELOS_POR_DEFECTO
    prompt = f"{estilo}:\n{texto}"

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
                pcm = resp.candidates[0].content.parts[0].inline_data.data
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
                elif "404" in msg or "not found" in msg.lower():
                    break  # este modelo no existe: probar el siguiente
                else:
                    time.sleep(3)
    raise SystemExit(f"No se pudo generar la voz: {ultimo_error}")


def duracion_wav(ruta_wav):
    with wave.open(str(ruta_wav), "rb") as w:
        return w.getnframes() / w.getframerate()
