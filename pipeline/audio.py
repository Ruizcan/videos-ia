"""Sonido del video: efectos, música de fondo y mezcla con la voz.

Todo se sintetiza con numpy (no hace falta descargar nada ni preocuparse por derechos de autor).
Si quieres usar tu propia música, pon un archivo en audio/musica/<tipo>.mp3 (o .wav), por ejemplo
audio/musica/comico.mp3, y se usa en lugar de la música sintetizada (en bucle y bajando cuando habla la voz).

La escena y el motor deciden CUÁNDO suena cada cosa (window.SONIDOS y window.MUSICA):
  efectos:  {"t": 3.2, "tipo": "pop" | "whoosh" | "paso" | "golpe" | "plop" | "silbido" | "mordisco" | "trago"
                      | "caida" | "claxon" | "frenazo" | "motor" | "boing", "vol": 0.8}
  música:   {"tipo": "suspenso", "desde": 0, "hasta": 12.4}   {"tipo": "final", "desde": 16.0}
"""
import subprocess
import wave
from pathlib import Path

import numpy as np

SR = 44100
RAIZ = Path(__file__).resolve().parent.parent


# ---------- utilidades ----------
def _t(dur):
    return np.arange(int(SR * dur)) / SR


def _env(dur, ataque=0.005, caida=0.2):
    t = _t(dur)
    return np.minimum(1, t / max(ataque, 1e-4)) * np.exp(-t / caida)


def _ruido(dur, semilla=0):
    return np.random.default_rng(semilla).standard_normal(int(SR * dur))


def _pasabajos(x, corte):
    """Filtro pasabajos de un polo (suficiente para efectos)."""
    a = np.exp(-2 * np.pi * corte / SR)
    y = np.empty_like(x)
    acc = 0.0
    for i, v in enumerate(x):
        acc = (1 - a) * v + a * acc
        y[i] = acc
    return y


def _barrido(f0, f1, dur, forma="sin"):
    t = _t(dur)
    f = f0 * (f1 / f0) ** (t / dur)
    fase = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(fase)


# ---------- efectos ----------
def _pop():
    return _barrido(1100, 380, 0.09) * _env(0.09, 0.002, 0.03)


def _whoosh():
    d = 0.35
    t = _t(d)
    forma = np.sin(np.pi * t / d) ** 2
    return _pasabajos(_ruido(d, 1), 2500) * forma * 1.6


def _paso():
    d = 0.3
    cuerpo = np.sin(2 * np.pi * 55 * _t(d)) * _env(d, 0.003, 0.08)
    golpe = _pasabajos(_ruido(d, 2), 400) * _env(d, 0.001, 0.04) * 2
    return cuerpo + golpe


def _golpe():
    d = 1.2
    boom = _barrido(70, 32, d) * _env(d, 0.002, 0.35)
    tierra = _pasabajos(_ruido(d, 3), 600) * _env(d, 0.001, 0.18) * 2.5
    return boom * 1.2 + tierra


def _plop():
    return _barrido(420, 90, 0.18) * _env(0.18, 0.002, 0.06)


def _silbido():
    d = 0.6
    return _barrido(500, 1400, d) * np.sin(np.pi * _t(d) / d) * 0.5


def _mordisco():
    d = 0.22
    a = _pasabajos(_ruido(d, 4), 3000) * _env(d, 0.001, 0.025)
    b = np.zeros_like(a)
    k = int(0.09 * SR)
    b[k:] = a[: len(a) - k] * 0.8
    return (a + b) * 1.5


def _trago():
    return _barrido(180, 420, 0.16) * _env(0.16, 0.01, 0.06) * 0.8


def _caida():
    """Silbido de algo cayendo del cielo (baja de tono)."""
    d = 1.6
    return _barrido(1500, 320, d) * np.minimum(1, _t(d) / 0.3) * 0.45


def _claxon():
    d = 0.5
    t = _t(d)
    onda = np.sign(np.sin(2 * np.pi * 415 * t)) * 0.5 + np.sign(np.sin(2 * np.pi * 523 * t)) * 0.5
    return _pasabajos(onda, 2200) * np.minimum(1, t / 0.01) * np.minimum(1, (d - t) / 0.05) * 0.5


def _frenazo():
    d = 0.9
    t = _t(d)
    chirrido = np.sin(2 * np.pi * (2400 + 300 * np.sin(2 * np.pi * 13 * t)) * t) * 0.3
    return (chirrido + _pasabajos(_ruido(d, 6), 4000) * 0.4) * np.exp(-t / 0.5)


def _motor():
    d = 1.8
    t = _t(d)
    f = 45 + 35 * (t / d)
    fase = 2 * np.pi * np.cumsum(f) / SR
    onda = np.sign(np.sin(fase)) * 0.4 + np.sin(fase * 2) * 0.3
    return _pasabajos(onda, 500) * np.minimum(1, t / 0.2) * np.minimum(1, (d - t) / 0.3) * 1.5


