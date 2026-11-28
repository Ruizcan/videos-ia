// Motor de videos: carga un "job" (palabras con tiempos + planos), arma la escena 3D
// y expone window.ponerTiempo(t) para que render.py capture cuadro por cuadro.
import * as THREE from 'three';
import * as kit from './kit.js';

const params = new URLSearchParams(location.search);
const job = await (await fetch(params.get('job'), { cache: 'no-store' })).json();

const ANCHO = 540, ALTO = 960; // tamaño CSS; render.py multiplica por 2 → 1080×1920
const lienzo = document.getElementById('lienzo');
document.documentElement.style.setProperty('--clave', job.color_clave || '#ffd23f');
document.querySelector('#marca span').textContent = job.marca || '';

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(window.devicePixelRatio || 1);
renderer.setSize(ANCHO, ALTO);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
lienzo.prepend(renderer.domElement);

const escena = new THREE.Scene();
const camara = new THREE.PerspectiveCamera(40, ANCHO / ALTO, 0.1, 200);

// Tiempos de cada plano por nombre: T.hipo.inicio, T.hipo.fin…
const T = {};
job.planos.forEach(p => { T[p.plano] = p; });

const ctx = { THREE, escena, camara, renderer, kit, job, T, anclas: {}, duracion: job.duracion };
const mod = await import(`../escenas/${job.escena}.js`);
const escenaViva = mod.default(ctx);

// ---------- subtítulos palabra por palabra ----------
const bloques = [];
{
  let actual = [];
  job.palabras.forEach((p, i) => {
    actual.push(i);
    const corta = /[.?!…,:;]$/.test(p.texto);
    const letras = actual.reduce((a, k) => a + job.palabras[k].texto.length + 1, 0);
    if (corta || actual.length >= 5 || letras > 24) { bloques.push(actual); actual = []; }
  });
  if (actual.length) bloques.push(actual);
}
const subs = document.getElementById('subs');
let bloqueMostrado = -1;
function actualizarSubs(t) {
  let b = -1;
  for (let i = 0; i < bloques.length; i++) if (job.palabras[bloques[i][0]].inicio - 0.05 <= t) b = i;
  if (b !== bloqueMostrado) {
    subs.innerHTML = b < 0 ? '' : bloques[b].map(k => {
      const p = job.palabras[k];
      return `<span class="${p.clave ? 'clave' : ''}" data-k="${k}">${p.texto}</span>`;
    }).join(' ');
    bloqueMostrado = b;
  }
  subs.querySelectorAll('span').forEach(s => {
    const p = job.palabras[+s.dataset.k];
    s.classList.toggle('futura', t < p.inicio - 0.02);
    s.classList.toggle('activa', t >= p.inicio - 0.02 && t < p.fin + 0.05);
  });
  // pequeño "pop" al entrar cada bloque
  if (b >= 0) {
    const t0 = job.palabras[bloques[b][0]].inicio;
    const k = Math.min(1, Math.max(0, (t - t0 + 0.05) / 0.18));
    subs.style.transform = `scale(${0.9 + 0.1 * kit.suave(k)})`;
  }
}

// ---------- píldoras ----------
const capaPildoras = document.getElementById('pildoras');
const tmp = new THREE.Vector3();
function actualizarPildoras(t, plano) {
  capaPildoras.innerHTML = '';
  if (!plano || !plano.etiqueta) return;
  const local = t - plano.inicio;
  const k = kit.suave(Math.min(1, Math.max(0, (local - 0.15) / 0.25)));
  if (k <= 0) return;
  const el = document.createElement('div');
  el.className = 'pildora' + (plano.ancla ? '' : ' grande');
  el.textContent = plano.etiqueta;
  let x = ANCHO / 2, y = ALTO * 0.5;
  const obj = plano.ancla && ctx.anclas[plano.ancla];
  if (obj) {
    obj.getWorldPosition(tmp);
    tmp.y += obj.userData.alturaEtiqueta ?? 0.6;
    tmp.project(camara);
    x = (tmp.x * 0.5 + 0.5) * ANCHO;
    y = (-tmp.y * 0.5 + 0.5) * ALTO;
  }
  // que la píldora nunca se salga del cuadro ni tape los subtítulos
  x = Math.min(ANCHO - 90, Math.max(90, x));
  y = Math.min(ALTO - 70, Math.max(230, y));
  el.style.left = `${x}px`; el.style.top = `${y}px`;
  el.style.transform = `translate(-50%,-50%) scale(${0.6 + 0.4 * k})`;
  el.style.opacity = k;
  capaPildoras.appendChild(el);
}

// ---------- reloj ----------
const barra = document.getElementById('progreso');
window.ponerTiempo = function (t) {
  let plano = job.planos[0];
  for (const p of job.planos) if (t >= p.inicio) plano = p;
  escenaViva.actualizar(t);
  const fn = escenaViva.planos[plano.plano];
  if (fn) fn(t - plano.inicio, plano.fin - plano.inicio, t);
  camara.updateMatrixWorld();
  actualizarSubs(t);
  actualizarPildoras(t, plano);
  barra.style.width = `${(t / job.duracion) * 100}%`;
  renderer.render(escena, camara);
};

// ---------- sonido: eventos para pipeline/audio.py ----------
// Automáticos: "whoosh" en cada corte de plano y "pop" cuando aparece una píldora.
// La escena puede añadir los suyos con sonidos() y elegir la música con musica().
{
  const eventos = [];
  job.planos.forEach((p, i) => {
    if (i > 0) eventos.push({ t: p.inicio, tipo: 'whoosh', vol: 0.3 });
    if (p.etiqueta) eventos.push({ t: p.inicio + 0.2, tipo: 'pop', vol: 0.55 });
  });
  if (escenaViva.sonidos) eventos.push(...escenaViva.sonidos());
  window.SONIDOS = eventos;
  window.MUSICA = escenaViva.musica ? escenaViva.musica() : [];
}

await document.fonts.ready;
window.ponerTiempo(0);
window.LISTO = true;

// Vista previa en el navegador: ?play=1 reproduce en tiempo real
if (params.get('play')) {
  const t0 = performance.now();
  (function bucle() { const t = ((performance.now() - t0) / 1000) % job.duracion; window.ponerTiempo(t); requestAnimationFrame(bucle); })();
}
