// Headline Numbers — "The infinite front page".
// Click (or tap) a glowing spot and the camera dives into it: front page → article → the number becomes a stadium → the source.
// Each level is its own 3D group; a dive flies the camera into the clicked spot, swaps the level at the deepest point and
// flies out of the next level's matching spot, so the zoom feels endless. Vanilla Three.js (MIT, self-hosted).
import * as THREE from './three.module.min.js';

const stage = document.getElementById('stage');
const canvas = document.getElementById('story');
const hud = { crumbs: stage.querySelector('.crumbs'), hint: stage.querySelector('.hint'), cap: stage.querySelector('.cap'),
  actions: stage.querySelector('.actions'), back: stage.querySelector('.back'), exit: stage.querySelector('.exit'), fade: stage.querySelector('.fade') };
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const Y = '#FFD43B', INK = '#0B0F17', PAPER = '#F3F1EA';
const SANS = 'Inter, system-ui, -apple-system, "Segoe UI", Helvetica, Arial, sans-serif';
const SERIF = 'Georgia, "Times New Roman", serif';
const DOI = 'https://doi.org/10.1016/j.psychsport.2021.102013';
const YT = 'https://www.youtube.com/@headlinenumbers';

async function start() {
  if (document.fonts && document.fonts.ready) { try { await document.fonts.ready; } catch (e) {} }
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
  const aniso = renderer.capabilities.getMaxAnisotropy();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 200);
  scene.add(new THREE.HemisphereLight(0xfff6dd, 0x1a1f2a, 1.3));
  const key = new THREE.DirectionalLight(0xffffff, 2.4); key.position.set(4, 10, 8); scene.add(key);
  const rim = new THREE.PointLight(0xffd43b, 30, 40); rim.position.set(-6, 6, 4); scene.add(rim);

  // ---------- helpers ----------
  const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t; };
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  const plane = (w, h, map, opts = {}) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false, ...opts }));
  // printed paper: gently curved sheet, lit like real paper, with a fine grain
  const grain = tex(512, 512, (g) => { const d = g.createImageData(512, 512); let s = 9; for (let i = 0; i < d.data.length; i += 4) { s = (s * 16807) % 2147483647; const v = 200 + (s % 56); d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); });
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.repeat.set(3, 4); grain.colorSpace = THREE.NoColorSpace;
  const paper = (w, h, map) => { const geo = new THREE.PlaneGeometry(w, h, 40, 8); const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) / w, y = p.getY(i) / h; p.setZ(i, 0.08 * Math.cos(x * Math.PI) + 0.03 * Math.cos(y * Math.PI * 0.8) + 0.015 * Math.sin((x + 0.5) * 9) * (0.5 + y)); }
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, roughness: 0.92, metalness: 0, bumpMap: grain, bumpScale: 0.6, transparent: true })); };
  const lines = (g, x, y, w, n, lh, col, seed = 3) => { let s = seed; g.fillStyle = col;
    for (let i = 0; i < n; i++) { s = (s * 16807) % 2147483647; const ww = i % 6 === 5 ? w * (0.35 + (s % 30) / 100) : w * (0.88 + (s % 12) / 100); rr(g, x, y + i * lh, Math.min(w, ww), lh * 0.42, lh * 0.2); g.fill(); } };
  const wrap = (g, text, x, y, maxW, lh) => { const words = text.split(' '); let line = '', yy = y;
    for (const w of words) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > maxW && line) { g.fillText(line, x, yy); line = w; yy += lh; } else line = t; }
    g.fillText(line, x, yy); return yy; };
  const shadow = (w, h) => { const m = plane(w * 1.3, h * 1.3, tex(256, 256, (g) => { const gr = g.createRadialGradient(128, 128, 30, 128, 128, 128);
    gr.addColorStop(0, 'rgba(0,0,0,.6)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); }), { depthWrite: false }); m.position.set(0.25, -0.3, -0.05); return m; };
  // texture pixel rect → world rect on a plane of size (W,H) centred at 0
  const px2w = (r, TW, TH, W, H) => ({ x: ((r[0] + r[2] / 2) / TW - 0.5) * W, y: (0.5 - (r[1] + r[3] / 2) / TH) * H, w: (r[2] / TW) * W, h: (r[3] / TH) * H });
  const glowTex = tex(512, 512, (g) => { g.strokeStyle = Y; g.lineWidth = 14; rr(g, 10, 10, 492, 492, 40); g.stroke(); });
  const hotspots = []; // {mesh, glow, level, go, label}
  const addHot = (group, level, r, go, label, z = 0.16) => {
    const hit = new THREE.Mesh(new THREE.PlaneGeometry(r.w, r.h), new THREE.MeshBasicMaterial({ visible: false })); hit.position.set(r.x, r.y, z); group.add(hit);
    const glow = plane(r.w + 0.14, r.h + 0.14, glowTex, { depthWrite: false }); glow.position.set(r.x, r.y, z + 0.005); group.add(glow);
    hotspots.push({ mesh: hit, glow, level, go, label, center: new THREE.Vector3(r.x, r.y, z) });
  };

  // ================= LEVEL 0: the front page =================
  const L0 = new THREE.Group(); scene.add(L0);
  const PW = 4.8, PH = 6.4, TW = 1536, TH = 2048;
  const leadR = [60, 300, 1416, 880], methR = [60, 1250, 680, 700], serR = [796, 1250, 680, 700];
  L0.add(shadow(PW, PH));
  L0.add(paper(PW, PH, tex(TW, TH, (g, w, h) => {
    rr(g, 0, 0, w, h, 24); g.fillStyle = PAPER; g.fill();
    g.fillStyle = '#151515'; g.textAlign = 'center'; g.font = `700 112px ${SERIF}`; g.fillText('The Morning Ledger', w / 2, 150);
    g.fillRect(60, 188, w - 120, 6); g.font = `600 30px ${SANS}`; g.fillStyle = '#555'; g.fillText('FRIDAY  ·  ONE NUMBER, ALWAYS SOURCED  ·  HEADLINE-NUMBERS.COM', w / 2, 238); g.fillRect(60, 264, w - 120, 2);
    // lead story
    g.textAlign = 'left'; g.fillStyle = '#7a5d00'; g.font = `800 34px ${SANS}`; g.fillText('SPORT IN NUMBERS', 90, 360);
    g.fillStyle = '#111'; g.font = `800 120px ${SERIF}`; ['Empty stadiums', 'almost halved', 'home advantage'].forEach((s, i) => g.fillText(s, 90, 480 + i * 128));
    g.font = `italic 400 44px ${SERIF}`; g.fillStyle = '#444'; g.fillText('What happened when football was played behind closed doors', 90, 880);
    rr(g, 90, 930, 640, 120, 18); g.fillStyle = INK; g.fill(); g.fillStyle = Y; g.font = `900 78px ${SANS}`; g.fillText('0.39 → 0.22', 120, 1015);
    g.fillStyle = '#111'; g.font = `800 40px ${SANS}`; g.fillText('Open the story ▸', 780, 1005);
    lines(g, 780, 1050, 640, 3, 46, '#bdb9ae', 5);
    g.fillStyle = '#151515'; g.fillRect(60, 1210, w - 120, 3);
    // method
    g.fillStyle = '#7a5d00'; g.font = `800 30px ${SANS}`; g.fillText('HOW WE CHECK', 90, 1300);
    g.fillStyle = '#111'; g.font = `800 64px ${SERIF}`; g.fillText('Every number,', 90, 1380); g.fillText('traced to its source', 90, 1450);
    lines(g, 90, 1500, 600, 6, 46, '#bdb9ae', 9); g.fillStyle = '#111'; g.font = `800 36px ${SANS}`; g.fillText('Our method ▸', 90, 1860);
    // series
    g.fillStyle = '#7a5d00'; g.font = `800 30px ${SANS}`; g.fillText('FIVE SERIES', 826, 1300);
    g.fillStyle = '#111'; g.font = `800 64px ${SERIF}`; g.fillText('Five beats.', 826, 1380); g.fillText('One rule.', 826, 1450);
    g.font = `700 40px ${SANS}`; ['AI', 'Money', 'Science', 'Sport', 'Politics'].forEach((s, i) => { g.fillStyle = Y; g.fillRect(826, 1504 + i * 66, 18, 18); g.fillStyle = '#222'; g.fillText(s + ' in Numbers', 862, 1524 + i * 66); });
    g.fillStyle = '#111'; g.font = `800 36px ${SANS}`; g.fillText('See the series ▸', 826, 1860);
    g.fillStyle = '#151515'; g.fillRect(780, 1250, 3, 650);
  })));
  addHot(L0, 0, px2w(leadR, TW, TH, PW, PH), () => dive(1, numberSpot0), 'The stadium story');
  const numberSpot0 = new THREE.Vector3(...Object.values(px2w([90, 930, 640, 120], TW, TH, PW, PH)).slice(0, 2), 0.16);
  addHot(L0, 0, px2w(methR, TW, TH, PW, PH), () => { location.href = 'method.html'; }, 'Our method');
  addHot(L0, 0, px2w(serR, TW, TH, PW, PH), () => { exitStory(); document.getElementById('series').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); }, 'The series');

  // ================= LEVEL 1: the article =================
  const L1 = new THREE.Group(); scene.add(L1);
  const numR = [90, 900, 1356, 420];
  L1.add(shadow(PW, PH));
  L1.add(paper(PW, PH, tex(TW, TH, (g, w, h) => {
    rr(g, 0, 0, w, h, 24); g.fillStyle = PAPER; g.fill();
    g.fillStyle = '#7a5d00'; g.font = `800 34px ${SANS}`; g.fillText('SPORT IN NUMBERS  ·  THE MORNING LEDGER', 90, 130);
    g.fillStyle = '#111'; g.font = `800 104px ${SERIF}`; ['Empty stadiums almost', 'halved home advantage'].forEach((s, i) => g.fillText(s, 90, 270 + i * 112));
    g.font = `400 46px ${SERIF}`; g.fillStyle = '#333';
    wrap(g, 'When European football resumed behind closed doors in 2020, researchers compared home results with and without crowds. One number tells the story:', 90, 560, 1356, 62);
    rr(g, numR[0], numR[1], numR[2], numR[3], 28); g.fillStyle = INK; g.fill();
    g.fillStyle = Y; g.font = `900 196px ${SANS}`; g.fillText('0.39 → 0.22', 150, 1140);
    g.fillStyle = '#C3C9D4'; g.font = `600 46px ${SANS}`; g.fillText('extra points per home game · with fans → without', 150, 1250);
    g.fillStyle = '#333'; g.font = `400 46px ${SERIF}`;
    wrap(g, 'Tap the number to step inside the stadium, then follow it all the way back to the original study.', 90, 1440, 1356, 62);
    lines(g, 90, 1600, 1356, 7, 52, '#c9c5ba', 7);
  })));
  addHot(L1, 1, px2w(numR, TW, TH, PW, PH), () => dive(2, zeroSpot1), 'Step inside the number');
  const zeroSpot1 = new THREE.Vector3(px2w([150, 960, 150, 200], TW, TH, PW, PH).x, px2w([150, 960, 150, 200], TW, TH, PW, PH).y, 0.16); // the "0"

  // ================= LEVEL 2: the stadium inside the zero =================
  const L2 = new THREE.Group(); scene.add(L2);
  const pitch = plane(7.2, 4.6, tex(1440, 920, (g, w, h) => {
    for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? '#2f7d3b' : '#358a42'; g.fillRect((w / 12) * i, 0, w / 12 + 1, h); }
    g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 6; g.strokeRect(40, 40, w - 80, h - 80); g.beginPath(); g.moveTo(w / 2, 40); g.lineTo(w / 2, h - 40); g.stroke();
    g.beginPath(); g.arc(w / 2, h / 2, 110, 0, 7); g.stroke(); g.strokeRect(40, h / 2 - 200, 200, 400); g.strokeRect(w - 240, h / 2 - 200, 200, 400); }), { transparent: false });
  pitch.rotation.x = -Math.PI / 2; L2.add(pitch);
  // the bowl: a stepped concrete stand (lathe, squashed to an oval), seats on every step, fans on most seats, a roof and floodlights
  const RX = 0.72; // oval: z = x * RX
  const prof = [new THREE.Vector2(4.05, 0)]; for (let r = 0; r < 16; r++) { const rad = 4.2 + r * 0.22, y = 0.1 + r * 0.15; prof.push(new THREE.Vector2(rad, y), new THREE.Vector2(rad + 0.22, y)); }
  prof.push(new THREE.Vector2(7.85, 2.75), new THREE.Vector2(7.95, 2.75), new THREE.Vector2(7.95, 0));
  const stand = new THREE.Mesh(new THREE.LatheGeometry(prof, 120), new THREE.MeshStandardMaterial({ color: 0x3b4352, roughness: 0.95, side: THREE.DoubleSide }));
  stand.scale.z = RX; L2.add(stand);
  const roofProf = [new THREE.Vector2(7.1, 3.35), new THREE.Vector2(8.3, 3.2), new THREE.Vector2(8.3, 3.08), new THREE.Vector2(7.1, 3.25)];
  const roof = new THREE.Mesh(new THREE.LatheGeometry(roofProf, 120), new THREE.MeshStandardMaterial({ color: 0x2b3342, roughness: 0.6, metalness: 0.2, side: THREE.DoubleSide }));
  roof.scale.z = RX; L2.add(roof);
  const seatPos = [];
  for (let row = 0; row < 16; row++) { const a = 4.31 + row * 0.22, y = 0.1 + row * 0.15 + 0.045;
    const n = Math.floor((2 * Math.PI * a * (1 + RX) / 2) / 0.15);
    for (let k = 0; k < n; k++) { const t = (k / n) * Math.PI * 2; if (Math.abs(Math.cos(t)) > 0.985 && row < 5) continue; // tunnel gaps behind the goals
      seatPos.push([Math.cos(t) * a, y, Math.sin(t) * a * RX, t]); } }
  const NS = seatPos.length;
  const seatGeo = new THREE.BoxGeometry(0.11, 0.05, 0.1); const back = new THREE.BoxGeometry(0.11, 0.1, 0.02); back.translate(0, 0.05, 0.05);
  const seats = new THREE.InstancedMesh(seatGeo, new THREE.MeshStandardMaterial({ color: 0x24508f, roughness: 0.55 }), NS);
  const backs = new THREE.InstancedMesh(back, new THREE.MeshStandardMaterial({ color: 0x24508f, roughness: 0.55 }), NS);
  const fans = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.05, 0.1, 3, 8), new THREE.MeshStandardMaterial({ roughness: 0.7 }), NS);
  const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.04, 8, 6), new THREE.MeshStandardMaterial({ color: 0xd9a77e, roughness: 0.7 }), NS);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), V = new THREE.Vector3(), S1 = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
  const shirts = [0xffd43b, 0xffd43b, 0xffd43b, 0x111418, 0xf5f7fa, 0xd23a3a, 0x2c6fd1, 0xffb703, 0x111418].map((c) => new THREE.Color(c));
  const skins = [0xf1c7a3, 0xd9a77e, 0xa8714f, 0x6b4430, 0xe8b996].map((c) => new THREE.Color(c));
  const leave = new Float32Array(NS); const rot = [];
  { let s = 11; for (let i = 0; i < NS; i++) { s = (s * 16807) % 2147483647; leave[i] = (s % 1000) / 1000; } }
  seatPos.forEach(([x, y, z, t], i) => { const qq = new THREE.Quaternion().setFromAxisAngle(up, Math.atan2(x, z) + Math.PI); rot.push(qq);
    m4.compose(V.set(x, y, z), qq, S1); seats.setMatrixAt(i, m4); backs.setMatrixAt(i, m4);
    fans.setColorAt(i, shirts[(i * 7) % shirts.length]); heads.setColorAt(i, skins[(i * 3) % skins.length]); });
  L2.add(seats, backs, fans, heads);
  // floodlights on the roof rim
  [0.6, 2.55, 3.7, 5.7].forEach((ang) => { const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.06), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4d0, emissiveIntensity: 2.5 }));
    lamp.position.set(Math.cos(ang) * 7.4, 3.45, Math.sin(ang) * 7.4 * RX); lamp.lookAt(0, 0, 0); L2.add(lamp); });
  const flood = new THREE.SpotLight(0xfff4e0, 60, 30, 0.9, 0.6); flood.position.set(0, 9, 6); flood.target.position.set(0, 0, 0); L2.add(flood, flood.target);
  // goals
  [-1, 1].forEach((sd) => { const gm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });
    const g = new THREE.Group(); const post = new THREE.CylinderGeometry(0.025, 0.025, 0.36, 8);
    const p1 = new THREE.Mesh(post, gm); p1.position.set(0, 0.18, -0.36); const p2 = p1.clone(); p2.position.z = 0.36;
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.74, 8), gm); bar.rotation.x = Math.PI / 2; bar.position.y = 0.36;
    g.add(p1, p2, bar); g.position.set(sd * 3.42, 0.01, 0); L2.add(g); });
  // the home-edge bar on the pitch, with a ghost of where it was
  const barGeo = new THREE.BoxGeometry(0.9, 1, 0.9); barGeo.translate(0, 0.5, 0);
  const bar = new THREE.Mesh(barGeo, new THREE.MeshStandardMaterial({ color: 0xffd43b, roughness: 0.4 })); L2.add(bar);
  const ghost = new THREE.Mesh(barGeo, new THREE.MeshBasicMaterial({ color: 0xffd43b, wireframe: true, transparent: true, opacity: 0 })); L2.add(ghost);
  const BAR = 7; // world units per point
  const valTex = (s) => tex(512, 192, (g, w) => { g.fillStyle = Y; g.font = `900 150px ${SANS}`; g.textAlign = 'center'; g.fillText(s, w / 2, 150); });
  const valA = new THREE.Sprite(new THREE.SpriteMaterial({ map: valTex('0.39'), transparent: true })); valA.scale.set(1.4, 0.52, 1); L2.add(valA);
  const valB = new THREE.Sprite(new THREE.SpriteMaterial({ map: valTex('0.22'), transparent: true, opacity: 0 })); valB.scale.set(1.4, 0.52, 1); L2.add(valB);
  const stampTex = tex(1024, 1024, (g, w) => { g.translate(w / 2, w / 2); g.rotate(-0.18);
    g.strokeStyle = Y; g.lineWidth = 34; g.beginPath(); g.arc(0, 0, 440, 0, 7); g.stroke(); g.lineWidth = 12; g.beginPath(); g.arc(0, 0, 380, 0, 7); g.stroke();
    g.fillStyle = 'rgba(11,15,23,.9)'; g.beginPath(); g.arc(0, 0, 362, 0, 7); g.fill();
    g.fillStyle = Y; g.textAlign = 'center'; g.font = `900 124px ${SANS}`; g.fillText('SOURCED', 0, 10); g.font = `900 200px ${SANS}`; g.fillText('✓', 0, 230); });
  const stamp2 = plane(1.5, 1.5, stampTex, { depthWrite: false }); stamp2.position.set(3.7, 2.4, 1.6); L2.add(stamp2);
  { const r = { x: 3.7, y: 2.4, w: 1.5, h: 1.5 }; addHot(L2, 2, r, () => dive(3, new THREE.Vector3(3.7, 2.4, 1.6)), 'Check the source', 1.62);
    const h = hotspots[hotspots.length - 1]; h.mesh.position.z = 1.62; h.glow.position.z = 1.63; h.center.set(3.7, 2.4, 1.62); }

  // ================= LEVEL 3: the source =================
  const L3 = new THREE.Group(); scene.add(L3);
  L3.add(shadow(3.9, 5.05));
  L3.add(paper(3.9, 5.05, tex(1536, 1988, (g, w, h) => { rr(g, 0, 0, w, h, 24); g.fillStyle = '#FFFFFF'; g.fill();
    g.fillStyle = '#7a7a7a'; g.font = `600 40px ${SANS}`; g.fillText('PSYCHOLOGY OF SPORT AND EXERCISE · 2021 · VOL 56', 90, 130);
    g.fillStyle = '#111'; g.font = `700 76px ${SERIF}`; ['Home advantage during the', 'COVID-19 pandemic: analyses', 'of European football leagues'].forEach((s, i) => g.fillText(s, 90, 270 + i * 92));
    g.fillStyle = '#555'; g.font = `400 40px ${SANS}`; g.fillText('McCarrick, Bilalić, Neave, Wolfson · doi:10.1016/j.psychsport.2021.102013', 90, 600);
    lines(g, 90, 690, 1356, 7, 56, '#cfcfcf', 4);
    rr(g, 70, 1090, 1396, 150, 16); g.fillStyle = 'rgba(255,212,59,.6)'; g.fill();
    g.fillStyle = '#111'; g.font = `600 46px ${SANS}`; g.fillText('With fans: +0.39 points per game at home.', 100, 1155); g.fillText('Without fans: +0.22.', 100, 1215);
    lines(g, 90, 1310, 1356, 9, 56, '#cfcfcf', 8); })));
  const stamp3 = plane(1.6, 1.6, stampTex, { depthWrite: false }); stamp3.position.set(1.25, -1.7, 0.2); L3.add(stamp3);

  // ---------- level views (camera position + target), captions and actions ----------
  const LV = [
    { g: L0, fit: [4.8, 6.4], cam: [0, -0.4, 10.2], look: [0, 0, 0], crumb: 'Front page', hint: 'Tap a glowing story to step inside.', cap: '' },
    { g: L1, fit: [4.8, 6.4], cam: [0, -0.3, 9.6], look: [0, 0, 0], crumb: 'Empty stadiums', hint: 'Tap the number.', cap: '' },
    { g: L2, cam: [0, 8.6, 11.5], look: [0, 0.2, 0], crumb: 'Inside the number', hint: 'Tap the SOURCED stamp.', cap: '' },
    { g: L3, fit: [3.9, 8.6], cam: [0, -0.2, 8.6], look: [0, 0.15, 0], crumb: 'The source', hint: '', cap: 'Every number we show leads back to a source like this one.' },
  ];
  const view = (i) => { const l = LV[i], L = new THREE.Vector3(...l.look);
    if (l.fit) { const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)); const d = Math.max(l.fit[1] / 2 / t, l.fit[0] / 2 / (t * camera.aspect)) * 1.12;
      return [new THREE.Vector3(L.x, L.y - 0.25, d), L]; }
    const P = new THREE.Vector3(...l.cam).sub(L).multiplyScalar(camera.aspect < 1 ? 1.35 : 1).add(L); return [P, L]; };
  let level = 0, busy = false, levelT0 = performance.now();
  const camPos = new THREE.Vector3(0, 0, 11), camLook = new THREE.Vector3();
  const setLevelVisible = (i) => LV.forEach((l, k) => { l.g.visible = k === i; });
  setLevelVisible(0);

  function renderHud() {
    const trail = LV.slice(0, level + 1).map((l, i) => i < level ? `<button type="button" data-l="${i}">${l.crumb}</button>` : `<b>${l.crumb}</b>`).join('<span>›</span>');
    hud.crumbs.innerHTML = trail;
    hud.hint.textContent = LV[level].hint;
    hud.back.hidden = level === 0;
    hud.actions.innerHTML = level === 3
      ? `<a class="btn primary" href="${DOI}" target="_blank" rel="noopener">Open the study ↗</a><a class="btn ghost" href="${YT}">Watch on YouTube</a><button type="button" class="btn ghost" data-l="0">Back to the front page</button>`
      : level === 2 ? `<button type="button" class="btn ghost" data-replay>Replay</button>` : '';
    hud.cap.textContent = LV[level].cap;
  }
  stage.addEventListener('click', (e) => { const b = e.target.closest('[data-l]'); if (b) { e.stopPropagation(); goBackTo(+b.dataset.l); }
    if (e.target.closest('[data-replay]')) { e.stopPropagation(); levelT0 = performance.now(); } });
  hud.back.addEventListener('click', (e) => { e.stopPropagation(); goBackTo(level - 1); });
  hud.exit.addEventListener('click', (e) => { e.stopPropagation(); exitStory(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && stage.classList.contains('full')) { level ? goBackTo(level - 1) : exitStory(); } });

  function enterStory() { if (!stage.classList.contains('full')) { stage.classList.add('full'); document.documentElement.classList.add('storymode'); resize(); } }
  function exitStory() { if (level !== 0) jumpTo(0); try { if (history.state && history.state.hnLevel) history.replaceState({ hnLevel: 0 }, ''); } catch (e) {} stage.classList.remove('full'); document.documentElement.classList.remove('storymode'); resize(); }

  // ---------- camera tweens ----------
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  function tween(fromP, toP, fromL, toL, ms, onDone, fadeFn) {
    const t0 = performance.now(); const fp = fromP.clone(), tp = toP.clone(), fl = fromL.clone(), tl = toL.clone();
    const step = (now) => { const k = Math.min(1, (now - t0) / ms), e = ease(k);
      camPos.lerpVectors(fp, tp, e); camLook.lerpVectors(fl, tl, e); if (fadeFn) hud.fade.style.opacity = fadeFn(k);
      if (k < 1) requestAnimationFrame(step); else onDone && onDone(); };
    requestAnimationFrame(step);
  }
  addEventListener('popstate', (e) => { const want = (e.state && e.state.hnLevel) || 0; if (want < level) goBackTo(want); });
  function dive(to, spot) {
    if (busy) return; busy = true; enterStory(); try { history.pushState({ hnLevel: to }, ''); } catch (e) {}
    const world = spot.clone().applyMatrix4(LV[level].g.matrixWorld);
    const inP = world.clone().add(new THREE.Vector3(0, 0, 0.35));
    const ms = reduce ? 1 : 850;
    tween(camPos, inP, camLook, world, ms, () => {
      level = to; setLevelVisible(level); levelT0 = performance.now(); renderHud();
      const [P, L] = view(level);
      const far = L.clone().add(P.clone().sub(L).multiplyScalar(0.08)); // start almost inside the new level, then pull back to its view
      tween(far, P, L, L, reduce ? 1 : 1100, () => { busy = false; }, (k) => String(1 - Math.min(1, k * 2.2)));
    }, (k) => String(Math.max(0, (k - 0.55) / 0.45)));
  }
  function jumpTo(i) { level = i; setLevelVisible(i); levelT0 = performance.now(); const [P, L] = view(i); camPos.copy(P); camLook.copy(L); renderHud(); }
  function goBackTo(i) {
    if (busy || i < 0 || i === level) return; busy = true;
    const away = camPos.clone().sub(camLook).multiplyScalar(1.9).add(camLook);
    tween(camPos, away, camLook, camLook.clone(), reduce ? 1 : 450, () => {
      jumpTo(i); const P2 = camPos.clone(); camPos.multiplyScalar(0.35).add(camLook.clone().multiplyScalar(0.65));
      tween(camPos.clone(), P2, camLook.clone(), camLook.clone(), reduce ? 1 : 650, () => { busy = false; if (i === 0) exitStory(); }, (k) => String(1 - k));
    }, (k) => String(k));
  }

  // ---------- picking ----------
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(); let hover = null;
  const pick = (e) => { const r = canvas.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera); const live = hotspots.filter((h) => h.level === level).map((h) => h.mesh); const hit = ray.intersectObjects(live)[0];
    return hit ? hotspots.find((h) => h.mesh === hit.object) : null; };
  canvas.addEventListener('pointermove', (e) => { hover = pick(e); canvas.style.cursor = hover ? 'pointer' : 'default'; });
  canvas.addEventListener('click', (e) => { const h = pick(e); if (h && !busy) h.go(); });
  // keyboard: Enter on the stage opens the main path
  stage.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target === stage) { const h = hotspots.find((x) => x.level === level); if (h) h.go(); } });

  function resize() { const r = stage.getBoundingClientRect(); renderer.setSize(r.width, r.height, false); camera.aspect = r.width / Math.max(1, r.height);
    camera.fov = camera.aspect < 0.8 ? 52 : 40; camera.updateProjectionMatrix(); if (!busy) { const [P, L] = view(level); camPos.copy(P); camLook.copy(L); } }
  new ResizeObserver(resize).observe(stage); resize();

  // ---------- frame ----------
  const t0 = performance.now(); let visible = true;
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; }).observe(stage);
  function frame(now) {
    const t = (now - t0) / 1000, lt = (now - levelT0) / 1000;
    hotspots.forEach((h) => { if (h.level !== level) { h.glow.visible = false; return; } h.glow.visible = true;
      h.glow.material.opacity = (h === hover ? 1 : 0.45 + 0.4 * (0.5 + 0.5 * Math.sin(t * 3))); });
    if (level === 0 || level === 1) { LV[level].g.rotation.set(reduce ? 0 : Math.sin(t * 0.4) * 0.03 - 0.06, reduce ? 0 : Math.sin(t * 0.3) * 0.08, 0); }
    if (level === 2) { // fans leave, the home edge shrinks from 0.39 to 0.22
      const k = reduce ? 1 : Math.min(1, Math.max(0, (lt - 1.6) / 3.2));
      for (let i = 0; i < NS; i++) { const [x, y, z] = seatPos[i]; const gone = Math.min(1, Math.max(0, (k - leave[i] * 0.8) / 0.2));
        const s = 1 - gone, bob = reduce ? 0 : Math.max(0, Math.sin(t * 6 + leave[i] * 40)) * 0.025 * (1 - k);
        m4.compose(V.set(x, y + 0.085 + bob + gone * 0.3, z), rot[i], S1.set(s, s, s)); fans.setMatrixAt(i, m4);
        m4.compose(V.set(x, y + 0.23 + bob + gone * 0.3, z), rot[i], S1); heads.setMatrixAt(i, m4); }
      S1.set(1, 1, 1); fans.instanceMatrix.needsUpdate = true; heads.instanceMatrix.needsUpdate = true;
      const grow = reduce ? 1 : Math.min(1, lt / 1.2), hgt = (0.39 + (0.22 - 0.39) * k) * BAR * (1 - Math.pow(1 - grow, 3));
      bar.scale.set(1, Math.max(0.001, hgt), 1); ghost.scale.set(1, 0.39 * BAR, 1); ghost.material.opacity = 0.5 * k;
      valA.position.set(0, 0.39 * BAR + 0.5, 0); valA.material.opacity = 1 - k * 0.65; valB.position.set(0, hgt + 0.45, 0.6); valB.material.opacity = k;
      hud.cap.textContent = k < 0.5 ? 'With fans in the stands: home teams +0.39 points per game.' : 'Behind closed doors: +0.22. The home edge almost halved.';
      L2.rotation.y = reduce ? 0 : t * 0.06;
      const hs = hotspots.find((h) => h.level === 2); L2.updateMatrixWorld(); const qq = camera.quaternion.clone().premultiply(L2.quaternion.clone().invert()); stamp2.quaternion.copy(qq); hs.mesh.quaternion.copy(qq); hs.glow.quaternion.copy(qq);
    }
    if (level === 3) L3.rotation.y = reduce ? 0 : Math.sin(t * 0.4) * 0.06;
    camera.position.copy(camPos); camera.lookAt(camLook);
    renderer.render(scene, camera);
  }
  function loop(now) { if (visible && !document.hidden) frame(now); requestAnimationFrame(loop); }
  renderHud(); requestAnimationFrame(loop);
  window.__hnStory = { dive, goBackTo, jumpTo, frame, get level() { return level; }, numberSpot0, zeroSpot1 };
  document.documentElement.classList.add('has3d');
}
start().catch((e) => { console.warn('3D disabled:', e); document.documentElement.classList.add('no3d'); });
