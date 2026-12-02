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

// ---------- retención: gancho, cortes automáticos, zoom en palabras clave, bucle ----------
// job.gancho      segundos del clímax que se muestran al inicio (0 = sin gancho)
// job.corte_max   un plano más largo que esto se parte en sub-planos con otro ángulo
// job.zoom_clave  empujón de cámara cuando la voz dice una *palabra clave*
// job.bucle       el final se funde con el primer cuadro para que el video "enganche" al repetirse
const DESFASE = job.gancho || 0;
const DUR_HISTORIA = job.duracion;
const DUR_VIDEO = DUR_HISTORIA + DESFASE;
const CORTE_MAX = job.corte_max ?? 1.6;
const SIN_CORTES = new Set(escenaViva.sinCortes || []);
const CLIMAX = escenaViva.gancho ? escenaViva.gancho() : DUR_HISTORIA * 0.6;
const inicioClaves = job.palabras.filter((p, i) => p.clave && !(i > 0 && job.palabras[i - 1].clave)).map(p => p.inicio);

// la cámara recuerda a qué mira, para poder variar el ángulo sin que la escena lo sepa
const objetivo = new THREE.Vector3();
ctx.objetivo = objetivo; // la escena puede leerlo (p. ej. para enfocar el desenfoque de fondo)
const lookAtOriginal = camara.lookAt.bind(camara);
camara.lookAt = (x, y, z) => { if (x.isVector3) objetivo.copy(x); else objetivo.set(x, y, z); lookAtOriginal(objetivo); };
const EJE_Y = new THREE.Vector3(0, 1, 0);

function variarCamara(k, semilla) {
  if (k === 0) return;
  const dir = camara.position.clone().sub(objetivo);
  const tipo = (k + semilla) % 3;
  if (tipo === 1) { dir.multiplyScalar(0.76); camara.fov *= 0.94; }                       // acercamiento
  else if (tipo === 2) { dir.applyAxisAngle(EJE_Y, (k % 2 ? 1 : -1) * 0.28); dir.multiplyScalar(0.9); } // otro lado
  else { dir.multiplyScalar(0.88); dir.y *= 0.5; }                                       // ángulo bajo
  camara.position.copy(objetivo).add(dir);
  camara.position.y = Math.max(0.3, camara.position.y);
  lookAtOriginal(objetivo);
}

function empujonClave(t) {
  let e = 0;
  for (const s of inicioClaves) {
    const d = t - s + 0.03;
    if (d >= 0 && d < 0.6) e = Math.max(e, d < 0.07 ? d / 0.07 : Math.exp(-(d - 0.07) * 6));
  }
  return e;
}

// ---------- reloj ----------
const barra = document.getElementById('progreso');
const destello = document.getElementById('destello');
const imgBucle = document.getElementById('bucle');
window.ponerTiempo = function (tv) {
  const enGancho = tv < DESFASE;
  const t = enGancho ? CLIMAX + tv : tv - DESFASE;   // tiempo de la historia
  let plano = job.planos[0], idx = 0;
  job.planos.forEach((p, i) => { if (t >= p.inicio) { plano = p; idx = i; } });
  escenaViva.actualizar(t);
  const fn = escenaViva.planos[plano.plano];
  const local = t - plano.inicio, dur = plano.fin - plano.inicio;
  if (fn) fn(local, dur, t);
  const fov0 = camara.fov;
  // cortes automáticos dentro de planos largos
  if (!enGancho && CORTE_MAX > 0 && dur > CORTE_MAX * 1.15 && !SIN_CORTES.has(plano.plano)) {
    const n = Math.round(dur / CORTE_MAX);
    variarCamara(Math.min(n - 1, Math.floor(local / (dur / n))), idx);
  }
  // empujón en palabras clave
  if (!enGancho && job.zoom_clave !== false) {
    const e = empujonClave(t);
    camara.fov *= 1 - 0.13 * e;
    camara.position.y += Math.sin(t * 90) * 0.015 * e;
  }
  camara.updateProjectionMatrix();
  camara.updateMatrixWorld();
  subs.style.visibility = enGancho ? 'hidden' : 'visible';
  actualizarSubs(t);
  if (enGancho) capaPildoras.innerHTML = ''; else actualizarPildoras(t, plano);
  barra.style.width = `${(tv / DUR_VIDEO) * 100}%`;
  // destello blanco al pasar del gancho a la historia
  const dd = Math.abs(tv - DESFASE);
  destello.style.opacity = DESFASE > 0 && dd < 0.1 ? (1 - dd / 0.1) * 0.85 : 0;
  // fundido al primer cuadro al final (bucle)
  if (imgBucle.src) {
    const kb = kit.tramo(tv, DUR_VIDEO - 0.4, DUR_VIDEO - 1 / 30);
    imgBucle.style.opacity = kb;
    subs.style.opacity = 1 - kb;
  }
  // una escena puede renderizar con post-proceso (desenfoque, brillo…) definiendo renderizar()
  if (escenaViva.renderizar) escenaViva.renderizar(t, tv); else renderer.render(escena, camara);
  camara.fov = fov0; camara.updateProjectionMatrix();
};

// ---------- sonido: eventos para pipeline/audio.py (en tiempo de VIDEO) ----------
// Automáticos: "whoosh" en cada corte de plano y "pop" cuando aparece una píldora.
// La escena puede añadir los suyos con sonidos() y elegir la música con musica().
{
  const historia = [];
  job.planos.forEach((p, i) => {
    if (i > 0) historia.push({ t: p.inicio, tipo: 'whoosh', vol: 0.3 });
    if (p.etiqueta) historia.push({ t: p.inicio + 0.2, tipo: 'pop', vol: 0.55 });
  });
  if (escenaViva.sonidos) historia.push(...escenaViva.sonidos());
  const eventos = historia.map(e => ({ ...e, t: e.t + DESFASE }));
  if (DESFASE > 0) {
    historia.filter(e => e.t >= CLIMAX - 0.05 && e.t < CLIMAX + DESFASE && e.tipo !== 'whoosh')
      .forEach(e => eventos.push({ ...e, t: Math.max(0, e.t - CLIMAX) }));
    eventos.push({ t: DESFASE - 0.05, tipo: 'whoosh', vol: 0.5 });
  }
  window.SONIDOS = eventos;
  window.MUSICA = (escenaViva.musica ? escenaViva.musica() : []).map(m => ({
    ...m, desde: (m.desde ?? 0) + DESFASE, ...(m.hasta !== undefined ? { hasta: m.hasta + DESFASE } : {}),
  }));
  window.DESFASE = DESFASE;
}

await document.fonts.ready;
window.ponerTiempo(0);
if (job.bucle !== false) imgBucle.src = renderer.domElement.toDataURL('image/jpeg', 0.92);
window.LISTO = true;

// Vista previa en el navegador: ?play=1 reproduce en tiempo real
if (params.get('play')) {
  const t0 = performance.now();
  (function bucle() { const t = ((performance.now() - t0) / 1000) % DUR_VIDEO; window.ponerTiempo(t); requestAnimationFrame(bucle); })();
}
