/* Hero 3D scene: a film reel surrounded by floating "stills".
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

  /* ---- Film reel ---- */
  const reelTilt = new THREE.Group();
  reelTilt.rotation.set(0.38, -0.55, 0);
  stage.add(reelTilt);
  const reelSpin = new THREE.Group();
  reelTilt.add(reelSpin);

  const R = 2.3, holeR = 0.56, ringR = 1.3;
  const flangeShape = new THREE.Shape();
  flangeShape.absarc(0, 0, R, 0, Math.PI * 2, false);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const hole = new THREE.Path();
    hole.absarc(Math.cos(a) * ringR, Math.sin(a) * ringR, holeR, 0, Math.PI * 2, true);
    flangeShape.holes.push(hole);
  }
  const centre = new THREE.Path();
  centre.absarc(0, 0, 0.28, 0, Math.PI * 2, true);
  flangeShape.holes.push(centre);

  const flangeGeo = new THREE.ExtrudeGeometry(flangeShape, {
    depth: 0.2, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 3, curveSegments: 72
  });
  flangeGeo.translate(0, 0, -0.1);
  const flangeMat = new THREE.MeshStandardMaterial({ color: 0x161618, roughness: 0.38, metalness: 0.35 });

  const front = new THREE.Mesh(flangeGeo, flangeMat);
  front.position.z = 0.5;
  const back = new THREE.Mesh(flangeGeo, flangeMat);
  back.position.z = -0.5;

  const core = new THREE.Mesh(
    new THREE.CylinderGeometry(1.0, 1.0, 0.9, 64, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x3a2b21, roughness: 0.85, metalness: 0.05, side: THREE.DoubleSide })
  );
  core.rotation.x = Math.PI / 2;

  const hub = new THREE.Mesh(
    new THREE.TorusGeometry(0.36, 0.09, 24, 48),
    new THREE.MeshStandardMaterial({ color: 0xff4d2e, roughness: 0.3, metalness: 0.2 })
  );
  hub.position.z = 0.62;

  reelSpin.add(front, back, core, hub);

  /* ---- Floating stills ---- */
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
  const N = 8, ringRadius = 3.7;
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

  /* ---- Layout for the current size ---- */
  let baseX = 0, baseY = 0, baseScale = 1;
  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (camera.aspect > 1.15) { baseX = 2.7; baseY = 0.1; baseScale = 0.95; }
    else { baseX = 0; baseY = 1.7; baseScale = 0.5; }
    stage.position.set(baseX, baseY, 0);
    if (reduce) renderOnce();
  }
  new ResizeObserver(resize).observe(canvas);

  /* ---- Input ---- */
  let tx = 0, ty = 0, px = 0, py = 0;
  window.addEventListener('pointermove', (e) => {
    tx = e.clientX / window.innerWidth - 0.5;
    ty = e.clientY / window.innerHeight - 0.5;
  }, { passive: true });

  /* ---- Render loop ---- */
  const clock = new THREE.Clock();
  let t = 0, intro = 0, raf = 0, running = false;

  function update(dt) {
    t += dt;
    intro = Math.min(1, intro + dt / 1.6);
    const ease = 1 - Math.pow(1 - intro, 4);

    reelSpin.rotation.z += dt * 0.35;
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
