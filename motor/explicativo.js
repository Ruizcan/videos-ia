// Kit para videos EXPLICATIVOS estilo CGI: post-proceso de cine (desenfoque de fondo + brillo),
// reflejos para metal, gráficos en pantalla (X roja, check verde, contador, título) y cámaras macro.
import * as THREE from 'three';
import { EffectComposer } from './vendor/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from './vendor/jsm/postprocessing/RenderPass.js';
import { BokehPass } from './vendor/jsm/postprocessing/BokehPass.js';
import { UnrealBloomPass } from './vendor/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from './vendor/jsm/postprocessing/OutputPass.js';
import { RoomEnvironment } from './vendor/jsm/environments/RoomEnvironment.js';
import { suave, limitar, rebote } from './kit.js';

// ---------------------------------------------------------------- post-proceso
/**
 * Cine: desenfoque de profundidad enfocado en ctx.objetivo + brillo en luces y pantallas.
 * Devuelve { renderizar(), apertura } — sube `apertura` en planos macro para más bokeh.
 */
export function crearCine(ctx, o = {}) {
  const { renderer, escena, camara } = ctx;
  const tam = renderer.getSize(new THREE.Vector2());
  // reflejos suaves para que el metal se vea metal
  const pmrem = new THREE.PMREMGenerator(renderer);
  escena.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  escena.environmentIntensity = o.reflejos ?? 0.35;

  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(tam.x, tam.y);
  composer.addPass(new RenderPass(escena, camara));
  const bokeh = new BokehPass(escena, camara, { focus: 4, aperture: 0.004, maxblur: 0.012 });
  composer.addPass(bokeh);
  const brillo = new UnrealBloomPass(new THREE.Vector2(tam.x, tam.y), o.brillo ?? 0.45, 0.55, o.umbral ?? 0.82);
  composer.addPass(brillo);
  composer.addPass(new OutputPass());

  const cine = {
    apertura: 0.004,
    brillo,
    renderizar() {
      bokeh.uniforms.focus.value = camara.position.distanceTo(ctx.objetivo);
      bokeh.uniforms.aperture.value = cine.apertura;
      composer.render();
    },
  };
  return cine;
}

// ---------------------------------------------------------------- cámaras
export function orbitar(camara, centro, radio, alto, ang) {
  camara.position.set(centro.x + Math.sin(ang) * radio, centro.y + alto, centro.z + Math.cos(ang) * radio);
  camara.lookAt(centro);
}
/** Cámara pegada a un punto: `desde` es el vector (relativo al objetivo) de donde mira; k acerca (0→1). */
export function macro(camara, objetivo, desde, k = 0, acercar = 0.25) {
  camara.position.copy(objetivo).addScaledVector(desde, 1 - acercar * k);
  camara.lookAt(objetivo);
}

