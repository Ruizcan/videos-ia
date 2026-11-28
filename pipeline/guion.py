"""Lectura del guion y utilidades de texto.

En el texto del guion:
- *palabras entre asteriscos* salen resaltadas en los subtítulos.
- [etiquetas entre corchetes] son indicaciones de actuación para la voz ([suspense], [dramatic pause],
  [chuckles]…). La voz las interpreta y NO salen en los subtítulos.
"""
import json
import re
import unicodedata
from pathlib import Path

ETIQUETA = re.compile(r"\[[^\]]*\]")


def cargar(ruta):
    ruta = Path(ruta)
    g = json.loads(ruta.read_text(encoding="utf-8"))
    g.setdefault("id", ruta.stem)
    return g


def texto_para_voz(texto):
    """Quita los asteriscos (las [etiquetas] se quedan: son para la voz)."""
    return re.sub(r"\s+", " ", texto.replace("*", "")).strip()


def texto_sin_etiquetas(texto):
    return re.sub(r"\s+", " ", ETIQUETA.sub(" ", texto)).strip()


def palabras_del_guion(texto):
    """Devuelve [{texto, clave}] en el orden del guion, sin las [etiquetas]."""
    salida, dentro = [], False
    for token in texto_sin_etiquetas(texto).split():
        empieza = token.startswith("*")
        if empieza:
            dentro = True
        limpio = token.replace("*", "")
        if not limpio:
            continue
        salida.append({"texto": limpio, "clave": dentro})
        if "*" in token[1:] or (empieza and token.count("*") >= 2):
            dentro = False
    return salida


def normalizar(palabra):
    p = unicodedata.normalize("NFD", palabra.lower())
    p = "".join(c for c in p if unicodedata.category(c) != "Mn")
    return re.sub(r"[^a-z0-9ñ]", "", p)
