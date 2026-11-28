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

  // ---------- línea de tiempo (todo sale de los tiempos reales de la voz) ----------
  const HIPO_INICIO = -9, HIPO_LLEGA = -3.4, HIPO_SENTADO = -1.0;
  const ESTAR = new THREE.Vector3(0, 0, 0.2);
  const ATERRIZA = new THREE.Vector3(-2.7, 0.06, 1.2); // delante de la cara del hipo
  const S = T.sienta, dS = S.fin - S.inicio;
  const tLlega = S.inicio + 0.15 * dS;            // llega al lado del personaje
  const tGira = S.inicio + 0.45 * dS;             // termina de darse la vuelta
  const tRetro = S.inicio + 0.75 * dS;            // termina de echarse para atrás
  const golpe = Math.min(S.fin + 0.15, T.zoo.fin - 0.2); // termina de sentarse
  const tAplasta = (tRetro + golpe) / 2;
  const tArepaVuela = tRetro, tArepaCae = golpe + 0.25;
  const C = T.cierre.inicio;
  const tGiraCabeza = C + 0.6, tTraga = C + 1.4;
  const corteRemate = T.remate.inicio + 0.55 * (T.remate.fin - T.remate.inicio);
  const bocaHipo = new THREE.Object3D(); bocaHipo.position.set(1.05, -0.3, 0); cabezaHipo.add(bocaHipo);
  const tmpV = new THREE.Vector3();

  function actualizar(t) {
    // --- hipopótamo: camina, se da la vuelta, retrocede y se sienta de espaldas ---
    let x = HIPO_INICIO;
    if (t >= T.hipo.inicio) x = lerp(HIPO_INICIO, HIPO_LLEGA, limitar((t - T.hipo.inicio) / (tLlega - T.hipo.inicio)));
    if (t >= tGira) x = lerp(HIPO_LLEGA, HIPO_SENTADO, tramo(t, tGira, tRetro));
    hipo.position.set(x, 0, 0);
    hipo.rotation.y = Math.PI * tramo(t, tLlega, tGira);
    const caminando = t >= T.hipo.inicio && t < tRetro;
    const fase = t * 7;
    patas.forEach((p, i) => p.rotation.z = caminando ? Math.sin(fase + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI : 0)) * 0.35 : 0);
    cuerpo.position.y = caminando ? Math.abs(Math.sin(fase)) * 0.06 : 0;
    const kSienta = tramo(t, tRetro, golpe);
    cuerpoHipo.rotation.z = 0.42 * kSienta;          // levanta la cabeza, baja la cola
    cuerpoHipo.position.y = -0.55 * kSienta;
    patas.forEach((p, i) => { p.rotation.z += (i > 1 ? -1.2 : -0.4) * kSienta; });
    const rebote = t > golpe ? Math.exp(-(t - golpe) * 6) * Math.sin((t - golpe) * 28) * 0.06 : 0;
    panza.scale.set(1.65 + rebote, 0.95 - rebote, 1.0 + rebote);
    // cierre: mira a la cámara, abre la boca, se traga la arepa y mastica feliz
    cabezaHipo.rotation.y = lerp(0, 0.8, tramo(t, C + 0.1, tGiraCabeza));
    cabezaHipo.rotation.z = -0.35 * kSienta + Math.sin(t * 2.2) * 0.03;
    const abre = tramo(t, tGiraCabeza, tTraga - 0.15) * (1 - tramo(t, tTraga, tTraga + 0.12));
    const mastica = t > tTraga && t < tTraga + 1.2 ? Math.abs(Math.sin((t - tTraga) * 14)) * 0.18 : 0;
    hocico.scale.set(0.95, 0.72 + 0.25 * abre - mastica, 1.05);
    orejas.forEach((o, i) => o.rotation.x = Math.sin(t * 9 + i) * 0.4);
    const parpadeo = (t % 2.7) < 0.12 || (t > tTraga + 0.3 && t < tTraga + 0.45);
    ojosHipo.forEach(o => o.scale.y = parpadeo ? 0.15 : 1);

    // --- personaje: come feliz, ve al hipo, queda aplastado (solo se ven los zapatos) ---
    if (t < tAplasta) {
      yo.grupo.rotation.set(0, 0, 0);
      yo.grupo.scale.set(1, 1, 1);
      yo.caminar(0, 0);
      yo.grupo.position.copy(ESTAR);
      const mordisco = Math.max(0, Math.sin(t * 5.2)) ** 3;
      const asustado = tramo(t, S.inicio, S.inicio + 0.3);
      yo.comer(lerp(mordisco, 0.15, asustado));
      yo.cabeza.rotation.y = lerp(Math.sin(t * 1.3) * 0.15, -0.9, Math.max(asustado, tramo(t, T.hipo.fin - 0.4, T.hipo.fin)));
      yo.cabeza.rotation.x = lerp(yo.cabeza.rotation.x, -0.45, tramo(t, tGira, tRetro));
      yo.boca.scale.set(1, lerp(1, -1.2, asustado), 1); // sonrisa → boca de susto
    } else {
      // pataleo de los pies en el segundo plano del remate
      const pataleo = t > corteRemate && t < T.remate.fin ? 0.35 * (0.5 + 0.5 * Math.sin(t * 3)) : 0;
      yo.caminar(t * 26, pataleo);
      yo.grupo.position.set(0, 0.12, 1.05);
      yo.grupo.rotation.set(-Math.PI / 2, 0, 0);
      yo.grupo.scale.set(1, 1, 0.5);
    }
    yo.parpadear((t % 3.1) < 0.1);

    // --- arepa: en la mano → sale volando → cae mordida → el hipo se la come ---
    const kVuela = limitar((t - tArepaVuela) / (tArepaCae - tArepaVuela));
    arepaMano.visible = t < tArepaVuela;
    arepaSuelta.visible = t >= tArepaVuela && t < tTraga;
    if (t >= tArepaVuela && t < tGiraCabeza) {
      const desde = new THREE.Vector3(0.35, 1.8, 0.6);
      arepaSuelta.position.lerpVectors(desde, ATERRIZA, kVuela);
      arepaSuelta.position.y += Math.sin(kVuela * Math.PI) * 1.2;
      arepaSuelta.rotation.set(kVuela < 1 ? lerp(Math.PI / 2, 0, kVuela) + kVuela * Math.PI * 4 : 0, 0.6, 0);
      arepaSuelta.scale.setScalar(1);
    } else if (t >= tGiraCabeza && t < tTraga) {
      // vuela del suelo a la boca del hipo
      const k = tramo(t, tGiraCabeza + 0.15, tTraga);
      bocaHipo.getWorldPosition(tmpV);
      arepaSuelta.position.lerpVectors(ATERRIZA, tmpV, k);
      arepaSuelta.position.y += Math.sin(k * Math.PI) * 0.9;
      arepaSuelta.rotation.set(k * Math.PI * 3, 0.6, 0);
      arepaSuelta.scale.setScalar(1 - 0.4 * k);
    }

    // --- polvo al caer ---
    const kPolvo = limitar((t - golpe + 0.05) / 0.9);
    polvo.forEach((p, i) => {
      const r = 1.6 + kPolvo * 2.2;
      p.position.set(HIPO_SENTADO + 0.6 + p.userData.dir.x * r, 0.25 + kPolvo * 0.5 + (i % 3) * 0.1, p.userData.dir.z * r * 0.8);
      p.scale.setScalar(0.8 + kPolvo * 1.8);
      p.material.opacity = t > golpe - 0.05 ? 0.75 * (1 - kPolvo) : 0;
    });
  }

  // ---------- sonido ----------
  function sonidos() {
    const ev = [];
    for (let s = T.hipo.inicio + 0.1; s < tLlega; s += 0.45) ev.push({ t: s, tipo: 'paso', vol: 0.55 });
    for (let s = tGira; s < tRetro; s += 0.3) ev.push({ t: s, tipo: 'paso', vol: 0.45 });
    ev.push({ t: tAplasta, tipo: 'plop', vol: 0.7 });
    ev.push({ t: tArepaVuela, tipo: 'silbido', vol: 0.5 });
    ev.push({ t: golpe - 0.03, tipo: 'golpe', vol: 1.0 });
    ev.push({ t: tArepaCae, tipo: 'plop', vol: 0.35 });
    ev.push({ t: corteRemate, tipo: 'whoosh', vol: 0.25 });
    ev.push({ t: tTraga - 0.05, tipo: 'mordisco', vol: 0.9 });
    ev.push({ t: tTraga + 0.5, tipo: 'trago', vol: 0.8 });
    return ev;
  }
  function musica() {
    // la tensión se corta en seco justo cuando termina "zoológico…" (antes de la pausa dramática)
    const antes = ctx.job.palabras.filter(p => p.fin <= T.remate.inicio + 0.01);
    const corte = antes.length ? antes[antes.length - 1].fin + 0.05 : T.remate.inicio;
    return [{ tipo: 'suspenso', desde: 0, hasta: corte }, { tipo: 'final', desde: tTraga + 0.2 }];
  }

  // ---------- cámaras (una función por plano) ----------
  const mirar = (px, py, pz, lx, ly, lz) => { camara.position.set(px, py, pz); camara.lookAt(lx, ly, lz); };
  const lente = f => { if (camara.fov !== f) { camara.fov = f; camara.updateProjectionMatrix(); } };
  const sacudir = (t) => {
    const d = t - golpe;
    if (d > 0 && d < 0.6) {
      const f = Math.exp(-d * 7) * 0.12;
      camara.position.x += Math.sin(d * 70) * f; camara.position.y += Math.cos(d * 63) * f;
    }
  };

  const planos = {
    intro(l, dur) {
      const k = suave(l / dur);
      lente(36);
      mirar(lerp(1.3, 0.8, k), lerp(2.25, 2.1, k), lerp(3.6, 2.7, k), 0.1, 1.75, 0.2);
    },
    hipo(l) {
      lente(42);
      const hx = hipo.position.x;
      mirar(hx + 5.6 - l * 0.3, 1.9, 6.4, hx + 0.6, 1.5, 0);
    },
    sienta(l, dur, t) {
      lente(44);
      const k = suave(l / dur);
      const cx = Math.min(-0.2, (hipo.position.x + 0.6) / 2);
      mirar(cx + 1.2, lerp(2.4, 2.8, k), lerp(9.6, 10.2, k), cx, 1.3, 0);
      sacudir(t);
    },
    zoo(l, dur, t) {
      lente(42);
      const k = suave(l / dur);
      mirar(lerp(4.4, 3.8, k), lerp(3.0, 2.8, k), lerp(11.5, 10.8, k), 0.4, 1.6, -1.0);
      sacudir(t);
    },
    remate(l, dur, t) {
      if (t < corteRemate) {          // A: la arepa mordida en el suelo, acercándose lento
        lente(34);
        const k = suave(l / (corteRemate - T.remate.inicio));
        mirar(lerp(-4.8, -4.2, k), lerp(1.0, 0.75, k), lerp(3.1, 2.6, k), -2.5, 0.5, 0.8);
      } else {                        // B: los zapatos asomándose debajo del hipo
        lente(36);
        const k = suave((t - corteRemate) / (T.remate.fin - corteRemate));
        mirar(lerp(1.7, 1.45, k), 0.45, lerp(2.7, 2.45, k), 0, 0.22, 0.95);
      }
    },
    cierre(l, dur) {
      lente(40);
      const k = suave(l / dur);
      mirar(lerp(-5.0, -4.5, k), lerp(2.2, 2.0, k), lerp(5.6, 4.9, k), -2.4, 1.3, 0.6);
    },
  };

  // gancho: el video arranca con el hipo cayendo encima (el motor lo muestra antes de "¿Sabías que…")
  const gancho = () => golpe - 0.5;
  // "remate" ya tiene su propio corte interno: el motor no debe partirlo
  const sinCortes = ['remate'];

  return { actualizar, planos, sonidos, musica, gancho, sinCortes };
}
