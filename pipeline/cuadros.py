"""Saca cuadros sueltos de un video ya preparado (salida/<id>/job.json) sin renderizar todo.

Uso:
    python -m pipeline.cuadros salida/<id>/job.json 3.5 12 40.2      → salida/<id>/cuadros/t_3.5.png …
    python -m pipeline.cuadros salida/<id>/job.json --planos          → un cuadro a la mitad de cada plano + grilla.png

Los tiempos son de VIDEO (incluyen el gancho del inicio). Sirve para revisar encuadres rápido.
"""
import json
import os
import sys
from pathlib import Path

from .render import RAIZ, _servidor


def main():
    ruta_job = Path(sys.argv[1]).resolve()
    job = json.loads(ruta_job.read_text(encoding="utf-8"))
    desfase = job.get("gancho", 0) or 0
    if "--planos" in sys.argv:
        tiempos = [round(desfase + (p["inicio"] + p["fin"]) / 2, 2) for p in job["planos"]]
        nombres = [p["plano"] for p in job["planos"]]
    else:
        tiempos = [float(x) for x in sys.argv[2:]]
        nombres = [f"t_{x}" for x in tiempos]
    carpeta = ruta_job.parent / "cuadros"
    carpeta.mkdir(exist_ok=True)

    from playwright.sync_api import sync_playwright
    srv = _servidor()
    url = f"http://127.0.0.1:{srv.server_address[1]}/motor/index.html?job=../{ruta_job.relative_to(RAIZ).as_posix()}"
    args = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] if sys.platform.startswith("linux") else []
    archivos = []
    with sync_playwright() as p:
        nav = p.chromium.launch(executable_path=os.environ.get("CHROME_PATH") or None, args=args)
        pag = nav.new_page(viewport={"width": 540, "height": 960}, device_scale_factor=1)
        pag.on("pageerror", lambda e: print("  error en la escena:", e))
        pag.goto(url)
        pag.wait_for_function("window.LISTO === true", timeout=120000)
        for t, n in zip(tiempos, nombres):
            pag.evaluate(f"window.ponerTiempo({t})")
            f = carpeta / f"{n}.png"
            pag.locator("#lienzo").screenshot(path=str(f))
            archivos.append(f)
        nav.close()
    srv.shutdown()
    try:
        from PIL import Image
        ims = [Image.open(f).resize((270, 480)) for f in archivos]
        cols = min(6, len(ims))
        filas = (len(ims) + cols - 1) // cols
        g = Image.new("RGB", (270 * cols, 480 * filas))
        for i, im in enumerate(ims):
            g.paste(im, ((i % cols) * 270, (i // cols) * 480))
        g.save(carpeta / "grilla.png")
        print(f"✔ {carpeta / 'grilla.png'}")
    except ImportError:
        print(f"✔ {len(archivos)} cuadros en {carpeta}")


if __name__ == "__main__":
    main()
