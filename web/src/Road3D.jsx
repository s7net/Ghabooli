import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

const fa = (n) => Number(n).toLocaleString('fa-IR', { useGrouping: false });
const GAP = 6.5; // distance between two levels along the road
const rand = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646; // repeatable layout

// Draw text/shapes on a canvas and use it as a texture (Persian shaping comes from the browser).
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const roundRect = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };

// A flat strip that follows the curve, offset sideways: the road, its edge lines.
function ribbon(curve, n, from, to, y) {
  const pos = [], idx = [], up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i <= n; i++) {
    const u = i / n, p = curve.getPointAt(u), side = new THREE.Vector3().crossVectors(curve.getTangentAt(u), up).normalize();
    for (const o of [from, to]) pos.push(p.x + side.x * o, y, p.z + side.z * o);
    if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function makeCar() {
  const car = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color: 0xe8483b, roughness: .35, metalness: .2 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x1d2b3a, roughness: .1, metalness: .5 });
  const tire = new THREE.MeshStandardMaterial({ color: 0x1b1b1b, roughness: .9 });
  const light = new THREE.MeshStandardMaterial({ color: 0xfff6d0, emissive: 0xffe9a0, emissiveIntensity: .8 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.3, .45, 2.3), paint); body.position.y = .5;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.1, .42, 1.2), glass); cabin.position.set(0, .93, .15);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.14, .08, 1.0), paint); roof.position.set(0, 1.17, .15);
  car.add(body, cabin, roof);
  for (const [x, z] of [[-.62, .75], [.62, .75], [-.62, -.75], [.62, -.75]]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(.27, .27, .22, 18), tire);
    w.rotation.z = Math.PI / 2; w.position.set(x, .27, z); car.add(w);
  }
  for (const x of [-.42, .42]) { const l = new THREE.Mesh(new THREE.BoxGeometry(.26, .12, .04), light); l.position.set(x, .55, -1.16); car.add(l); }
  car.traverse((m) => { m.castShadow = true; });
  return car;
}

function makeBird(mat) {
  const b = new THREE.Group();
  const wingGeo = new THREE.BufferGeometry();
  wingGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -.12, 0, 0, .18, .55, 0, 0], 3));
  wingGeo.computeVertexNormals();
  const l = new THREE.Mesh(wingGeo, mat), r = new THREE.Mesh(wingGeo, mat);
  r.scale.x = -1;
  b.add(l, r);
  b.userData.wings = [l, r];
  return b;
}

