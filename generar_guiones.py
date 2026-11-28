"""Escribe guiones nuevos de "dato absurdo" con Gemini y los deja listos en guiones/.

Uso:
    python generar_guiones.py                 # 5 guiones nuevos
    python generar_guiones.py 10              # 10 guiones
    python generar_guiones.py 5 --tema "comida colombiana"

Cada guion se revisa automáticamente (pipeline/validar.py). Los que fallan se descartan y se avisa.
No repite combinaciones de amenaza + objeto que ya existan en guiones/.
Después: python hacer_lote.py   (hace todos los videos pendientes)
"""
import argparse
import json
import os
import re
import unicodedata

from hacer_video import RAIZ, cargar_env
from pipeline import catalogo as CAT
from pipeline.guion import cargar
from pipeline.validar import errores_guion

MODELOS = ["gemini-3.8-flash", "gemini-3.7-flash", "gemini-3.6-flash", "gemini-2.5-flash"]

EJEMPLO = json.loads((RAIZ / "guiones" / "piano_celular.json").read_text(encoding="utf-8"))

INSTRUCCIONES = """Eres guionista de una cuenta de TikTok en español latino (Colombia) que hace videos cómicos 3D de 15-20 segundos
llamados "datos absurdos". La fórmula SIEMPRE es la misma y es lo que da risa:
1. Gancho: "¿Sabías que si [estás haciendo algo cotidiano con un OBJETO]..."
2. Escalada: "y un/una [AMENAZA gigante] de [peso exagerado en letras] [la acción del IMPACTO]..."
3. Lugar: "en pleno/plena [LUGAR]..."
4. Remate seco y OBVIO, dicho como si fuera ciencia: "lo más probable es que [consecuencia ridículamente pequeña relacionada con el OBJETO]?"
   (el chiste es que la consecuencia es mínima comparada con la tragedia: no terminar la arepa, que se enfríe el tinto…)
5. Cierre: "Sígueme para más datos."

Reglas del texto:
- Entre 30 y 50 palabras. Español latino natural, con sabor colombiano cuando encaje (tinto, arepa, ají, parce NO).
- Números SIEMPRE en letras ("tres mil kilos"), nunca cifras.
- Marca con *asteriscos* las palabras clave para resaltar (objeto, amenaza, peso, lugar y el remate).
- Mete etiquetas de actuación en inglés entre corchetes, igual que el ejemplo: [mysterious, lowering voice] al inicio,
  [building suspense], [more intense], [very dramatic], [dramatic pause], [deadpan, slow and serious] antes de "lo más probable",
  [chuckles] [warm, relaxed] antes de "Sígueme".
- El remate debe empezar exactamente con "lo más probable es que".

Piezas disponibles (usa SOLO estas, con estos nombres exactos):
- lugar: {lugares}
- objeto (lo que la persona tiene en la mano): {objetos}
- amenaza → impactos que puede hacer: {amenazas}
  · "sienta" = se le sienta encima · "cae" = le cae encima desde el cielo · "atropella" = le pasa por encima
- El texto debe describir la acción que corresponde al impacto elegido.

"planos" son exactamente 6, en este orden, y "desde" es UNA palabra del texto donde empieza cada plano (sin etiquetas ni asteriscos):
  intro (desde "¿Sabías"), amenaza (desde el nombre de la amenaza), impacto (desde el verbo de la acción: sienta / cae / pasa),
  lugar (desde la primera palabra del nombre del lugar), remate (desde "lo"), cierre (desde "Sígueme").
Etiquetas (píldoras): intro → el objeto con ancla "cosa"; amenaza → el peso en cifras con ancla "amenaza" (ej "3.000 kg");
impacto → "Tú" con ancla "tu". lugar, remate y cierre sin etiqueta.
"parametros.cartel" es el texto del letrero del lugar, en MAYÚSCULAS y de máximo 14 letras.

Ejemplo de un guion correcto:
{ejemplo}

{tema}No repitas estas combinaciones que ya existen (amenaza+objeto): {usados}.
Varía lugares, objetos, amenazas e impactos. Que cada remate sea distinto y gracioso.

Devuelve SOLO un JSON: una lista con {n} guiones con la misma forma del ejemplo (id en minúsculas_con_guiones_bajos,
tipo "comico", escena "dato_absurdo", cola 2.6, parametros, texto, planos)."""


def slug(t):
    t = unicodedata.normalize("NFD", t.lower())
    t = "".join(c for c in t if unicodedata.category(c) != "Mn")
    return re.sub(r"[^a-z0-9]+", "_", t).strip("_")[:40] or "guion"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("cantidad", nargs="?", type=int, default=5)
    ap.add_argument("--tema", default="")
    a = ap.parse_args()
    cargar_env()
    if not os.environ.get("GEMINI_API_KEY"):
        raise SystemExit("Falta GEMINI_API_KEY en .env")

    existentes = [cargar(p) for p in (RAIZ / "guiones").glob("*.json")]
    usados = sorted({f"{g['parametros']['amenaza']}+{g['parametros']['objeto']}" for g in existentes if g.get("parametros")})
    ids = {g["id"] for g in existentes}

    prompt = INSTRUCCIONES.format(
        lugares=", ".join(CAT.LUGARES), objetos=", ".join(CAT.OBJETOS),
        amenazas="; ".join(f"{k} → {'/'.join(v)}" for k, v in CAT.AMENAZAS.items()),
        ejemplo=json.dumps(EJEMPLO, ensure_ascii=False, indent=1),
        tema=f"Tema o ambiente pedido: {a.tema}.\n" if a.tema else "",
        usados=", ".join(usados) or "ninguna", n=a.cantidad,
    )

    from google import genai
    from google.genai import types
    cliente = genai.Client(api_key=os.environ["GEMINI_API_KEY"])
    respuesta, ultimo = None, None
    for modelo in MODELOS:
        try:
            r = cliente.models.generate_content(
                model=modelo, contents=prompt,
                config=types.GenerateContentConfig(response_mime_type="application/json", temperature=1.0),
            )
            respuesta = json.loads(r.text)
            print(f"  guiones escritos con {modelo}")
            break
        except Exception as e:
            ultimo = e
            print(f"  {modelo} falló: {str(e)[:140]}")
    if respuesta is None:
        raise SystemExit(f"No se pudo generar: {ultimo}")
    if isinstance(respuesta, dict):
        respuesta = respuesta.get("guiones", [respuesta])

    buenos = 0
    for g in respuesta:
        g.setdefault("tipo", "comico"); g.setdefault("escena", "dato_absurdo"); g.setdefault("cola", 2.6)
        base = slug(g.get("id") or f"{g['parametros']['amenaza']}_{g['parametros']['objeto']}")
        gid, n = base, 2
        while gid in ids:
            gid, n = f"{base}_{n}", n + 1
        g["id"] = gid
        errs = errores_guion(g)
        if errs:
            print(f"✘ descartado {gid}:")
            for x in errs:
                print("   -", x)
            continue
        ids.add(gid)
        (RAIZ / "guiones" / f"{gid}.json").write_text(json.dumps(g, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"✔ guiones/{gid}.json\n   {g['texto']}")
        buenos += 1
    print(f"\n{buenos} guiones nuevos. Para hacer los videos: python hacer_lote.py")


if __name__ == "__main__":
    main()