def _boing():
    d = 0.6
    t = _t(d)
    f = 180 + 120 * np.sin(2 * np.pi * 9 * t) * np.exp(-t / 0.25)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.25) * 0.8


def _error():
    d = 0.45
    t = _t(d)
    onda = np.sign(np.sin(2 * np.pi * 140 * t)) * 0.5 + np.sign(np.sin(2 * np.pi * 147 * t)) * 0.5
    return _pasabajos(onda, 1800) * np.minimum(1, (d - t) / 0.05) * 0.45


def _ding():
    d = 1.0
    t = _t(d)
    return (np.sin(2 * np.pi * 1318.5 * t) + 0.5 * np.sin(2 * np.pi * 1975.5 * t)) * np.exp(-t / 0.3) * 0.45


def _tic():
    return _pasabajos(_ruido(0.03, 9), 6000) * _env(0.03, 0.0005, 0.006) * 1.2


def _chispa():
    d = 0.12
    return _pasabajos(_ruido(d, 10), 9000) * _env(d, 0.001, 0.02) * 0.9


def _alerta():
    d = 0.35
    t = _t(d)
    return np.sign(np.sin(2 * np.pi * 880 * t)) * np.minimum(1, (d - t) / 0.03) * np.minimum(1, t / 0.005) * 0.22


EFECTOS = {
    "pop": _pop, "whoosh": _whoosh, "paso": _paso, "golpe": _golpe, "plop": _plop,
    "silbido": _silbido, "mordisco": _mordisco, "trago": _trago,
    "caida": _caida, "claxon": _claxon, "frenazo": _frenazo, "motor": _motor, "boing": _boing,
    "error": _error, "ding": _ding, "tic": _tic, "chispa": _chispa, "alerta": _alerta,
}


# ---------- música sintetizada ----------
def _suspenso(dur):
    """Fondo de tensión: zumbido grave, latido que se acelera y una cuerda que sube. Corte seco al final."""
    t = _t(dur)
    k = t / max(dur, 0.1)  # 0→1 a lo largo del tramo
    lfo = 0.75 + 0.25 * np.sin(2 * np.pi * 0.25 * t)
    zumbido = (np.sin(2 * np.pi * 55 * t) + 0.6 * np.sin(2 * np.pi * 82.4 * t) + 0.3 * np.sin(2 * np.pi * 110 * t)) * lfo * 0.25
    # cuerda que sube de tono y de volumen
    f = 220 * (1.5 ** k)
    fase = 2 * np.pi * np.cumsum(f) / SR
    cuerda = sum(np.sin(fase * h) / h for h in range(1, 6)) * (0.05 + 0.25 * k ** 2)
    # latido que se acelera
    latido = np.zeros_like(t)
    pos, intervalo = 0.0, 0.8
    golpe = np.sin(2 * np.pi * 52 * _t(0.25)) * _env(0.25, 0.002, 0.06)
    while pos < dur - 0.25:
        i = int(pos * SR)
        latido[i:i + len(golpe)] += golpe * (0.5 + 0.5 * pos / dur)
        intervalo = max(0.32, intervalo * 0.93)
        pos += intervalo
    salida = zumbido + cuerda + latido * 0.9
    entrada = np.minimum(1, t / 0.4)
    return salida * entrada


