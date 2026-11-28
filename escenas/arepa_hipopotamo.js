// Escena cómica: una persona comiendo arepa en el zoológico y un hipopótamo que se le sienta encima.
// Planos (definidos en el guion): intro, hipo, sienta, zoo, remate, cierre.
export default function crear(ctx) {
  const { THREE, escena, camara, kit, T, anclas } = ctx;
  const { malla, caja, tramo, lerp, suave, limitar } = kit;

  kit.luzDia(escena, { cielo: 0x9fd3ff });

  // ---------- decorado del zoológico ----------
  const piso = malla(new THREE.PlaneGeometry(80, 80), 0x7cc35a, 0, 0, 0, escena, { r: 0.95 });
  piso.rotation.x = -Math.PI / 2;
  const camino = malla(new THREE.PlaneGeometry(40, 3.2), 0xe6d3a3, 0, 0.01, 0.3, escena, { r: 0.95 });
  camino.rotation.x = -Math.PI / 2;
  // bordillos del camino
  [-1.3, 1.9].forEach(z => caja(40, 0.12, 0.18, 0xcdbb8c, 0, 0.06, z, escena));

  // cerca de madera
  for (let x = -16; x <= 16; x += 1.3) caja(0.14, 1.3, 0.14, 0x8a5a36, x, 0.65, -3.4, escena);
  [0.5, 1.05].forEach(y => caja(32, 0.1, 0.08, 0x9b6a42, 0, y, -3.4, escena));

  // laguna con rocas
  const laguna = malla(new THREE.CircleGeometry(4, 40), 0x4aa3d8, -8, 0.02, -7, escena, { r: 0.15, m: 0.1 });
  laguna.rotation.x = -Math.PI / 2;
  [[-5, -5, 0.6], [-4.4, -6.4, 0.45], [-11, -6, 0.7], [-9.5, -4, 0.5]].forEach(([x, z, r]) =>
    malla(new THREE.DodecahedronGeometry(r, 0), 0x9c9a94, x, r * 0.5, z, escena, { r: 0.9 }));

  // árboles y arbustos
  [[-12, -6, 1.3], [-3, -7, 1.5], [3, -6, 1.2], [8, -7, 1.6], [12, -5, 1.1], [-7, -11, 1.8], [5, -12, 1.7],
   [-14, 4, 1.4], [10, 6, 1.3], [15, -1, 1.2]].forEach(([x, z, e]) => kit.arbol(escena, x, z, e));
  [[-2, -2.6], [1.5, -2.7], [6, -2.5], [-5.5, -2.6]].forEach(([x, z]) =>
    malla(new THREE.IcosahedronGeometry(0.55, 1), 0x4f9a43, x, 0.4, z, escena, { r: 0.9 }));

  // cartel "ZOOLÓGICO"
  const cartel = new THREE.Group(); cartel.position.set(4.6, 0, -2.6); cartel.rotation.y = -0.25; escena.add(cartel);
  [-1.15, 1.15].forEach(x => caja(0.14, 2.4, 0.14, 0x6b4428, x, 1.2, 0, cartel));
  const tabla = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.8, 0.1), [
    kit.mat(0x2f5d3a), kit.mat(0x2f5d3a), kit.mat(0x2f5d3a), kit.mat(0x2f5d3a),
    new THREE.MeshStandardMaterial({ map: kit.texturaTexto('ZOOLÓGICO', { fondo: '#2f6b3f', color: '#ffe9a8' }), roughness: 0.7 }),
    kit.mat(0x2f5d3a),
  ]);
  tabla.position.set(0, 2.2, 0); tabla.castShadow = true; cartel.add(tabla);

  // ---------- personaje ----------
  const yo = kit.crearPersonaje(escena);
  anclas.tu = yo.anclaCabeza; yo.anclaCabeza.userData.alturaEtiqueta = 0.15;

  // arepa con queso
  function hacerArepa(padre, mordida = false) {
    const g = new THREE.Group(); padre.add(g);
    const corte = mordida ? Math.PI * 1.65 : Math.PI * 2;
    const ini = mordida ? Math.PI * 0.2 : 0;
    malla(new THREE.CylinderGeometry(0.16, 0.16, 0.035, 28, 1, false, ini, corte), 0xe8bd6a, 0, 0.026, 0, g, { r: 0.8 });
    malla(new THREE.CylinderGeometry(0.17, 0.17, 0.02, 28, 1, false, ini, corte), 0xfff0a8, 0, 0, 0, g, { r: 0.5 });
    malla(new THREE.CylinderGeometry(0.16, 0.16, 0.035, 28, 1, false, ini, corte), 0xe2b35e, 0, -0.026, 0, g, { r: 0.8 });
    return g;
  }
  const arepaMano = hacerArepa(yo.mano); arepaMano.rotation.x = Math.PI / 2; arepaMano.position.set(0, 0.02, 0.05);
  const arepaSuelta = hacerArepa(escena, true); arepaSuelta.visible = false;
  const anclaArepa = new THREE.Object3D(); anclaArepa.position.set(0.3, 1.25, 0.5); yo.grupo.add(anclaArepa); anclaArepa.userData.alturaEtiqueta = 0;
  anclas.arepa = anclaArepa;

  // ---------- hipopótamo ----------
  const HIPO = 0x8d84a8, HOCICO = 0xc9a3b4;
  const hipo = new THREE.Group(); escena.add(hipo);
  const cuerpoHipo = new THREE.Group(); hipo.add(cuerpoHipo); // pivote para sentarse (en la cola)
  cuerpoHipo.position.set(-1.3, 0, 0);
  const cuerpo = new THREE.Group(); cuerpo.position.set(1.3, 0, 0); cuerpoHipo.add(cuerpo);
  const panza = malla(new THREE.SphereGeometry(1, 32, 24), HIPO, 0, 1.35, 0, cuerpo, { r: 0.45 }); panza.scale.set(1.65, 0.95, 1.0);
  const patas = [[0.9, 0.55], [0.9, -0.55], [-0.9, 0.55], [-0.9, -0.55]].map(([x, z]) => {
    const p = new THREE.Group(); p.position.set(x, 0.85, z); cuerpo.add(p);
    malla(new THREE.CylinderGeometry(0.3, 0.32, 0.9, 16), HIPO, 0, -0.42, 0, p, { r: 0.45 });
    return p;
  });
  const cabezaHipo = new THREE.Group(); cabezaHipo.position.set(1.55, 1.75, 0); cuerpo.add(cabezaHipo);
  const craneo = malla(new THREE.SphereGeometry(0.62, 28, 20), HIPO, 0.1, 0.05, 0, cabezaHipo, { r: 0.45 }); craneo.scale.set(1.0, 0.85, 0.95);
  const hocico = malla(new THREE.SphereGeometry(0.55, 28, 20), HOCICO, 0.62, -0.25, 0, cabezaHipo, { r: 0.5 }); hocico.scale.set(0.95, 0.72, 1.05);
  [-0.2, 0.2].forEach(z => malla(new THREE.SphereGeometry(0.06, 10, 8), 0x3a2a35, 0.98, -0.05, z, cabezaHipo));
  const ojosHipo = [-0.28, 0.28].map(z => {
    const o = new THREE.Group(); o.position.set(0.25, 0.42, z); cabezaHipo.add(o);
    malla(new THREE.SphereGeometry(0.15, 16, 12), 0xffffff, 0, 0, 0, o, { r: 0.3 });
    malla(new THREE.SphereGeometry(0.075, 12, 10), 0x15151c, 0.12, 0.01, 0, o);
    return o;
  });
  const orejas = [-0.38, 0.38].map(z => malla(new THREE.SphereGeometry(0.12, 12, 10), HOCICO, -0.2, 0.5, z, cabezaHipo));
  malla(new THREE.SphereGeometry(0.08, 10, 8), HIPO, -1.62, 1.45, 0, cuerpo); // cola
  const anclaHipo = new THREE.Object3D(); anclaHipo.position.set(0, 2.45, 0); cuerpo.add(anclaHipo);
  anclaHipo.userData.alturaEtiqueta = 0.15;
  anclas.hipo = anclaHipo;

  // polvo del golpe
  const polvo = Array.from({ length: 14 }, (_, i) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xe9dcc0, transparent: true, opacity: 0, depthWrite: false, roughness: 1 }));
    const a = (i / 14) * Math.PI * 2;
    m.userData.dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
    escena.add(m); return m;
  });

  // posiciones clave
  const HIPO_INICIO = -9, HIPO_SENTADO = 0.4;
  const ESTAR = new THREE.Vector3(0, 0, 0.2);

  function actualizar(t) {
    const S = T.sienta;
    const llegada = S.inicio + (S.fin - S.inicio) * 0.55;  // hipo encima del personaje
    const golpe = S.inicio + (S.fin - S.inicio) * 0.78;    // termina de sentarse

    // --- hipopótamo: camina desde la laguna y se sienta ---
    const kCamina = limitar((t - T.hipo.inicio) / (llegada - T.hipo.inicio));
    const x = t < T.hipo.inicio ? HIPO_INICIO : lerp(HIPO_INICIO, HIPO_SENTADO, kCamina);
    hipo.position.set(x, 0, 0);
    const caminando = t >= T.hipo.inicio && t < llegada;
    const fase = t * 7;
    patas.forEach((p, i) => p.rotation.z = caminando ? Math.sin(fase + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI : 0)) * 0.35 : 0);
    cuerpo.position.y = caminando ? Math.abs(Math.sin(fase)) * 0.06 : 0;
    const kSienta = tramo(t, llegada, golpe);
    cuerpoHipo.rotation.z = 0.42 * kSienta;          // levanta la cabeza, baja la cola
    cuerpoHipo.position.y = -0.55 * kSienta;
    patas.forEach((p, i) => { if (i > 1) p.rotation.z += -1.2 * kSienta; else p.rotation.z += -0.4 * kSienta; });
    // aplastado: pequeño rebote del cuerpo al caer
    const rebote = t > golpe ? Math.exp(-(t - golpe) * 6) * Math.sin((t - golpe) * 28) * 0.06 : 0;
    panza.scale.set(1.65 + rebote, 0.95 - rebote, 1.0 + rebote);
    // cabeza: mira hacia la cámara en el cierre
    cabezaHipo.rotation.y = lerp(0, -0.9, tramo(t, T.cierre.inicio + 0.2, T.cierre.inicio + 0.8));
    cabezaHipo.rotation.z = -0.35 * kSienta + Math.sin(t * 2.2) * 0.03;
    orejas.forEach((o, i) => o.rotation.x = Math.sin(t * 9 + i) * 0.4);
    const parpadeo = (t % 2.7) < 0.12;
    ojosHipo.forEach(o => o.scale.y = parpadeo ? 0.15 : 1);

    // --- personaje: come feliz, ve al hipo, queda aplastado ---
    const aplastado = t >= llegada + (golpe - llegada) * 0.5;
    if (!aplastado) {
      yo.grupo.position.copy(ESTAR);
      yo.grupo.rotation.set(0, 0, 0);
      yo.grupo.scale.set(1, 1, 1);
      const mordisco = Math.max(0, Math.sin(t * 5.2)) ** 3;
      const asustado = tramo(t, T.sienta.inicio, T.sienta.inicio + 0.3);
      yo.comer(lerp(mordisco, 0.15, asustado));
      yo.cabeza.rotation.y = lerp(Math.sin(t * 1.3) * 0.15, -0.9, Math.max(asustado, tramo(t, T.hipo.fin - 0.4, T.hipo.fin)));
      yo.cabeza.rotation.x = lerp(yo.cabeza.rotation.x, -0.35, asustado);
      yo.caminar(0, 0);
      yo.boca.scale.set(1, lerp(1, -1.2, asustado), 1); // sonrisa → boca de susto
    } else {
      // acostado boca arriba bajo el hipo, solo se ven los zapatos
      yo.grupo.position.set(0, 0.12, 1.05);
      yo.grupo.rotation.set(-Math.PI / 2, 0, 0);
      yo.grupo.scale.set(1, 1, 0.5);
    }
    yo.parpadear((t % 3.1) < 0.1);

    // --- arepa: en la mano, sale volando, cae mordida al suelo ---
    const kVuela = tramo(t, llegada, golpe + 0.25);
    arepaMano.visible = kVuela <= 0;
    arepaSuelta.visible = kVuela > 0;
    if (kVuela > 0) {
      const desde = new THREE.Vector3(0.35, 1.8, 0.6), hasta = new THREE.Vector3(0.9, 0.06, 2.1);
      arepaSuelta.position.lerpVectors(desde, hasta, kVuela);
      arepaSuelta.position.y += Math.sin(kVuela * Math.PI) * 1.2;
      arepaSuelta.rotation.set(lerp(Math.PI / 2, 0, kVuela) + kVuela * Math.PI * 4, 0.6, 0);
      if (kVuela >= 1) arepaSuelta.rotation.set(0, 0.6, 0);
    }

    // --- polvo al caer ---
    const kPolvo = limitar((t - golpe + 0.05) / 0.9);
    polvo.forEach((p, i) => {
      const r = 1.6 + kPolvo * 2.2;
      p.position.set(HIPO_SENTADO - 0.6 + p.userData.dir.x * r, 0.25 + kPolvo * 0.5 + (i % 3) * 0.1, p.userData.dir.z * r * 0.8);
      p.scale.setScalar(0.8 + kPolvo * 1.8);
      p.material.opacity = t > golpe - 0.05 ? 0.75 * (1 - kPolvo) : 0;
    });
    ctx.golpe = golpe;
  }

  // ---------- cámaras (una función por plano) ----------
  const mirar = (px, py, pz, lx, ly, lz) => { camara.position.set(px, py, pz); camara.lookAt(lx, ly, lz); };
  const sacudir = (t) => {
    const d = t - (ctx.golpe ?? 1e9);
    if (d > 0 && d < 0.6) {
      const f = Math.exp(-d * 7) * 0.12;
      camara.position.x += Math.sin(d * 70) * f; camara.position.y += Math.cos(d * 63) * f;
    }
  };

  const planos = {
    intro(l, dur) {
      const k = suave(l / dur);
      camara.fov = 36; camara.updateProjectionMatrix();
      mirar(lerp(1.3, 0.8, k), lerp(2.25, 2.1, k), lerp(3.6, 2.7, k), 0.1, 1.75, 0.2);
    },
    hipo(l, dur) {
      camara.fov = 42; camara.updateProjectionMatrix();
      const hx = hipo.position.x;
      mirar(hx + 5.6 - l * 0.3, 1.9, 6.4, hx + 0.6, 1.5, 0);
    },
    sienta(l, dur, t) {
      camara.fov = 44; camara.updateProjectionMatrix();
      const k = suave(l / dur);
      const cx = Math.min(-0.2, (hipo.position.x + 0.6) / 2);
      mirar(cx + 1.2, lerp(2.4, 2.8, k), lerp(9.6, 10.2, k), cx, 1.3, 0);
      sacudir(t);
    },
    zoo(l, dur, t) {
      camara.fov = 42; camara.updateProjectionMatrix();
      const k = suave(l / dur);
      mirar(lerp(5.0, 4.4, k), lerp(3.0, 2.8, k), lerp(11.5, 10.8, k), 1.3, 1.7, -1.0);
      sacudir(t);
    },
    remate(l, dur) {
      camara.fov = 38; camara.updateProjectionMatrix();
      const k = suave(l / dur);
      mirar(lerp(-2.2, -1.8, k), 0.75, lerp(5.8, 5.3, k), 0.5, 0.5, 1.5);
    },
    cierre(l, dur) {
      camara.fov = 40; camara.updateProjectionMatrix();
      const k = suave(l / dur);
      mirar(lerp(5.0, 4.4, k), 2.4, lerp(6.0, 5.4, k), 0.9, 1.6, 0.2);
    },
  };

  return { actualizar, planos };
}
