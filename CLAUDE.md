# Fábrica de videos 3D (TikTok / Reels)

Sistema para hacer videos verticales animados en 3D de forma automática: guion → voz con IA → subtítulos palabra por palabra → escena 3D → MP4 1080×1920.

El dueño es Audi (creador de contenido). Trabaja en Windows con VS Code. Explícale todo en español, en pasos simples, y prefiere soluciones que se usen desde VS Code y no desde la terminal.

## Tipos de video

1. **Cómico "dato absurdo" (15–20 s).** Arranca con "¿Sabías que…?", se va complicando con detalles absurdos y cierra con un remate obvio y un gag visual. Termina con "Sígueme para más datos". Narrador serio y documental. Ejemplo: `guiones/arepa_hipopotamo.json`.
2. **Explicativo "¿Por qué…?" (≈60 s), estilo CGI.** Gancho con la pregunta, desmentir el mito ("no es para X"), explicación con planos macro, un dato fuerte con número (contador) y un consejo final. Ejemplo completo: `guiones/escaleras_cepillos.json` + `escenas/escaleras_cepillos.js`.

## Cómo funciona

```
guiones/<id>.json  →  hacer_video.py
   1. pipeline/voz.py      Gemini TTS (GEMINI_API_KEY en .env) → salida/<id>/voz.wav
   2. pipeline/tiempos.py  faster-whisper da el tiempo de cada palabra y se pega al texto EXACTO del guion
   3. salida/<id>/job.json palabras con tiempos + planos con inicio/fin
   4. pipeline/render.py   Chromium (Playwright) abre motor/index.html?job=…, llama window.ponerTiempo(t)
                           cuadro por cuadro y lo manda por tubería a FFmpeg (imageio-ffmpeg) → video mudo
   5. pipeline/audio.py    sintetiza efectos y música (numpy), mezcla con la voz (la música baja cuando
                           hay voz) y se une al video
```

- `motor/motor.js`: renderer Three.js, subtítulos palabra por palabra (bloques de hasta 5 palabras, la palabra activa crece y las palabras `*clave*` van en color), píldoras/etiquetas, barra de progreso y marca. La parte visual es un lienzo de 540×960 CSS con `device_scale_factor=2`, o sea 1080×1920.
- `motor/kit.js`: utilidades (`tramo`, `suave`, `lerp`), materiales, `luzDia` y `luzNoche` (CGI oscuro), `arbol`, `texturaTexto` y `crearPersonaje` (muñeco reutilizable con `caminar`, `comer`, `parpadear`, `mano` y `anclaCabeza`).
- `motor/vendor/three.module.js`: Three.js r170 incluido en el proyecto, para no necesitar npm.
- `escenas/<nombre>.js`: una escena por video (o reutilizable). Exporta `default function crear(ctx)` y devuelve `{ actualizar(t), planos: { nombrePlano(tLocal, duracion, t) } }`.
  - `ctx` = `{ THREE, escena, camara, renderer, kit, job, T, anclas, duracion }`.
  - `T.<plano>.inicio / .fin` son los segundos reales de cada plano (dependen de la voz). Las animaciones se sincronizan con ellos, nunca con segundos fijos.
  - `anclas.<nombre> = Object3D` permite poner una píldora encima de ese objeto (`userData.alturaEtiqueta` es el desfase vertical).
  - Opcional: `sonidos()` devuelve `[{t, tipo, vol}]` con tipo `pop | whoosh | paso | golpe | plop | silbido | mordisco | trago | caida | claxon | frenazo | motor | boing`, y `musica()` devuelve `[{tipo:'suspenso', desde, hasta}, {tipo:'final', desde}]`. El motor ya pone solo un "whoosh" en cada corte y un "pop" en cada píldora.
  - Un plano se puede partir en sub-planos dentro de su función de cámara (ver `remate` en arepa_hipopotamo.js).
  - Todo tiene que ser **determinista** según `t`: nada de `Math.random()` sin semilla, `Date.now()` ni requestAnimationFrame dentro de la escena.

## Formato del guion

```json
{
  "id": "arepa_hipopotamo",
  "tipo": "comico",
  "escena": "arepa_hipopotamo",
  "texto": "… un *hipopótamo* de *tres mil kilos* …",
  "voz": { "voz": "Puck", "notas": "opcional: reemplaza lo de config.json → voces → <tipo>" },
  "planos": [
    { "plano": "intro", "desde": "¿Sabías", "etiqueta": "Arepa con queso", "ancla": "arepa" },
    { "plano": "hipo",  "desde": "hipopótamo", "etiqueta": "3.000 kg", "ancla": "hipo" }
  ]
}
```
- `*palabras*` = resaltadas en los subtítulos (pueden ser varias seguidas).
- `[etiquetas]` = indicaciones de actuación para la voz, en inglés porque así funcionan mejor: `[mysterious, lowering voice]`, `[building suspense]`, `[dramatic pause]`, `[deadpan]`, `[chuckles]`, `[whispers]`, `[excited]`. No salen en los subtítulos. Usa varias en cada guion: sin ellas la voz suena plana.
- Cada plano empieza en la palabra `desde`, que se busca en orden y sin importar tildes ni puntuación. El primero siempre empieza en 0.
- `"cola"`: segundos extra después de la última palabra (por defecto 1.0). Súbelo si el gag final necesita tiempo.
- `etiqueta` es opcional y pone una píldora. Si tiene `ancla`, la píldora sigue a ese objeto 3D. Si no, sale grande en el centro.
- Los números se escriben en letras en el `texto` ("tres mil") para que la voz los lea bien. En la etiqueta van en cifras ("3.000 kg").

