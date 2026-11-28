// Catálogo de piezas reutilizables para escenas: amenazas (animales, objetos, vehículos),
// cosas que el personaje tiene en la mano y lugares. Todo con formas simples estilo muñeco.
//
// Las amenazas miran hacia +X y comparten la misma "interfaz" para que una escena genérica
// las pueda animar sin saber qué son:
//   { nombre, clase: 'animal'|'objeto'|'vehiculo', come, L, H, W,
//     grupo, pivote (gira para sentarse; está en la cola), cuerpo, panza (para aplastar/rebotar),
//     patas[], ruedas[], cabeza, hocico, ojos[], orejas[], boca (Object3D), ancla (Object3D arriba) }
import * as THREE from 'three';
import { malla, caja, mat, texturaTexto, arbol } from './kit.js';

// ---------------------------------------------------------------- utilidades
function rng(semilla) { let s = semilla >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

function texturaManchas(fondo, mancha, semilla = 7) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'); g.fillStyle = fondo; g.fillRect(0, 0, 256, 256);
  const r = rng(semilla); g.fillStyle = mancha;
  for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(r() * 256, r() * 256, 18 + r() * 30, 14 + r() * 22, r() * 3, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function texturaVentanas(fondo, ventana, luz, filas = 6, cols = 4, semilla = 3) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 512;
  const g = c.getContext('2d'); g.fillStyle = fondo; g.fillRect(0, 0, 256, 512);
  const r = rng(semilla);
  for (let f = 0; f < filas; f++) for (let k = 0; k < cols; k++) {
    g.fillStyle = r() < 0.3 ? luz : ventana;
    g.fillRect(20 + k * (216 / cols), 24 + f * (480 / filas), 216 / cols - 18, 480 / filas - 26);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function ojo(padre, x, y, z, r = 0.15) {
  const o = new THREE.Group(); o.position.set(x, y, z); padre.add(o);
  malla(new THREE.SphereGeometry(r, 16, 12), 0xffffff, 0, 0, 0, o, { r: 0.3 });
  malla(new THREE.SphereGeometry(r * 0.5, 12, 10), 0x15151c, r * 0.8, 0.01, 0, o);
  return o;
}

function base(nombre, clase, padre) {
  const grupo = new THREE.Group(); padre.add(grupo);
  const pivote = new THREE.Group(); grupo.add(pivote);
  const cuerpo = new THREE.Group(); pivote.add(cuerpo);
  return { nombre, clase, come: clase === 'animal', grupo, pivote, cuerpo, patas: [], ruedas: [], ojos: [], orejas: [],
    cabeza: null, hocico: null, panza: null, boca: new THREE.Object3D(), ancla: new THREE.Object3D() };
}

// ---------------------------------------------------------------- cuadrúpedos
function cuadrupedo(padre, nombre, c) {
  const a = base(nombre, 'animal', padre);
  const [sx, sy, sz] = c.cuerpo;
  const centro = c.altoPata + sy * 0.5;
  a.pivote.position.set(-sx, 0, 0); a.cuerpo.position.set(sx, 0, 0);
  const matCuerpo = c.textura ? new THREE.MeshStandardMaterial({ map: c.textura, roughness: 0.6 }) : mat(c.color, { r: 0.45 });
  a.panza = malla(new THREE.SphereGeometry(1, 32, 24), matCuerpo, 0, centro, 0, a.cuerpo);
  a.panza.scale.set(sx, sy, sz); a.panza.userData.escala = [sx, sy, sz];
  a.patas = [[0.55, 1], [0.55, -1], [-0.55, 1], [-0.55, -1]].map(([fx, fz]) => {
    const p = new THREE.Group(); p.position.set(sx * fx, c.altoPata, sz * 0.55 * fz); a.cuerpo.add(p);
    malla(new THREE.CylinderGeometry(c.radioPata, c.radioPata * 1.06, c.altoPata, 16), c.colorPata ?? c.color, 0, -c.altoPata / 2, 0, p, { r: 0.45 });
    if (c.pezuna) malla(new THREE.CylinderGeometry(c.radioPata * 1.08, c.radioPata * 1.1, 0.12, 16), c.pezuna, 0, -c.altoPata + 0.06, 0, p);
    return p;
  });
  const cab = new THREE.Group(); cab.position.set(sx * 0.95, centro + sy * 0.42, 0); a.cuerpo.add(cab); a.cabeza = cab;
  const cr = c.cabezaR;
  const craneo = malla(new THREE.SphereGeometry(cr, 28, 20), c.colorCabeza ?? c.color, cr * 0.15, 0.05, 0, cab, { r: 0.45 });
  craneo.scale.set(1, 0.88, 0.95);
  a.hocico = malla(new THREE.SphereGeometry(cr * 0.88, 28, 20), c.colorHocico, cr, -cr * 0.4, 0, cab, { r: 0.5 });
  a.hocico.scale.set(...(c.hocicoEsc ?? [0.95, 0.72, 1.05])); a.hocico.userData.escala = a.hocico.scale.toArray();
  [-1, 1].forEach(s => malla(new THREE.SphereGeometry(cr * 0.1, 10, 8), 0x3a2a35, cr * 1.6, -cr * 0.1, s * cr * 0.32, cab));
  a.ojos = [-1, 1].map(s => ojo(cab, cr * 0.4, cr * 0.65, s * cr * 0.45, cr * 0.24));
  a.orejas = [-1, 1].map(s => malla(new THREE.SphereGeometry(cr * 0.2, 12, 10), c.colorOreja ?? c.colorHocico, -cr * 0.3, cr * 0.8, s * cr * 0.6, cab));
  malla(new THREE.SphereGeometry(0.08, 10, 8), c.color, -sx, centro + sy * 0.1, 0, a.cuerpo); // cola
  a.boca.position.set(cr * 1.7, -cr * 0.5, 0); cab.add(a.boca);
  a.ancla.position.set(0, centro + sy + 0.35, 0); a.cuerpo.add(a.ancla);
  a.L = sx * 2 + cr * 2; a.H = centro + sy + cr * 0.6; a.W = sz * 2;
  if (c.extras) c.extras(a, cab, cr);
  return a;
}

const ANIMALES = {
  hipopotamo: p => cuadrupedo(p, 'hipopotamo', {
    color: 0x8d84a8, colorHocico: 0xc9a3b4, cuerpo: [1.65, 0.95, 1.0], altoPata: 0.88, radioPata: 0.3, cabezaR: 0.62,
  }),
  elefante: p => cuadrupedo(p, 'elefante', {
    color: 0x9c9cab, colorHocico: 0x9c9cab, colorOreja: 0x8a8a99, cuerpo: [1.9, 1.25, 1.15], altoPata: 1.35, radioPata: 0.38,
    cabezaR: 0.85, hocicoEsc: [0.6, 0.6, 0.65], pezuna: 0xd9d4c6,
    extras(a, cab, cr) {
      // trompa: cadena de cilindros que baja y se curva
      let padre = cab, y = -cr * 0.5;
      const trompa = [];
      for (let i = 0; i < 5; i++) {
        const seg = new THREE.Group(); seg.position.set(i === 0 ? cr * 1.15 : 0, i === 0 ? y : -0.32, 0); padre.add(seg);
        malla(new THREE.CylinderGeometry(0.17 - i * 0.022, 0.19 - i * 0.022, 0.36, 12), 0x9c9cab, 0, -0.16, 0, seg);
        seg.rotation.z = 0.12; trompa.push(seg); padre = seg;
      }
      a.trompa = trompa;
      a.boca.position.set(cr * 1.1, -cr * 0.75, 0);
      // orejas grandes
      a.orejas.forEach((o, i) => { o.scale.set(1.2, 3.6, 3.2); o.position.set(-cr * 0.25, cr * 0.1, (i ? 1 : -1) * cr * 0.95); });
      [-1, 1].forEach(s => { const c = malla(new THREE.ConeGeometry(0.07, 0.55, 10), 0xfffbea, cr * 1.0, -cr * 0.7, s * cr * 0.4, cab); c.rotation.z = -2.2; });
    },
  }),
  vaca: p => cuadrupedo(p, 'vaca', {
    color: 0xf5f3ee, textura: texturaManchas('#f5f3ee', '#1d1d22', 11), colorCabeza: 0xf5f3ee, colorHocico: 0xf2a7b4,
    colorPata: 0xf5f3ee, colorOreja: 0xf5f3ee, pezuna: 0x2a2a2a,
    cuerpo: [1.35, 0.78, 0.72], altoPata: 1.05, radioPata: 0.14, cabezaR: 0.45, hocicoEsc: [0.8, 0.62, 0.95],
    extras(a, cab, cr) {
      [-1, 1].forEach(s => { const h = malla(new THREE.ConeGeometry(0.06, 0.3, 10), 0xf3e6c4, -cr * 0.1, cr * 1.0, s * cr * 0.5, cab); h.rotation.x = s * 0.5; });
      a.orejas.forEach(o => o.scale.set(1.4, 0.6, 1.8));
      malla(new THREE.SphereGeometry(0.22, 14, 10), 0xf2a7b4, -0.3, 1.05, 0, a.cuerpo).scale.set(1, 0.7, 1); // ubre
    },
  }),
  ballena: p => {
    const a = base('ballena', 'animal', p);
    a.pivote.position.set(-3.2, 0, 0); a.cuerpo.position.set(3.2, 0, 0);
    a.panza = malla(new THREE.SphereGeometry(1, 36, 24), 0x3d6fa8, 0, 1.3, 0, a.cuerpo, { r: 0.35 });
    a.panza.scale.set(3.4, 1.3, 1.45); a.panza.userData.escala = [3.4, 1.3, 1.45];
    const vientre = malla(new THREE.SphereGeometry(1, 30, 20), 0xdfe8f2, 0.4, 0.95, 0, a.cuerpo, { r: 0.4 }); vientre.scale.set(3.0, 0.9, 1.25);
    const cola = new THREE.Group(); cola.position.set(-3.5, 1.5, 0); a.cuerpo.add(cola);
    [-1, 1].forEach(s => { const f = malla(new THREE.SphereGeometry(0.8, 16, 10), 0x3d6fa8, -0.4, 0.2, s * 0.6, cola); f.scale.set(0.7, 0.15, 1.1); });
    a.cabeza = new THREE.Group(); a.cabeza.position.set(2.2, 1.6, 0); a.cuerpo.add(a.cabeza);
    a.ojos = [-1, 1].map(s => ojo(a.cabeza, 0.3, 0.1, s * 1.15, 0.17));
    a.hocico = malla(new THREE.SphereGeometry(0.5, 16, 10), 0x2f5c92, 0.9, -0.45, 0, a.cabeza); a.hocico.scale.set(1.0, 0.35, 1.6);
    a.hocico.userData.escala = a.hocico.scale.toArray();
    a.boca.position.set(1.2, -0.4, 0); a.cabeza.add(a.boca);
    a.ancla.position.set(0, 3.0, 0); a.cuerpo.add(a.ancla);
    a.L = 7.4; a.H = 2.7; a.W = 2.9;
    return a;
  },
};

// ---------------------------------------------------------------- objetos que caen
const OBJETOS = {
  piano: p => {
    const a = base('piano', 'objeto', p);
    a.pivote.position.set(-1.1, 0, 0); a.cuerpo.position.set(1.1, 0, 0);
    a.panza = caja(2.2, 1.35, 0.8, mat(0x141418, { r: 0.25, m: 0.2 }), 0, 0.95, 0, a.cuerpo); a.panza.userData.escala = [1, 1, 1];
    const c = document.createElement('canvas'); c.width = 512; c.height = 64; const g = c.getContext('2d');
    g.fillStyle = '#fafafa'; g.fillRect(0, 0, 512, 64); g.fillStyle = '#111';
    for (let i = 0; i < 36; i++) { g.fillRect(i * 14.2, 0, 1.5, 64); if ([1, 2, 4, 5, 6].includes(i % 7)) g.fillRect(i * 14.2 - 4, 0, 8, 38); }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const teclas = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.08, 0.32), [mat(0xfafafa), mat(0xfafafa), new THREE.MeshStandardMaterial({ map: tex }), mat(0xfafafa), mat(0xfafafa), mat(0xfafafa)]);
    teclas.position.set(0, 0.8, 0.52); teclas.castShadow = true; a.cuerpo.add(teclas);
    [-0.95, 0.95].forEach(x => caja(0.12, 0.55, 0.12, 0x141418, x, 0.27, 0.5, a.cuerpo));
    a.ancla.position.set(0, 2.0, 0); a.cuerpo.add(a.ancla);
    a.L = 2.2; a.H = 1.65; a.W = 0.9;
    return a;
  },
  yunque: p => {
    const a = base('yunque', 'objeto', p);
    a.pivote.position.set(-0.9, 0, 0); a.cuerpo.position.set(0.9, 0, 0);
    const M = mat(0x3b3f47, { r: 0.35, m: 0.7 });
    a.panza = caja(1.3, 0.35, 0.9, M, 0, 0.18, 0, a.cuerpo); a.panza.userData.escala = [1, 1, 1];
    caja(0.6, 0.45, 0.6, M, 0, 0.55, 0, a.cuerpo);
    caja(1.6, 0.35, 0.75, M, -0.1, 0.92, 0, a.cuerpo);
    const cuerno = malla(new THREE.ConeGeometry(0.3, 0.9, 16), M, 1.1, 0.95, 0, a.cuerpo); cuerno.rotation.z = -Math.PI / 2;
    a.ancla.position.set(0, 1.4, 0); a.cuerpo.add(a.ancla);
    a.L = 2.2; a.H = 1.1; a.W = 0.9;
    return a;
  },
};

// ---------------------------------------------------------------- vehículos (atropellan)
function vehiculo(padre, nombre, c) {
  const a = base(nombre, 'vehiculo', padre);
  a.pivote.position.set(-c.L / 2, 0, 0); a.cuerpo.position.set(c.L / 2, 0, 0);
  const pintura = mat(c.color, { r: 0.3, m: 0.3 });
  a.panza = caja(c.L, c.alto, c.W, pintura, 0, c.rueda + c.alto / 2, 0, a.cuerpo); a.panza.userData.escala = [1, 1, 1];
  if (c.cabina) {
    const vidrio = mat(0x1d2a3a, { r: 0.1, m: 0.6 });
    caja(c.cabina[0], c.cabina[1], c.W * 0.9, pintura, c.cabina[2], c.rueda + c.alto + c.cabina[1] / 2, 0, a.cuerpo);
    caja(c.cabina[0] * 0.9, c.cabina[1] * 0.7, c.W * 0.92, vidrio, c.cabina[2], c.rueda + c.alto + c.cabina[1] * 0.5, 0, a.cuerpo);
  }
  if (c.ventanas) {
    const tex = texturaVentanas(c.colorCss, '#1d2a3a', '#1d2a3a', 1, 6);
    tex.rotation = 0;
    [-1, 1].forEach(s => {
      const v = new THREE.Mesh(new THREE.PlaneGeometry(c.L * 0.8, c.alto * 0.35), new THREE.MeshStandardMaterial({ color: 0x1d2a3a, roughness: 0.1 }));
      v.position.set(-c.L * 0.05, c.rueda + c.alto * 0.72, s * (c.W / 2 + 0.01)); v.rotation.y = s > 0 ? 0 : Math.PI; a.cuerpo.add(v);
    });
    caja(0.05, c.alto * 0.45, c.W * 0.85, mat(0x1d2a3a, { r: 0.1 }), c.L / 2 + 0.01, c.rueda + c.alto * 0.7, 0, a.cuerpo);
  }
  [-1, 1].forEach(s => malla(new THREE.SphereGeometry(0.13, 12, 10), mat(0xfff3b0, { e: 0xfff3b0, ei: 1.5 }), c.L / 2, c.rueda + c.alto * 0.35, s * c.W * 0.33, a.cuerpo));
  [[0.32, 1], [0.32, -1], [-0.32, 1], [-0.32, -1]].forEach(([fx, s]) => {
    const r = new THREE.Group(); r.position.set(c.L * fx, c.rueda, s * (c.W / 2)); a.cuerpo.add(r);
    const llanta = malla(new THREE.CylinderGeometry(c.rueda, c.rueda, 0.3, 20), 0x1a1a1e, 0, 0, 0, r, { r: 0.9 }); llanta.rotation.x = Math.PI / 2;
    const rin = malla(new THREE.CylinderGeometry(c.rueda * 0.5, c.rueda * 0.5, 0.32, 6), 0xc9c9d1, 0, 0, 0, r, { m: 0.6, r: 0.3 }); rin.rotation.x = Math.PI / 2;
    a.ruedas.push(r);
  });
  if (c.letrero) {
    const l = new THREE.Mesh(new THREE.PlaneGeometry(c.L * 0.45, c.alto * 0.22), new THREE.MeshBasicMaterial({ map: texturaTexto(c.letrero, { fondo: '#111', color: '#ffd23f', tam: 150 }) }));
    l.position.set(0, c.rueda + c.alto * 0.25, c.W / 2 + 0.02); a.cuerpo.add(l);
  }
  a.ancla.position.set(0, c.rueda + c.alto + (c.cabina ? c.cabina[1] : 0) + 0.3, 0); a.cuerpo.add(a.ancla);
  a.L = c.L; a.H = c.rueda + c.alto + (c.cabina ? c.cabina[1] : 0); a.W = c.W; a.radioRueda = c.rueda;
  return a;
}

const VEHICULOS = {
  carro: p => vehiculo(p, 'carro', { L: 4.0, W: 1.9, alto: 0.75, rueda: 0.4, color: 0xd8342c, cabina: [2.0, 0.75, -0.3] }),
  bus: p => vehiculo(p, 'bus', { L: 9.0, W: 2.5, alto: 2.4, rueda: 0.55, color: 0xf2b81d, colorCss: '#f2b81d', ventanas: true, letrero: 'ESCOLAR' }),
};

export const AMENAZAS = { ...ANIMALES, ...OBJETOS, ...VEHICULOS };
/** Qué impactos puede hacer cada amenaza */
export const IMPACTOS_VALIDOS = {
  hipopotamo: ['sienta', 'cae'], elefante: ['sienta', 'cae'], vaca: ['sienta', 'cae'], ballena: ['cae'],
  piano: ['cae'], yunque: ['cae'], carro: ['atropella'], bus: ['atropella'],
};
export function crearAmenaza(padre, nombre) {
  const f = AMENAZAS[nombre];
  if (!f) throw new Error(`Amenaza desconocida: ${nombre}. Opciones: ${Object.keys(AMENAZAS).join(', ')}`);
  return f(padre);
}

// ---------------------------------------------------------------- cosas en la mano
// Todas se modelan "acostadas" (como quedan en el suelo). `enMano` dice cómo girarlas en la mano.
// `mordida` = versión con un mordisco (para el remate).
function disco(g, radio, capas, ini, corte) {
  capas.forEach(([color, alto, y, extra]) => malla(new THREE.CylinderGeometry(radio + (extra || 0), radio + (extra || 0), alto, 28, 1, false, ini, corte), color, 0, y, 0, g, { r: 0.7 }));
}
const COSAS = {
  arepa: (g, m) => { disco(g, 0.16, [[0xe8bd6a, 0.035, 0.026], [0xfff0a8, 0.02, 0, 0.01], [0xe2b35e, 0.035, -0.026]], m ? 0.6 : 0, m ? Math.PI * 1.65 : Math.PI * 2); return { enMano: [Math.PI / 2, 0, 0] }; },
  empanada: (g, m) => { disco(g, 0.17, [[0xe0a24a, 0.06, 0]], 0, m ? Math.PI * 0.75 : Math.PI); return { enMano: [Math.PI / 2, 0, 0] }; },
  pizza: (g, m) => {
    disco(g, 0.3, [[0xf4c542, 0.03, 0], [0xc98a3c, 0.05, 0, -0.27]], -0.35, m ? 0.45 : 0.7);
    [[0.12, 0.02], [0.2, -0.03]].forEach(([r, a]) => malla(new THREE.CylinderGeometry(0.03, 0.03, 0.035, 12), 0xb8322a, Math.cos(a) * r, 0.005, Math.sin(a) * r, g));
    return { enMano: [Math.PI / 2, 0, Math.PI / 2] };
  },
  helado: (g, m) => {
    const c = malla(new THREE.ConeGeometry(0.07, 0.22, 16), 0xd9a066, 0, 0, 0, g); c.rotation.z = Math.PI / 2; c.position.x = -0.06;
    malla(new THREE.SphereGeometry(m ? 0.06 : 0.09, 16, 12), 0xf7a8c4, 0.07, 0, 0, g);
    return { enMano: [0, 0, Math.PI / 2] };
  },
  celular: (g) => {
    caja(0.1, 0.012, 0.19, 0x111114, 0, 0, 0, g);
    malla(new THREE.PlaneGeometry(0.088, 0.17), mat(0x4aa8ff, { e: 0x2a6fd6, ei: 1.2 }), 0, 0.007, 0, g).rotation.x = -Math.PI / 2;
    return { enMano: [Math.PI / 2, 0, 0] };
  },
  cafe: (g) => {
    const t = malla(new THREE.CylinderGeometry(0.075, 0.068, 0.17, 20), 0xffffff, 0, 0, 0, g); t.rotation.z = Math.PI / 2;
    malla(new THREE.TorusGeometry(0.045, 0.014, 8, 16), 0xffffff, 0, 0, 0.085, g);
    return { enMano: [0, 0, Math.PI / 2] };
  },
  perro_caliente: (g, m) => {
    const largo = m ? 0.16 : 0.26;
    const pan = malla(new THREE.CapsuleGeometry(0.06, largo, 6, 12), 0xe6b06a, 0, 0, 0, g); pan.rotation.z = Math.PI / 2; pan.scale.set(1, 1, 1.3);
    const sal = malla(new THREE.CapsuleGeometry(0.035, largo + 0.06, 6, 12), 0xa8402e, 0, 0.05, 0, g); sal.rotation.z = Math.PI / 2;
    return { enMano: [Math.PI / 2, 0, 0] };
  },
};
export const OBJETOS_MANO = Object.keys(COSAS);
export function crearCosa(padre, nombre, mordida = false) {
  const g = new THREE.Group(); padre.add(g);
  const f = COSAS[nombre];
  if (!f) throw new Error(`Objeto desconocido: ${nombre}. Opciones: ${OBJETOS_MANO.join(', ')}`);
  const info = f(g, mordida);
  g.userData.enMano = info.enMano;
  return g;
}

// ---------------------------------------------------------------- lugares
// Zona libre para la acción: x en [-14, 9], z en [-2.6, 3]. El personaje está en el origen mirando a +Z.
function cartel(escena, texto, x, z, rotY, fondo = '#2f6b3f', letra = '#ffe9a8', poste = 0x6b4428) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY; escena.add(g);
  [-1.15, 1.15].forEach(px => caja(0.14, 2.4, 0.14, poste, px, 1.2, 0, g));
  const tm = texturaTexto(texto, { fondo, color: letra, tam: texto.length > 10 ? 100 : 130 });
  const tabla = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.8, 0.1), [mat(fondo), mat(fondo), mat(fondo), mat(fondo), new THREE.MeshStandardMaterial({ map: tm, roughness: 0.7 }), mat(fondo)]);
  tabla.position.set(0, 2.2, 0); tabla.castShadow = true; g.add(tabla);
  return g;
}

