"""Revisa que un guion "dato absurdo" esté bien armado antes de gastar voz y render."""
import re

from . import catalogo as CAT
from .guion import normalizar, palabras_del_guion, texto_sin_etiquetas


def errores_guion(g):
    e = []
    if g.get("escena") != "dato_absurdo":
        return e  # solo validamos la escena genérica
    p = g.get("parametros", {})
    if p.get("lugar") not in CAT.LUGARES:
        e.append(f"lugar '{p.get('lugar')}' no existe ({', '.join(CAT.LUGARES)})")
    if p.get("objeto") not in CAT.OBJETOS:
        e.append(f"objeto '{p.get('objeto')}' no existe ({', '.join(CAT.OBJETOS)})")
    if p.get("amenaza") not in CAT.AMENAZAS:
        e.append(f"amenaza '{p.get('amenaza')}' no existe ({', '.join(CAT.AMENAZAS)})")
    elif p.get("impacto") not in CAT.AMENAZAS[p["amenaza"]]:
        e.append(f"'{p.get('amenaza')}' no puede hacer '{p.get('impacto')}' (puede: {CAT.AMENAZAS[p['amenaza']]})")
    if p.get("cartel") and len(p["cartel"]) > 14:
        e.append("cartel demasiado largo (máximo 14 letras)")

    texto = g.get("texto", "")
    limpio = texto_sin_etiquetas(texto).replace("*", "")
    if not normalizar(limpio.split()[0] if limpio else "").startswith("sabias"):
        e.append("el texto debe empezar con '¿Sabías…'")
    if "sígueme para más datos" not in limpio.lower():
        e.append("el texto debe terminar con 'Sígueme para más datos.'")
    if re.search(r"\d", limpio):
        e.append("hay cifras en el texto: escribe los números en letras")
    n = len(limpio.split())
    if not 25 <= n <= 60:
        e.append(f"el texto tiene {n} palabras (debe tener entre 25 y 60)")
    if texto.count("*") % 2:
        e.append("hay un asterisco sin cerrar")

    planos = g.get("planos", [])
    nombres = [pl.get("plano") for pl in planos]
    if nombres != CAT.PLANOS_DATO_ABSURDO:
        e.append(f"los planos deben ser exactamente {CAT.PLANOS_DATO_ABSURDO} en ese orden (hay {nombres})")
    norm = [normalizar(w["texto"]) for w in palabras_del_guion(texto)]
    desde = 0
    for i, pl in enumerate(planos):
        buscada = normalizar(pl.get("desde", ""))
        try:
            idx = norm.index(buscada, desde if i else 0)
            desde = idx + 1
        except ValueError:
            e.append(f"el plano '{pl.get('plano')}' empieza en '{pl.get('desde')}', pero esa palabra no aparece (en orden) en el texto")
        if pl.get("ancla") and pl["ancla"] not in CAT.ANCLAS:
            e.append(f"ancla '{pl['ancla']}' no existe ({CAT.ANCLAS})")
        if pl.get("etiqueta") and len(pl["etiqueta"]) > 18:
            e.append(f"etiqueta '{pl['etiqueta']}' demasiado larga")
    if planos and planos[4:5] and normalizar(planos[4].get("desde", "")) != "lo":
        e.append("el plano 'remate' debe empezar en 'lo' (de 'lo más probable…')")
    return e


if __name__ == "__main__":
    import sys
    from .guion import cargar
    total = 0
    for ruta in sys.argv[1:]:
        errs = errores_guion(cargar(ruta))
        total += len(errs)
        print(("✔ " if not errs else "✘ ") + ruta)
        for x in errs:
            print("   -", x)
    sys.exit(1 if total else 0)