## Voz (muy importante: a Audi no le gustó la voz plana)

- `config.json → voces → comico | explicativo` define la voz por tipo de video, con la estructura de la guía oficial de Gemini TTS: `perfil` (quién habla), `escena` (dónde y qué pasa) y `notas` (notas de director: emoción, ritmo, qué golpear). El guion puede sobrescribir cualquiera de esas claves en `"voz"`.
- Modelos: `gemini-3.8-flash-tts` primero, con respaldo en 3.1 y 2.5 (ver `pipeline/voz.py`).
- `python probar_voces.py guiones/<id>.json Fenrir Puck Algenib` genera el mismo guion con varias voces en `salida/<id>/muestras/` para escoger de oído.
- Evita "Charon": es la voz informativa y suena plana.

## Comandos

```
python hacer_video.py guiones/<id>.json --sin-voz --rapido   # prueba rápida: sin API, 540×960, 15 fps
python hacer_video.py guiones/<id>.json                       # video final con voz
python hacer_video.py guiones/<id>.json --rehacer-voz         # cambiar la voz
```
Revisar cuadros sueltos sin renderizar: `python -m pipeline.cuadros salida/<id>/job.json --planos`.
Vista previa en vivo: corre `python -m http.server 8000` en la raíz y abre `http://localhost:8000/motor/index.html?job=../salida/<id>/job.json&play=1`.

## Para hacer un video nuevo (cómico): NO hay que programar

La escena genérica `escenas/dato_absurdo.js` arma cualquier video cómico a partir de `"parametros"` en el guion:

| parámetro | opciones |
|---|---|
| `lugar` | `zoologico`, `calle`, `playa`, `sala` (+ `cartel`: texto del letrero, máx. 14 letras) |
| `objeto` (lo que TÚ tiene en la mano) | `arepa`, `empanada`, `pizza`, `helado`, `celular`, `cafe`, `perro_caliente` |
| `amenaza` → `impacto` | `hipopotamo`, `elefante`, `vaca` → `sienta` o `cae` · `ballena`, `piano`, `yunque` → `cae` · `carro`, `bus` → `atropella` |

- Planos fijos, en este orden: `intro` (¿Sabías), `amenaza` (nombre de la amenaza), `impacto` (sienta/cae/pasa), `lugar`, `remate` (desde "lo"), `cierre` (Sígueme). Anclas: `tu`, `cosa`, `amenaza`.
- Gags automáticos: los animales se comen el objeto al final; con los objetos que caen sale una manito con el pulgar arriba; con los vehículos, TÚ se despega del piso plano como un cartón.
- Ejemplos: `guiones/piano_celular.json`, `elefante_cafe.json`, `bus_helado.json`, `ballena_empanada.json`.
- Antes de renderizar: `python -m pipeline.validar guiones/<id>.json`.

### Flujo para publicar mucho

```
python generar_guiones.py 10 [--tema "..."]   # Gemini escribe 10 guiones; se validan solos; no repite combinaciones
python hacer_lote.py                           # hace todos los pendientes → salida/listos/
```
Si Audi te pide guiones a ti (Claude Code), escríbelos tú siguiendo la misma fórmula y valídalos con `pipeline.validar`. La fórmula: objeto cotidiano → amenaza gigante con peso exagerado → lugar → remate ridículamente pequeño relacionado con el objeto ("lo más probable es que no te termines la arepa").

### Agregar piezas nuevas al catálogo

Se hacen en `motor/catalogo.js` (AMENAZAS + IMPACTOS_VALIDOS, COSAS, LUGARES) y hay que reflejarlas en `pipeline/catalogo.py`. Las amenazas miran hacia +X y exponen la interfaz descrita arriba del archivo (`pivote` en la cola, `panza`, `patas`, `ruedas`, `cabeza`, `hocico`, `ojos`, `boca`, `ancla`, `L/H/W`). Los lugares dejan libre x ∈ [-14, 9], z ∈ [-2.6, 3].

### Escenas a mano

Para algo que no encaje en la fórmula, crea `escenas/<id>.js` (ver `arepa_hipopotamo.js`). Prueba con `--sin-voz --rapido`, revisa los cuadros con una grilla de ffmpeg y ajusta las cámaras. Los errores más comunes son objetos que tapan la cámara y etiquetas fuera de cuadro.

## Para hacer un video EXPLICATIVO (1 minuto)

