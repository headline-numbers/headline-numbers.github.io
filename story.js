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
  const paper = (w, h, map) => { const geo = new THREE.PlaneGeometry(w, h, 40, 48); const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) / w, y = p.getY(i) / h; p.setZ(i, 0.08 * Math.cos(x * Math.PI) + 0.03 * Math.cos(y * Math.PI * 0.8) + 0.015 * Math.sin((x + 0.5) * 9) * (0.5 + y) - 0.05 * Math.abs(y + 0.02) + (Math.abs(y + 0.02) < 0.012 ? -0.012 : 0)); }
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
    g.fillStyle = '#7a5d00'; g.font = `800 30px ${SANS}`; g.fillText('SPORT IN NUMBERS', 826, 1300);
    g.fillStyle = '#111'; g.font = `800 64px ${SERIF}`; g.fillText('Every sport.', 826, 1380); g.fillText('One rule.', 826, 1450);
    g.font = `700 36px ${SANS}`; ['Football', 'Tennis', 'Formula 1', 'Athletics', 'NBA & NFL', 'Hockey', 'The money'].forEach((s, i) => { g.fillStyle = Y; g.fillRect(826, 1494 + i * 48, 16, 16); g.fillStyle = '#222'; g.fillText(s, 858, 1510 + i * 48); });
    g.fillStyle = '#111'; g.font = `800 36px ${SANS}`; g.fillText('Pick a sport ▸', 826, 1860);
    g.fillStyle = '#151515'; g.fillRect(780, 1250, 3, 650);
  })));
  addHot(L0, 0, px2w(leadR, TW, TH, PW, PH), () => dive(1, numberSpot0), 'The stadium story');
  const numberSpot0 = new THREE.Vector3(...Object.values(px2w([90, 930, 640, 120], TW, TH, PW, PH)).slice(0, 2), 0.16);
  addHot(L0, 0, px2w(methR, TW, TH, PW, PH), () => dive(4, hotspots.find((h) => h.label === 'Our method').center.clone()), 'Our method');
  addHot(L0, 0, px2w(serR, TW, TH, PW, PH), () => dive(8, hotspots.find((h) => h.label === 'Sport in Numbers').center.clone()), 'Sport in Numbers');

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


  // ================= METHOD STORY: find (magnifier) → check (threads to sources) → explain (Short + full story) → correct (red pen) =================
  const roundGlow = tex(512, 512, (g) => { g.strokeStyle = Y; g.lineWidth = 16; g.beginPath(); g.arc(256, 256, 236, 0, 7); g.stroke(); });
  const hotRound = (group, level, x, y, z, rad, go, label) => { addHot(group, level, { x, y, w: rad * 2, h: rad * 2 }, go, label, z); const h = hotspots[hotspots.length - 1]; h.glow.material.map = roundGlow; return h; };
  const docTex = (kind, title, sub, hl) => tex(1024, 1320, (g, w, h) => { rr(g, 0, 0, w, h, 18); g.fillStyle = kind === 'claim' ? '#E6E3DA' : '#FFFFFF'; g.fill();
    g.fillStyle = '#777'; g.font = `700 34px ${SANS}`; g.fillText(kind, 60, 90); g.fillStyle = '#111'; g.font = `700 58px ${SERIF}`; wrap(g, title, 60, 180, 900, 66);
    g.fillStyle = '#666'; g.font = `400 32px ${SANS}`; g.fillText(sub, 60, 380); lines(g, 60, 450, 900, 6, 46, '#d2d2d2', title.length);
    if (hl) { rr(g, 50, 760, 924, 90, 12); g.fillStyle = 'rgba(255,212,59,.65)'; g.fill(); g.fillStyle = '#111'; g.font = `600 36px ${SANS}`; g.fillText(hl, 76, 818); }
    lines(g, 60, 900, 900, 7, 46, '#d2d2d2', 3); });

  // ---- M1 FIND: a wall of news noise, one magnifying glass, one sharp number ----
  const M1 = new THREE.Group(); scene.add(M1);
  const noiseTex = tex(2048, 1536, (g, w, h) => { g.fillStyle = '#E9E6DD'; g.fillRect(0, 0, w, h); let s = 5; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const words = ['RECORD', 'SHOCK', '+12%', '$4.2bn', '3 in 5', 'SLUMP', '72%', 'EXCLUSIVE', '1.8m', 'BREAKING', '-0.4', '£250m', '9/10', 'CRISIS', '2x', '40%', 'SURGE', '0.7', '15 YEARS', 'LIVE'];
    g.filter = 'blur(2.5px)'; for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(20,20,20,${0.25 + rnd() * 0.5})`; g.font = `${rnd() < 0.5 ? 800 : 400} ${22 + rnd() * 70}px ${rnd() < 0.5 ? SERIF : SANS}`;
      g.fillText(words[(rnd() * words.length) | 0], rnd() * w - 60, rnd() * h); } g.filter = 'none'; });
  const wall = paper(7.6, 5.7, noiseTex); M1.add(wall);
  const lensTex = tex(1024, 1024, (g, w) => { g.fillStyle = '#F3F1EA'; g.beginPath(); g.arc(512, 512, 512, 0, 7); g.fill(); g.fillStyle = INK; rr(g, 120, 400, 784, 220, 30); g.fill();
    g.fillStyle = Y; g.font = `900 128px ${SANS}`; g.textAlign = 'center'; g.fillText('0.39 → 0.22', 512, 560); g.fillStyle = '#333'; g.font = `italic 400 50px ${SERIF}`; g.fillText('home edge, with fans → without', 512, 700); });
  const glassHi = tex(512, 512, (g) => { const gr = g.createRadialGradient(170, 150, 10, 256, 256, 256); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(0.35, 'rgba(255,255,255,.08)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.beginPath(); g.arc(256, 256, 256, 0, 7); g.fill(); });
  const mag = new THREE.Group(); M1.add(mag);
  mag.add(new THREE.Mesh(new THREE.CircleGeometry(1.15, 64), new THREE.MeshBasicMaterial({ map: lensTex, toneMapped: false })));
  const hi = new THREE.Mesh(new THREE.CircleGeometry(1.15, 64), new THREE.MeshBasicMaterial({ map: glassHi, transparent: true, depthWrite: false, toneMapped: false })); hi.position.z = 0.02; mag.add(hi);
  mag.add(new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.1, 18, 96), new THREE.MeshStandardMaterial({ color: 0x20252f, metalness: 0.7, roughness: 0.3 })));
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.7, 20), new THREE.MeshStandardMaterial({ color: 0x15181e, roughness: 0.5 })); handle.position.set(1.45, -1.45, 0); handle.rotation.z = Math.PI / 4; mag.add(handle);
  const lensShadow = plane(3.0, 3.0, tex(256, 256, (g) => { const gr = g.createRadialGradient(128, 128, 40, 128, 128, 128); gr.addColorStop(0, 'rgba(0,0,0,.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); }), { depthWrite: false }); M1.add(lensShadow);
  const magHot = hotRound(M1, 4, 0, 0, 0.9, 1.25, () => dive(5, magHot.center.clone()), 'Find');

  // ---- M2 CHECK: yellow threads from the number to the original sources ----
  const M2 = new THREE.Group(); scene.add(M2);
  const numCard = plane(2.8, 1.12, tex(1400, 560, (g, w, h) => { rr(g, 0, 0, w, h, 50); g.fillStyle = INK; g.fill(); g.lineWidth = 8; g.strokeStyle = Y; rr(g, 4, 4, w - 8, h - 8, 46); g.stroke();
    g.fillStyle = Y; g.font = `900 210px ${SANS}`; g.textAlign = 'center'; g.fillText('0.39 → 0.22', w / 2, 330); g.fillStyle = '#C3C9D4'; g.font = `600 60px ${SANS}`; g.fillText('where does it come from?', w / 2, 460); }));
  numCard.position.set(0, 0.2, 0.6); M2.add(numCard);
  const docs = [
    { kind: 'PEER-REVIEWED STUDY', title: 'Home advantage during the COVID-19 pandemic', sub: 'Psychology of Sport and Exercise, 2021', hl: 'With fans +0.39 · without +0.22', p: [3.1, 1.5, -0.4], r: -0.25, main: true },
    { kind: 'OFFICIAL DATASET', title: 'League results, season by season', sub: 'Every match, home and away', p: [-3.1, 1.5, -0.6], r: 0.25 },
    { kind: 'COURT / RULE BOOK', title: 'Competition rules and official filings', sub: 'What the rules actually say', p: [-2.7, -2.0, -0.5], r: 0.2 },
    { kind: 'claim', title: 'Press release: "fans are our 12th man"', sub: 'Labelled as a CLAIM, never as a fact', p: [2.7, -2.0, -0.7], r: -0.2 },
  ];
  const threads = [];
  docs.forEach((d) => { const m = plane(1.75, 2.26, docTex(d.kind, d.title, d.sub, d.hl)); m.position.set(...d.p); m.rotation.y = d.r; M2.add(m);
    const sh = shadow(1.75, 2.26); sh.position.set(d.p[0] + 0.2, d.p[1] - 0.25, d.p[2] - 0.05); sh.rotation.y = d.r; M2.add(sh);
    const from = new THREE.Vector3(0, 0.2, 0.55), to = new THREE.Vector3(d.p[0] * 0.78, d.p[1] * 0.8, d.p[2] + 0.05), mid = from.clone().lerp(to, 0.5).add(new THREE.Vector3(0, 0.5, 0.6));
    const geo = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(from, mid, to), 60, d.kind === 'claim' ? 0.014 : 0.024, 8, false);
    const th = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: d.kind === 'claim' ? 0x8a93a3 : 0xffd43b, emissive: d.kind === 'claim' ? 0x000000 : 0x6b5200, roughness: 0.4 }));
    M2.add(th); threads.push(th); if (d.main) d.mesh = m; });
  const stampM2 = plane(1.1, 1.1, stampTex, { depthWrite: false }); stampM2.position.set(3.55, 0.95, -0.2); stampM2.rotation.y = -0.25; M2.add(stampM2);
  const claimTag = plane(1.5, 0.42, tex(768, 216, (g, w, h) => { rr(g, 0, 0, w, h, 30); g.fillStyle = '#C8102E'; g.fill(); g.fillStyle = '#fff'; g.font = `900 92px ${SANS}`; g.textAlign = 'center'; g.fillText('CLAIM', w / 2, 140); }));
  claimTag.position.set(2.95, -1.0, -0.45); claimTag.rotation.set(0, -0.2, 0.18); M2.add(claimTag);
  const stampHot = hotRound(M2, 5, 3.55, 0.95, -0.1, 0.62, () => dive(6, stampHot.center.clone()), 'Check');

  // ---- M3 EXPLAIN: fast in a Short, in depth in the full story ----
  const M3 = new THREE.Group(); scene.add(M3);
  const rrShape = (w, h, r) => { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r);
    s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; };
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x14171d, metalness: 0.5, roughness: 0.35 });
  const phone = new THREE.Group(); phone.add(new THREE.Mesh(new THREE.ExtrudeGeometry(rrShape(2.0, 4.0, 0.3), { depth: 0.16, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3 }), bodyMat));
  const shortScr = plane(1.82, 3.82, tex(728, 1528, (g, w, h) => { rr(g, 0, 0, w, h, 70); g.fillStyle = '#0B0F17'; g.fill(); g.fillStyle = '#7a5d00'; g.font = `800 34px ${SANS}`; g.fillText('SPORT IN NUMBERS', 50, 260);
    g.fillStyle = '#F5F7FA'; g.font = `900 66px ${SANS}`; wrap(g, 'Empty stadiums almost halved home advantage', 50, 340, 620, 74);
    g.fillStyle = Y; g.font = `900 120px ${SANS}`; g.fillText('0.39', 50, 820); g.fillText('→ 0.22', 50, 950); g.fillStyle = '#9AA3B2'; g.font = `600 30px ${SANS}`; g.fillText('Source: McCarrick et al., 2021', 50, 1050);
    g.fillStyle = '#2A3446'; rr(g, 50, 1420, 628, 10, 5); g.fill(); g.fillStyle = Y; rr(g, 50, 1420, 380, 10, 5); g.fill(); g.fillStyle = '#F5F7FA'; g.font = `800 36px ${SANS}`; g.fillText('SHORT', 50, 1380); }));
  shortScr.position.z = 0.2; phone.add(shortScr); phone.position.set(-2.6, 0.1, 0.2); phone.rotation.y = 0.28; M3.add(phone);
  const tv = new THREE.Group(); tv.add(new THREE.Mesh(new THREE.ExtrudeGeometry(rrShape(5.2, 3.1, 0.12), { depth: 0.14, bevelEnabled: false }), bodyMat));
  const longScr = plane(5.0, 2.9, tex(2000, 1160, (g, w, h) => { g.fillStyle = '#0B0F17'; g.fillRect(0, 0, w, h); g.fillStyle = Y; g.font = `800 44px ${SANS}`; g.fillText('THE FULL STORY', 90, 140);
    g.fillStyle = '#F5F7FA'; g.font = `900 104px ${SANS}`; g.fillText('Why home advantage', 90, 290); g.fillText('almost halved', 90, 400);
    g.font = `600 46px ${SANS}`; ['01  The number', '02  The study behind it', '03  What else could explain it', '04  Sources on screen'].forEach((s, i) => { g.fillStyle = i ? '#C3C9D4' : Y; g.fillText(s, 90, 560 + i * 80); });
    g.fillStyle = '#2A3446'; g.fillRect(90, 1010, w - 180, 12); g.fillStyle = Y; g.fillRect(90, 1010, 520, 12); }));
  longScr.position.z = 0.16; tv.add(longScr); tv.position.set(1.4, 0.4, -0.4); tv.rotation.y = -0.18; M3.add(tv);
  const pen = new THREE.Group(); { const bodyP = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.0, 24), new THREE.MeshStandardMaterial({ color: 0xc8102e, roughness: 0.35 }));
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.3, 24), new THREE.MeshStandardMaterial({ color: 0xe9e2d0, roughness: 0.5 })); tip.position.y = -1.15;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.5, 24), new THREE.MeshStandardMaterial({ color: 0x15181e, roughness: 0.4 })); cap.position.y = 0.85; pen.add(bodyP, tip, cap); }
  pen.position.set(3.0, -2.0, 0.9); pen.rotation.z = -0.9; M3.add(pen);
  const penHot = hotRound(M3, 6, 3.0, -2.0, 1.05, 0.95, () => dive(7, penHot.center.clone()), 'Wrong?');

  // ---- M4 CORRECT: the corrections log (honest: none yet) ----
  const M4 = new THREE.Group(); scene.add(M4);
  M4.add(shadow(4.4, 5.6));
  M4.add(paper(4.4, 5.6, tex(1408, 1792, (g, w, h) => { rr(g, 0, 0, w, h, 22); g.fillStyle = '#FFFFFF'; g.fill(); g.fillStyle = '#C8102E'; g.font = `800 34px ${SANS}`; g.fillText('HEADLINE NUMBERS · PUBLIC LOG', 80, 120);
    g.fillStyle = '#111'; g.font = `800 96px ${SERIF}`; g.fillText('Corrections log', 80, 250); g.fillStyle = '#555'; g.font = `400 40px ${SANS}`; wrap(g, 'If we get a number wrong, the fix goes here: dated, visible, and on the video too. Never silently.', 80, 340, 1240, 54);
    g.fillStyle = '#111'; g.font = `800 34px ${SANS}`; ['DATE', 'WHAT WAS WRONG', 'FIX'].forEach((s, i) => g.fillText(s, [80, 380, 1040][i], 560)); g.fillRect(80, 585, 1248, 3);
    g.fillStyle = '#777'; g.font = `italic 400 46px ${SERIF}`; g.fillText('No corrections yet.', 80, 680); for (let i = 0; i < 9; i++) { g.fillStyle = '#e4e4e4'; g.fillRect(80, 760 + i * 100, 1248, 2); } })));
  const pen2 = pen.clone(); pen2.position.set(1.7, -1.6, 0.6); pen2.rotation.set(0.2, 0, -2.2); M4.add(pen2);

  // ================= SERIES: five beats, one rule (Sport first) =================
  const SE = new THREE.Group(); scene.add(SE);
  const SER2 = [['Football', 'Goals, transfers and tactics, checked against the data.'], ['Tennis', 'Serves, streaks and surfaces, explained by the science.'], ['Formula 1', 'Lap times, tyres and budgets, in numbers.'],
    ['Athletics', 'Records and the limits of the human body.'], ['NBA & NFL', 'The stats behind the biggest US games.'], ['Hockey', 'Field hockey, from club pitch to Olympics.'], ['The money', 'Transfer fees, wages and prize money, really.']];
  const serTiles = SER2.map(([s, d], i) => { const m = plane(1.6, 2.2, tex(640, 880, (g, w, h) => { rr(g, 0, 0, w, h, 54); g.fillStyle = '#121a28'; g.fill(); g.lineWidth = 7; g.strokeStyle = i === 0 ? Y : '#2A3446'; rr(g, 4, 4, w - 8, h - 8, 50); g.stroke();
      g.fillStyle = Y; rr(g, 50, 50, 110, 110, 28); g.fill(); g.fillStyle = INK; g.font = `900 64px ${SANS}`; g.textAlign = 'center'; g.fillText('№', 105, 130); g.textAlign = 'left';
      g.fillStyle = '#F5F7FA'; g.font = `900 ${s.length > 8 ? 74 : 92}px ${SANS}`; g.fillText(s, 50, 470); g.fillStyle = Y; g.font = `700 46px ${SANS}`; g.fillText('in numbers', 50, 540);
      g.fillStyle = '#C3C9D4'; g.font = `500 36px ${SANS}`; wrap(g, d, 50, 640, 540, 46); }));
    SE.add(m); return m; });

  // ---------- level views (camera position + target), captions and actions ----------
  const LV = [
    { g: L0, fit: [4.8, 6.4], look: [0, 0, 0], crumb: 'Front page', hint: 'Tap a glowing story to step inside.', cap: '' },
    { g: L1, fit: [4.8, 6.4], look: [0, 0, 0], crumb: 'Empty stadiums', hint: 'Tap the number.', cap: '' },
    { g: L2, cam: [0, 8.6, 11.5], camP: [0, 13.5, 9.5], look: [0, 0.2, 0], crumb: 'Inside the number', hint: 'Tap the SOURCED stamp.', cap: '' },
    { g: L3, fit: [3.9, 8.6], look: [0, 0.15, 0], crumb: 'The source', hint: '', cap: 'Every number we show leads back to a source like this one.' },
    { g: M1, fit: [7.6, 6.6], look: [0, 0, 0], crumb: 'How we check', hint: 'Tap the magnifying glass.', cap: '1 · Find: out of all the noise, the one number that changes how you see the story.' },
    { g: M2, fit: [8.6, 6.6], fitP: [7.0, 6.6], look: [0, 0, 0], crumb: 'Check', hint: 'Tap the SOURCED stamp.', cap: '2 · Check: traced to the original. A company or campaign claim stays labelled as a claim.' },
    { g: M3, fit: [9.4, 6.0], fitP: [5.2, 7.6], look: [0, 0, 0], crumb: 'Explain', hint: 'Tap the red pen: what if we get it wrong?', cap: '3 · Explain: fast in a Short, in depth in the full story. The source always on screen.' },
    { g: M4, fit: [4.4, 7.4], look: [0, 0.1, 0], crumb: 'Correct', hint: '', cap: '4 · Wrong? We fix it in public.' },
    { g: SE, fit: [12.6, 5.0], fitP: [5.2, 10.6], look: [0, 0, 0], crumb: 'Sport in Numbers', hint: '', cap: 'Every sport, one rule: show the source.' },
  ];
  const ACT = {
    3: () => `<a class="btn primary" href="${DOI}" target="_blank" rel="noopener">Open the study ↗</a><a class="btn ghost" href="${YT}">Watch on YouTube</a><button type="button" class="btn ghost" data-d="0">Front page</button>`,
    2: () => `<button type="button" class="btn ghost" data-replay>Replay</button>`,
    7: () => `<a class="btn primary" href="method.html">Read the full method</a><a class="btn ghost" href="corrections.html">Corrections log</a><button type="button" class="btn ghost" data-d="0">Front page</button>`,
    8: () => `<a class="btn primary" href="${YT}/shorts?sub_confirmation=1">Subscribe on YouTube →</a><button type="button" class="btn ghost" data-d="0">Front page</button>`,
  };
  const portrait = () => camera.aspect < 0.8;
  const view = (i) => { const l = { ...LV[i] }; if (portrait() && l.fitP) l.fit = l.fitP; const L = new THREE.Vector3(...l.look);
    if (l.fit) { const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)); const d = Math.max(l.fit[1] / 2 / t, l.fit[0] / 2 / (t * camera.aspect)) * 1.12;
      return [new THREE.Vector3(L.x, L.y - 0.25, d), L]; }
    if (portrait() && l.camP) return [new THREE.Vector3(...l.camP), L];
    const P = new THREE.Vector3(...l.cam).sub(L).multiplyScalar(camera.aspect < 1 ? 1.35 : 1).add(L); return [P, L]; };
  let path = [0], level = 0, busy = false, levelT0 = performance.now();
  const camPos = new THREE.Vector3(0, 0, 11), camLook = new THREE.Vector3();
  const setLevelVisible = (i) => LV.forEach((l, k) => { l.g.visible = k === i; });
  setLevelVisible(0);

  function renderHud() {
    hud.crumbs.innerHTML = path.map((id, d) => d < path.length - 1 ? `<button type="button" data-d="${d}">${LV[id].crumb}</button>` : `<b>${LV[id].crumb}</b>`).join('<span>›</span>');
    hud.hint.textContent = LV[level].hint; hud.back.hidden = path.length < 2;
    hud.actions.innerHTML = ACT[level] ? ACT[level]() : ''; hud.cap.textContent = LV[level].cap;
  }
  stage.addEventListener('click', (e) => { const b = e.target.closest('[data-d]'); if (b) { e.stopPropagation(); goBackTo(+b.dataset.d); }
    if (e.target.closest('[data-replay]')) { e.stopPropagation(); levelT0 = performance.now(); } });
  hud.back.addEventListener('click', (e) => { e.stopPropagation(); goBackTo(path.length - 2); });
  hud.exit.addEventListener('click', (e) => { e.stopPropagation(); exitStory(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && stage.classList.contains('full')) { path.length > 1 ? goBackTo(path.length - 2) : exitStory(); } });

  function enterStory() { if (!stage.classList.contains('full')) { stage.classList.add('full'); document.documentElement.classList.add('storymode'); resize(); } }
  function exitStory() { if (path.length > 1) jumpTo(0); try { if (history.state && history.state.hnDepth) history.replaceState({ hnDepth: 0 }, ''); } catch (e) {} stage.classList.remove('full'); document.documentElement.classList.remove('storymode'); resize(); }

  // ---------- camera tweens ----------
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  function tween(fromP, toP, fromL, toL, ms, onDone, fadeFn) {
    const t0 = performance.now(); const fp = fromP.clone(), tp = toP.clone(), fl = fromL.clone(), tl = toL.clone();
    const step = (now) => { const k = Math.min(1, (now - t0) / ms), e = ease(k);
      camPos.lerpVectors(fp, tp, e); camLook.lerpVectors(fl, tl, e); if (fadeFn) hud.fade.style.opacity = fadeFn(k);
      if (k < 1) requestAnimationFrame(step); else onDone && onDone(); };
    requestAnimationFrame(step);
  }
  addEventListener('popstate', (e) => { const want = (e.state && e.state.hnDepth) || 0; if (want < path.length - 1) goBackTo(want); });
  function dive(to, spot) {
    if (busy) return; busy = true; enterStory();
    const world = spot.clone().applyMatrix4(LV[level].g.matrixWorld);
    const inP = world.clone().add(new THREE.Vector3(0, 0, 0.35));
    tween(camPos, inP, camLook, world, reduce ? 1 : 850, () => {
      path.push(to); level = to; try { history.pushState({ hnDepth: path.length - 1 }, ''); } catch (e) {}
      setLevelVisible(level); levelT0 = performance.now(); renderHud();
      const [P, L] = view(level); const far = L.clone().add(P.clone().sub(L).multiplyScalar(0.08));
      tween(far, P, L, L, reduce ? 1 : 1100, () => { busy = false; }, (k) => String(1 - Math.min(1, k * 2.2)));
    }, (k) => String(Math.max(0, (k - 0.55) / 0.45)));
  }
  function jumpTo(i, p) { path = p || (i === 0 ? [0] : [0, i]); level = i; setLevelVisible(i); levelT0 = performance.now(); const [P, L] = view(i); camPos.copy(P); camLook.copy(L); renderHud(); }
  function goBackTo(d) {
    if (busy || d < 0 || d >= path.length - 1) return; busy = true; const p = path.slice(0, d + 1);
    const away = camPos.clone().sub(camLook).multiplyScalar(1.9).add(camLook);
    tween(camPos, away, camLook, camLook.clone(), reduce ? 1 : 450, () => {
      jumpTo(p[p.length - 1], p); const P2 = camPos.clone(); camPos.multiplyScalar(0.35).add(camLook.clone().multiplyScalar(0.65));
      tween(camPos.clone(), P2, camLook.clone(), camLook.clone(), reduce ? 1 : 650, () => { busy = false; if (d === 0) exitStory(); }, (k) => String(1 - k));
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
      const k = Math.min(1, Math.max(0, (lt - 1.8) / (reduce ? 4.5 : 3.4))); const big = portrait() ? 1.6 : 1;
      for (let i = 0; i < NS; i++) { const [x, y, z] = seatPos[i]; const gone = Math.min(1, Math.max(0, (k - leave[i] * 0.8) / 0.2));
        const s = (1 - gone) * big, bob = reduce ? 0 : Math.max(0, Math.sin(t * 6 + leave[i] * 40)) * 0.025 * (1 - k);
        m4.compose(V.set(x, y + 0.085 + bob + gone * 0.3, z), rot[i], S1.set(s, s, s)); fans.setMatrixAt(i, m4);
        m4.compose(V.set(x, y + 0.085 + 0.145 * big + bob + gone * 0.3, z), rot[i], S1); heads.setMatrixAt(i, m4); }
      S1.set(1, 1, 1); fans.instanceMatrix.needsUpdate = true; heads.instanceMatrix.needsUpdate = true;
      const grow = reduce ? 1 : Math.min(1, lt / 1.2), hgt = (0.39 + (0.22 - 0.39) * k) * BAR * (1 - Math.pow(1 - grow, 3));
      bar.scale.set(1, Math.max(0.001, hgt), 1); ghost.scale.set(1, 0.39 * BAR, 1); ghost.material.opacity = 0.5 * k;
      valA.position.set(0, 0.39 * BAR + 0.5, 0); valA.material.opacity = 1 - k * 0.65; valB.position.set(0, hgt + 0.45, 0.6); valB.material.opacity = k;
      const pct = Math.round(100 * (1 - k)); const capTxt = (k < 0.5 ? 'With fans: home edge +0.39 points per game.' : 'Empty stadium: +0.22. Almost halved.') + ` · Fans ${pct}%`;
      if (hud.cap.textContent !== capTxt) hud.cap.textContent = capTxt;
      L2.rotation.y = reduce ? 0 : t * 0.06;
      const hs = hotspots.find((h) => h.level === 2); { const sp = portrait() ? [1.7, 3.4, 2.4] : [3.7, 2.4, 1.6]; stamp2.position.set(...sp); hs.mesh.position.set(sp[0], sp[1], sp[2] + 0.02); hs.glow.position.set(sp[0], sp[1], sp[2] + 0.03); hs.center.set(sp[0], sp[1], sp[2] + 0.02); } L2.updateMatrixWorld(); const qq = camera.quaternion.clone().premultiply(L2.quaternion.clone().invert()); stamp2.quaternion.copy(qq); hs.mesh.quaternion.copy(qq); hs.glow.quaternion.copy(qq);
    }
    if (level === 3) L3.rotation.y = reduce ? 0 : Math.sin(t * 0.4) * 0.06;
    if (level === 4) { // the glass searches through the noise, then settles on the one number
      const k = reduce ? 1 : Math.min(1, lt / 2.4), e2 = 1 - Math.pow(1 - k, 3);
      const sx = Math.sin(lt * 1.7) * 2.4 * (1 - e2) + 0.3 * e2, sy = Math.cos(lt * 1.3) * 1.6 * (1 - e2) + 0.15 * e2;
      mag.position.set(sx, sy, 0.75); lensShadow.position.set(sx + 0.35, sy - 0.35, 0.12); magHot.mesh.position.set(sx, sy, 0.9); magHot.glow.position.set(sx, sy, 0.91); magHot.center.set(sx, sy, 0.9);
      mag.scale.setScalar(1 + 0.04 * Math.sin(t * 2) * e2); M1.rotation.set(-0.05, reduce ? 0 : Math.sin(t * 0.3) * 0.05, 0); }
    if (level === 5) { const k = reduce ? 1 : Math.min(1, lt / 1.8); threads.forEach((th, i) => { const kk = Math.min(1, Math.max(0, k * 1.6 - i * 0.18)); th.geometry.setDrawRange(0, Math.floor(th.geometry.index.count * kk)); });
      stampM2.visible = k > 0.85; stampM2.scale.setScalar(k > 0.85 ? 1 + (1 - Math.min(1, (k - 0.85) / 0.15)) * 1.5 : 1); M2.rotation.y = reduce ? 0 : Math.sin(t * 0.3) * 0.05; }
    if (level === 6) { const P = portrait(); phone.position.set(P ? -1.3 : -2.6, P ? 1.55 : 0.1, 0.2); phone.scale.setScalar(P ? 0.78 : 1); tv.position.set(P ? 0.3 : 1.4, P ? -1.6 : 0.4, -0.4); tv.scale.setScalar(P ? 0.9 : 1);
      pen.position.x = P ? 1.9 : 3.0; penHot.mesh.position.x = penHot.glow.position.x = pen.position.x; penHot.center.x = pen.position.x; }
    if (level === 6) { M3.rotation.y = reduce ? 0 : Math.sin(t * 0.3) * 0.05; pen.position.y = -2.0 + (reduce ? 0 : Math.sin(t * 1.5) * 0.08); }
    if (level === 7) { M4.rotation.y = reduce ? 0 : Math.sin(t * 0.35) * 0.05; }
    if (level === 8) { const P = portrait(); serTiles.forEach((m, i) => { const c = i - 3;
      if (P) { m.position.set((i % 2 ? 0.95 : -0.95) + (i === 6 ? 0.95 : 0), 3.6 - Math.floor(i / 2) * 2.4, 0); m.rotation.y = 0; m.scale.setScalar(0.92); }
      else { m.position.set(c * 1.78, -Math.abs(c) * 0.12, -Math.abs(c) * 0.45); m.rotation.y = -c * 0.14; m.scale.setScalar(1); }
      m.position.y += reduce ? 0 : Math.sin(t * 1.1 + i) * 0.05; }); }
    camera.position.copy(camPos); camera.lookAt(camLook);
    renderer.render(scene, camera);
  }
  function loop(now) { if (visible && !document.hidden) frame(now); requestAnimationFrame(loop); }
  renderHud(); requestAnimationFrame(loop);
  window.__hnStory = { dive, goBackTo, jumpTo, frame, get level() { return level; }, get path() { return path; }, numberSpot0, zeroSpot1, hotspots };
  document.documentElement.classList.add('has3d');
}
start().catch((e) => { console.warn('3D disabled:', e); document.documentElement.classList.add('no3d'); });
