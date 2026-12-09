/* Hero 3D scene: an interactive clapperboard surrounded by floating "stills".
   Click the board to clap: the arm snaps shut, the screen flashes, the take number goes up.
   Falls back to a plain gradient on weak devices or when WebGL is missing. */
import * as THREE from 'three';

const canvas = document.getElementById('hero-canvas');
if (canvas) boot();

function webglOK() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch (e) { return false; }
}

function boot() {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const lowEnd = (navigator.hardwareConcurrency || 4) <= 2 || (navigator.deviceMemory && navigator.deviceMemory <= 2);
  if (!webglOK() || lowEnd) { document.documentElement.classList.add('no-3d'); return; }

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.set(0, 0, 12);

  /* Lights */
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd9d4c7, 1.4));
  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(4, 5, 6);
  scene.add(key);
  const rim = new THREE.PointLight(0xff4d2e, 55, 22);
  rim.position.set(-5, -2, 3);
  scene.add(rim);

  /* Everything lives in one stage group so we can place it for any screen */
  const stage = new THREE.Group();
  scene.add(stage);

  /* ---------------- Clapperboard ---------------- */
  const CHALK = '#f4f1ea', INK = '#17171a', ACCENT = '#ff6a4a';
  const W = 3.4, BODY_H = 2.3, STICK_H = 0.44, D = 0.16;
  const state = { scene: 1, take: 0 };

  /* Slate face, drawn on a canvas so the numbers can change */
  const SW = 680, SH = 460;
  const slateCanvas = document.createElement('canvas');
  slateCanvas.width = SW; slateCanvas.height = SH;
  const slateTex = new THREE.CanvasTexture(slateCanvas);
  slateTex.colorSpace = THREE.SRGBColorSpace;
  slateTex.anisotropy = 8;

  function drawSlate() {
    const g = slateCanvas.getContext('2d');
    const pad = (n) => String(n).padStart(2, '0');
    g.fillStyle = INK; g.fillRect(0, 0, SW, SH);
    g.strokeStyle = CHALK; g.lineWidth = 3; g.globalAlpha = 0.9;
    const L = 22, T = 22, R = SW - 22, B = SH - 22;
    g.strokeRect(L, T, R - L, B - T);
    const ys = [T + 112, T + 232, T + 372];
    ys.forEach((y) => { g.beginPath(); g.moveTo(L, y); g.lineTo(R, y); g.stroke(); });
    [[400, T, ys[0]], [236, ys[0], ys[1]], [450, ys[0], ys[1]]].forEach(([x, a, b]) => {
      g.beginPath(); g.moveTo(x, a); g.lineTo(x, b); g.stroke();
    });
    g.globalAlpha = 1;
    g.textBaseline = 'alphabetic';
    const label = (txt, x, y) => {
      g.fillStyle = 'rgba(244,241,234,.6)';
      g.font = '600 15px Manrope, system-ui, sans-serif';
      if ('letterSpacing' in g) g.letterSpacing = '3px';
      g.fillText(txt, x, y);
      if ('letterSpacing' in g) g.letterSpacing = '0px';
    };
    const value = (txt, x, y, size, colour, italic) => {
      g.fillStyle = colour || CHALK;
      g.font = (italic ? 'italic ' : '') + size + 'px "Instrument Serif", Georgia, serif';
      g.fillText(txt, x, y);
    };
    label('PROD.', L + 18, T + 34);   value('Untitled', L + 18, T + 88, 56);
    label('ROLL', 418, T + 34);       value('A01', 418, T + 88, 56);
    label('SCENE', L + 18, ys[0] + 34); value(pad(state.scene), L + 18, ys[0] + 100, 84, CHALK);
    label('TAKE', 254, ys[0] + 34);   value(pad(state.take), 254, ys[0] + 100, 84, ACCENT);
    label('FPS', 468, ys[0] + 34);    value('24', 468, ys[0] + 100, 84);
    label('DIRECTOR', L + 18, ys[1] + 34); value('Mohammad Furqan', L + 18, ys[1] + 112, 82, CHALK, true);
    const d = new Date();
    const date = d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase();
    label('DATE  ' + date, L + 18, ys[2] + 36);
    label('CAM  A', 430, ys[2] + 36);
    slateTex.needsUpdate = true;
  }
  drawSlate();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(drawSlate);

  /* Striped sticks (arm and fixed bar use opposite diagonals, like the real thing) */
  function stripeTex(dir) {
    const c = document.createElement('canvas');
    c.width = 700; c.height = 90;
    const g = c.getContext('2d');
    g.fillStyle = INK; g.fillRect(0, 0, 700, 90);
    g.fillStyle = CHALK;
    for (let x = -140; x < 760; x += 100) {
      g.beginPath();
      g.moveTo(x, 0); g.lineTo(x + 50, 0);
      g.lineTo(x + 50 + dir * 70, 90); g.lineTo(x + dir * 70, 90);
      g.closePath(); g.fill();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }

  const dark = new THREE.MeshStandardMaterial({ color: 0x1a1a1d, roughness: 0.42, metalness: 0.3 });
  const slateMat = new THREE.MeshStandardMaterial({ map: slateTex, roughness: 0.55, metalness: 0.05 });
  const stripeA = new THREE.MeshStandardMaterial({ map: stripeTex(1), roughness: 0.45, metalness: 0.1 });
  const stripeB = new THREE.MeshStandardMaterial({ map: stripeTex(-1), roughness: 0.45, metalness: 0.1 });
  /* BoxGeometry face order: +x, -x, +y, -y, +z (front), -z */
  const mats = (front) => [dark, dark, dark, dark, front, dark];

  const board = new THREE.Group();           // idle float + tilt
  stage.add(board);
  const shake = new THREE.Group();           // impact wobble
  shake.position.y = -0.35;
  board.add(shake);
  board.rotation.set(0.05, -0.3, 0.04);

  const body = new THREE.Mesh(new THREE.BoxGeometry(W, BODY_H, D), mats(slateMat));
  body.position.y = -0.45;
  const bodyTop = -0.45 + BODY_H / 2;        // 0.7
  const stick = new THREE.Mesh(new THREE.BoxGeometry(W, STICK_H, D), mats(stripeB));
  stick.position.y = bodyTop + STICK_H / 2;
  const hingeY = bodyTop + STICK_H + 0.012;

  const arm = new THREE.Group();             // pivots at its left end
  arm.position.set(-W / 2, hingeY, 0);
  const armMesh = new THREE.Mesh(new THREE.BoxGeometry(W, STICK_H, D), mats(stripeA));
  armMesh.position.set(W / 2, STICK_H / 2, 0);
  arm.add(armMesh);

  const hinge = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.1, D + 0.08, 28),
    new THREE.MeshStandardMaterial({ color: 0xff4d2e, roughness: 0.3, metalness: 0.35 })
  );
  hinge.rotation.x = Math.PI / 2;
  hinge.position.set(-W / 2, hingeY, 0);
  shake.add(body, stick, arm, hinge);

  /* ---- Clap animation ---- */
  const OPEN = 0.62;
  let idleAngle = reduce ? 0 : OPEN;         // arm starts raised, then claps once
  let anim = null, impactDone = false, flash = 0, wobble = 0;
  if (reduce) state.take = 1;

  const easeOut = (x) => 1 - Math.pow(1 - x, 3);
  const flashEl = document.getElementById('vf-flash');
  const sceneEl = document.getElementById('vf-scene');
  const takeEl = document.getElementById('vf-take');
  const pad2 = (n) => String(n).padStart(2, '0');
  function showReadout() {
    if (sceneEl) sceneEl.textContent = 'SCN ' + pad2(state.scene);
    if (takeEl) takeEl.textContent = 'TAKE ' + pad2(Math.max(1, state.take));
  }
  showReadout();

  function impact() {
    state.take += 1;
    if (state.take > 9) { state.take = 1; state.scene += 1; }
    drawSlate(); showReadout();
    flash = 1; wobble = 1;
    if (flashEl && !reduce) {
      flashEl.classList.remove('on'); void flashEl.offsetWidth; flashEl.classList.add('on');
    }
    idleAngle = 0;
    if (reduce) renderOnce();
  }
  function clap(fromRaised) {
    if (anim) return;
    if (reduce) { impact(); return; }
    anim = { t: fromRaised ? 0.35 : 0 };
    impactDone = false;
  }

  function armAngle(dt) {
    if (!anim) return idleAngle;
    anim.t += dt;
    const t = anim.t;
    let a;
    if (t < 0.35) a = OPEN * easeOut(t / 0.35);                   // lift
    else if (t < 0.6) a = OPEN;                                   // hold
    else if (t < 0.69) { const k = (t - 0.6) / 0.09; a = OPEN * (1 - k * k); } // slam
    else a = 0;
    if (t >= 0.69 && !impactDone) { impactDone = true; impact(); }
    if (t >= 0.95) { anim = null; }
    return a;
  }

  /* ---------------- Floating stills ---------------- */
  const palettes = [
    ['#ffd9b0', '#ff7a59'], ['#d3eaf2', '#5b8fb9'], ['#f3ebdf', '#a79e90'], ['#dbe6c8', '#5f8a6d'],
    ['#f9cfd0', '#c4585e'], ['#e7d9ff', '#7b61c8'], ['#fbe7a8', '#e0902f'], ['#cfe0ff', '#3f5fb0']
  ];
  function stillTexture(pal, seed) {
    const w = 320, h = 200;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, pal[0]); sky.addColorStop(1, pal[1]);
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.75)';
    g.beginPath(); g.arc(w * (0.25 + (seed % 5) * 0.12), h * 0.38, 20 + (seed % 3) * 6, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(20,20,24,.82)';
    g.beginPath(); g.moveTo(0, h);
    for (let x = 0; x <= w; x += 8) {
      g.lineTo(x, h * 0.72 + Math.sin(x * 0.03 + seed) * 14 + Math.sin(x * 0.011 + seed * 2) * 12);
    }
    g.lineTo(w, h); g.closePath(); g.fill();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }

  const ring = new THREE.Group();
  stage.add(ring);
  const stills = [];
  const N = 8, ringRadius = 4.6;
  const frameGeo = new THREE.BoxGeometry(2.0, 1.3, 0.05);
  const planeGeo = new THREE.PlaneGeometry(1.84, 1.14);
  const frameMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 });

  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const grp = new THREE.Group();
    grp.add(new THREE.Mesh(frameGeo, frameMat));
    const pic = new THREE.Mesh(planeGeo, new THREE.MeshBasicMaterial({ map: stillTexture(palettes[i % palettes.length], i + 1), toneMapped: false }));
    pic.position.z = 0.03;
    grp.add(pic);
    const y = (i - (N - 1) / 2) * 0.5;
    grp.position.set(Math.cos(a) * ringRadius, y, Math.sin(a) * ringRadius);
    grp.rotation.y = Math.PI / 2 - a;
    grp.userData = { baseY: y, phase: i * 0.9 };
    ring.add(grp);
    stills.push(grp);
  }

  /* ---------------- Layout for the current size ---------------- */
  let baseX = 0, baseY = 0, baseScale = 1;
  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (camera.aspect > 1.15) { baseX = 2.9; baseY = 0.1; baseScale = 0.92; }
    else { baseX = 0; baseY = 1.7; baseScale = 0.5; }
    stage.position.set(baseX, baseY, 0);
    if (reduce) renderOnce();
  }
  new ResizeObserver(resize).observe(canvas);

  /* ---------------- Input ---------------- */
  let tx = 0, ty = 0, px = 0, py = 0;
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function overBoard(e) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return ray.intersectObject(board, true).length > 0;
  }
  window.addEventListener('pointermove', (e) => {
    tx = e.clientX / window.innerWidth - 0.5;
    ty = e.clientY / window.innerHeight - 0.5;
    if (e.target === canvas) canvas.style.cursor = overBoard(e) ? 'pointer' : '';
  }, { passive: true });
  canvas.addEventListener('pointerdown', (e) => { if (overBoard(e)) clap(false); });

  /* ---------------- Render loop ---------------- */
  const clock = new THREE.Clock();
  let t = 0, intro = 0, raf = 0, running = false, introClap = false;

  function update(dt) {
    t += dt;
    intro = Math.min(1, intro + dt / 1.6);
    const ease = 1 - Math.pow(1 - intro, 4);

    if (!introClap && !reduce && intro >= 1 && !anim) { introClap = true; clap(true); }

    arm.rotation.z = armAngle(dt);
    wobble *= Math.exp(-dt * 7);
    flash *= Math.exp(-dt * 6);
    shake.rotation.z = Math.sin(t * 50) * 0.035 * wobble;
    shake.position.y = -0.35 - 0.06 * wobble;
    key.intensity = 2.4 + flash * 5;

    board.position.y = Math.sin(t * 0.9) * 0.08;
    ring.rotation.y += dt * 0.12;
    stills.forEach((s) => { s.position.y = s.userData.baseY + Math.sin(t * 0.8 + s.userData.phase) * 0.12; });

    px += (tx - px) * 0.05;
    py += (ty - py) * 0.05;
    stage.rotation.y = px * 0.5;
    stage.rotation.x = py * 0.25;

    const s = Math.min(1, window.scrollY / window.innerHeight);
    stage.position.y = baseY + s * 1.6;
    stage.rotation.z = s * 0.25;
    stage.scale.setScalar(baseScale * (0.75 + 0.25 * ease));
    canvas.style.opacity = String(ease * (1 - s * 0.85));
  }

  function renderOnce() {
    intro = 1;
    update(0);
    renderer.render(scene, camera);
  }

  function loop() {
    if (!running) return;
    raf = requestAnimationFrame(loop);
    update(Math.min(clock.getDelta(), 0.05));
    renderer.render(scene, camera);
  }
  function start() { if (running || reduce) return; running = true; clock.getDelta(); loop(); }
  function stop() { running = false; cancelAnimationFrame(raf); }

  resize();
  if (reduce) { renderOnce(); return; }

  /* Pause when the hero is off screen or the tab is hidden, to save battery */
  const hero = canvas.closest('.hero') || canvas;
  new IntersectionObserver((entries) => { entries[0].isIntersecting ? start() : stop(); }, { threshold: 0 }).observe(hero);
  document.addEventListener('visibilitychange', () => { document.hidden ? stop() : start(); });
  start();
}