function suelo(escena, color, ancho = 90) {
  const p = malla(new THREE.PlaneGeometry(ancho, ancho), color, 0, 0, 0, escena, { r: 0.95 }); p.rotation.x = -Math.PI / 2; return p;
}
function plano(escena, w, h, color, x, z, y = 0.01, o = {}) {
  const p = malla(new THREE.PlaneGeometry(w, h), color, x, y, z, escena, { r: 0.95, ...o }); p.rotation.x = -Math.PI / 2; return p;
}
function palmera(escena, x, z, e = 1) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(e); escena.add(g);
  for (let i = 0; i < 7; i++) malla(new THREE.CylinderGeometry(0.15, 0.18, 0.55, 10), 0x9a6b3f, i * 0.06, 0.28 + i * 0.52, 0, g);
  for (let i = 0; i < 6; i++) {
    const h = malla(new THREE.SphereGeometry(0.9, 12, 8), 0x3f9a46, 0.42, 3.7, 0, g); h.scale.set(1.3, 0.12, 0.4);
    h.geometry.translate(0.9, 0, 0); h.position.set(0.42, 3.7, 0); h.rotation.set(0, (i / 6) * Math.PI * 2, -0.35);
  }
  return g;
}

export const LUGARES = {
  zoologico(escena, kit, texto = 'ZOOLÓGICO') {
    kit.luzDia(escena, { cielo: 0x9fd3ff });
    suelo(escena, 0x7cc35a);
    plano(escena, 40, 3.2, 0xe6d3a3, 0, 0.3);
    [-1.3, 1.9].forEach(z => caja(40, 0.12, 0.18, 0xcdbb8c, 0, 0.06, z, escena));
    for (let x = -16; x <= 16; x += 1.3) caja(0.14, 1.3, 0.14, 0x8a5a36, x, 0.65, -3.4, escena);
    [0.5, 1.05].forEach(y => caja(32, 0.1, 0.08, 0x9b6a42, 0, y, -3.4, escena));
    plano(escena, 8, 8, 0x4aa3d8, -8, -7, 0.02, { r: 0.15, m: 0.1 });
    [[-12, -6, 1.3], [-3, -7, 1.5], [3, -6, 1.2], [8, -7, 1.6], [12, -5, 1.1], [-7, -11, 1.8], [5, -12, 1.7], [-16, 4, 1.4], [12, 6, 1.3]]
      .forEach(([x, z, e]) => arbol(escena, x, z, e));
    [[-2, -2.6], [1.5, -2.7], [6, -2.5], [-5.5, -2.6]].forEach(([x, z]) => malla(new THREE.IcosahedronGeometry(0.55, 1), 0x4f9a43, x, 0.4, z, escena, { r: 0.9 }));
    cartel(escena, texto, 4.6, -2.6, -0.25);
    return { cartel: new THREE.Vector3(4.6, 2.2, -2.6), polvo: 0xe9dcc0 };
  },
  calle(escena, kit, texto = 'CALLE 72') {
    kit.luzDia(escena, { cielo: 0xa9d6ff });
    suelo(escena, 0x9aa0a8);
    plano(escena, 90, 7, 0x4c5058, 0, 0.3, 0.01, { r: 0.85 });
    for (let x = -40; x < 40; x += 3) plano(escena, 1.6, 0.18, 0xf2f2f2, x, 3.0, 0.02);
    for (let z = -2.6; z <= 3.2; z += 0.75) plano(escena, 1.6, 0.45, 0xf5f5f5, 0, z, 0.02); // paso de cebra
    caja(90, 0.18, 2.5, 0xb9bcc2, 0, 0.09, -4.4, escena);
    const colores = [['#e9785d', 0xe9785d], ['#7fa6d9', 0x7fa6d9], ['#f2cf73', 0xf2cf73], ['#9ccf8f', 0x9ccf8f], ['#d58fc4', 0xd58fc4]];
    for (let i = 0, x = -26; x < 26; i++) {
      const w = 4 + (i % 3) * 1.5, h = 6 + ((i * 7) % 5) * 2;
      const [css] = colores[i % colores.length];
      const tex = texturaVentanas(css, '#2c3a4e', '#ffe7a3', Math.round(h / 1.6), 4, i + 2);
      const ed = new THREE.Mesh(new THREE.BoxGeometry(w, h, 4), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }));
      ed.position.set(x + w / 2, h / 2, -8); ed.castShadow = ed.receiveShadow = true; escena.add(ed);
      x += w + 0.4;
    }
    for (let x = -18; x <= 18; x += 7) {
      caja(0.12, 4, 0.12, 0x3a3d44, x, 2, -3.4, escena);
      caja(1.1, 0.12, 0.12, 0x3a3d44, x + 0.5, 4, -3.4, escena);
      malla(new THREE.SphereGeometry(0.16, 12, 10), kit.mat(0xfff1c0, { e: 0xfff1c0, ei: 0.8 }), x + 1, 3.85, -3.4, escena);
    }
    const sem = new THREE.Group(); sem.position.set(3.4, 0, -3.3); escena.add(sem);
    caja(0.14, 3.2, 0.14, 0x2a2c30, 0, 1.6, 0, sem); caja(0.45, 1.2, 0.35, 0x2a2c30, 0, 3.6, 0, sem);
    [[0xff4b3e, 4.0], [0xffc93c, 3.6], [0x5bd16b, 3.2]].forEach(([c, y], i) => malla(new THREE.SphereGeometry(0.12, 12, 10), kit.mat(c, { e: c, ei: i === 0 ? 2 : 0.15 }), 0, y, 0.19, sem));
    cartel(escena, texto, 5.6, -3.2, -0.2, '#1f6b3a', '#ffffff', 0x8a8f98);
    return { cartel: new THREE.Vector3(5.6, 2.2, -3.2), polvo: 0xcfcfd4 };
  },
  playa(escena, kit, texto = 'PLAYA') {
    kit.luzDia(escena, { cielo: 0x8fd0ff, nieblaDesde: 30, nieblaHasta: 90 });
    suelo(escena, 0xf1d9a2);
    plano(escena, 200, 80, 0x2f9fd6, 0, -46, 0.03, { r: 0.12, m: 0.2 });
    plano(escena, 200, 0.6, 0xf7f7f2, 0, -6.2, 0.04);
    [[-11, -3, 1.1], [7, -4, 1.3], [-6, -5, 0.9], [12, 2, 1.2]].forEach(([x, z, e]) => palmera(escena, x, z, e));
    const sombrilla = new THREE.Group(); sombrilla.position.set(4.2, 0, -2.2); escena.add(sombrilla);
    caja(0.08, 2.4, 0.08, 0xffffff, 0, 1.2, 0, sombrilla);
    const tela = malla(new THREE.ConeGeometry(1.4, 0.6, 12, 1, true), 0xe8433a, 0, 2.5, 0, sombrilla); tela.material.side = THREE.DoubleSide;
    caja(1.8, 0.05, 0.8, 0x3da9e0, 5.8, 0.03, -1.6, escena); // toalla
    cartel(escena, texto, -4.2, -3.0, 0.25, '#2a7fb8', '#ffffff', 0xb07a45);
    return { cartel: new THREE.Vector3(-4.2, 2.2, -3.0), polvo: 0xf3e2b5 };
  },
  sala(escena, kit, texto = 'HOGAR') {
    kit.luzDia(escena, { cielo: 0xf3e4cc, nieblaDesde: 40, nieblaHasta: 90 });
    suelo(escena, 0xb9875a);
    for (let x = -30; x < 30; x += 0.9) plano(escena, 0.02, 40, 0x9c6f47, x, 0, 0.011);
    caja(40, 6, 0.3, 0xf0dfc2, -2, 3, -4.2, escena);
    caja(0.3, 6, 14, 0xe8d3b0, -16, 3, 2, escena);
    const ventana = caja(3, 2, 0.1, kit.mat(0xbfe4ff, { e: 0x9fd3ff, ei: 0.5 }), -6, 3.2, -4.0, escena); ventana.castShadow = false;
    caja(3.3, 0.15, 0.25, 0xffffff, -6, 2.15, -3.95, escena);
    const sofa = new THREE.Group(); sofa.position.set(4.5, 0, -3.1); escena.add(sofa);
    caja(3.4, 0.6, 1.2, 0x5b7bd6, 0, 0.5, 0, sofa); caja(3.4, 1.0, 0.35, 0x4f6dc2, 0, 1.1, -0.45, sofa);
    [-1.7, 1.7].forEach(x => caja(0.3, 0.8, 1.2, 0x4f6dc2, x, 0.6, 0, sofa));
    const tv = new THREE.Group(); tv.position.set(-3, 0, -3.6); escena.add(tv);
    caja(2.2, 0.7, 0.6, 0x6b4a33, 0, 0.35, 0, tv); caja(2.3, 1.35, 0.1, 0x111114, 0, 1.5, 0, tv);
    const pantalla = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.18), kit.mat(0x3a7bd5, { e: 0x2a5fb0, ei: 0.9 })); pantalla.position.set(0, 1.5, 0.06); tv.add(pantalla);
    const alfombra = malla(new THREE.CircleGeometry(2.6, 40), 0xc0504d, 0, 0.015, 0.4, escena, { r: 1 }); alfombra.rotation.x = -Math.PI / 2;
    const lampara = new THREE.Group(); lampara.position.set(7.2, 0, -3.2); escena.add(lampara);
    caja(0.08, 2.4, 0.08, 0x2a2a2a, 0, 1.2, 0, lampara);
    malla(new THREE.ConeGeometry(0.45, 0.5, 20, 1, true), kit.mat(0xfff0c8, { e: 0xffd68a, ei: 0.5 }), 0, 2.6, 0, lampara);
    const cuadro = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.0, 0.08), [mat(0x6b4a33), mat(0x6b4a33), mat(0x6b4a33), mat(0x6b4a33),
      new THREE.MeshStandardMaterial({ map: texturaTexto(texto, { fondo: '#f7f1e3', color: '#6b4a33', tam: 120 }) }), mat(0x6b4a33)]);
    cuadro.position.set(3.5, 3.6, -4.0); escena.add(cuadro);
    return { cartel: new THREE.Vector3(3.5, 3.4, -4.0), polvo: 0xe8d9c0 };
  },
};
export function crearLugar(escena, kit, nombre, texto) {
  const f = LUGARES[nombre];
  if (!f) throw new Error(`Lugar desconocido: ${nombre}. Opciones: ${Object.keys(LUGARES).join(', ')}`);
  return f(escena, kit, texto || undefined);
}
