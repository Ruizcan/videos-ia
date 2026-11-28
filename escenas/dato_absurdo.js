// Escena GENÉRICA para los videos cómicos "dato absurdo". No hay que programar nada por video:
// el guion elige las piezas en "parametros":
//   lugar:    zoologico | calle | playa | sala            (cartel: texto opcional del letrero)
//   objeto:   arepa | empanada | pizza | helado | celular | cafe | perro_caliente   (lo que TÚ tiene en la mano)
//   amenaza:  hipopotamo | elefante | vaca | ballena | piano | yunque | carro | bus
//   impacto:  sienta (animales) | cae (animales u objetos) | atropella (carro, bus)
// Planos (en este orden en el guion): intro, amenaza, impacto, lugar, remate, cierre.
// Anclas para etiquetas: "tu", "cosa", "amenaza".
import * as C from '../motor/catalogo.js';

export default function crear(ctx) {
  const { THREE, escena, camara, kit, T, anclas, job } = ctx;
  const { tramo, lerp, suave, limitar } = kit;
  const P = { lugar: 'zoologico', objeto: 'arepa', amenaza: 'hipopotamo', impacto: 'sienta', ...(job.parametros || {}) };
  const validos = C.IMPACTOS_VALIDOS[P.amenaza] || [];
  if (!validos.includes(P.impacto)) P.impacto = validos[0];

  // ---------- piezas ----------
  const lugar = C.crearLugar(escena, kit, P.lugar, P.cartel);
  const yo = kit.crearPersonaje(escena);
  anclas.tu = yo.anclaCabeza; yo.anclaCabeza.userData.alturaEtiqueta = 0.15;
  const cosaMano = C.crearCosa(yo.mano, P.objeto);
  cosaMano.rotation.set(...cosaMano.userData.enMano); cosaMano.position.set(0, 0.02, 0.05);
  const cosaSuelta = C.crearCosa(escena, P.objeto, true); cosaSuelta.visible = false;
  const anclaCosa = new THREE.Object3D(); anclaCosa.position.set(0.3, 1.25, 0.5); yo.grupo.add(anclaCosa);
  anclaCosa.userData.alturaEtiqueta = 0; anclas.cosa = anclaCosa;

  const a = C.crearAmenaza(escena, P.amenaza);
  anclas.amenaza = a.ancla; a.ancla.userData.alturaEtiqueta = 0.1;
  const s = limitar(Math.max(a.L, a.H * 1.6) / 4.5, 0.75, 1.9); // escala de cámara según el tamaño
  const esAnimal = a.clase === 'animal';
  const IMP = P.impacto;

  // sombra que crece cuando algo cae del cielo
  const sombra = new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthWrite: false }));
  sombra.rotation.x = -Math.PI / 2; sombra.position.y = 0.03; escena.add(sombra);
  // polvo
  const polvo = Array.from({ length: 16 }, (_, i) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 8), new THREE.MeshStandardMaterial({ color: lugar.polvo, transparent: true, opacity: 0, depthWrite: false, roughness: 1 }));
    const ang = (i / 16) * Math.PI * 2; m.userData.dir = new THREE.Vector3(Math.cos(ang), 0, Math.sin(ang)); escena.add(m); return m;
  });
  // manita que sale debajo del objeto (cierre cuando no es un animal)
  const manita = new THREE.Group(); escena.add(manita); manita.visible = false;
  kit.malla(new THREE.CapsuleGeometry(0.085, 0.5, 6, 10), 0xf07a45, 0, 0.25, 0, manita);
  kit.malla(new THREE.SphereGeometry(0.11, 14, 10), 0xe9b48f, 0, 0.6, 0, manita);
  kit.malla(new THREE.CapsuleGeometry(0.035, 0.1, 4, 8), 0xe9b48f, 0, 0.75, 0, manita);

  // ---------- línea de tiempo (sale de los tiempos reales de la voz) ----------
  const A = T.amenaza, I = T.impacto, R = T.remate, CI = T.cierre;
  const dI = I.fin - I.inicio;
  const ESTAR = new THREE.Vector3(0, 0, 0.2);
  let golpe, tAplasta, tVuela, ATERRIZA, xSentado = 0, xLlega = 0, xInicio = 0, tLlega = 0, tGira = 0, tRetro = 0;

  if (IMP === 'sienta') {
    xSentado = -a.L * 0.3; xLlega = xSentado - 2.4; xInicio = xLlega - 7;
    tLlega = I.inicio + 0.15 * dI; tGira = I.inicio + 0.45 * dI; tRetro = I.inicio + 0.75 * dI;
    golpe = Math.min(I.fin + 0.15, T.lugar.fin - 0.2);
    tAplasta = (tRetro + golpe) / 2; tVuela = tRetro;
    ATERRIZA = new THREE.Vector3(xSentado - a.L * 0.42, 0.06, 1.35);
  } else if (IMP === 'cae') {
    golpe = I.inicio + 0.55 * dI; tAplasta = golpe - 0.06; tVuela = golpe - 0.12;
    ATERRIZA = esAnimal ? new THREE.Vector3(a.L * 0.42 + 0.3, 0.06, 1.35) : new THREE.Vector3(1.9, 0.06, 1.5);
  } else { // atropella
    golpe = I.inicio + 0.5 * dI; tAplasta = golpe; tVuela = golpe;
    ATERRIZA = new THREE.Vector3(-2.2, 0.06, 1.6);
  }
  const tCae = tVuela + 0.6;
  const tGiraCabeza = CI.inicio + 0.6, tTraga = CI.inicio + 1.4;
  const corteRemate = R.inicio + 0.55 * (R.fin - R.inicio);
  const zCae = Math.min(0, 1.0 - a.W / 2 - 0.1);
  const velAtropella = 14 / Math.max(0.2, golpe - I.inicio);
  const tmp = new THREE.Vector3();

  function ponerAmenaza(t) {
    const fase = t * 7;
    let caminando = false;
    a.grupo.rotation.set(0, 0, 0); a.pivote.rotation.set(0, 0, 0); a.pivote.position.y = 0;
    const [ex, ey, ez] = a.panza.userData.escala;
    const rebote = t > golpe ? Math.exp(-(t - golpe) * 6) * Math.sin((t - golpe) * 28) * 0.06 : 0;
    a.panza.scale.set(ex * (1 + rebote), ey * (1 - rebote), ez * (1 + rebote));

    if (IMP === 'sienta') {
      let x = xInicio;
      if (t >= A.inicio) x = lerp(xInicio, xLlega, limitar((t - A.inicio) / (tLlega - A.inicio)));
      if (t >= tGira) x = lerp(xLlega, xSentado, tramo(t, tGira, tRetro));
      a.grupo.position.set(x, 0, 0);
      a.grupo.rotation.y = Math.PI * tramo(t, tLlega, tGira);
      caminando = t >= A.inicio && t < tRetro;
      const k = tramo(t, tRetro, golpe);
      a.pivote.rotation.z = 0.42 * k;
      a.pivote.position.y = -0.55 * (a.H / 2.6) * k;
      a.patas.forEach((p, i) => { p.rotation.z = (caminando ? Math.sin(fase + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI : 0)) * 0.35 : 0) + (i > 1 ? -1.2 : -0.4) * k; });
      a.cuerpo.position.y = caminando ? Math.abs(Math.sin(fase)) * 0.06 : 0;
    } else if (IMP === 'cae') {
      const alto = t < A.inicio ? 80 : t < I.inicio ? lerp(20, 8, limitar((t - A.inicio) / (A.fin - A.inicio))) : lerp(8, 0, Math.pow(limitar((t - I.inicio) / (golpe - I.inicio)), 1.6));
      a.grupo.position.set(0, alto, zCae);
      const enAire = t < golpe;
      a.grupo.rotation.set(enAire ? Math.sin(t * 3) * 0.25 : 0, 0.3, enAire ? Math.cos(t * 2.3) * 0.2 : 0);
      a.patas.forEach((p, i) => { p.rotation.z = enAire ? Math.sin(t * 22 + i) * 0.6 : 0; });
      sombra.position.set(0, 0.03, zCae);
      sombra.scale.setScalar(Math.max(a.L, a.W) * 0.55 * (0.4 + 0.6 * limitar(1 - alto / 30)));
      sombra.material.opacity = enAire && t > A.inicio ? 0.45 * limitar(1 - alto / 40) : 0;
    } else {
      let x = -90;
      if (t >= A.inicio && t < I.inicio) x = lerp(-60, -14, limitar((t - A.inicio) / (A.fin - A.inicio)));
      else if (t >= I.inicio && t < golpe) x = -14 + velAtropella * (t - I.inicio);
      else if (t >= golpe) x = velAtropella * 0.5 * (1 - Math.exp(-(t - golpe) / 0.5)) + a.L / 2;
      a.grupo.position.set(x, 0, 0.2);
      const giro = t < golpe ? t * velAtropella / a.radioRueda : (golpe * velAtropella + velAtropella * 0.5 * (1 - Math.exp(-(t - golpe) / 0.5))) / a.radioRueda;
      a.ruedas.forEach(r => { r.rotation.z = -giro; });
      // salto al pasar por encima y frenazo (se inclina hacia adelante)
      const d = t - golpe;
      a.cuerpo.position.y = d > -0.12 && d < 0.12 ? Math.cos(d / 0.12 * Math.PI / 2) * 0.18 : 0;
      a.pivote.rotation.z = d > 0 ? -0.06 * Math.exp(-d * 3) * Math.sin(d * 10 + 1) : 0;
    }

    // cabeza / ojos / orejas / boca
    if (a.cabeza) {
      const haciaCam = IMP === 'sienta' ? 0.8 : -0.8;
      a.cabeza.rotation.y = lerp(0, haciaCam, tramo(t, CI.inicio + 0.1, tGiraCabeza));
      a.cabeza.rotation.z = (IMP === 'sienta' ? -0.35 * tramo(t, tRetro, golpe) : 0) + Math.sin(t * 2.2) * 0.03;
    }
    if (a.hocico) {
      const [hx, hy, hz] = a.hocico.userData.escala;
      const abre = tramo(t, tGiraCabeza, tTraga - 0.15) * (1 - tramo(t, tTraga, tTraga + 0.12));
      const mastica = t > tTraga && t < tTraga + 1.2 ? Math.abs(Math.sin((t - tTraga) * 14)) * 0.18 : 0;
      a.hocico.scale.set(hx, hy * (1 + (esAnimal ? 0.35 * abre - mastica : 0)), hz);
    }
    if (a.trompa) a.trompa.forEach((seg, i) => { seg.rotation.z = 0.12 + Math.sin(t * 2 + i * 0.6) * 0.08; });
    a.orejas.forEach((o, i) => { o.rotation.x = Math.sin(t * 9 + i) * 0.4; });
    const parpadeo = (t % 2.7) < 0.12 || (t > tTraga + 0.3 && t < tTraga + 0.45);
    a.ojos.forEach(o => { o.scale.y = parpadeo ? 0.15 : 1; });
  }

  function ponerPersonaje(t) {
    if (t < tAplasta) {
      yo.grupo.rotation.set(0, 0, 0); yo.grupo.scale.set(1, 1, 1);
      yo.caminar(0, 0); yo.grupo.position.copy(ESTAR);
      const mordisco = Math.max(0, Math.sin(t * 5.2)) ** 3;
      const asustado = tramo(t, I.inicio, I.inicio + 0.3);
      yo.comer(lerp(mordisco, 0.15, asustado));
      const mirarA = IMP === 'cae' ? 0 : -0.9;
      yo.cabeza.rotation.y = lerp(Math.sin(t * 1.3) * 0.15, mirarA, Math.max(asustado, tramo(t, A.fin - 0.4, A.fin)));
      const arriba = IMP === 'cae' ? tramo(t, A.inicio, A.inicio + 0.5) * 0.6 : IMP === 'sienta' ? 0.45 * tramo(t, tGira, tRetro) : 0;
      yo.cabeza.rotation.x = lerp(yo.cabeza.rotation.x, -arriba, 1);
      yo.boca.scale.set(1, lerp(1, -1.2, Math.max(asustado, IMP === 'cae' ? tramo(t, A.inicio, A.inicio + 0.4) : 0)), 1);
    } else if (IMP === 'atropella') {
      // aplastado como calcomanía; en el cierre se despega del piso y se para (plano como un cartón)
      const kParar = tramo(t, CI.inicio + 0.5, CI.inicio + 1.1);
      const tambaleo = kParar > 0 ? Math.sin((t - CI.inicio) * 9) * 0.12 * (1 - kParar * 0.5) : 0;
      yo.caminar(0, 0);
      yo.grupo.position.set(0, 0.02 + 0.0 * kParar, 0.2 + 1.0 * (1 - kParar));
      yo.grupo.rotation.set(lerp(-Math.PI / 2, 0, kParar), 0, tambaleo);
      yo.grupo.scale.set(1.25, 1.05, 0.06);
      yo.cabeza.rotation.set(0, 0, 0);
    } else {
      const pataleo = t > corteRemate && t < R.fin ? 0.35 * (0.5 + 0.5 * Math.sin(t * 3)) : 0;
      yo.caminar(t * 26, pataleo);
      yo.grupo.position.set(0, 0.12, 1.05);
      yo.grupo.rotation.set(-Math.PI / 2, 0, 0);
      yo.grupo.scale.set(1, 1, 0.5);
    }
    yo.parpadear((t % 3.1) < 0.1);
  }

  function ponerCosa(t) {
    cosaMano.visible = t < tVuela;
    const seCome = esAnimal;
    cosaSuelta.visible = t >= tVuela && (!seCome || t < tTraga);
    if (t >= tVuela && (!seCome || t < tGiraCabeza)) {
      const k = limitar((t - tVuela) / (tCae - tVuela));
      const desde = new THREE.Vector3(0.35, 1.8, 0.6);
      cosaSuelta.position.lerpVectors(desde, ATERRIZA, k);
      cosaSuelta.position.y += Math.sin(k * Math.PI) * 1.4;
      cosaSuelta.rotation.set(k < 1 ? k * Math.PI * 4 : 0, 0.6, 0);
      cosaSuelta.scale.setScalar(1);
    } else if (seCome && t >= tGiraCabeza && t < tTraga) {
      const k = tramo(t, tGiraCabeza + 0.15, tTraga);
      a.boca.getWorldPosition(tmp);
      cosaSuelta.position.lerpVectors(ATERRIZA, tmp, k);
      cosaSuelta.position.y += Math.sin(k * Math.PI) * 0.9;
      cosaSuelta.rotation.set(k * Math.PI * 3, 0.6, 0);
      cosaSuelta.scale.setScalar(1 - 0.4 * k);
    }
  }

  function ponerExtras(t) {
    const kPolvo = limitar((t - golpe + 0.05) / 0.9);
    const cx = IMP === 'sienta' ? xSentado + a.L * 0.15 : 0;
    polvo.forEach((p, i) => {
      const r = Math.max(1.2, a.L * 0.4) + kPolvo * 2.2;
      p.position.set(cx + p.userData.dir.x * r, 0.25 + kPolvo * 0.5 + (i % 3) * 0.1, 0.2 + p.userData.dir.z * r * 0.8);
      p.scale.setScalar(0.8 + kPolvo * 1.8);
      p.material.opacity = t > golpe - 0.05 ? 0.75 * (1 - kPolvo) : 0;
    });
    // manita con pulgar arriba (objetos que caen)
    manita.visible = IMP === 'cae' && !esAnimal && t > CI.inicio + 0.3;
    if (manita.visible) {
      const k = kit.rebote(limitar((t - CI.inicio - 0.3) / 0.5));
      manita.position.set(0.55, -0.7 + 0.75 * k, 1.05);
      manita.rotation.z = Math.sin(t * 7) * 0.15;
    }
  }

  function actualizar(t) {
    ponerAmenaza(t); ponerPersonaje(t); ponerCosa(t); ponerExtras(t);
  }

  // ---------- sonido ----------
  function sonidos() {
    const ev = [];
    if (IMP === 'sienta') {
      for (let x = A.inicio + 0.1; x < tLlega; x += 0.45) ev.push({ t: x, tipo: 'paso', vol: 0.55 });
      for (let x = tGira; x < tRetro; x += 0.3) ev.push({ t: x, tipo: 'paso', vol: 0.45 });
    } else if (IMP === 'cae') {
      ev.push({ t: Math.max(A.inicio, golpe - 1.6), tipo: 'caida', vol: 0.6 });
    } else {
      ev.push({ t: A.inicio, tipo: 'motor', vol: 0.6 });
      ev.push({ t: I.inicio + 0.05, tipo: 'claxon', vol: 0.7 });
      ev.push({ t: golpe + 0.05, tipo: 'frenazo', vol: 0.6 });
    }
    ev.push({ t: tAplasta, tipo: 'plop', vol: 0.7 });
    ev.push({ t: tVuela, tipo: 'silbido', vol: 0.45 });
    ev.push({ t: golpe - 0.03, tipo: 'golpe', vol: 1.0 });
    ev.push({ t: tCae, tipo: 'plop', vol: 0.35 });
    ev.push({ t: corteRemate, tipo: 'whoosh', vol: 0.25 });
    if (esAnimal) { ev.push({ t: tTraga - 0.05, tipo: 'mordisco', vol: 0.9 }); ev.push({ t: tTraga + 0.5, tipo: 'trago', vol: 0.8 }); }
    else if (IMP === 'cae') ev.push({ t: CI.inicio + 0.35, tipo: 'boing', vol: 0.7 });
    else { ev.push({ t: CI.inicio + 0.55, tipo: 'boing', vol: 0.7 }); ev.push({ t: CI.inicio + 1.6, tipo: 'claxon', vol: 0.4 }); }
    return ev;
  }
  function musica() {
    const antes = job.palabras.filter(p => p.fin <= R.inicio + 0.01);
    const corte = antes.length ? antes[antes.length - 1].fin + 0.05 : R.inicio;
    const remateGag = esAnimal ? tTraga + 0.2 : CI.inicio + 0.6;
    return [{ tipo: 'suspenso', desde: 0, hasta: corte }, { tipo: 'final', desde: remateGag }];
  }

  // ---------- cámaras ----------
  const mirar = (px, py, pz, lx, ly, lz) => { camara.position.set(px, py, pz); camara.lookAt(lx, ly, lz); };
  const lente = f => { if (camara.fov !== f) { camara.fov = f; camara.updateProjectionMatrix(); } };
  const sacudir = (t) => {
    const d = t - golpe;
    if (d > 0 && d < 0.6) { const f = Math.exp(-d * 7) * 0.14 * s; camara.position.x += Math.sin(d * 70) * f; camara.position.y += Math.cos(d * 63) * f; }
  };

  const planos = {
    intro(l, dur) {
      const k = suave(l / dur); lente(36);
      mirar(lerp(1.3, 0.8, k), lerp(2.25, 2.1, k), lerp(3.6, 2.7, k), 0.1, 1.75, 0.2);
    },
    amenaza(l, dur, t) {
      const k = suave(l / dur);
      if (IMP === 'sienta') {
        lente(42); const hx = a.grupo.position.x;
        mirar(hx + 5.0 * s - l * 0.3, 1.6 * s + 0.4, 6.0 * s, hx + 0.5, a.H * 0.6, 0);
      } else if (IMP === 'cae') {
        // contrapicado: la cabeza de TÚ abajo y la amenaza bajando hacia la cámara
        lente(56); const y = a.grupo.position.y;
        mirar(1.1 + 0.4 * s, 1.3, 2.4 + 0.8 * s, 0, 2.1 + (y - 2.1) * 0.72, zCae * 0.7);
      } else {
        lente(40);
        mirar(lerp(2.6, 2.2, k), 1.1, 3.4, -14, 1.2, 0.2);
      }
    },
    impacto(l, dur, t) {
      lente(46); const k = suave(l / dur);
      if (IMP === 'sienta') {
        const cx = Math.min(-0.2, (a.grupo.position.x + 0.6) / 2);
        mirar(cx + 1.2, lerp(2.4, 2.8, k) * s, lerp(9.6, 10.2, k) * s, cx, 1.3 * s, 0);
      } else if (IMP === 'cae') {
        mirar(2.0, 2.4, 9.0 * s, 0, 2.6 * s, 0);
      } else {
        mirar(lerp(-1, 1, k), 2.0, 11.5, 0, 1.3, 0.2);
      }
      sacudir(t);
    },
    lugar(l, dur, t) {
      lente(42); const k = suave(l / dur);
      const m = new THREE.Vector3(lugar.cartel.x * 0.5, 1.6, Math.min(0, lugar.cartel.z * 0.4));
      mirar(m.x + lerp(1.6, 1.0, k), lerp(3.2, 2.9, k), lerp(11.5, 10.8, k) * Math.max(1, s * 0.8), m.x, m.y, m.z);
      sacudir(t);
    },
    remate(l, dur, t) {
      if (t < corteRemate) { // A: la cosa mordida en el suelo
        lente(34); const k = suave(l / (corteRemate - R.inicio));
        mirar(ATERRIZA.x + lerp(1.3, 0.9, k), lerp(0.75, 0.55, k), ATERRIZA.z + lerp(2.0, 1.5, k), ATERRIZA.x, 0.15, ATERRIZA.z - 0.3);
      } else {               // B: el pobre TÚ
        lente(36); const k = suave((t - corteRemate) / (R.fin - corteRemate));
        if (IMP === 'atropella') mirar(lerp(1.3, 1.0, k), lerp(3.0, 2.6, k), lerp(2.8, 2.4, k), 0, 0, 0.9);
        else mirar(lerp(1.7, 1.45, k), 0.45, lerp(2.7, 2.45, k), 0, 0.22, 0.95);
      }
    },
    cierre(l, dur) {
      lente(40); const k = suave(l / dur);
      if (esAnimal && a.cabeza) {
        a.cabeza.getWorldPosition(tmp);
        const lado = IMP === 'sienta' ? -1 : 1;
        mirar(tmp.x + lado * lerp(2.6, 2.2, k) * s, tmp.y - 0.1, tmp.z + lerp(5.6, 4.9, k) * s, tmp.x, tmp.y - 0.7, tmp.z + 0.4);
      } else if (IMP === 'cae') {
        mirar(lerp(2.2, 1.8, k), 1.5, lerp(4.6, 4.0, k) + a.W * 0.3, 0.2, 0.6, 0.6);
      } else {
        // de lado, para que se note que quedó plano como un cartón
        mirar(lerp(4.8, 4.3, k), 1.7, lerp(3.4, 3.0, k), 0, 1.25, 0.2);
      }
    },
  };

  return {
    actualizar, planos, sonidos, musica,
    gancho: () => golpe - 0.5,
    sinCortes: ['remate'],
  };
}
