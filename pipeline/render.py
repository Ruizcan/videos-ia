"""Graba la escena cuadro por cuadro con Chromium (Playwright) y arma el MP4 con FFmpeg."""
import functools
import http.server
import os
import subprocess
import sys
import threading
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent


def ffmpeg_exe():
    try:
        import imageio_ffmpeg
        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:
        return "ffmpeg"


def _servidor():
    class Silencioso(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    manejador = functools.partial(Silencioso, directory=str(RAIZ))
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), manejador)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


def grabar(ruta_job, duracion, ruta_mp4, fps=30, escala=2):
    """Graba el video SIN audio y devuelve (eventos_de_sonido, musica) que declaró la escena."""
    from playwright.sync_api import sync_playwright

    srv = _servidor()
    url = f"http://127.0.0.1:{srv.server_address[1]}/motor/index.html?job=../{Path(ruta_job).relative_to(RAIZ).as_posix()}"
    ancho, alto = 540 * escala, 960 * escala
    total = int(round(duracion * fps))

    cmd = [ffmpeg_exe(), "-y", "-loglevel", "error",
           "-f", "image2pipe", "-framerate", str(fps), "-c:v", "mjpeg", "-i", "-",
           "-vf", f"scale={ancho}:{alto}", "-c:v", "libx264", "-preset", "veryfast", "-crf", "18",
           "-pix_fmt", "yuv420p", "-an", str(ruta_mp4)]
    ff = subprocess.Popen(cmd, stdin=subprocess.PIPE)

    args = []
    if sys.platform.startswith("linux"):  # servidores sin tarjeta de video
        args = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
    with sync_playwright() as p:
        nav = p.chromium.launch(executable_path=os.environ.get("CHROME_PATH") or None, args=args)
        pag = nav.new_page(viewport={"width": 540, "height": 960}, device_scale_factor=escala)
        pag.on("pageerror", lambda e: print("  error en la escena:", e))
        pag.goto(url)
        pag.wait_for_function("window.LISTO === true", timeout=120000)
        eventos = pag.evaluate("window.SONIDOS || []")
        musica = pag.evaluate("window.MUSICA || []")
        lienzo = pag.locator("#lienzo")
        for i in range(total):
            pag.evaluate(f"window.ponerTiempo({i / fps})")
            ff.stdin.write(lienzo.screenshot(type="jpeg", quality=92))
            if i % (fps * 2) == 0:
                print(f"  cuadro {i}/{total}", flush=True)
        nav.close()
    ff.stdin.close()
    ff.wait()
    srv.shutdown()
    if ff.returncode != 0:
        raise SystemExit("FFmpeg falló al armar el video.")
    return eventos, musica


def unir(video_mudo, audio_wav, ruta_mp4):
    cmd = [ffmpeg_exe(), "-y", "-loglevel", "error", "-i", str(video_mudo), "-i", str(audio_wav),
           "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", str(ruta_mp4)]
    if subprocess.run(cmd).returncode != 0:
        raise SystemExit("FFmpeg falló al unir video y audio.")
    return ruta_mp4