def _curiosidad(dur):
    """Fondo para explicativos: arpegio suave de 'descubrimiento' (la menor → fa → do → sol) con pulso."""
    t = _t(dur)
    salida = np.zeros_like(t)
    acordes = [[220.0, 261.63, 329.63], [174.61, 220.0, 261.63], [130.81, 164.81, 196.0], [196.0, 246.94, 293.66]]
    paso = 0.25
    n = int(dur / paso)
    nota_d = 0.6
    tt = _t(nota_d)
    for k in range(n):
        acorde = acordes[(k // 8) % 4]
        f = acorde[k % 3] * (2 if k % 4 == 3 else 1)
        nota = (np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(4 * np.pi * f * tt)) * np.exp(-tt / 0.18) * 0.35
        i = int(k * paso * SR)
        fin = min(len(salida), i + len(nota))
        salida[i:fin] += nota[: fin - i]
    # colchón grave
    bajo = np.zeros_like(t)
    for k in range(int(dur / 2) + 1):
        f = acordes[k % 4][0] / 2
        i0, i1 = int(k * 2 * SR), min(len(t), int((k + 1) * 2 * SR))
        seg = t[i0:i1] - t[i0] if i1 > i0 else t[:0]
        bajo[i0:i1] = np.sin(2 * np.pi * f * seg) * 0.22 * np.minimum(1, seg / 0.3)
    return (salida + bajo) * np.minimum(1, t / 1.0) * np.minimum(1, (dur - t) / 0.8)


def _final(dur=2.5):
    """Remate juguetón: pizzicato que sube (do-mi-sol-do) y un acorde corto."""
    salida = np.zeros(int(SR * dur))
    notas = [523.25, 659.25, 783.99, 1046.5]
    for n, f in enumerate(notas):
        d = 0.5
        tt = _t(d)
        nota = (np.sin(2 * np.pi * f * tt) + 0.4 * np.sin(4 * np.pi * f * tt)) * _env(d, 0.002, 0.09)
        i = int(n * 0.16 * SR)
        salida[i:i + len(nota)] += nota * 0.5
    i = int(0.75 * SR)
    d = 1.2
    tt = _t(d)
    acorde = sum(np.sin(2 * np.pi * f * tt) for f in (523.25, 659.25, 783.99)) * _env(d, 0.005, 0.35) * 0.25
    salida[i:i + len(acorde)] += acorde[: len(salida) - i]
    return salida


def _musica_archivo(tipo, dur):
    for ext in ("mp3", "wav", "m4a", "ogg"):
        ruta = RAIZ / "audio" / "musica" / f"{tipo}.{ext}"
        if ruta.exists():
            from .render import ffmpeg_exe
            crudo = subprocess.run([ffmpeg_exe(), "-v", "error", "-i", str(ruta), "-f", "s16le", "-ac", "1",
                                    "-ar", str(SR), "-"], capture_output=True, check=True).stdout
            x = np.frombuffer(crudo, np.int16).astype(np.float32) / 32768
            reps = int(np.ceil(SR * dur / max(len(x), 1)))
            return np.tile(x, reps)[: int(SR * dur)]
    return None


# ---------- mezcla ----------
def _leer_wav(ruta):
    with wave.open(str(ruta), "rb") as w:
        sr, n, canales = w.getframerate(), w.getnframes(), w.getnchannels()
        x = np.frombuffer(w.readframes(n), np.int16).astype(np.float32) / 32768
    if canales > 1:
        x = x.reshape(-1, canales).mean(axis=1)
    if sr != SR:
        x = np.interp(np.arange(int(len(x) * SR / sr)) * sr / SR, np.arange(len(x)), x)
    return x


def _envolvente(x, ventana=0.08):
    n = int(SR * ventana)
    e = np.sqrt(np.convolve(x ** 2, np.ones(n) / n, mode="same"))
    return e / (e.max() + 1e-9)


def _sumar(destino, senal, t, vol):
    i = int(t * SR)
    if i >= len(destino) or i + len(senal) <= 0:
        return
    if i < 0:
        senal, i = senal[-i:], 0
    fin = min(len(destino), i + len(senal))
    destino[i:fin] += senal[: fin - i] * vol


def mezclar(duracion, eventos, musica, ruta_salida, voz=None, tipo="comico",
            vol_musica=0.22, vol_efectos=0.7, desfase_voz=0.0):
    total = int(SR * duracion)
    pista_voz = np.zeros(total, np.float32)
    if voz:
        v = _leer_wav(voz)
        v = v / (np.abs(v).max() + 1e-9) * 0.9
        i = int(desfase_voz * SR)
        n = max(0, min(total - i, len(v)))
        pista_voz[i:i + n] = v[:n]

    pista_efectos = np.zeros(total, np.float32)
    for e in eventos:
        fn = EFECTOS.get(e.get("tipo"))
        if fn:
            _sumar(pista_efectos, fn(), e["t"], e.get("vol", 1.0))

    pista_musica = np.zeros(total, np.float32)
    archivo = _musica_archivo(tipo, duracion)
    if archivo is not None:
        pista_musica = archivo * 0.8
    else:
        for m in musica:
            desde = m.get("desde", 0)
            hasta = m.get("hasta", duracion)
            if m["tipo"] == "suspenso":
                _sumar(pista_musica, _suspenso(max(0.1, hasta - desde)), desde, 1.0)
            elif m["tipo"] == "curiosidad":
                _sumar(pista_musica, _curiosidad(max(0.1, hasta - desde)), desde, 1.0)
            elif m["tipo"] == "final":
                _sumar(pista_musica, _final(), desde, 1.0)

    # la música baja cuando habla la voz
    agacha = 1 - 0.55 * np.clip(_envolvente(pista_voz) * 2.5, 0, 1) if voz else 1
    mezcla = pista_voz + pista_efectos * vol_efectos + pista_musica * vol_musica * agacha
    pico = np.abs(mezcla).max()
    if pico > 0.97:
        mezcla = mezcla / pico * 0.97
    estereo = np.repeat((mezcla * 32767).astype(np.int16)[:, None], 2, axis=1)
    with wave.open(str(ruta_salida), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(estereo.tobytes())
    return ruta_salida