// ---------------------------------------------------------------- gráficos en pantalla
const CSS = `
.ex-capa{position:absolute;inset:0;pointer-events:none;font-family:'Montserrat',sans-serif}
.ex-sello{position:absolute;left:50%;top:58%;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;gap:10px}
.ex-sello .ico{width:110px;height:110px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:70px;font-weight:900;color:#fff;box-shadow:0 10px 40px rgba(0,0,0,.5)}
.ex-sello .txt{font-weight:900;font-size:22px;letter-spacing:.5px;text-transform:uppercase;color:#fff;padding:8px 16px;border-radius:12px;white-space:nowrap;text-shadow:0 2px 8px rgba(0,0,0,.5)}
.ex-sello.no .ico{background:#e53935}.ex-sello.no .txt{background:#e53935}
.ex-sello.si .ico{background:#2fbf5b}.ex-sello.si .txt{background:#2fbf5b}
.ex-contador{position:absolute;left:0;right:0;top:40%;text-align:center;color:#fff}
.ex-contador .num{font-weight:900;font-size:150px;line-height:1;color:var(--clave,#ffd23f);text-shadow:0 6px 40px rgba(0,0,0,.6),0 0 30px rgba(255,200,60,.35)}
.ex-contador .lab{margin-top:6px;font-weight:800;font-size:22px;text-transform:uppercase;letter-spacing:.6px;text-shadow:0 2px 10px rgba(0,0,0,.8);padding:0 30px}
.ex-contador .fuente{margin-top:8px;font-weight:600;font-size:13px;opacity:.75;text-shadow:0 2px 8px rgba(0,0,0,.8)}
.ex-viñeta{position:absolute;inset:0;background:radial-gradient(ellipse at center,rgba(0,0,0,0) 55%,rgba(0,0,0,.55) 100%)}
.ex-alerta{position:absolute;inset:0;box-shadow:inset 0 0 120px rgba(229,57,53,.9)}
`;
export function crearGraficos() {
  if (!document.getElementById('ex-css')) {
    const st = document.createElement('style'); st.id = 'ex-css'; st.textContent = CSS; document.head.appendChild(st);
  }
  const capa = document.createElement('div'); capa.className = 'ex-capa';
  const viñeta = document.createElement('div'); viñeta.className = 'ex-viñeta'; capa.appendChild(viñeta);
  const alerta = document.createElement('div'); alerta.className = 'ex-alerta'; alerta.style.opacity = 0; capa.appendChild(alerta);
  const sello = document.createElement('div'); sello.className = 'ex-sello'; sello.innerHTML = '<div class="ico"></div><div class="txt"></div>'; capa.appendChild(sello);
  const cont = document.createElement('div'); cont.className = 'ex-contador'; cont.innerHTML = '<div class="num"></div><div class="lab"></div><div class="fuente"></div>'; capa.appendChild(cont);
  // va debajo de los subtítulos y las píldoras del motor
  const capaMotor = document.querySelector('#lienzo .capa');
  capaMotor.parentNode.insertBefore(capa, capaMotor);

  const g = {
    /** limpiar al inicio de cada cuadro */
    limpiar() { sello.style.display = 'none'; cont.style.display = 'none'; alerta.style.opacity = 0; },
    /** sello: tipo 'no' (X roja) o 'si' (check verde). k = progreso de entrada 0..1 */
    sello(tipo, texto, k) {
      if (k <= 0) return;
      sello.style.display = 'flex';
      sello.className = `ex-sello ${tipo}`;
      sello.querySelector('.ico').textContent = tipo === 'no' ? '✕' : '✓';
      sello.querySelector('.txt').textContent = texto;
      const e = rebote(limitar(k));
      sello.style.transform = `translate(-50%,-50%) scale(${0.3 + 0.7 * e}) rotate(${(1 - e) * -12}deg)`;
      sello.style.opacity = limitar(k * 3);
    },
    /** contador grande: valor ya calculado, etiqueta y fuente. k = visibilidad 0..1 */
    contador(valor, etiqueta, fuente, k) {
      if (k <= 0) return;
      cont.style.display = 'block';
      cont.querySelector('.num').textContent = valor;
      cont.querySelector('.lab').textContent = etiqueta;
      cont.querySelector('.fuente').textContent = fuente || '';
      cont.style.opacity = limitar(k);
      cont.style.transform = `scale(${0.85 + 0.15 * suave(k)})`;
    },
    /** borde rojo latiendo (peligro). k 0..1 */
    alerta(k) { alerta.style.opacity = limitar(k); },
    viñeta(k) { viñeta.style.opacity = limitar(k); },
  };
  return g;
}

// ---------------------------------------------------------------- utilidades del guion
/** Segundo en que la voz dice una palabra (la primera que coincida a partir de `desde` segundos). */
export function cuandoDice(job, palabra, desde = 0) {
  const n = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9ñ]/g, '');
  const b = n(palabra);
  const p = job.palabras.find(w => w.inicio >= desde - 0.01 && n(w.texto) === b);
  return p ? p.inicio : null;
}
