// Headline Numbers — one 3D story that shows the mission while you scroll.
// 0 a headline in the paper → 1 the noise blurs, one number stays sharp and lifts out → 2 checked against the source (stamp)
// → 3 explained in two bars → 4 five series, one method → 5 the № mark.
// Vanilla Three.js (MIT, self-hosted). Sharp canvas text (2048 px), smooth extruded shapes, pauses off-screen,
// honours prefers-reduced-motion, falls back to a still image without WebGL.
import * as THREE from './three.module.min.js';

const canvas = document.getElementById('scene');
const chapters = [...document.querySelectorAll('[data-chapter]')];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = matchMedia('(max-width: 860px)').matches;
const fail = () => document.documentElement.classList.add('no3d');
const Y = '#FFD43B', INK = '#0B0F17', PAPER = '#F3F1EA';
const SANS = 'Inter, system-ui, -apple-system, "Segoe UI", Helvetica, Arial, sans-serif';
const SERIF = 'Georgia, "Times New Roman", serif';

async function start() {
  if (document.fonts && document.fonts.ready) { try { await document.fonts.ready; } catch (e) {} }
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const aniso = renderer.capabilities.getMaxAnisotropy();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(small ? 48 : 36, 1, 0.1, 100);
  scene.add(new THREE.HemisphereLight(0xfff6dd, 0x2a2210, 1.4));
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(5, 9, 10); scene.add(key);
  const rim = new THREE.PointLight(0xffd43b, 40, 30); rim.position.set(-6, 5, -2); scene.add(rim);
  const root = new THREE.Group(); scene.add(root);

  // ---------- helpers ----------
  const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; };
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  const card = (w, h, map) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
  const shadow = (w, h) => { const m = card(w * 1.25, h * 1.25, tex(256, 256, (g) => { const gr = g.createRadialGradient(128, 128, 20, 128, 128, 128);
    gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); })); m.position.set(0.18, -0.22, -0.06); return m; };
  const lines = (g, x, y, w, n, lh, col, seed = 3) => { let s = seed; g.fillStyle = col;
    for (let i = 0; i < n; i++) { s = (s * 16807) % 2147483647; const ww = i % 6 === 5 ? w * (0.35 + (s % 30) / 100) : w * (0.88 + (s % 12) / 100); rr(g, x, y + i * lh, Math.min(w, ww), lh * 0.42, lh * 0.2); g.fill(); } };

  // ---------- 1. the newspaper page (sharp version + a version where only the number stays sharp) ----------
  const PW = 4.2, PH = 5.6, TW = 1536, TH = 2048;
  const drawPage = (blur) => (g, w, h) => {
    rr(g, 0, 0, w, h, 26); g.fillStyle = PAPER; g.fill();
    g.save(); if (blur) g.filter = 'blur(16px)';
    g.fillStyle = '#1a1a1a'; g.textAlign = 'center'; g.font = `700 104px ${SERIF}`; g.fillText('The Morning Ledger', w / 2, 150);
    g.fillRect(70, 190, w - 140, 6); g.font = `500 30px ${SANS}`; g.fillStyle = '#555'; g.fillText('SPORT  ·  RESEARCH  ·  FRIDAY', w / 2, 240); g.fillRect(70, 268, w - 140, 2);
    g.textAlign = 'left'; g.fillStyle = '#111'; g.font = `800 112px ${SERIF}`;
    ['Empty stadiums', 'almost halved', 'home advantage'].forEach((s, i) => g.fillText(s, 80, 420 + i * 124));
    g.font = `italic 400 44px ${SERIF}`; g.fillStyle = '#444'; g.fillText('Study of European leagues played behind closed doors', 80, 820);
    lines(g, 80, 900, 660, 12, 58, '#b9b6ad', 5); lines(g, 796, 900, 660, 5, 58, '#b9b6ad', 9);
    lines(g, 796, 1290, 660, 12, 58, '#b9b6ad', 11); lines(g, 80, 1612, 1376, 6, 58, '#b9b6ad', 13);
    g.restore();
    // the one number, always sharp
    rr(g, 788, 1176, 690, 86, 14); g.fillStyle = Y; g.fill(); g.fillStyle = INK; g.font = `900 62px ${SANS}`; g.fillText('0.39 → 0.22 pts', 812, 1240);
  };
  const page = new THREE.Group(); root.add(page);
  const pageShadow = shadow(PW, PH); page.add(pageShadow);
  const pageSharp = card(PW, PH, tex(TW, TH, drawPage(false))); page.add(pageSharp);
  const pageBlur = card(PW, PH, tex(TW, TH, drawPage(true))); pageBlur.position.z = 0.002; page.add(pageBlur);

  // ---------- 2. the number card that lifts out ----------
  const num = new THREE.Group(); root.add(num);
  num.add(shadow(3.2, 1.3));
  num.add(card(3.2, 1.3, tex(2048, 832, (g, w, h) => { rr(g, 0, 0, w, h, 70); g.fillStyle = INK; g.fill(); g.lineWidth = 10; g.strokeStyle = Y; rr(g, 5, 5, w - 10, h - 10, 66); g.stroke();
    g.fillStyle = Y; g.font = `900 300px ${SANS}`; g.textAlign = 'center'; g.fillText('0.39 → 0.22', w / 2, 470);
    g.fillStyle = '#C3C9D4'; g.font = `600 84px ${SANS}`; g.fillText('extra points per home game', w / 2, 660); })));

  // ---------- 3. the source document + stamp ----------
  const src = new THREE.Group(); root.add(src);
  src.add(shadow(3.4, 4.4));
  src.add(card(3.4, 4.4, tex(1536, 1988, (g, w, h) => { rr(g, 0, 0, w, h, 24); g.fillStyle = '#FFFFFF'; g.fill();
    g.fillStyle = '#7a7a7a'; g.font = `600 40px ${SANS}`; g.fillText('PSYCHOLOGY OF SPORT AND EXERCISE · 2021 · VOL 56', 90, 130);
    g.fillStyle = '#111'; g.font = `700 76px ${SERIF}`; ['Home advantage during the', 'COVID-19 pandemic: analyses', 'of European football leagues'].forEach((s, i) => g.fillText(s, 90, 270 + i * 92));
    g.fillStyle = '#555'; g.font = `400 40px ${SANS}`; g.fillText('McCarrick, Bilalić, Neave, Wolfson', 90, 600);
    lines(g, 90, 690, 1356, 7, 56, '#cfcfcf', 4);
    rr(g, 70, 1090, 1396, 150, 16); g.fillStyle = 'rgba(255,212,59,.55)'; g.fill();
    g.fillStyle = '#111'; g.font = `600 46px ${SANS}`; g.fillText('With fans: +0.39 points per game at home.', 100, 1155); g.fillText('Without fans: +0.22.', 100, 1215);
    lines(g, 90, 1310, 1356, 9, 56, '#cfcfcf', 8); })));
  const stamp = card(1.5, 1.5, tex(1024, 1024, (g, w) => { g.translate(w / 2, w / 2); g.rotate(-0.18);
    g.strokeStyle = Y; g.lineWidth = 34; g.beginPath(); g.arc(0, 0, 440, 0, 7); g.stroke(); g.lineWidth = 12; g.beginPath(); g.arc(0, 0, 380, 0, 7); g.stroke();
    g.fillStyle = 'rgba(11,15,23,.88)'; g.beginPath(); g.arc(0, 0, 362, 0, 7); g.fill();
    g.fillStyle = Y; g.textAlign = 'center'; g.font = `900 124px ${SANS}`; g.fillText('SOURCED', 0, 10); g.font = `900 200px ${SANS}`; g.fillText('✓', 0, 230); }));
  stamp.position.set(1.05, -1.45, 0.05); src.add(stamp);

  // ---------- 4. two bars: what the number means ----------
  const bars = new THREE.Group(); root.add(bars);
  const roundRectShape = (w, d, r) => { const s = new THREE.Shape(); const x = -w / 2, y = -d / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + d - r); s.quadraticCurveTo(x + w, y + d, x + w - r, y + d);
    s.lineTo(x + r, y + d); s.quadraticCurveTo(x, y + d, x, y + d - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; };
  const barGeo = new THREE.ExtrudeGeometry(roundRectShape(1.1, 1.1, 0.16), { depth: 1, bevelEnabled: false, curveSegments: 8 });
  barGeo.rotateX(-Math.PI / 2); // extrude upwards: height = scale.y
  const mkBar = (x, h, color, val, label) => { const g = new THREE.Group(); g.position.x = x; bars.add(g);
    const m = new THREE.Mesh(barGeo, new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.05, transparent: true })); g.add(m);
    const v = card(1.6, 0.6, tex(1024, 384, (c, w, hh) => { c.fillStyle = Y; c.font = `900 240px ${SANS}`; c.textAlign = 'center'; c.fillText(val, w / 2, 270); }));
    const l = card(1.8, 0.45, tex(1024, 256, (c, w) => { c.fillStyle = '#C3C9D4'; c.font = `700 104px ${SANS}`; c.textAlign = 'center'; c.fillText(label, w / 2, 150); }));
    l.position.set(0, -0.45, 0.6); g.add(v, l); return { g, m, v, h }; };
  const b1 = mkBar(-0.9, 3.4, 0xffd43b, '0.39', 'Fans in'), b2 = mkBar(0.9, 1.92, 0x8a6f1e, '0.22', 'Empty');

  // ---------- 5. five series, one method ----------
  const series = new THREE.Group(); root.add(series);
  const SER = ['AI', 'Money', 'Science', 'Sport', 'Politics'];
  const tiles = SER.map((s, i) => { const m = card(1.7, 2.2, tex(680, 880, (g, w, h) => { rr(g, 0, 0, w, h, 60); g.fillStyle = '#121a28'; g.fill(); g.lineWidth = 6; g.strokeStyle = '#2A3446'; rr(g, 3, 3, w - 6, h - 6, 58); g.stroke();
      g.fillStyle = Y; rr(g, 60, 60, 120, 120, 30); g.fill(); g.fillStyle = INK; g.font = `900 70px ${SANS}`; g.textAlign = 'center'; g.fillText('№', 120, 145);
      g.textAlign = 'left'; g.fillStyle = '#F5F7FA'; g.font = `900 ${s.length > 6 ? 100 : 118}px ${SANS}`; g.fillText(s, 60, 640); g.fillStyle = Y; g.font = `700 64px ${SANS}`; g.fillText('in Numbers', 60, 740); }));
    series.add(m); return m; });

  // ---------- 6. the № mark, extruded (same geometry as the logo) ----------
  const mark = new THREE.Group(); root.add(mark);
  const S = 1 / 160; // 800-unit logo → 5 world units
  const P = (x, y) => [(x - 400) * S, (400 - y) * S];
  const rectShape = (x, y, w, h) => { const s = new THREE.Shape(); s.moveTo(...P(x, y)); s.lineTo(...P(x + w, y)); s.lineTo(...P(x + w, y + h)); s.lineTo(...P(x, y + h)); s.closePath(); return s; };
  const tile = new THREE.Shape(); { const r = 176 * S, a = -2.5, b = 2.5; tile.moveTo(a + r, a); tile.lineTo(b - r, a); tile.quadraticCurveTo(b, a, b, a + r); tile.lineTo(b, b - r);
    tile.quadraticCurveTo(b, b, b - r, b); tile.lineTo(a + r, b); tile.quadraticCurveTo(a, b, a, b - r); tile.lineTo(a, a + r); tile.quadraticCurveTo(a, a, a + r, a); }
  mark.add(new THREE.Mesh(new THREE.ExtrudeGeometry(tile, { depth: 0.35, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 4, curveSegments: 24 }),
    new THREE.MeshStandardMaterial({ color: 0xffd43b, roughness: 0.35, metalness: 0.05, transparent: true })));
  const diag = new THREE.Shape(); diag.moveTo(...P(113.5, 224)); diag.lineTo(...P(195.34, 224)); diag.lineTo(...P(430.5, 576)); diag.lineTo(...P(348.66, 576)); diag.closePath();
  const ring = rectShape(510.5, 224, 176, 176); const hole = new THREE.Path(); hole.moveTo(...P(561.5, 275)); hole.lineTo(...P(561.5, 349)); hole.lineTo(...P(635.5, 349)); hole.lineTo(...P(635.5, 275)); hole.closePath(); ring.holes.push(hole);
  const glyph = [rectShape(113.5, 224, 88, 352), rectShape(342.5, 224, 88, 352), diag, ring, rectShape(510.5, 451, 176, 51)];
  const gm = new THREE.Mesh(new THREE.ExtrudeGeometry(glyph, { depth: 0.18, bevelEnabled: false, curveSegments: 4 }), new THREE.MeshStandardMaterial({ color: 0x0b0f17, roughness: 0.5, transparent: true }));
  gm.position.z = 0.41; mark.add(gm); mark.scale.setScalar(0.62);

  // ---------- story keyframes per chapter: [x, y, z, rotX, rotY, rotZ, scale, opacity] ----------
  const K = {
    page:  [[0, 1.6, 0, -0.1, -0.32, 0.04, 1, 1], [-0.7, 1.4, -1.4, -0.08, -0.2, 0.03, 1, 1], [-1.2, 1.4, -6, -0.05, 0.25, 0, 0.9, 0.18], [-3, 1.2, -6, 0, 0.3, 0, 0.8, 0], [-3, 1.2, -6, 0, 0.3, 0, 0.8, 0], [-3, 1.2, -6, 0, 0.3, 0, 0.8, 0]],
    num:   [[0.75, 1.0, 0.05, -0.1, -0.32, 0.04, 0.25, 0], [0.6, 1.9, 1.8, 0, -0.18, 0, 1, 1], [-1.25, 3.25, 1.2, 0, 0.18, 0, 0.78, 1], [0, 4.6, 0.4, 0, 0, 0, 0.72, 1], [0, 5.2, -2, 0, 0, 0, 0.5, 0], [0, 5.2, -2, 0, 0, 0, 0.5, 0]],
    src:   [[3.6, 1.2, -3, 0, -0.7, 0, 0.9, 0], [3.6, 1.2, -3, 0, -0.7, 0, 0.9, 0], [1.25, 1.2, 0, -0.04, -0.22, 0, 1, 1], [3.2, 1.2, -4, 0, -0.5, 0, 0.9, 0], [3.2, 1.2, -4, 0, -0.5, 0, 0.9, 0], [3.2, 1.2, -4, 0, -0.5, 0, 0.9, 0]],
    bars:  [[0, -0.6, 0, 0, -0.35, 0, 1, 0], [0, -0.6, 0, 0, -0.35, 0, 1, 0], [0, -0.6, 0, 0, -0.35, 0, 1, 0], [0, -0.4, 0, 0.12, -0.35, 0, 1, 1], [0, -0.6, -2, 0, -0.35, 0, 1, 0], [0, -0.6, -2, 0, -0.35, 0, 1, 0]],
    series:[[0, 1.4, -3, 0, 0, 0, 0.6, 0], [0, 1.4, -3, 0, 0, 0, 0.6, 0], [0, 1.4, -3, 0, 0, 0, 0.6, 0], [0, 1.4, -3, 0, 0, 0, 0.6, 0], [0.4, 1.4, 0, 0, 0, 0, 0.88, 1], [0, 1.4, -3, 0, 0, 0, 0.6, 0]],
    mark:  [[0, 1.6, -3, 0, -0.6, 0, 0.3, 0], [0, 1.6, -3, 0, -0.6, 0, 0.3, 0], [0, 1.6, -3, 0, -0.6, 0, 0.3, 0], [0, 1.6, -3, 0, -0.6, 0, 0.3, 0], [0, 1.6, -3, 0, -0.6, 0, 0.3, 0], [0, 1.7, 0, 0.08, -0.35, 0, 0.62, 1]],
  };
  const blurAt = [0, 1, 1, 1, 1, 1], stampAt = [0, 0, 1, 1, 0, 0], growAt = [0, 0, 0, 1, 0, 0];
  const objs = { page, num, src, bars, series, mark };

  const setOpacity = (obj, o) => obj.traverse((m) => { if (m.material) { m.material.opacity = o * (m.userData.o ?? 1); m.visible = o > 0.003; } });
  pageShadow.userData.o = 0.8;

  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  addEventListener('pointermove', (e) => { pointer.tx = e.clientX / innerWidth - 0.5; pointer.ty = e.clientY / innerHeight - 0.5; }, { passive: true });
  function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  addEventListener('resize', resize); resize();
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;
  function where() { const mid = innerHeight * 0.5; let idx = 0, prog = 0;
    for (let i = 0; i < chapters.length; i++) { const r = chapters[i].getBoundingClientRect(); if (r.top <= mid) { idx = i; prog = Math.min(1, (mid - r.top) / Math.max(1, r.height)); } }
    return [Math.min(idx, 5), prog]; }

  let shown = 0; const t0 = performance.now();
  function frame(now) {
    const t = (now - t0) / 1000; const [idx, prog] = where();
    let target = idx + (reduce ? 0 : smooth(0.6, 1.0, prog));
    // short intro on load: after ~1 s the headline blurs and the number lifts out, then scroll takes over
    if (!reduce && idx === 0) target = Math.max(target, 0.85 * smooth(1.0, 2.6, t));
    shown += (target - shown) * (reduce ? 1 : 0.09);
    const a = Math.floor(shown), b = Math.min(5, a + 1), k = shown - a;
    document.documentElement.style.setProperty('--story', shown.toFixed(3));
    for (const [name, obj] of Object.entries(objs)) { const A = K[name][a], B = K[name][b], v = A.map((x, i) => lerp(x, B[i], k));
      obj.position.set(v[0], v[1], v[2]); obj.rotation.set(v[3], v[4], v[5]); if (name !== 'mark') obj.scale.setScalar(v[6]); else mark.scale.setScalar(v[6]); setOpacity(obj, v[7]); }
    const bl = lerp(blurAt[a], blurAt[b], k); pageBlur.material.opacity *= bl; pageSharp.material.opacity *= 1 - bl * 0.999;
    const st = lerp(stampAt[a], stampAt[b], k); stamp.material.opacity = st * src.children[1].material.opacity; stamp.scale.setScalar(1 + (1 - smooth(0, 1, st)) * 1.6);
    const gr = lerp(growAt[a], growAt[b], k);
    for (const [i, B] of [b1, b2].entries()) { const gg = smooth(i * 0.15, 0.85 + i * 0.15, gr); B.m.scale.set(1, Math.max(0.001, B.h * gg), 1); B.v.position.set(0, B.h * gg + 0.4, 0.55); }
    tiles.forEach((m, i) => { const c = i - 2; m.position.set(c * 1.75, -Math.abs(c) * 0.18 + Math.sin(t * 1.1 + i) * 0.04, -Math.abs(c) * 0.5); m.rotation.y = -c * 0.16; });
    if (!reduce) { mark.rotation.y += Math.sin(t * 0.6) * 0.0025; num.position.y += Math.sin(t * 1.3) * 0.04; }
    pointer.x += (pointer.tx - pointer.x) * 0.05; pointer.y += (pointer.ty - pointer.y) * 0.05;
    root.position.set(small ? 0 : 3.7, small ? 3.6 : 0.4, 0); root.scale.setScalar(small ? 0.62 : 1);
    root.rotation.y = (reduce ? 0 : Math.sin(t * 0.15) * 0.06) + pointer.x * 0.25; root.rotation.x = pointer.y * 0.08;
    camera.position.set(0, 2.0, small ? 15 : 16.5); camera.lookAt(0, 1.6, 0);
    renderer.render(scene, camera);
  }
  let visible = true; document.addEventListener('visibilitychange', () => { visible = !document.hidden; });
  function loop(now) { if (visible) frame(now); requestAnimationFrame(loop); }
  if (reduce) { const f = () => frame(performance.now()); addEventListener('scroll', () => requestAnimationFrame(f), { passive: true }); f(); }
  else requestAnimationFrame(loop);
  window.__hnFrame = frame; // test hook: render one frame on demand
  document.documentElement.classList.add('has3d');
}
start().catch((e) => { console.warn('3D disabled:', e); fail(); });