export default function Road3D({ topics, progress, driveFrom, iconUrl, onPlay, onBack }) {
  const host = useRef(null);
  const api = useRef(null);
  const levels = topics.flatMap((t) => t.levels.map((l, k) => ({ ...l, topic: t, k })));
  const L = levels.length;
  const current = Math.min(levels.findIndex((l) => !(progress[l.id] >= 1)) >>> 0, L); // first unpassed (L = all done)
  const [sel, setSel] = useState(Math.min(current, L - 1));

  useEffect(() => {
    const el = host.current;
    const dark = matchMedia('(prefers-color-scheme: dark)').matches;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const C = dark
      ? { sky: 0x1c1a14, ground: 0x2c3a1e, asphalt: 0x3a3e46 }
      : { sky: 0xfff3c4, ground: 0xa9cf6a, asphalt: 0x3b3f47 };

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(C.sky);
    scene.fog = new THREE.Fog(C.sky, 40, 70);
    const camera = new THREE.PerspectiveCamera(48, 1, .1, 200);

    scene.add(new THREE.HemisphereLight(0xfff8e0, 0x6b7a3a, dark ? .9 : 1.6));
    const sun = new THREE.DirectionalLight(0xfff0c0, dark ? 1.2 : 2.4);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -25, right: 25, top: 25, bottom: -25, far: 80 });
    scene.add(sun, sun.target);

    // Road path: one control point per level, plus a start and the licence at the end.
    const pts = [];
    for (let i = 0; i <= L + 2; i++) pts.push(new THREE.Vector3(Math.sin(i * .7) * 2.6 + Math.sin(i * .23) * 1.4, 0, -i * GAP));
    const curve = new THREE.CatmullRomCurve3(pts);
    const at = (s) => curve.getPoint(Math.min(Math.max((s + 1) / (pts.length - 1), 0), 1)); // s = level index
    const len = curve.getLength(), seg = Math.ceil(len / .8);

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, len + 200), new THREE.MeshStandardMaterial({ color: C.ground, roughness: 1 }));
    ground.rotation.x = -Math.PI / 2; ground.position.z = -len / 2; ground.receiveShadow = true;
    scene.add(ground);
    const road = new THREE.Mesh(ribbon(curve, seg, -1.9, 1.9, .02), new THREE.MeshStandardMaterial({ color: C.asphalt, roughness: .85 }));
    road.receiveShadow = true;
    const shoulder = new THREE.MeshStandardMaterial({ color: 0xd9c9a0, roughness: 1 });
    const white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .6 });
    scene.add(road,
      new THREE.Mesh(ribbon(curve, seg, -2.5, -1.9, .015), shoulder), new THREE.Mesh(ribbon(curve, seg, 1.9, 2.5, .015), shoulder),
      new THREE.Mesh(ribbon(curve, seg, -1.75, -1.62, .03), white), new THREE.Mesh(ribbon(curve, seg, 1.62, 1.75, .03), white));

    // Yellow centre dashes.
    const dashN = Math.floor(len / 1.8), dash = new THREE.InstancedMesh(new THREE.BoxGeometry(.14, .02, .8), new THREE.MeshStandardMaterial({ color: 0xffd23f }), dashN);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
    for (let i = 0; i < dashN; i++) {
      const u = (i + .5) / dashN, p = curve.getPointAt(u), t = curve.getTangentAt(u);
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(t.x, t.z));
      dash.setMatrixAt(i, m4.compose(v.set(p.x, .035, p.z), q, one));
    }
    scene.add(dash);

    // Nature: trees, bushes, flowers, grass, scattered off the road.
    const R = rand(7), up = new THREE.Vector3(0, 1, 0);
    const spot = (minOff, maxOff) => {
      const u = R(), p = curve.getPointAt(u), side = new THREE.Vector3().crossVectors(curve.getTangentAt(u), up).normalize();
      return p.addScaledVector(side, (R() < .5 ? -1 : 1) * (minOff + R() * (maxOff - minOff)));
    };
    const scatter = (geo, mat, n, minOff, maxOff, scale, y, colors) => {
      const im = new THREE.InstancedMesh(geo, mat, n);
      im.castShadow = true;
      for (let i = 0; i < n; i++) {
        const p = spot(minOff, maxOff), s = scale[0] + R() * (scale[1] - scale[0]);
        q.setFromAxisAngle(up, R() * 6.28);
        im.setMatrixAt(i, m4.compose(v.set(p.x, y * s, p.z), q, new THREE.Vector3(s, s, s)));
        if (colors) im.setColorAt(i, new THREE.Color(colors[(R() * colors.length) | 0]));
      }
      scene.add(im);
    };
    const n = Math.round(L * 1.6);
    scatter(new THREE.ConeGeometry(.9, 2.6, 7), new THREE.MeshStandardMaterial({ color: 0xffffff, flatShading: true }), n, 4, 22, [.8, 1.5], 1.9, [0x3f7a3a, 0x4f8d3f, 0x2f6b3a]);
    scatter(new THREE.IcosahedronGeometry(1.1, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, flatShading: true }), n, 4, 22, [.7, 1.3], 2.2, [0x6fa84a, 0x8dbb4f, 0x5d9a45]);
    scatter(new THREE.CylinderGeometry(.14, .18, 1.2, 6), new THREE.MeshStandardMaterial({ color: 0x7a5a3a }), n * 2, 4, 22, [.8, 1.3], .6);
    scatter(new THREE.IcosahedronGeometry(.6, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, flatShading: true }), n, 3, 14, [.6, 1.1], .35, [0x5e9b41, 0x76ad4b]);
    scatter(new THREE.IcosahedronGeometry(.16, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, flatShading: true }), L * 14, 2.7, 9, [.8, 1.4], .22, [0xff7aa8, 0xffffff, 0xb07cff, 0xffa23a, 0xff5a5a, 0xffd23f]);
    scatter(new THREE.ConeGeometry(.08, .5, 4), new THREE.MeshStandardMaterial({ color: 0x5f9a3e }), L * 18, 2.6, 12, [.7, 1.3], .25);
    scatter(new THREE.DodecahedronGeometry(.45, 0), new THREE.MeshStandardMaterial({ color: 0xb8ad98, flatShading: true }), Math.round(L / 2), 3, 16, [.5, 1.2], .2);

    // Birds circling over the road.
    const birdMat = new THREE.MeshBasicMaterial({ color: dark ? 0xe8e0c8 : 0x3b3f47, side: THREE.DoubleSide });
    const birds = Array.from({ length: Math.max(8, Math.round(L / 4)) }, (_, i) => {
      const b = makeBird(birdMat);
      b.userData.c = at(R() * L); b.userData.r = 3 + R() * 6; b.userData.h = 6 + R() * 4; b.userData.ph = R() * 6.28; b.userData.sp = .3 + R() * .3;
      scene.add(b);
      return b;
    });

    // Level markers: a painted pad on the road plus that level's own road sign beside it.
    const nodes = [], pickable = [], loader = new THREE.TextureLoader();
    const pad = (l, i) => canvasTex(256, 256, (g) => {
      const locked = i > current, done = progress[l.id] >= 1;
      g.fillStyle = locked ? '#8f8a7c' : done ? '#ffd23f' : '#ffffff';
      g.beginPath(); g.arc(128, 128, 116, 0, 7); g.fill();
      g.lineWidth = 14; g.strokeStyle = '#23262c'; g.stroke();
      g.fillStyle = '#23262c'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '900 120px Vazirmatn, sans-serif'; g.fillText(fa(i + 1), 128, 140);
    });
    const plate = (l, i, image) => canvasTex(256, 330, (g) => {
      const locked = i > current, st = progress[l.id] || 0;
      g.fillStyle = '#ffffff'; roundRect(g, 8, 8, 240, 240, 44); g.fill();
      g.lineWidth = 10; g.strokeStyle = i === current ? '#ffb300' : '#23262c'; g.stroke();
      if (image) { g.globalAlpha = locked ? .35 : 1; g.drawImage(image, 34, 34, 188, 188); g.globalAlpha = 1; }
      if (locked) {
        g.fillStyle = '#23262c'; roundRect(g, 98, 120, 60, 48, 8); g.fill();
        g.lineWidth = 10; g.beginPath(); g.arc(128, 120, 20, Math.PI, 0); g.stroke();
      }
      g.font = '56px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      for (let k = 0; k < 3; k++) { g.fillStyle = k < st ? '#ffb300' : '#00000038'; g.fillText('★', 68 + k * 60, 296); }
    });
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x9aa0a8, metalness: .6, roughness: .4 });
    levels.forEach((l, i) => {
      const p = at(i), t = curve.getTangent((i + 1) / (pts.length - 1)), side = new THREE.Vector3().crossVectors(t, up).normalize();
      const disc = new THREE.Mesh(new THREE.CircleGeometry(1.25, 40), new THREE.MeshStandardMaterial({ map: pad(l, i), roughness: .6, transparent: true }));
      disc.rotation.x = -Math.PI / 2; disc.position.set(p.x, .05, p.z); disc.receiveShadow = true;
      const b = p.clone().addScaledVector(side, (i % 2 ? 1 : -1) * 3.3);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, 2.4, 8), poleMat);
      pole.position.set(b.x, 1.2, b.z); pole.castShadow = true;
      const sign = new THREE.Sprite(new THREE.SpriteMaterial({ map: plate(l, i, null) }));
      loader.load(iconUrl(l.icon), (tx) => { sign.material.map.dispose(); sign.material.map = plate(l, i, tx.image); sign.material.needsUpdate = true; });
      sign.scale.set(2.2, 2.84, 1); sign.position.set(b.x, 3.2, b.z); sign.center.set(.5, .3);
      disc.userData.i = sign.userData.i = i;
      scene.add(disc, pole, sign);
      nodes.push({ disc, sign });
      pickable.push(disc, sign);

      // Topic name painted across the road where a new topic begins.
      if (l.k === 0) {
        const name = new THREE.Mesh(new THREE.PlaneGeometry(3.6, .72), new THREE.MeshBasicMaterial({ transparent: true, map: canvasTex(640, 128, (g) => {
          g.fillStyle = '#23262ccc'; roundRect(g, 0, 8, 640, 112, 56); g.fill();
          g.fillStyle = '#ffd23f'; g.font = '800 54px Vazirmatn, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
          g.fillText(l.topic.name, 320, 68, 600);
        }) }));
        const q2 = at(i - .5);
        name.rotation.set(-Math.PI / 2, 0, Math.atan2(-t.x, -t.z));
        name.position.set(q2.x, .06, q2.z);
        scene.add(name);
      }
    });

    // Finish: a chequered line across the road and the driving licence waiting past it.
    const fin = at(L + .2), ft = curve.getTangent(Math.min(1, (L + 1.2) / (pts.length - 1)));
    const line = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 1.2), new THREE.MeshStandardMaterial({ map: canvasTex(380, 120, (g) => {
      for (let x = 0; x < 380; x += 30) for (let y = 0; y < 120; y += 30) { g.fillStyle = (x / 30 + y / 30) % 2 ? '#ffffff' : '#23262c'; g.fillRect(x, y, 30, 30); }
    }) }));
    line.rotation.set(-Math.PI / 2, 0, Math.atan2(-ft.x, -ft.z));
    line.position.set(fin.x, .05, fin.z);
    const lp = at(L + .9);
    const licence = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(680, 430, (g) => {
      const gr = g.createLinearGradient(0, 0, 680, 430); gr.addColorStop(0, '#ffe58f'); gr.addColorStop(1, '#ffd23f');
      g.fillStyle = gr; roundRect(g, 0, 0, 680, 430, 36); g.fill();
      g.lineWidth = 8; g.strokeStyle = '#23262c'; g.stroke();
      g.fillStyle = '#23262c'; roundRect(g, 0, 0, 680, 92, [36, 36, 0, 0]); g.fill();
      g.fillStyle = '#ffd23f'; g.font = '800 46px Vazirmatn, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
      g.fillText('گواهی‌نامه رانندگی', 340, 50);
      g.fillStyle = '#ffffffaa'; roundRect(g, 460, 130, 180, 230, 20); g.fill();
      g.fillStyle = '#23262c'; g.beginPath(); g.arc(550, 210, 44, 0, 7); g.fill(); roundRect(g, 485, 262, 130, 90, 50); g.fill();
      g.fillStyle = '#23262c88'; for (let k = 0; k < 4; k++) { roundRect(g, 60, 150 + k * 52, k % 2 ? 260 : 340, 22, 11); g.fill(); }
      g.fillStyle = '#23262c'; g.font = '900 54px Vazirmatn, sans-serif'; g.fillText('قبولی!', 200, 380);
    }) }));
    licence.scale.set(4.2, 2.65, 1);
    licence.position.set(lp.x, 2.2, lp.z);
    scene.add(line, licence);

    // The car stands just before the next level; after a pass it drives up from the old spot.
    const car = makeCar();
    scene.add(car);
    const carTo = Math.min(current, L) - .45;
    let carS = driveFrom === current - 1 && !still ? driveFrom - .45 : carTo; // only a fresh pass drives
    const placeCar = (s) => {
      const p = at(s), a = at(s + .05);
      car.position.set(p.x - 0.0, .02, p.z);
      car.rotation.y = Math.atan2(p.x - a.x, p.z - a.z);
    };
    placeCar(carS);

    // Camera follows a target point along the road; wheel, drag and taps move it.
    let target = Math.min(current, L - 1), camS = target - 2, lastSel = -1;
    const resize = () => {
      const w = el.clientWidth, h = el.clientHeight;
      renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize); ro.observe(el);
    const clamp = (s) => Math.min(Math.max(s, 0), L);
    api.current = { go: (i) => { target = clamp(i); } };

    const onWheel = (e) => { e.preventDefault(); target = clamp(target - e.deltaY * .006); }; // scroll up = drive forward
    let drag = null;
    const onDown = (e) => { drag = { y: e.clientY, x: e.clientX, t: target, moved: false }; el.setPointerCapture(e.pointerId); };
    const onMove = (e) => {
      if (!drag) return;
      const dy = e.clientY - drag.y;
      if (Math.abs(dy) > 6 || Math.abs(e.clientX - drag.x) > 6) drag.moved = true;
      target = clamp(drag.t + dy * .02);
    };
    const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
    const onUp = (e) => {
      if (drag && !drag.moved) {
        const r = el.getBoundingClientRect();
        ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
        ray.setFromCamera(ndc, camera);
        const hit = ray.intersectObjects(pickable)[0];
        if (hit) target = hit.object.userData.i;
      }
      drag = null;
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);

    const clock = new THREE.Clock();
    let raf;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(clock.getDelta(), .05), time = clock.elapsedTime;
      camS += (target - camS) * (still ? 1 : Math.min(1, dt * 4));
      // Look a little past the selected level so it sits above the bottom card, with the car in view below it.
      // Seen from above with a slight tilt; the road runs bottom → top and the car sits low on screen.
      const look = at(camS - .15);
      camera.position.set(look.x, 30, look.z + 8);
      camera.lookAt(look.x, 0, look.z);
      sun.position.set(look.x + 12, 22, look.z + 14); sun.target.position.copy(look);

      if (carS < carTo) { carS = Math.min(carTo, carS + dt * 1.1); placeCar(carS); if (carS < carTo) target = Math.max(target, carS); }
      if (!still) {
        car.position.y = .02 + Math.abs(Math.sin(time * 9)) * .02;
        const cur = nodes[current];
        if (cur) { const k = 1 + Math.sin(time * 3) * .06; cur.sign.scale.set(2.2 * k, 2.84 * k, 1); }
        licence.position.y = 2.2 + Math.sin(time * 1.5) * .25;
        for (const b of birds) {
          const d = b.userData, a = time * d.sp + d.ph;
          b.position.set(d.c.x + Math.cos(a) * d.r, d.h + Math.sin(time * 2 + d.ph) * .3, d.c.z + Math.sin(a) * d.r);
          b.rotation.y = -a;
          const f = Math.sin(time * 10 + d.ph) * .6;
          d.wings[0].rotation.z = f; d.wings[1].rotation.z = -f;
        }
      }
      const near = Math.min(Math.round(target), L - 1);
      if (near !== lastSel) { lastSel = near; setSel(near); }
      renderer.render(scene, camera);
    };
    document.fonts.ready.then(tick);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      el.removeEventListener('wheel', onWheel);
      scene.traverse((o) => {
        o.geometry?.dispose();
        for (const m of [].concat(o.material || [])) { m.map?.dispose(); m.dispose(); }
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
    // Built once per visit; progress only changes while the road is closed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const l = levels[sel], st = progress[l.id] || 0, locked = sel > current;
  return (
    <div className="road3d">
      <div className="r3-canvas" ref={host} aria-hidden="true" />
      <header className="r3-top">
        <md-icon-button aria-label="بازگشت" onClick={onBack}>
          <svg viewBox="0 0 24 24"><path d="m14 18-6-6 6-6 1.4 1.4-4.6 4.6 4.6 4.6Z" transform="rotate(180 12 12)" /></svg>
        </md-icon-button>
        <b>مسیر گواهی‌نامه</b>
        <span className="r3-count">{fa(Math.min(current, L))} از {fa(L)}</span>
      </header>
      <section className="r3-card" aria-live="polite">
        <md-icon-button aria-label="مرحله قبل" disabled={sel === 0} onClick={() => api.current?.go(sel - 1)}>
          <svg viewBox="0 0 24 24"><path d="M10 6 8.6 7.4 13.2 12l-4.6 4.6L10 18l6-6Z" /></svg>
        </md-icon-button>
        <div className="r3-info">
          <small>{l.topic.name}</small>
          <b>مرحله {fa(sel + 1)}، {fa(l.items.length)} سؤال</b>
          <span className="r3-stars" aria-label={`${fa(st)} ستاره`}>{[0, 1, 2].map((k) => <i key={k} className={k < st ? 'on' : ''}>★</i>)}</span>
        </div>
        <md-icon-button aria-label="مرحله بعد" disabled={sel >= L - 1} onClick={() => api.current?.go(sel + 1)}>
          <svg viewBox="0 0 24 24"><path d="m14 18-6-6 6-6 1.4 1.4-4.6 4.6 4.6 4.6Z" /></svg>
        </md-icon-button>
        {locked
          ? <p className="r3-lock">اول مرحله {fa(current + 1)} رو رد کن تا این باز بشه.</p>
          : <md-filled-button onClick={() => onPlay(l)}>{st ? 'دوباره بازی کن' : 'شروع مرحله'}</md-filled-button>}
      </section>
    </div>
  );
}
