# Fábrica de videos 3D

Guion → voz con IA (Gemini) → subtítulos palabra por palabra → animación 3D → MP4 vertical listo para TikTok.

## Instalar (una sola vez, en Windows)

1. Abre esta carpeta en **VS Code**.
2. Abre la terminal de VS Code (menú *Terminal → Nueva terminal*) y pega estas líneas una por una:
   ```
   pip install -r requirements.txt
   python -m playwright install chromium
   ```
3. Copia el archivo `.env.example` y renómbralo como `.env`. Ábrelo y pega tu API key de Google AI Studio (https://aistudio.google.com → **Get API key**).
4. En `config.json` cambia `"marca"` por el nombre de la cuenta donde vas a publicar.

## Publicar mucho (lo recomendado)

```
python generar_guiones.py 10
python hacer_lote.py
```
El primero le pide a Gemini 10 guiones de "dato absurdo", los revisa y los guarda en `guiones/`. El segundo hace todos los videos pendientes y los deja en `salida/listos/`, listos para subir.

## Hacer un video

```
python hacer_video.py guiones/arepa_hipopotamo.json
```
El video queda en `salida/arepa_hipopotamo/`.

Para escoger la voz escuchando varias opciones con tu mismo guion:
```
python probar_voces.py guiones/arepa_hipopotamo.json Fenrir Puck Sadachbia Algenib
```
Los audios quedan en `salida/arepa_hipopotamo/muestras/`. La que te guste la pones en `config.json` (voces → comico → voz).

Para una prueba rápida, sin gastar la API:
```
python hacer_video.py guiones/arepa_hipopotamo.json --sin-voz --rapido
```

También puedes pedírselo a Claude Code: *"haz un video cómico de dato absurdo sobre ___"*. Claude Code lee `CLAUDE.md` y sabe cómo funciona el sistema.

## Notas

- La primera vez que hagas un video con voz, Whisper descarga su modelo (unos 480 MB). Pasa solo una vez.
- Si Gemini dice que se acabó el límite gratis del día, espera o prueba al otro día. Los límites gratis cambian seguido.
- La fuente Montserrat se incluye bajo la licencia OFL (`motor/fuentes/OFL-Montserrat.txt`).
