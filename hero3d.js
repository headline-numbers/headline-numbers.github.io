// Headline Numbers — 3D hero. A data landscape of "checks" counts up to 925/925, then (on scroll) reassembles into the № mark.
// Vanilla Three.js (MIT, self-hosted). Respects prefers-reduced-motion, pauses when off-screen, falls back gracefully.
import * as THREE from './three.module.min.js';

const canvas = document.getElementById('hero3d');
const stage = document.querySelector('.hero3d');
const counter = document.getElementById('h3count');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = matchMedia('(max-width: 860px)').matches;

function fail() { document.documentElement.classList.add('no3d'); }

try {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x0b0f17, 16, 40);
  const camera = new THREE.PerspectiveCamera(small ? 52 : 40, 1, 0.1, 100);

  scene.add(new THREE.HemisphereLight(0xfff4d6, 0x4a3600, 1.0)); // warm fill: shadow sides go dark brand-yellow, not olive
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(6, 12, 8); scene.add(key);
  const rim = new THREE.PointLight(0xffd43b, 40, 30); rim.position.set(-6, 5, -4); scene.add(rim);

  // grid of "checks": 37 x 25 = 925 on desktop (one bar per check); lighter on phones
  const C = small ? 25 : 37, R = small ? 18 : 25, N = C * R, GAP = small ? 0.62 : 0.55;
  const geo = new THREE.BoxGeometry(0.42, 1, 0.42); geo.translate(0, 0.5, 0);
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0 });
  const mesh = new THREE.InstancedMesh(geo, mat, N); scene.add(mesh);

  const grid = [], order = [];
  for (let i = 0; i < N; i++) {
    const cx = i % C, cz = Math.floor(i / C);
    grid.push(new THREE.Vector3((cx - (C - 1) / 2) * GAP, 0, (cz - (R - 1) / 2) * GAP));
    order.push(i);
  }
  // light-up order: a sweep from the front-left, like a counter running through the checks
  order.sort((a, b) => (grid[a].x - grid[a].z * 1.4) - (grid[b].x - grid[b].z * 1.4));
  const rank = new Float32Array(N); order.forEach((id, k) => { rank[id] = k; });

  // target shape: the № mark, sampled from a 2D canvas
  const CELL = 0.17;
  let gx0 = 0, gx1 = 0; // world spacing of the bars once they form the mark (bars shrink to fit, so the ring keeps its hole)
  const glyph = (() => {
    const W = 240, H = 160, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d'); g.fillStyle = '#fff';
    // the drawn brand mark (same geometry as the logo: N, thick ring, heavy bar), not a font glyph
    g.save(); g.translate(W / 2, H / 2); const k = 0.2; g.scale(k, k); g.translate(-406, -400);
    g.fillRect(110, 200, 132, 400); g.fillRect(372, 200, 132, 400);
    g.beginPath(); g.moveTo(110, 200); g.lineTo(242, 200); g.lineTo(504, 600); g.lineTo(372, 600); g.closePath(); g.fill();
    g.beginPath(); g.arc(618, 292, 66, 0, Math.PI * 2); g.lineWidth = 56; g.strokeStyle = '#fff'; g.stroke();
    g.fillRect(534, 430, 168, 70); g.restore();
    const d = g.getImageData(0, 0, W, H).data;
    // finest grid that still fits in the N bars we have: every cell of the mark gets one bar, no random gaps
    let pts = [], step = 2;
    for (; step < 12; step++) {
      pts = [];
      for (let y = step / 2; y < H; y += step) for (let x = step / 2; x < W; x += step) if (d[((y | 0) * W + (x | 0)) * 4 + 3] > 128) pts.push([x, y]);
      if (pts.length <= N) break;
    }
    const out = pts.map(([x, y]) => new THREE.Vector3(((x - W / 2) / step) * CELL, ((H - y) / step) * CELL - 0.6, 0));
    gx0 = Math.min(...out.map((v) => v.x)); gx1 = Math.max(...out.map((v) => v.x));
    return out;
  })();

  const yellow = new THREE.Color(0xffd43b), dim = new THREE.Color(0x1b2434), tmpC = new THREE.Color();
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  addEventListener('pointermove', (e) => { pointer.tx = e.clientX / innerWidth - 0.5; pointer.ty = e.clientY / innerHeight - 0.5; }, { passive: true });

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize); resize();

  const ease = (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  let visible = true, t0 = performance.now();
  new IntersectionObserver((es) => { visible = es[0].isIntersecting; }, { threshold: 0 }).observe(stage);

  function frame(now) {
    const t = reduce ? 6 : (now - t0) / 1000;
    // scroll progress through the pinned hero (0 = top, 1 = fully morphed into the mark)
    const r = stage.getBoundingClientRect();
    const span = Math.max(1, r.height - innerHeight);
    const sp = reduce ? 0 : Math.min(1, Math.max(0, -r.top / span));
    const morphRaw = Math.min(1, Math.max(0, (sp - 0.15) / 0.7)); const morph = ease(morphRaw);
    const ct = Math.min(1, Math.max(0, (t - 0.3) / 1.4)); // count-up 1.4 s, ease-out cubic (leesbaar, geen sprong naar 900)
    const lit = Math.min(N, Math.round(N * (1 - Math.pow(1 - ct, 3))));
    if (counter) counter.textContent = `${Math.round((lit / N) * 925)} / 925`;

    pointer.x += (pointer.tx - pointer.x) * 0.05; pointer.y += (pointer.ty - pointer.y) * 0.05;
    for (let i = 0; i < N; i++) {
      const g = grid[i];
      const wave = 0.5 + 0.5 * Math.sin(g.x * 0.55 + t * 0.9) * Math.cos(g.z * 0.6 + t * 0.6);
      const on = rank[i] < lit;
      const h = (on ? 0.6 : 0.25) + wave * (on ? 2.2 : 0.6);
      const tgt = glyph[i];
      if (tgt) {
        // column-by-column sweep: each bar starts its trip a little later the further right its cell is
        const dly = gx0 === gx1 ? 0 : ((tgt.x - gx0) / (gx1 - gx0)) * 0.22; // korte veeg: alles staat vóór 80% scroll
        const mi = ease(Math.min(1, Math.max(0, (morphRaw - dly) / 0.55)));
        p.set(g.x + (tgt.x - g.x) * mi, tgt.y * mi, g.z + (tgt.z - g.z) * mi);
        const shr = Math.min(1, mi * 3.5); // eerst krimpen tot blokje, dán vliegen: geen uitgerekte strepen
        const sy = h + (CELL * 0.92 - h) * shr;
        const sc = 1 + ((CELL * 0.92) / 0.42 - 1) * shr; s.set(sc, sy + ((CELL * 0.92) - sy) * morph * 0, sc);
      } else {
        p.set(g.x, -4 * morph, g.z);
        s.set(1, Math.max(0.001, h * (1 - morph)), 1);
      }
      m4.compose(p, q, s); mesh.setMatrixAt(i, m4);
      tmpC.copy(on ? yellow : dim);
      if (on) tmpC.multiplyScalar(0.75 + 0.35 * wave);
      if (morph > 0 && tgt) tmpC.lerp(yellow, morph);
      mesh.setColorAt(i, tmpC);
    }
    mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;

    // camera: high oblique view over the landscape → straight-on view of the mark
    const a = 0.25 + Math.sin(t * 0.08) * 0.08 + pointer.x * 0.35;
    const dist = (small ? 15.5 : 17) - (small ? -3 : 1) * morph;
    const camY = 9 * (1 - morph) + 4.2 * morph + pointer.y * 0.8;
    camera.position.set(Math.sin(a) * dist * (1 - morph), camY, Math.cos(a) * dist * (1 - morph) + dist * morph);
    camera.lookAt(small ? 0 : -1.5 * (1 - morph), (small ? -3.2 : 1.2) * (1 - morph) + 3.4 * morph, 0);

    renderer.render(scene, camera);
    stage.style.setProperty('--morph', morph.toFixed(3));
    if (!reduce) requestAnimationFrame(loop);
  }
  function loop(now) { if (visible) frame(now); else requestAnimationFrame(loop); }
  requestAnimationFrame(frame);
  if (reduce) { addEventListener('scroll', () => requestAnimationFrame(frame), { passive: true }); }
  document.documentElement.classList.add('has3d');
} catch (e) { console.warn('3D hero disabled:', e); fail(); }
