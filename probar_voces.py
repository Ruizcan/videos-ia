"""Genera el mismo guion con varias voces para escoger la que más te guste escuchándolas.

Uso:
    python probar_voces.py guiones/arepa_hipopotamo.json
    python probar_voces.py guiones/arepa_hipopotamo.json Fenrir Puck Algenib

Los audios quedan en salida/<id>/muestras/. Cada voz gasta un uso de la API.
Cuando escojas una, ponla en el guion:  "voz": { "voz": "Puck" }
o para todos los videos de ese tipo en config.json → voces → comico → voz.

Algunas voces de Gemini y su estilo (según Google):
  Fenrir   emocionada          Puck       animada
  Sadachbia vivaz              Laomedeia  animada
  Algenib  ronca / grave       Gacrux     madura
  Orus     firme               Alnilam    firme
  Sadaltager sabionda          Achird     amigable
  Zubenelgenubi casual         Charon     informativa (plana)
"""
import json
import sys
from pathlib import Path

from hacer_video import RAIZ, cargar_env
from pipeline import guion as G
from pipeline import voz

POR_DEFECTO = ["Fenrir", "Puck", "Sadachbia", "Algenib"]


def main():
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    cargar_env()
    config = json.loads((RAIZ / "config.json").read_text(encoding="utf-8"))
    g = G.cargar(sys.argv[1])
    voces = sys.argv[2:] or POR_DEFECTO
    cfg = {**config.get("voces", {}).get(g.get("tipo", ""), {}), **g.get("voz", {})}
    carpeta = RAIZ / "salida" / g["id"] / "muestras"
    carpeta.mkdir(parents=True, exist_ok=True)
    for v in voces:
        print(f"▶ {v}")
        voz.generar(G.texto_para_voz(g["texto"]), cfg, carpeta / f"{v}.wav", voz=v)
    print(f"✔ Escúchalas en {carpeta}")


if __name__ == "__main__":
    main()
