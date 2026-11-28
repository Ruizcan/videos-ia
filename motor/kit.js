// Kit reutilizable: utilidades de animación, materiales, personaje, decorado e iluminación.
import * as THREE from 'three';

// ---------- animación ----------
export const lerp = (a, b, k) => a + (b - a) * k;
export const limitar = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const suave = k => { k = limitar(k); return k * k * (3 - 2 * k); };
/** 0→1 suave entre los segundos a y b */
export const tramo = (t, a, b) => suave((t - a) / (b - a));
/** rebote al final (para golpes cómicos) */
export const rebote = k => { k = limitar(k); return 1 - Math.pow(1 - k, 3) * Math.cos(k * Math.PI * 2.5); };

// ---------- materiales y formas ----------
export function mat(color, o = {}) {
  return new THREE.MeshStandardMaterial({
    color, roughness: o.r ?? 0.6, metalness: o.m ?? 0,
    emissive: o.e ?? 0x000000, emissiveIntensity: o.ei ?? 1,
    transparent: o.opacidad !== undefined, opacity: o.opacidad ?? 1,
  });
}
export function malla(geo, color, x = 0, y = 0, z = 0, padre, o = {}) {
  const m = new THREE.Mesh(geo, color.isMaterial ? color : mat(color, o));
  m.position.set(x, y, z);
  m.castShadow = o.sombra ?? true; m.receiveShadow = true;
  if (padre) padre.add(m);
  return m;
}
export const caja = (w, h, d, c, x, y, z, padre, o) => malla(new THREE.BoxGeometry(w, h, d), c, x, y, z, padre, o);

