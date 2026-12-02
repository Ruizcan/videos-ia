// Explicativo: ¿Por qué las escaleras eléctricas tienen cepillos a los lados?
// Planos: pregunta, mito, ranura, porque, problema, arrastra, cepillos, desvio, dato, blandos, consejo, cierre.
// Estilo CGI de noche en un centro comercial: metal con reflejos, desenfoque de fondo y brillo.
import * as EX from '../motor/explicativo.js';

export default function crear(ctx) {
  const { THREE, escena, camara, kit, T, anclas, job } = ctx;
  const { malla, caja, mat, lerp, suave, tramo, limitar } = kit;

  // ---------------------------------------------------------------- ambiente: centro comercial de noche
  escena.background = new THREE.Color(0x07080d);
  escena.fog = new THREE.Fog(0x07080d, 14, 34);
  escena.add(new THREE.AmbientLight(0x404a70, 0.55));
  escena.add(new THREE.HemisphereLight(0x8090c0, 0x1a1410, 0.35));
  const clave = new THREE.SpotLight(0xffd9a8, 70, 30, Math.PI / 5, 0.6, 1.5);
  clave.position.set(1.5, 9, 5); clave.target.position.set(2.6, 1.4, 0); clave.castShadow = true;
  clave.shadow.mapSize.set(2048, 2048); clave.shadow.bias = -0.0003; escena.add(clave, clave.target);
  const contra = new THREE.DirectionalLight(0x5b7cff, 1.4); contra.position.set(-4, 5, -6); escena.add(contra);
  const relleno = new THREE.PointLight(0xff9a5c, 6, 9, 2); relleno.position.set(3.5, 2.2, 2.5); escena.add(relleno);

  const piso = malla(new THREE.PlaneGeometry(80, 80), mat(0x15161d, { r: 0.22, m: 0.2 }), 0, 0, 0, escena); piso.rotation.x = -Math.PI / 2;
  // vitrinas al fondo (manchas de luz para el bokeh)
  const colores = [0xff4f8b, 0x36d6ff, 0xffb347, 0x9b6bff, 0x4dff9a, 0xfff0c2];
  for (let i = 0; i < 14; i++) {
    const x = -14 + i * 2.4, c = colores[i % colores.length];
    caja(2.0, 1.6, 0.1, mat(c, { e: c, ei: 0.7 }), x, 1.5 + (i % 2) * 0.2, -9, escena, { sombra: false });
    caja(2.0, 0.35, 0.1, mat(0xffffff, { e: 0xffffff, ei: 1.0 }), x, 2.7, -8.95, escena, { sombra: false });
  }
  caja(40, 0.4, 6, mat(0x1d1f2a, { r: 0.5 }), 0, 4.6, -7, escena);                        // segundo piso
  caja(40, 0.06, 0.06, mat(0xffe2b0, { e: 0xffe2b0, ei: 1.4 }), 0, 4.9, -4.0, escena, { sombra: false }); // baranda iluminada
  for (let x = -12; x <= 14; x += 4.5) caja(0.6, 9, 0.6, mat(0x2a2d3a, { r: 0.4, m: 0.3 }), x, 4.5, -5.5, escena);
  for (let x = -12; x <= 14; x += 2.2) for (let z = -6; z <= 6; z += 3) {
    const l = malla(new THREE.CircleGeometry(0.18, 20), mat(0xfff3d6, { e: 0xfff3d6, ei: 1.2 }), x, 8.9, z, escena, { sombra: false }); l.rotation.x = Math.PI / 2;
  }

  // ---------------------------------------------------------------- escalera eléctrica
  const ANG = Math.PI / 6, COS = Math.cos(ANG), SIN = Math.sin(ANG);
  const HUELLA = 0.4, D = HUELLA / COS, CONTRAHUELLA = HUELLA * Math.tan(ANG);
  const N_ESC = 20, LOOP = N_ESC * D, LARGO = 8.6, MEDIO_ANCHO = 0.5, ZOC = 0.515; // zócalo: pared quieta
  const V = 0.35; // m/s
  const nariz = (s) => new THREE.Vector3(s * COS, s * SIN, 0);

  const escalera = new THREE.Group(); escena.add(escalera);
  // textura de la huella: ranuras a lo largo + franja amarilla de seguridad
  const huellaTex = (() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d');
    g.fillStyle = '#5b5f68'; g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 8) { g.fillStyle = '#2b2e35'; g.fillRect(0, y, 256, 3); }
    g.fillStyle = '#f2c12e'; g.fillRect(0, 0, 22, 256); g.fillRect(0, 0, 256, 14); g.fillRect(0, 242, 256, 14);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  })();
  const matHuella = new THREE.MeshStandardMaterial({ map: huellaTex, metalness: 0.7, roughness: 0.38 });
  const matAcero = mat(0xc9ced8, { m: 0.92, r: 0.22 });
  const matNegro = mat(0x111215, { r: 0.6 });
  const escalones = Array.from({ length: N_ESC }, () => {
    const g = new THREE.Group(); escalera.add(g);
    const h = new THREE.Mesh(new THREE.BoxGeometry(HUELLA, 0.04, MEDIO_ANCHO * 2), [matAcero, matAcero, matHuella, matAcero, matAcero, matAcero]);
    h.position.set(HUELLA / 2, -0.02, 0); h.castShadow = h.receiveShadow = true; g.add(h);
    caja(0.02, CONTRAHUELLA, MEDIO_ANCHO * 2, mat(0x4a4e57, { m: 0.8, r: 0.35 }), 0, -CONTRAHUELLA / 2, 0, g);
    return g;
  });
  // piso de llegada abajo
  caja(2.4, 0.06, 1.6, matAcero, -1.2, 0.0, 0, escena);
  caja(0.12, 0.03, 1.0, mat(0xf2c12e, { m: 0.5, r: 0.4 }), -0.05, 0.035, 0, escena);

  // zócalos (paredes quietas), cubiertas, vidrio y pasamanos a cada lado
  function tramoInclinado(largo, alto, grosor, material, z, sobreNariz) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(largo, alto, grosor), material);
    m.rotation.z = ANG; const c = nariz(LARGO / 2);
    m.position.set(c.x - Math.sin(ANG) * sobreNariz, c.y + Math.cos(ANG) * sobreNariz, z);
    m.castShadow = m.receiveShadow = true; escalera.add(m); return m;
  }
  const zocalos = [];
  [-1, 1].forEach(lado => {
    zocalos.push(tramoInclinado(LARGO + 0.6, 0.62, 0.02, matAcero, lado * (ZOC + 0.01), 0.02));
    tramoInclinado(LARGO + 0.6, 0.06, 0.24, matAcero, lado * (ZOC + 0.12), 0.34);                  // cubierta
    tramoInclinado(LARGO + 0.6, 0.85, 0.015, new THREE.MeshStandardMaterial({ color: 0xbfe3ff, transparent: true, opacity: 0.14, roughness: 0.05, metalness: 0.1 }), lado * (ZOC + 0.1), 0.8);
    tramoInclinado(LARGO + 0.6, 0.08, 0.1, matNegro, lado * (ZOC + 0.1), 1.25);                    // pasamanos
    tramoInclinado(LARGO + 0.6, 1.0, 0.06, matAcero, lado * (ZOC + 0.26), -0.25);                  // costado exterior
    tramoInclinado(LARGO + 0.6, 0.03, 0.02, mat(0x6fd3ff, { e: 0x6fd3ff, ei: 1.2 }), lado * (ZOC + 0.25), 0.32); // luz de la cubierta
  });

  // línea roja que marca la ranura (aparece en el plano "ranura")
  const ranuraLuz = tramoInclinado(LARGO, 0.012, 0.012, new THREE.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: 0, toneMapped: false }), ZOC - 0.006, -0.005);
  ranuraLuz.castShadow = false;
  // brillo naranja de calor en el zócalo (plano "porque")
  const calor = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.035, 0.004), new THREE.MeshBasicMaterial({ color: 0xff7a1a, transparent: true, opacity: 0, toneMapped: false, depthWrite: false }));
  calor.rotation.z = ANG; escena.add(calor);

  // ---------------------------------------------------------------- cepillos (deflectores)
  const franjas = [];
  const CERDAS_FILA = 1700, FILAS = [0.065, 0.085, 0.105, 0.125];
  const cerdaGeo = new THREE.BoxGeometry(0.0016, 0.0016, 0.07); cerdaGeo.translate(0, 0, -0.035); // crece hacia adentro (-z local)
  const cerdas = new THREE.InstancedMesh(cerdaGeo, mat(0x0c0c0e, { r: 0.7 }), CERDAS_FILA * FILAS.length * 2);
  cerdas.castShadow = true; escena.add(cerdas);
  const infoCerda = [];
  [-1, 1].forEach(lado => FILAS.forEach(h => {
    for (let i = 0; i < CERDAS_FILA; i++) {
      const s = 0.2 + (i / CERDAS_FILA) * (LARGO - 0.4) + ((i * 7919) % 13) * 0.0004;
      infoCerda.push({ lado, s, h, sacudida: ((i * 104729) % 100) / 100 });
    }
  }));
  const texCepillo = (() => {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 64; const g = c.getContext('2d');
    g.clearRect(0, 0, 1024, 64);
    for (let x = 0; x < 1024; x += 2) { g.fillStyle = `rgba(10,10,12,${0.55 + ((x * 37) % 10) / 25})`; g.fillRect(x, 0, 1, 64 - ((x * 13) % 9)); }
    const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.repeat.set(10, 1); return t;
  })();
  [-1, 1].forEach(lado => [0.07, 0.115].forEach(h => {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(LARGO - 0.4, 0.068), new THREE.MeshStandardMaterial({ map: texCepillo, transparent: true, depthWrite: false, roughness: 0.8, side: THREE.DoubleSide }));
    // franja horizontal que sale del zócalo hacia adentro, siguiendo la inclinación
    f.rotation.set(-Math.PI / 2, 0, 0); const cont = new THREE.Group(); cont.add(f); cont.rotation.z = ANG;
    const c = nariz(LARGO / 2); cont.position.set(c.x - SIN * h, c.y + COS * h, lado * (ZOC - 0.012 - 0.034));
    escena.add(cont); f.userData.cont = cont; franjas.push(cont);
  }));
  const soportes = [-1, 1].map(lado => tramoInclinado(LARGO - 0.3, 0.09, 0.02, matNegro, lado * (ZOC - 0.012), 0.095));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), pos = new THREE.Vector3(), esc = new THREE.Vector3();
  let firmaCerdas = '';
  function ponerCerdas(largoK, empuje /* {s, fuerza} o null */) {
    const firma = `${largoK.toFixed(3)}|${empuje ? `${empuje.s.toFixed(3)},${empuje.fuerza.toFixed(3)}` : ''}`;
    if (firma === firmaCerdas) return;
    firmaCerdas = firma;
    infoCerda.forEach((c, i) => {
      const n = nariz(c.s);
      pos.set(n.x, n.y + c.h, c.lado * (ZOC - 0.012));
      let doblez = 0;
      if (empuje && c.lado > 0) doblez = empuje.fuerza * Math.exp(-((c.s - empuje.s) ** 2) / 0.02);
      // la cerda apunta hacia el centro de la escalera (z hacia 0) y se dobla hacia abajo/atrás al empujarla
      e.set(-doblez * 0.9, c.lado > 0 ? 0 : Math.PI, 0);
      q.setFromEuler(e);
      esc.set(1, 1, Math.max(0.001, largoK) * (0.85 + 0.3 * c.sacudida));
      m4.compose(pos, q, esc); cerdas.setMatrixAt(i, m4);
    });
    cerdas.instanceMatrix.needsUpdate = true;
  }
  const anclaCepillo = new THREE.Object3D(); escena.add(anclaCepillo); anclaCepillo.userData.alturaEtiqueta = 0.12;
  anclas.cepillo = anclaCepillo;
  const anclaRanura = new THREE.Object3D(); escena.add(anclaRanura); anclaRanura.userData.alturaEtiqueta = 0.12;
  anclas.ranura = anclaRanura;

  // ---------------------------------------------------------------- zapato blando + pierna (planos macro)
  function crearZueco(padre, color = 0x8bd450) {
    const g = new THREE.Group(); padre.add(g);
    const suela = malla(new THREE.CapsuleGeometry(0.05, 0.16, 8, 16), mat(color, { r: 0.55 }), 0, 0.035, 0, g);
    suela.rotation.z = Math.PI / 2; suela.scale.set(0.75, 1, 1.05);
    const empeine = malla(new THREE.SphereGeometry(0.06, 20, 14), mat(color, { r: 0.55 }), 0.05, 0.06, 0, g); empeine.scale.set(1.5, 0.75, 0.95);
    for (let k = 0; k < 6; k++) malla(new THREE.CylinderGeometry(0.008, 0.008, 0.02, 8), mat(0x1c3a12), 0.02 + (k % 3) * 0.03, 0.1, (k < 3 ? -1 : 1) * 0.02, g);
    const tira = malla(new THREE.TorusGeometry(0.05, 0.008, 8, 20, Math.PI), mat(color), -0.08, 0.06, 0, g); tira.rotation.y = Math.PI / 2;
    return g;
  }
  const pie = new THREE.Group(); escena.add(pie);
  const zueco = crearZueco(pie);
  const pierna = new THREE.Group(); pie.add(pierna);
  malla(new THREE.CylinderGeometry(0.035, 0.04, 0.12, 14), 0xe9b48f, -0.02, 0.12, 0, pierna);
  malla(new THREE.CapsuleGeometry(0.055, 0.32, 6, 14), 0x2c3a5e, -0.03, 0.36, 0, pierna);
  const anclaZapato = new THREE.Object3D(); anclaZapato.position.set(0, 0.16, 0); zueco.add(anclaZapato);
  anclaZapato.userData.alturaEtiqueta = 0; anclas.zapato = anclaZapato;
  // dos pies para el plano "consejo"
  const pieIzq = new THREE.Group(); escena.add(pieIzq); crearZueco(pieIzq, 0x8bd450);
  // zona verde del centro del escalón
  const zonaVerde = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.55), new THREE.MeshBasicMaterial({ color: 0x2fbf5b, transparent: true, opacity: 0, toneMapped: false, depthWrite: false }));
  zonaVerde.rotation.x = -Math.PI / 2; escena.add(zonaVerde);
  const zonasRojas = [-1, 1].map(() => {
    const z = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.16), new THREE.MeshBasicMaterial({ color: 0xe53935, transparent: true, opacity: 0, toneMapped: false, depthWrite: false }));
    z.rotation.x = -Math.PI / 2; escena.add(z); return z;
  });
  // zueco protagonista para "blandos" (gira sobre un pedestal de luz)
  const vitrina = new THREE.Group(); vitrina.position.set(-1.6, 0, 2.2); escena.add(vitrina);
  malla(new THREE.CylinderGeometry(0.32, 0.36, 0.5, 40), mat(0x1c1d26, { r: 0.3, m: 0.4 }), 0, 0.25, 0, vitrina);
  malla(new THREE.TorusGeometry(0.33, 0.012, 8, 50), mat(0xffd23f, { e: 0xffd23f, ei: 3 }), 0, 0.5, 0, vitrina).rotation.x = Math.PI / 2;
  const zuecoVitrina = crearZueco(vitrina); zuecoVitrina.scale.setScalar(2.2); zuecoVitrina.position.y = 0.52;
  const anclaVitrina = new THREE.Object3D(); anclaVitrina.position.set(0, 0.9, 0); vitrina.add(anclaVitrina);
  // lluvia de zapatos para el dato
  const lluvia = Array.from({ length: 36 }, (_, i) => {
    const z = crearZueco(escena, [0x8bd450, 0xff6fa8, 0x46b8ff, 0xffc23d, 0xb27bff][i % 5]); z.scale.setScalar(1.6);
    z.userData = { x: -2 + ((i * 37) % 60) / 10, z: -1.2 + ((i * 53) % 24) / 10, t0: (i * 0.137) % 1, giro: (i % 7) - 3 };
    return z;
  });
  // chispas (plano "porque")
  const chispas = Array.from({ length: 18 }, () => malla(new THREE.SphereGeometry(0.004, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffb347, toneMapped: false }), 0, -5, 0, escena, { sombra: false }));

  // persona completa para los planos generales
  const yo = kit.crearPersonaje(escena);
  yo.grupo.rotation.y = Math.PI / 2;

  // ---------------------------------------------------------------- post-proceso y gráficos
  const cine = EX.crearCine(ctx, { brillo: 0.3, umbral: 0.92, reflejos: 0.4 });
  const graf = EX.crearGraficos();
  const tDato = EX.cuandoDice(job, 'setenta', T.dato.inicio) ?? (T.dato.inicio + 2);
  const tDatoFin = EX.cuandoDice(job, 'atrapamientos', T.dato.inicio) ?? (tDato + 1);

  // ---------------------------------------------------------------- tiempo: escalones y escalón protagonista
  const sEsc = (i, t) => ((i * D + V * t) % LOOP + LOOP) % LOOP - 0.6;
  function planoEn(t) { let p = job.planos[0]; for (const x of job.planos) if (t >= x.inicio) p = x; return p; }
  /** el escalón que la cámara sigue en este plano: el más cercano a s=2.6 al empezar el plano */
  function protagonista(t) {
    const p = planoEn(t);
    let mejor = 0, dist = 1e9;
    for (let i = 0; i < N_ESC; i++) { const d = Math.abs(sEsc(i, p.inicio) - 2.4); if (d < dist) { dist = d; mejor = i; } }
    return { i: mejor, s: sEsc(mejor, p.inicio) + V * (t - p.inicio), plano: p, l: t - p.inicio, dur: p.fin - p.inicio };
  }

  const tmp = new THREE.Vector3();
  let estado = null;

  function actualizar(t) {
    const P = protagonista(t);
    estado = P;
    const nombre = P.plano.plano, l = P.l, dur = P.dur, k = limitar(l / dur);
    graf.limpiar();

    // escalones
    escalones.forEach((g, i) => {
      const s = i === P.i ? P.s : sEsc(i, t);
      const n = nariz(s);
      g.position.set(n.x, n.y, 0);
      g.visible = s > -0.5 && s < LARGO + 0.1;
    });
    const nH = nariz(P.s);
    // en "porque" el escalón se corre de lado hasta rozar el zócalo
    const roce = nombre === 'porque' ? tramo(l, 0.4, 1.0) : 0;
    escalones[P.i].position.z = 0.016 * roce;

    // cepillos: visibles salvo en problema/arrastra; en "cepillos" crecen
    let largoCerda = 1, empuje = null;
    if (['ranura', 'porque', 'problema', 'arrastra'].includes(nombre)) largoCerda = 0.001;
    if (nombre === 'cepillos') largoCerda = suave(limitar((l - 0.2) / 1.0));

    // pie y zapato (planos macro)
    const macro = !['pregunta', 'dato', 'blandos', 'cierre'].includes(nombre);
    pie.visible = macro && !['ranura', 'porque', 'cepillos'].includes(nombre);
    pieIzq.visible = nombre === 'consejo';
    pierna.visible = nombre !== 'consejo';
    yo.grupo.visible = ['pregunta', 'cierre'].includes(nombre);
    let zz = 0.26, xx = 0.22, rol = 0, hundir = 0, aplastar = 1;
    if (nombre === 'mito') { // "limpiándose" el zapato en el cepillo
      zz = 0.34 + 0.07 * (0.5 + 0.5 * Math.sin(l * 9));
      empuje = { s: P.s + 0.22, fuerza: limitar((zz - 0.33) / 0.08) * 0.5 };
    }
    if (nombre === 'problema') {
      const toca = tramo(l, 0.3, 1.6);
      zz = lerp(0.26, ZOC - 0.052, toca);
      const tContacto = 1.6;
      if (l > tContacto) xx = 0.22 - 0.12 * suave(limitar((l - tContacto) / 2.5)); // la fricción lo frena: se queda atrás del escalón
      aplastar = 1 - 0.12 * toca;
      if (l > tContacto) graf.alerta(0.25 + 0.2 * Math.sin(l * 10));
    }
    if (nombre === 'arrastra') {
      zz = ZOC - 0.045; xx = 0.1;
      rol = -0.55 * tramo(l, 0, 1.2); hundir = 0.035 * tramo(l, 0, 1.2); aplastar = 0.78;
      graf.alerta(0.55 + 0.35 * Math.sin(l * 14));
    }
    if (nombre === 'desvio') {
      const va = tramo(l, 0.2, 1.1), vuelve = tramo(l, 1.4, 2.2);
      zz = lerp(0.26, 0.4, va) - 0.13 * vuelve;
      empuje = { s: P.s + 0.22, fuerza: 0.7 * va * (1 - vuelve * 0.7) };
      graf.sello('si', '¡Lejos del borde!', limitar((l - 1.6) / 0.5));
    }
    if (nombre === 'consejo') { zz = 0.1; xx = 0.2; }
    pie.position.set(nH.x + xx, nH.y + 0.005 - hundir, zz);
    pie.rotation.set(rol, 0, 0);
    zueco.scale.set(1, 1, aplastar);
    pieIzq.position.set(nH.x + 0.2, nH.y + 0.005, -0.1);
    ponerCerdas(largoCerda, empuje);
    cerdas.visible = largoCerda > 0.01; soportes.forEach(x => x.visible = largoCerda > 0.01);
    franjas.forEach(f => { f.visible = largoCerda > 0.01; f.scale.set(1, 1, 1); f.children[0].scale.set(1, Math.max(0.01, largoCerda), 1); });

    // anclas para etiquetas
    tmp.copy(nariz(P.s + 0.3)); anclaRanura.position.set(tmp.x, tmp.y, ZOC);
    tmp.copy(nariz(P.s + 0.45)); anclaCepillo.position.set(tmp.x, tmp.y + 0.12, ZOC - 0.04);
    anclas.zapato = nombre === 'blandos' ? anclaVitrina : anclaZapato;

    // ranura en rojo
    ranuraLuz.material.opacity = nombre === 'ranura' ? 0.6 + 0.4 * Math.sin(l * 6) : nombre === 'arrastra' ? 0.8 : 0;
    // calor y chispas
    const nC = nariz(P.s + 0.2);
    calor.position.set(nC.x, nC.y + 0.018, ZOC - 0.003);
    calor.material.opacity = nombre === 'porque' ? roce * (0.55 + 0.25 * Math.sin(l * 20)) : 0;
    chispas.forEach((c, i) => {
      if (nombre !== 'porque' || roce < 0.5) { c.position.y = -5; return; }
      const fase = ((l * 2.2 + i / chispas.length) % 1);
      const ang = (i * 2.399) % (Math.PI * 2);
      c.position.set(nC.x + Math.cos(ang) * fase * 0.25 - fase * 0.1, nC.y + 0.03 + Math.sin(ang * 0.5 + 1) * fase * 0.2 - fase * fase * 0.2, ZOC - 0.02 - Math.abs(Math.sin(ang)) * fase * 0.15);
    });

    // zona verde / roja (consejo)
    const kz = nombre === 'consejo' ? tramo(l, 0.3, 0.9) : 0;
    zonaVerde.position.set(nH.x + 0.2, nH.y + 0.004, 0); zonaVerde.material.opacity = 0.45 * kz;
    zonasRojas.forEach((z, j) => { z.position.set(nH.x + 0.2, nH.y + 0.004, (j ? 1 : -1) * 0.41); z.material.opacity = 0.45 * kz; });
    if (nombre === 'consejo') graf.sello('si', 'En el centro', limitar((l - 1.0) / 0.5));

    // mito: X roja
    if (nombre === 'mito') graf.sello('no', 'No es para limpiar', limitar((l - 0.9) / 0.5));

    // persona en planos generales, parada en el centro del escalón protagonista
    yo.grupo.position.set(nH.x + 0.2, nH.y, 0);
    yo.caminar(0, 0); yo.parpadear((t % 3.3) < 0.1);

    // dato: contador + lluvia de zapatos
    const kDato = nombre === 'dato' ? 1 : 0;
    const valor = Math.round(77 * suave(limitar((t - tDato + 0.1) / Math.max(0.4, tDatoFin - tDato + 0.3))));
    graf.contador(valor, 'atrapamientos en escaleras eléctricas', 'EE. UU., 2006–2008 · Fuente: CPSC', kDato * limitar(l / 0.3));
    lluvia.forEach((z, i) => {
      z.visible = nombre === 'dato';
      const f = ((l * 0.55 + z.userData.t0) % 1);
      z.position.set(z.userData.x, lerp(7, -0.2, f), z.userData.z);
      z.rotation.set(f * z.userData.giro * 3, f * 4 + i, f * z.userData.giro);
    });
    // blandos: zueco gigante girando
    vitrina.visible = nombre === 'blandos';
    zuecoVitrina.rotation.y = t * 1.1;

    // profundidad de campo según el plano
    cine.apertura = { pregunta: 0.0012, cierre: 0.0012, dato: 0.02, blandos: 0.006 }[nombre] ?? 0.012;
    graf.viñeta(0.9);
  }

  // ---------------------------------------------------------------- cámaras
  const mirar = (px, py, pz, o) => { camara.position.set(px, py, pz); camara.lookAt(o); };
  const lente = f => { if (camara.fov !== f) { camara.fov = f; camara.updateProjectionMatrix(); } };
  const centroEsc = nariz(LARGO / 2).add(new THREE.Vector3(0, 0.4, 0));
  const v = new THREE.Vector3();
  const planos = {
    pregunta(l, dur) {
      lente(40); const k = suave(l / dur); const n = nariz(estado.s);
      mirar(lerp(-4.2, -2.8, k), lerp(1.0, 1.3, k), lerp(1.3, 0.7, k), v.set(n.x + 0.2, n.y + 1.3, 0));
    },
    mito(l, dur) {
      lente(32); const n = nariz(estado.s + 0.22);
      EX.macro(camara, v.set(n.x, n.y + 0.06, 0.42), new THREE.Vector3(-0.42, 0.2, -0.62), suave(l / dur), 0.2);
    },
    ranura(l, dur) {
      lente(30); const n = nariz(estado.s + 0.3);
      EX.macro(camara, v.set(n.x, n.y + 0.01, ZOC - 0.05), new THREE.Vector3(-0.6, 0.38, -0.75), suave(l / dur), 0.3);
    },
    porque(l, dur) {
      lente(30); const n = nariz(estado.s + 0.2);
      EX.macro(camara, v.set(n.x, n.y + 0.03, ZOC - 0.05), new THREE.Vector3(-0.55, 0.36, -0.7), suave(l / dur), 0.3);
    },
    problema(l, dur) {
      lente(32); zueco.getWorldPosition(v); v.y += 0.05; v.z += 0.02;
      EX.macro(camara, v, new THREE.Vector3(-0.42, 0.3, -0.62), suave(l / dur), 0.3);
    },
    arrastra(l, dur) {
      lente(28); zueco.getWorldPosition(v); v.y += 0.03; v.z += 0.03;
      EX.macro(camara, v, new THREE.Vector3(-0.3, 0.22, -0.4), suave(l / dur), 0.3);
    },
    cepillos(l, dur) {
      lente(34); const n = nariz(estado.s + 0.45 + l * 0.08);
      EX.macro(camara, v.set(n.x, n.y + 0.1, ZOC - 0.05), new THREE.Vector3(-0.7, 0.25, -0.45), suave(l / dur), 0.25);
    },
    desvio(l, dur) {
      lente(32); const n = nariz(estado.s + 0.22);
      EX.macro(camara, v.set(n.x, n.y + 0.07, 0.38), new THREE.Vector3(-0.45, 0.35, -0.7), suave(l / dur), 0.2);
    },
    dato(l, dur) { lente(42); mirar(-3.6 - l * 0.05, 2.2, 2.8, centroEsc); },
    blandos(l, dur) {
      lente(32); vitrina.getWorldPosition(v); v.y += 0.6;
      mirar(v.x + lerp(0.6, 0.4, suave(l / dur)), v.y + 0.25, v.z + lerp(2.2, 1.7, suave(l / dur)), v);
    },
    consejo(l, dur) {
      lente(36); const n = nariz(estado.s + 0.2);
      mirar(n.x - 0.15, n.y + lerp(1.9, 1.5, suave(l / dur)), 0.25, v.set(n.x + 0.05, n.y, 0));
    },
    cierre(l, dur) {
      lente(40); const k = suave(l / dur); const n = nariz(estado.s);
      mirar(lerp(-2.8, -5.0, k), lerp(1.3, 3.4, k), lerp(0.8, 2.8, k), v.set(lerp(n.x + 0.2, centroEsc.x, k), lerp(n.y + 1.3, centroEsc.y, k), 0));
    },
  };

  // ---------------------------------------------------------------- sonido
  function sonidos() {
    const ev = [];
    ev.push({ t: T.mito.inicio + 0.9, tipo: 'error', vol: 0.7 });
    for (let x = T.porque.inicio + 1.0; x < T.porque.fin - 0.2; x += 0.35) ev.push({ t: x, tipo: 'chispa', vol: 0.35 });
    for (let x = T.arrastra.inicio; x < T.arrastra.fin; x += 0.5) ev.push({ t: x, tipo: 'alerta', vol: 0.5 });
    ev.push({ t: T.cepillos.inicio + 0.3, tipo: 'whoosh', vol: 0.5 });
    ev.push({ t: T.desvio.inicio + 1.6, tipo: 'ding', vol: 0.7 });
    ev.push({ t: T.consejo.inicio + 1.0, tipo: 'ding', vol: 0.6 });
    let ultimo = -1;
    for (let x = tDato - 0.1; x < tDatoFin + 0.5; x += 1 / 30) {
      const val = Math.round(77 * suave(limitar((x - tDato + 0.1) / Math.max(0.4, tDatoFin - tDato + 0.3))));
      if (val !== ultimo && val % 3 === 0) { ev.push({ t: x, tipo: 'tic', vol: 0.35 }); ultimo = val; }
    }
    ev.push({ t: tDatoFin + 0.4, tipo: 'golpe', vol: 0.5 });
    return ev;
  }
  function musica() { return [{ tipo: 'curiosidad', desde: 0, hasta: T.cierre.fin }, { tipo: 'final', desde: T.cierre.inicio + 0.3 }]; }

  return {
    actualizar, planos, sonidos, musica,
    renderizar: () => cine.renderizar(),
    gancho: () => T.arrastra.inicio + 0.4,
    sinCortes: ['dato', 'consejo'],
  };
}
