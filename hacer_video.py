"""Hace un video completo a partir de un guion.

Uso:
    python hacer_video.py guiones/arepa_hipopotamo.json
    python hacer_video.py guiones/arepa_hipopotamo.json --sin-voz --rapido   (prueba rápida, sin gastar API)

Opciones:
    --sin-voz   no llama a Gemini; estima los tiempos y deja el video en silencio
    --rapido    540×960 a 15 fps para revisar rápido
    --rehacer-voz  vuelve a generar la voz aunque ya exista
    --whisper MODELO   tiny | base | small (por defecto) | medium
"""
import argparse
import json
from pathlib import Path

from pipeline import guion as G
from pipeline import render, tiempos, voz

RAIZ = Path(__file__).resolve().parent


def cargar_env():
    env = RAIZ / ".env"
    if env.exists():
        import os
        for linea in env.read_text(encoding="utf-8").splitlines():
            if "=" in linea and not linea.strip().startswith("#"):
                k, v = linea.split("=", 1)
                os.environ.setdefault(k.strip(), v.strip().strip('"'))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("guion")
    ap.add_argument("--sin-voz", action="store_true")
    ap.add_argument("--rapido", action="store_true")
    ap.add_argument("--rehacer-voz", action="store_true")
    ap.add_argument("--whisper", default="small")
    a = ap.parse_args()

    cargar_env()
    config = json.loads((RAIZ / "config.json").read_text(encoding="utf-8"))
    g = G.cargar(a.guion)
    carpeta = RAIZ / "salida" / g["id"]
    carpeta.mkdir(parents=True, exist_ok=True)
    palabras = G.palabras_del_guion(g["texto"])

    print(f"▶ {g['id']}")
    audio = None
    if a.sin_voz:
        print("1/3 Tiempos estimados (sin voz)")
        palabras = tiempos.estimar(palabras)
        duracion = palabras[-1]["fin"] + g.get("cola", 1.0)
    else:
        audio = carpeta / "voz.wav"
        if a.rehacer_voz or not audio.exists():
            print("1/3 Generando voz con Gemini")
            cfg_voz = {**config.get("voces", {}).get(g.get("tipo", ""), {}), **g.get("voz", {})}
            voz.generar(G.texto_para_voz(g["texto"]), cfg_voz, audio)
        else:
            print("1/3 Voz ya existe (usa --rehacer-voz para cambiarla)")
        print("2/3 Sacando tiempos de cada palabra")
        palabras = tiempos.con_whisper(audio, palabras, a.whisper)
        duracion = max(voz.duracion_wav(audio), palabras[-1]["fin"]) + g.get("cola", 1.0)

    planos = tiempos.ubicar_planos(g["planos"], palabras, duracion)
    job = {
        "escena": g["escena"],
        "duracion": round(duracion, 3),
        "marca": g.get("marca", config.get("marca", "")),
        "color_clave": g.get("color_clave", config.get("color_clave", "#ffd23f")),
        "palabras": palabras,
        "planos": planos,
    }
    ruta_job = carpeta / "job.json"
    ruta_job.write_text(json.dumps(job, ensure_ascii=False, indent=1), encoding="utf-8")

    print("3/3 Renderizando video")
    fps, escala = (15, 1) if a.rapido else (config.get("fps", 30), 2)
    mp4 = carpeta / f"{g['id']}{'_rapido' if a.rapido else ''}.mp4"
    render.grabar(ruta_job, duracion, mp4, audio=audio, fps=fps, escala=escala)
    print(f"✔ Listo: {mp4}")


if __name__ == "__main__":
    main()