/** Textura con texto (carteles, pantallas) */
export function texturaTexto(texto, o = {}) {
  const c = document.createElement('canvas');
  c.width = o.ancho ?? 1024; c.height = o.alto ?? 256;
  const g = c.getContext('2d');
  g.fillStyle = o.fondo ?? '#1d3b2a'; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = o.color ?? '#ffffff';
  g.font = `800 ${o.tam ?? 130}px Montserrat, sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(texto, c.width / 2, c.height / 2 + 6);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return tex;
}

// ---------- iluminación ----------
export function luzDia(escena, o = {}) {
  escena.background = new THREE.Color(o.cielo ?? 0x9fd3ff);
  escena.fog = new THREE.Fog(o.cielo ?? 0x9fd3ff, o.nieblaDesde ?? 25, o.nieblaHasta ?? 70);
  escena.add(new THREE.HemisphereLight(0xdff1ff, 0x6b8f4e, 1.3));
  const sol = new THREE.DirectionalLight(0xfff1d6, 2.6);
  sol.position.set(8, 14, 6);
  sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048);
  Object.assign(sol.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 50 });
  sol.shadow.bias = -0.0004; sol.shadow.radius = 4;
  escena.add(sol);
  return sol;
}

export function luzNoche(escena, o = {}) {
  escena.background = new THREE.Color(o.cielo ?? 0x07070c);
  escena.fog = new THREE.Fog(o.cielo ?? 0x07070c, 9, 24);
  escena.add(new THREE.AmbientLight(0x3a4070, 0.9));
  const borde = new THREE.DirectionalLight(0x4a6dff, 1.4); borde.position.set(-4, 3, -5); escena.add(borde);
  const relleno = new THREE.DirectionalLight(0xffa860, 0.5); relleno.position.set(5, 3, 7); escena.add(relleno);
}

// ---------- decorado ----------
export function arbol(padre, x, z, esc = 1, colorHoja = 0x5fae4e) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(esc); padre.add(g);
  malla(new THREE.CylinderGeometry(0.16, 0.22, 1.6, 10), 0x7a5232, 0, 0.8, 0, g);
  [[0, 2.2, 0, 1.0], [0.55, 1.9, 0.2, 0.7], [-0.5, 2.0, -0.15, 0.75], [0.1, 2.75, 0.1, 0.7]]
    .forEach(([a, b, c, r]) => malla(new THREE.IcosahedronGeometry(r, 1), colorHoja, a, b, c, g, { r: 0.85 }));
  return g;
}

// ---------- personaje ----------
const PALETA_PERSONAJE = {
  buzo: 0xf07a45, pantalon: 0x3f5fc4, piel: 0xe9b48f, gorro: 0x24263d, zapato: 0xffffff, ojos: 0x15151c, boca: 0x7a3b2e,
};
/**
 * Muñeco estilo "LEGO/CGI simple". Devuelve { grupo, cabeza, mano, caminar(fase, amp), comer(k), anclaCabeza }.
 * Mira hacia +Z. Mide ~2.35 de alto.
 */
export function crearPersonaje(padre, paleta = {}) {
  const P = { ...PALETA_PERSONAJE, ...paleta };
  const grupo = new THREE.Group(); padre.add(grupo);
  const parte = (geo, c, x, y, z, p) => malla(geo, c, x, y, z, p || grupo);

  const cadera = 0.95;
  const piernaI = new THREE.Group(), piernaD = new THREE.Group();
  piernaI.position.set(-0.14, cadera, 0); piernaD.position.set(0.14, cadera, 0); grupo.add(piernaI, piernaD);
  [piernaI, piernaD].forEach(g => {
    parte(new THREE.CapsuleGeometry(0.11, 0.62, 6, 12), P.pantalon, 0, -0.42, 0, g);
    parte(new THREE.BoxGeometry(0.22, 0.12, 0.34), P.zapato, 0, -0.9, 0.06, g);
  });
  const torso = parte(new THREE.CapsuleGeometry(0.3, 0.5, 8, 16), P.buzo, 0, 1.45, 0);
  const capucha = parte(new THREE.SphereGeometry(0.26, 16, 12), P.buzo, 0, 1.78, -0.12); capucha.scale.set(1, 0.6, 0.8);

  const cabeza = new THREE.Group(); cabeza.position.set(0, 2.08, 0); grupo.add(cabeza);
  parte(new THREE.SphereGeometry(0.25, 24, 18), P.piel, 0, 0, 0, cabeza);
  parte(new THREE.SphereGeometry(0.265, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), P.gorro, 0, 0.04, -0.01, cabeza);
  parte(new THREE.CylinderGeometry(0.27, 0.27, 0.07, 24), P.gorro, 0, 0.04, 0, cabeza);
  const ojos = [-0.085, 0.085].map(x => { const e = parte(new THREE.SphereGeometry(0.032, 12, 10), P.ojos, x, 0, 0.225, cabeza); e.scale.set(1, 1.3, 0.6); return e; });
  parte(new THREE.SphereGeometry(0.04, 12, 10), P.piel, 0, -0.06, 0.245, cabeza);
  const boca = parte(new THREE.TorusGeometry(0.055, 0.012, 6, 16, Math.PI), P.boca, 0, -0.11, 0.22, cabeza); boca.rotation.z = Math.PI;
  [-0.25, 0.25].forEach(x => parte(new THREE.SphereGeometry(0.05, 10, 8), P.piel, x, -0.02, 0, cabeza));

  const brazoI = new THREE.Group(), brazoD = new THREE.Group();
  brazoI.position.set(-0.36, 1.72, 0); brazoD.position.set(0.36, 1.72, 0); grupo.add(brazoI, brazoD);
  parte(new THREE.CapsuleGeometry(0.085, 0.5, 6, 10), P.buzo, 0, -0.3, 0, brazoI);
  parte(new THREE.SphereGeometry(0.08, 12, 10), P.piel, 0, -0.62, 0, brazoI);
  parte(new THREE.CapsuleGeometry(0.085, 0.25, 6, 10), P.buzo, 0, -0.18, 0, brazoD);
  const antebrazo = new THREE.Group(); antebrazo.position.set(0, -0.36, 0); brazoD.add(antebrazo);
  parte(new THREE.CapsuleGeometry(0.08, 0.22, 6, 10), P.buzo, 0, -0.14, 0, antebrazo);
  parte(new THREE.SphereGeometry(0.08, 12, 10), P.piel, 0, -0.32, 0, antebrazo);
  const mano = new THREE.Group(); mano.position.set(0, -0.36, 0.1); antebrazo.add(mano);

  const anclaCabeza = new THREE.Object3D(); anclaCabeza.position.set(0, 0.45, 0); cabeza.add(anclaCabeza);

  return {
    grupo, cabeza, mano, anclaCabeza, ojos, boca,
    /** fase en radianes, amp 0..1 */
    caminar(fase, amp) {
      piernaI.rotation.x = Math.sin(fase) * 0.55 * amp;
      piernaD.rotation.x = -Math.sin(fase) * 0.55 * amp;
      brazoI.rotation.x = -Math.sin(fase) * 0.4 * amp;
      grupo.position.y = Math.abs(Math.cos(fase)) * 0.05 * amp;
    },
    /** k 0 = mano al pecho, 1 = mano a la boca */
    comer(k) {
      brazoD.rotation.x = lerp(-0.6, -1.25, k);
      antebrazo.rotation.x = lerp(-0.9, -1.55, k);
      brazoD.rotation.z = lerp(0, -0.55, k);
      cabeza.rotation.x = lerp(0, -0.12, k);
    },
    parpadear(cerrado) { ojos.forEach(o => o.scale.y = cerrado ? 0.2 : 1.3); },
  };
}