Cada tema necesita su propia escena (los objetos cambian), pero el kit `motor/explicativo.js` hace lo difícil:
- `crearCine(ctx, {brillo, umbral, reflejos})`: post-proceso de cine (desenfoque de fondo enfocado en lo que mira la cámara, brillo en luces y reflejos en el metal). Usa `cine.apertura` por plano (0.001 general, 0.012 macro, 0.02 fondo muy borroso) y devuelve `renderizar: () => cine.renderizar()` desde la escena.
- `crearGraficos()`: `sello('no'|'si', texto, k)` (X roja o check verde), `contador(valor, etiqueta, fuente, k)`, `alerta(k)` (borde rojo de peligro) y `viñeta(k)`. Llama `limpiar()` al inicio de cada cuadro.
- `macro(camara, objetivo, desde, k, acercar)` y `orbitar(...)` para cámaras; `cuandoDice(job, 'palabra', desde)` para sincronizar algo con una palabra exacta (el contador sube cuando la voz dice el número).
- Sonidos extra: `error`, `ding`, `tic`, `chispa`, `alerta`. Música: `{tipo:'curiosidad'}`.

Pasos:
1. **Investiga y verifica los datos** con fuentes reales antes de escribir. Ponlas en `"fuentes"` del guion y muestra la fuente del número en el contador. Nunca inventes cifras.
2. Guion de unas 140-150 palabras con esta estructura: pregunta → "No, no es para…" (mito) → cómo funciona (2 o 3 planos) → el problema o peligro → la solución → dato con número → consejo → "Sígueme para más datos curiosos". `"tipo": "explicativo"`, `"corte_max": 2.4`. Etiquetas de voz: `[curious, intriguing]`, `[playful]`, `[engaged, explaining to a friend]`, `[tense]`, `[emphatic, revealing]`, `[dramatic pause]`, `[warm, upbeat]`.
3. Copia la estructura de `escenas/escaleras_cepillos.js`: ambiente oscuro con luces de color al fondo (para el bokeh), el objeto protagonista con buen detalle, un modelo "macro" para los planos cercanos, una función `planos` por plano y `gancho()` en el momento más impactante.
4. Revisa los encuadres SIN renderizar todo: `python hacer_video.py guiones/<id>.json --sin-voz --rapido` una vez (crea el job) y luego `python -m pipeline.cuadros salida/<id>/job.json --planos`, que saca un cuadro por plano y `cuadros/grilla.png`. Ajusta y repite solo el paso de cuadros.
5. Errores típicos: luces emisivas muy fuertes que lavan la imagen (sube `umbral`, baja `ei`), una pierna o un vidrio tapando la cámara, objetos que salen del cuadro porque la cámara sigue al escalón y no al objeto.

## Retención (lo más importante: la meta es crecer la cuenta rápido)

El motor aplica esto a TODOS los videos (`config.json → retencion`; el guion puede cambiar cualquiera):
- **Gancho** (`gancho`: 0.9 s): el video arranca mostrando el clímax, luego un destello blanco y empieza la historia. La escena dice cuál es su clímax con `gancho()`, que devuelve un segundo de la historia; si no lo dice, se usa el 60 %. `"gancho": false` lo apaga. La voz, la música y los efectos se corren solos.
- **Cortes automáticos** (`corte_max`: 1.6 s): un plano más largo se parte en sub-planos (acercamiento, otro lado, ángulo bajo) alrededor del punto al que mira la cámara. La escena puede excluir planos con `sinCortes: ['remate']`.
- **Empujón en palabras clave** (`zoom_clave`): cuando la voz dice el inicio de una `*palabra clave*`, la cámara se cierra de golpe y tiembla un poco.
- **Bucle** (`bucle`): el último 0,4 s se funde con el primer cuadro, así el video se repite sin que se note el corte.
- En los guiones cómicos: arriesga en el gancho y deja el remate seco. Cada 1 o 2 segundos tiene que pasar algo nuevo en pantalla.

## Sonido

- Los efectos y la música se generan con código (sin archivos ni derechos de autor). Volúmenes en `config.json → sonido → {musica, efectos}` (por defecto 0.22 y 0.7).
- Música propia: pon `audio/musica/comico.mp3` (o `explicativo.mp3`) y se usa en bucle en lugar de la sintetizada.
- En los cómicos, la música de suspenso se corta en seco antes de la pausa dramática, y el remate entra en silencio. Esa es la gracia.

## Estilo visual

- Lo que más le gusta a Audi: el **CGI** (iluminación de cine, sombras suaves, ACES) y el 3D explicativo limpio. Personajes hechos con formas simples (cápsulas, esferas, cajas), estilo muñeco.
- Subtítulos arriba, en Montserrat 800, con palabras clave en amarillo `#ffd23f` (se cambia en `config.json`).
- La marca (`config.json → marca`) va arriba a la izquierda.

## Pendiente

- Más temas explicativos (cada uno con su escena).
- Más piezas en el catálogo (más animales, objetos y lugares) y más tipos de impacto.
