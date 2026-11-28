"""Hace varios videos seguidos y deja los terminados en salida/listos/.

Uso:
    python hacer_lote.py                         # todos los guiones que todavía no tienen video
    python hacer_lote.py guiones/a.json guiones/b.json
    python hacer_lote.py --rapido --sin-voz      # prueba rápida de todos

Si un video falla, sigue con el siguiente y al final dice cuáles fallaron.
"""
import shutil
import subprocess
import sys
import time
from pathlib import Path

RAIZ = Path(__file__).resolve().parent


def main():
    banderas = [a for a in sys.argv[1:] if a.startswith("--")]
    rutas = [Path(a) for a in sys.argv[1:] if not a.startswith("--")]
    rapido = "--rapido" in banderas
    if not rutas:
        rutas = sorted((RAIZ / "guiones").glob("*.json"))
        sufijo = "_rapido" if rapido else ""
        rutas = [r for r in rutas if not (RAIZ / "salida" / r.stem / f"{r.stem}{sufijo}.mp4").exists()]
    if not rutas:
        print("No hay guiones pendientes. Genera más con: python generar_guiones.py")
        return

    # revisar todos antes de empezar
    revision = subprocess.run([sys.executable, "-m", "pipeline.validar", *map(str, rutas)], cwd=RAIZ)
    if revision.returncode != 0:
        print("Hay guiones con errores (arriba). Se harán solo los que estén bien.")

    listos = RAIZ / "salida" / "listos"
    listos.mkdir(parents=True, exist_ok=True)
    fallaron = []
    inicio = time.time()
    for i, ruta in enumerate(rutas, 1):
        print(f"\n===== {i}/{len(rutas)}: {ruta.name} =====")
        r = subprocess.run([sys.executable, "hacer_video.py", str(ruta), *banderas], cwd=RAIZ)
        mp4 = RAIZ / "salida" / ruta.stem / f"{ruta.stem}{'_rapido' if rapido else ''}.mp4"
        if r.returncode == 0 and mp4.exists():
            shutil.copy2(mp4, listos / mp4.name)
        else:
            fallaron.append(ruta.name)
    print(f"\n✔ {len(rutas) - len(fallaron)} videos en {listos} ({(time.time() - inicio) / 60:.1f} min)")
    if fallaron:
        print("✘ Fallaron:", ", ".join(fallaron))


if __name__ == "__main__":
    main()
