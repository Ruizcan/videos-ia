"""Tiempos de cada palabra.

- Con voz: Whisper (faster-whisper, corre gratis en tu PC) escucha el audio y da el segundo de cada palabra.
  Esos tiempos se pegan a las palabras EXACTAS del guion (así los subtítulos no tienen errores de Whisper).
- Sin voz (--sin-voz): se estiman con una velocidad de lectura normal, para probar rápido.
"""
from difflib import SequenceMatcher

from .guion import normalizar


def estimar(palabras):
    t, salida = 0.3, []
    for p in palabras:
        dur = 0.08 + 0.058 * len(p["texto"])
        salida.append({**p, "inicio": round(t, 3), "fin": round(t + dur, 3)})
        t += dur + 0.04
        if p["texto"].endswith("..."):
            t += 0.45
        elif p["texto"][-1] in "?!.":
            t += 0.5
        elif p["texto"][-1] in ",;:":
            t += 0.18
    return salida


def con_whisper(ruta_audio, palabras, modelo="small"):
    from faster_whisper import WhisperModel

    print(f"  Whisper ({modelo}) escuchando el audio…")
    m = WhisperModel(modelo, device="cpu", compute_type="int8")
    segmentos, _ = m.transcribe(str(ruta_audio), language="es", word_timestamps=True)
    oidas = [w for s in segmentos for w in (s.words or [])]

    a = [normalizar(p["texto"]) for p in palabras]
    b = [normalizar(w.word) for w in oidas]
    tiempos = [None] * len(palabras)
    for op, i1, i2, j1, j2 in SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
        if op == "equal" or (op == "replace" and i2 - i1 == j2 - j1):
            for k in range(i2 - i1):
                w = oidas[j1 + k]
                tiempos[i1 + k] = (w.start, w.end)
        elif op == "replace":  # distinto número de palabras: repartir el tramo
            ini, fin = oidas[j1].start, oidas[j2 - 1].end
            n = i2 - i1
            for k in range(n):
                tiempos[i1 + k] = (ini + (fin - ini) * k / n, ini + (fin - ini) * (k + 1) / n)

    # Palabras que Whisper no oyó: interpolar entre las vecinas
    for i, t in enumerate(tiempos):
        if t is None:
            antes = next((tiempos[k][1] for k in range(i - 1, -1, -1) if tiempos[k]), 0.0)
            despues = next((tiempos[k][0] for k in range(i + 1, len(tiempos)) if tiempos[k]), antes + 0.4)
            tiempos[i] = (antes, max(antes + 0.1, despues))

    return [{**p, "inicio": round(t[0], 3), "fin": round(t[1], 3)} for p, t in zip(palabras, tiempos)]


def ubicar_planos(planos, palabras, duracion):
    """Cada plano empieza en la palabra indicada en "desde" (se busca en orden)."""
    norm = [normalizar(p["texto"]) for p in palabras]
    salida, desde_idx = [], 0
    for n, pl in enumerate(planos):
        if n == 0:
            inicio = 0.0
        else:
            buscada = normalizar(pl["desde"])
            try:
                idx = norm.index(buscada, desde_idx)
            except ValueError:
                raise SystemExit(f'El plano "{pl["plano"]}" empieza en "{pl["desde"]}", pero esa palabra no está en el guion.')
            desde_idx = idx + 1
            inicio = max(0.0, palabras[idx]["inicio"] - 0.12)
        salida.append({**pl, "inicio": round(inicio, 3)})
    for i, pl in enumerate(salida):
        pl["fin"] = salida[i + 1]["inicio"] if i + 1 < len(salida) else duracion
    return salida
