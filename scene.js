// Headline Numbers — one persistent 3D scene that tells the mission while you scroll.
// Chapters: 0 noise of the news → 1 one number → 2 checked at the source → 3 explained (chart) → 4 five series → 5 the № mark.
// Vanilla Three.js (MIT, self-hosted). One InstancedMesh, no textures, pauses off-screen, honours prefers-reduced-motion.
import * as THREE from './three.module.min.js';

const canvas = document.getElementById('scene');
const chapters = [...document.querySelectorAll('[data-chapter]')];
const counter = document.getElementById('count');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = matchMedia('(max-width: 860px)').matches;
const fail = () => document.documentElement.classList.add('no3d');

try {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x0b0f17, 18, 36);
  const camera = new THREE.PerspectiveCamera(small ? 50 : 38, 1, 0.1, 100);
  scene.add(new THREE.HemisphereLight(0xfff1cc, 0x6a4200, 1.05));
  const key = new THREE.DirectionalLight(0xffffff, 2.0); key.position.set(6, 10, 9); scene.add(key);
  const rim = new THREE.PointLight(0xffd43b, 30, 30); rim.position.set(-6, 6, -3); scene.add(rim);
  const back = new THREE.DirectionalLight(0xffe7a0, 1.2); back.position.set(-4, 3, -8); scene.add(back); // rand-licht: blokjes lezen scherp

  const N = small ? 500 : 900;
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0 });
  const mesh = new THREE.InstancedMesh(geo, mat, N);
  const group = new THREE.Group(); group.add(mesh); scene.add(group);

  // ---------- layouts: per instance a position, a size and a colour (0 dim, 1 yellow, 2 paper) ----------
  const rnd = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
  const L = [];
  const make = () => ({ p: new Float32Array(N * 3), s: new Float32Array(N * 3), c: new Uint8Array(N) });
  const put = (l, i, x, y, z, sx, sy, sz, c) => { l.p.set([x, y, z], i * 3); l.s.set([sx, sy, sz], i * 3); l.c[i] = c; };
  const park = (l, i) => put(l, i, (rnd() - 0.5) * 6, -6, (rnd() - 0.5) * 3, 0.01, 0.01, 0.01, 0); // unused: sink out of view

  // 0 — the noise of the news: scattered fragments, a few already yellow
  { const l = make(); for (let i = 0; i < N; i++) { const z = (rnd() - 0.5) * 9; const sz = 0.08 + rnd() * 0.22; put(l, i, small ? (rnd() - 0.5) * 9 : rnd() * 9.5 - 2.6, rnd() * 9 - 2.5, z, sz, sz * (0.5 + rnd() * 2.5), sz, rnd() < 0.08 ? 1 : 0); } L.push(l); }
  // 1 — one number: everything collapses into one yellow column
  { const l = make(), side = 5, cell = 0.2; for (let i = 0; i < N; i++) { const layer = Math.floor(i / (side * side)), k = i % (side * side);
      put(l, i, ((k % side) - (side - 1) / 2) * cell, -2.2 + layer * cell, (Math.floor(k / side) - (side - 1) / 2) * cell, cell * 0.9, cell * 0.9, cell * 0.9, 1); } L.push(l); }
  // 2 — checked at the source: the number (left), a dotted line, and the source document (right) with the matching line lit
  { const l = make(), cell = 0.2; const nCol = Math.floor(N * 0.32), cols = 16, rows = 22, nPage = Math.min(cols * rows, N - nCol - 40);
    let i = 0;
    for (; i < nCol; i++) { const layer = Math.floor(i / 16), k = i % 16; put(l, i, -3 + ((k % 4) - 1.5) * cell, -2.2 + layer * cell, (Math.floor(k / 4) - 1.5) * cell, cell * 0.9, cell * 0.9, cell * 0.9, 1); }
    const topY = -2.2 + Math.floor((nCol - 1) / 16) * cell, hitRow = 6, pageX = 1.2, pageTop = 2.6;
    for (let k = 0; k < nPage; k++, i++) { const r = Math.floor(k / cols), c = k % cols; const lit = r === hitRow && c > 1 && c < 13;
      const blank = (c > 11 && r % 3 === 1) || c === 0 || c === cols - 1; // margins and ragged line ends: reads as text
      put(l, i, pageX + c * cell, pageTop - r * cell, -0.4, cell * 0.86, cell * (blank ? 0.12 : 0.5), 0.05, lit ? 1 : (blank ? 0 : 2)); }
    const ax = -3 + 0.5, ay = topY, bx = pageX - 0.15, by = pageTop - hitRow * cell, nLine = N - i;
    for (let k = 0; k < nLine; k++, i++) { const t = (k + 0.5) / nLine, arc = Math.sin(t * Math.PI) * 0.9;
      put(l, i, ax + (bx - ax) * t, ay + (by - ay) * t + arc, -0.2, 0.07, 0.07, 0.07, k % 3 === 0 ? 1 : 0); }
    L.push(l); }
  // 3 — explained: the claim itself. One bar filled to 100% (all parts checked) next to an empty prize bar ($0 paid)
  { const l = make(), cell = 0.2, side = 4; const nOut = 140, nFull = N - nOut; let i = 0;
    for (; i < nFull; i++) { const layer = Math.floor(i / (side * side)), k = i % (side * side);
      put(l, i, -1.6 + ((k % side) - (side - 1) / 2) * cell, -2.2 + layer * cell * (small ? 0.5 : 0.62), (Math.floor(k / side) - (side - 1) / 2) * cell, cell * 0.9, cell * (small ? 0.48 : 0.58), cell * 0.9, 1); }
    const h = (Math.ceil(nFull / (side * side))) * cell * (small ? 0.5 : 0.62), x0 = 1.6, w = (side - 1) * cell / 2;
    for (let k = 0; k < nOut; k++, i++) { const t = k / nOut; // dotted outline of an empty bar of the same size
      const per = 2 * (2 * w) + 2 * h; let d = t * per, x, y;
      if (d < 2 * w) { x = x0 - w + d; y = -2.2; } else if ((d -= 2 * w) < h) { x = x0 + w; y = -2.2 + d; } else if ((d -= h) < 2 * w) { x = x0 + w - d; y = -2.2 + h; } else { d -= 2 * w; x = x0 - w; y = -2.2 + h - d; }
      put(l, i, x, y, 0, 0.07, 0.07, 0.07, 2); }
    L.push(l); }
  // 4 — five series, one method: five towers of the same build
  { const l = make(), cell = 0.2, per = Math.floor(N / 5); let i = 0;
    for (let t = 0; t < 5; t++) for (let k = 0; k < per; k++, i++) { const layer = Math.floor(k / 16), q = k % 16;
      put(l, i, -3.2 + t * 1.6 + ((q % 4) - 1.5) * cell, -2.2 + layer * cell, ((Math.floor(q / 4)) - 1.5) * cell, cell * 0.9, cell * 0.9, cell * 0.9, 1); }
    for (; i < N; i++) park(l, i); L.push(l); }
  // 5 — the № mark (same geometry as the logo)
  { const l = make(); const W = 240, H = 160, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.save(); g.translate(W / 2, H / 2); g.scale(0.2, 0.2); g.translate(-400, -400);
    g.fillRect(113.5, 224.0, 88, 352); g.fillRect(342.5, 224.0, 88, 352);
    g.beginPath(); g.moveTo(113.5, 224.0); g.lineTo(195.34, 224.0); g.lineTo(430.5, 576.0); g.lineTo(348.65999999999997, 576.0); g.closePath(); g.fill();
    g.fillRect(510.5, 224.0, 176, 51.0); g.fillRect(510.5, 349.0, 176, 51.0); g.fillRect(510.5, 224.0, 51.0, 176); g.fillRect(635.5, 224.0, 51.0, 176);
    g.fillRect(510.5, 451.0, 176, 51.0); g.restore();
    const d = g.getImageData(0, 0, W, H).data; let pts = [], step = 2;
    for (; step < 14; step++) { pts = []; for (let y = step / 2; y < H; y += step) for (let x = step / 2; x < W; x += step) if (d[((y | 0) * W + (x | 0)) * 4 + 3] > 128) pts.push([x, y]); if (pts.length <= N) break; }
    const cell = 0.17 * (small ? 1.25 : 1);
    for (let i = 0; i < N; i++) { if (i < pts.length) { const [x, y] = pts[i]; put(l, i, ((x - W / 2) / step) * cell, ((H - y) / step) * cell - 2.4, 0, cell * 0.92, cell * 0.92, cell * 0.92, 1); } else park(l, i); }
    L.push(l); }

  const COL = [new THREE.Color(0x1b2434), new THREE.Color(0xffd43b), new THREE.Color(0xdfe3ea)];
  const phase = new Float32Array(N).map(() => rnd() * Math.PI * 2), delay = new Float32Array(N).map(() => rnd() * 0.35);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), tc = new THREE.Color();
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  addEventListener('pointermove', (e) => { pointer.tx = e.clientX / innerWidth - 0.5; pointer.ty = e.clientY / innerHeight - 0.5; }, { passive: true });

  function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  addEventListener('resize', resize); resize();
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  // where are we in the story? chapter index + progress through it (0..1), from the section that holds the viewport centre
  function where() {
    const mid = innerHeight * 0.5; let idx = 0, prog = 0;
    for (let i = 0; i < chapters.length; i++) { const r = chapters[i].getBoundingClientRect(); if (r.top <= mid) { idx = i; prog = Math.min(1, (mid - r.top) / Math.max(1, r.height)); } }
    return [Math.min(idx, L.length - 1), prog];
  }

  let shown = 0, counted = false; const t0 = performance.now();
  function frame(now) {
    const t = (now - t0) / 1000; const [idx, prog] = where();
    // hold each picture while you read; move to the next one only in the last part of the chapter
    const k = reduce ? 0 : smooth(0.62, 1.0, prog);
    const A = L[idx], B = L[Math.min(idx + 1, L.length - 1)];
    shown += ((idx + k) - shown) * (reduce ? 1 : 0.12);
    document.documentElement.style.setProperty('--story', shown.toFixed(3));
    if (counter && idx >= 3 && !counted) { counted = true; const st = now; const run = (n) => { const c = Math.min(1, (n - st) / 1400);
        counter.textContent = `${Math.round(925 * (1 - Math.pow(1 - c, 3)))} / 925`; if (c < 1) requestAnimationFrame(run); }; requestAnimationFrame(run); }
    const drift = idx === 0 ? 1 - k : 0;
    for (let i = 0; i < N; i++) {
      const kk = reduce ? k : smooth(delay[i], delay[i] + 0.65, k); const o = i * 3;
      P.set(A.p[o] + (B.p[o] - A.p[o]) * kk, A.p[o + 1] + (B.p[o + 1] - A.p[o + 1]) * kk, A.p[o + 2] + (B.p[o + 2] - A.p[o + 2]) * kk);
      if (drift > 0) { P.x += Math.sin(t * 0.4 + phase[i]) * 0.25 * drift; P.y += Math.cos(t * 0.3 + phase[i]) * 0.2 * drift; }
      P.y += Math.sin(t * 1.2 + phase[i]) * 0.012; // living, never frozen
      // shrink a little mid-flight so the move reads as a swarm, not as streaks
      const mid = 1 - 0.35 * Math.sin(kk * Math.PI);
      S.set((A.s[o] + (B.s[o] - A.s[o]) * kk) * mid, (A.s[o + 1] + (B.s[o + 1] - A.s[o + 1]) * kk) * mid, (A.s[o + 2] + (B.s[o + 2] - A.s[o + 2]) * kk) * mid);
      m4.compose(P, q, S); mesh.setMatrixAt(i, m4);
      tc.copy(COL[A.c[i]]).lerp(COL[B.c[i]], kk); mesh.setColorAt(i, tc);
    }
    mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
    pointer.x += (pointer.tx - pointer.x) * 0.05; pointer.y += (pointer.ty - pointer.y) * 0.05;
    // desktop: the scene lives in the right half, text in the left; phone: centred above the text
    group.position.set(small ? 0 : 3.6, small ? 3.9 : 0.9, 0); group.scale.setScalar(small ? 0.72 : 1);
    group.rotation.y = (reduce ? 0 : Math.sin(t * 0.15) * 0.18) + pointer.x * 0.4;
    camera.position.set(pointer.x * 0.8, 2.2 - pointer.y * 0.6, small ? 15 : 17);
    camera.lookAt(0, 1.6, 0);
    renderer.render(scene, camera);
  }
  let visible = true; document.addEventListener('visibilitychange', () => { visible = !document.hidden; });
  function loop(now) { if (visible) frame(now); requestAnimationFrame(loop); }
  if (reduce) { const f = () => frame(performance.now()); addEventListener('scroll', () => requestAnimationFrame(f), { passive: true }); f(); }
  else requestAnimationFrame(loop);
  document.documentElement.classList.add('has3d');
} catch (e) { console.warn('3D disabled:', e); fail(); }
