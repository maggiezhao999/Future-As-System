const W = 1400, H = 1640, BASE = 1320, TOP = 215, MAX_ALT = 4000;
const zones = [
  {
    x: 570,
    y: 1260,
    a: 0,
    name: 'Existence',
    desc: 'Everything here is in motion. Things appear, disappear, and are replaced. Above the horizon, the mountain remains visible.',
    q: 'Why is existence alone not enough?'
  },
  {
    x: 790,
    y: 925,
    a: .33,
    name: 'Desire',
    desc: 'I have spent years reaching this altitude. Now I can only see the distance between where I am and where I could be.',
    q: 'Do we desire the destination, or the act of pursuing it?'
  },
  {
    x: 630,
    y: 575,
    a: .66,
    name: 'Possession',
    desc: 'Everything I once wanted is here. I spend most of my time making sure it remains here.',
    q: 'Does possession bring freedom, or another form of dependence?'
  },
  {
    x: 746,
    y: 207,
    a: 1,
    name: 'The Void / Sanatorium',
    desc: 'There is no higher altitude. Residents have been given time without a prescribed purpose. Some begin to make things. Others simply wait.',
    q: 'Can meaning be created where none existed before?'
  }
];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const SCROLL_SENSITIVITY = .00015;
const DAYS_PER_SECOND = 1;
const efficiency = a => 1 - .995 * Math.pow(clamp(a, 0, 1), .75);
const localRate = a => 1 / Math.pow(100, Math.pow(clamp(a, 0, 1), .65));
let terrain, city, scene, reflection, far, alt = 0, target = 0, personal = 0, world = 0, camX = 700, camY = 1260, zoom = 1, focus = -1, markers = [], last = 0, touchY = null;
let birds = [];
let overview = false;
let DAY_NIGHT_ENABLED = true;
const VISUAL_DAY_SECONDS = 12;
const NIGHT_STRENGTH = .60;
let skyDays = 0;
const el = id => document.getElementById(id);

// Setup
function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  frameRate(45);
  noiseSeed(31);
  randomSeed(31);
  makeLandscape();
  initBirds();
  zoom = Math.min(width / W, height / H) * .92;
  camY = H / 2;
  last = performance.now();
  el('loading').style.display = 'none';
  el('close').onclick = closeRecord;
  el('overview').onclick = () => setOverview(!overview);
  el('daynight').onclick = () => {
    DAY_NIGHT_ENABLED = !DAY_NIGHT_ENABLED;
    el('daynight').setAttribute('aria-pressed', String(DAY_NIGHT_ENABLED));
    el('daynight').textContent = DAY_NIGHT_ENABLED ? 'DAY / NIGHT' : 'DAYLIGHT ONLY';
  };
}

// Mountain
function ridge(x) {
  return BASE - 1100 * Math.exp(-Math.pow(Math.abs((x - 700) / 285), 1.6)) - 145 * Math.exp(-Math.pow((x - 1020) / 180, 2)) - 110 * Math.exp(-Math.pow((x - 300) / 160, 2)) + (noise(x * .013, 3) - .5) * 75;
}

function tone(x, y) {
  if (x < 35 || x > W - 35 || y < ridge(x) || y > BASE)
    return 0;
  let mask = clamp(Math.min((y - ridge(x)) / 17, (BASE - y) / 42, (x - 35) / 75, (W - 35 - x) / 75), 0, 1);
  let n = noise(x * .012, y * .012), fold = noise(x * .007 + y * .016, y * .008);
  let mist = .48 * Math.exp(-Math.pow((y - 820 - 45 * Math.sin(x * .009)) / 42, 2)) + .30 * Math.exp(-Math.pow((y - 460 + 25 * Math.sin(x * .013)) / 25, 2));
  return clamp((n * .95 + fold * .48 - .32) * 1.9 - mist, 0, 1) * mask * (.38 + .62 * clamp((y - TOP) / (BASE - TOP), 0, 1));
}

// Landscape and buildings
function makeLandscape() {
  terrain = createGraphics(W, H);
  terrain.pixelDensity(1);
  terrain.clear();
  const c = terrain.drawingContext;
  c.fillStyle = '#171717';
  let spacing = 6, theta = -Math.PI / 4, dx = Math.cos(theta), dy = Math.sin(theta), nx = -dy, ny = dx;
  function paint(p) {
    if (p.length < 2)
      return;
    c.beginPath();
    p.forEach(([x, y, r], i) => i ? c.lineTo(x + nx * r, y + ny * r) : c.moveTo(x + nx * r, y + ny * r));
    for (let i = p.length - 1; i >= 0; i--) {
      let [x, y, r] = p[i];
      c.lineTo(x - nx * r, y - ny * r);
    }
    c.closePath();
    c.fill();
  }
  for (let k = -2200; k < 2200; k += spacing) {
    let p = [];
    for (let t = -2200; t < 2200; t += 3) {
      let x = W / 2 + nx * k + dx * t, y = H / 2 + ny * k + dy * t, r = tone(x, y) * spacing * .47;
      if (r > .08)
        p.push([x, y, r]);
      else if (p.length) {
        paint(p);
        p = [];
      }
    }
    paint(p);
  }
  c.strokeStyle = 'white';
  c.lineWidth = 7;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(240, 1310);
  c.bezierCurveTo(1170, 1240, 1050, 1140, 620, 1080);
  c.bezierCurveTo(260, 1030, 1050, 920, 760, 870);
  c.bezierCurveTo(470, 810, 900, 680, 660, 610);
  c.bezierCurveTo(490, 535, 805, 410, 700, 220);
  c.stroke();
  city = createGraphics(W, H);
  city.pixelDensity(1);
  city.clear();
  const b = city.drawingContext;
  b.globalCompositeOperation = 'multiply';
  function tower(x, y, w, h, type, alpha) {
    b.save();
    b.beginPath();
    b.rect(x, y - h, w, h);
    b.clip();
    b.globalAlpha = alpha;
    b.fillStyle = ['#272727', '#666666', '#111111'][type % 3];
    let s = type % 4 === 2 ? 5.3 : 4;
    for (let yy = y - h + s / 2; yy < y; yy += s)
      for (let xx = x + s / 2; xx < x + w; xx += s) {
        let r = s * (.25 + random(.02, .16));
        if (type % 4 === 0) {
          b.beginPath();
          b.arc(xx, yy, r, 0, Math.PI * 2);
          b.fill();
        }
        else if (type % 4 === 1) {
          b.save();
          b.translate(xx, yy);
          b.rotate(Math.PI / 4);
          b.fillRect(-r, -r, 2 * r, 2 * r);
          b.restore();
        }
        else if (type % 4 === 2) {
          b.fillRect(xx - r, yy - r, 2 * r, 2 * r);
        }
        else {
          b.strokeStyle = b.fillStyle;
          b.lineWidth = .7;
          b.beginPath();
          b.moveTo(xx - r, yy - r);
          b.lineTo(xx + r, yy + r);
          b.moveTo(xx + r, yy - r);
          b.lineTo(xx - r, yy + r);
          b.stroke();
        }
      }
    b.restore();
  }
  for (let i = 0; i < 36; i++) {
    let x = 65 + i * 35, w = random(25, 87), h = random(65, 225);
    tower(x, BASE - random(0, 35), w, h, i, .72);
  }
  for (let i = 0; i < 75; i++) {
    let x = random(45, 1320);
    tower(x, BASE - random(0, 12), random(10, 37), random(13, 65), i, .86);
  }
  for (let i = 0; i < 29; i++) {
    let x = random(380, 1040), y = random(870, 995), w = random(20, 63), h = random(30, 100);
    if (y > Math.max(ridge(x), ridge(x + w)) + 40)
      tower(x, y, w, h, i, .73);
  }
  for (let i = 0; i < 8; i++) {
    let x = random(550, 805), y = random(510, 665), w = random(38, 75);
    if (y > Math.max(ridge(x), ridge(x + w)) + 30)
      tower(x, y, w, random(25, 61), i, .53);
  }
  b.save();
  b.translate(700, 207);
  b.beginPath();
  for (let i = 0; i < 6; i++) {
    let a = i * Math.PI / 3 - Math.PI / 2;
    let dx = Math.cos(a), dy = Math.sin(a), nx = -dy, ny = dx;
    let points = [[0, -11], [38, -11], [38, 11], [0, 11]];
    points.forEach(([u, v], j) => {
      let x = dx * u + nx * v, y = dy * u + ny * v;
      j ? b.lineTo(x, y) : b.moveTo(x, y);
    });
    b.closePath();
  }
  b.clip();
  b.fillStyle = '#bd2035';
  for (let y = -40; y <= 40; y += 3.3)
    for (let x = -40; x <= 40; x += 3.3) {
      b.beginPath();
      b.arc(x, y, 1.45, 0, Math.PI * 2);
      b.fill();
    }
  b.restore();
  b.globalCompositeOperation = 'source-over';
  scene = createGraphics(W, H);
  scene.pixelDensity(1);
  scene.clear();
  scene.image(terrain, 0, 0);
  scene.drawingContext.globalCompositeOperation = 'multiply';
  scene.image(city, 0, 0);
  scene.drawingContext.globalCompositeOperation = 'source-over';
  reflection = createGraphics(W, 300);
  reflection.pixelDensity(1);
  reflection.clear();
  for (let y = 0; y < 300; y += 2) {
    reflection.tint(255, 65 * Math.pow(1 - y / 300, 2));
    reflection.image(scene, Math.sin(y * .15) * 3, y, W, 2, 0, BASE - 2 - y * 1.5, W, 3);
  }
  reflection.noTint();
  reflection.filter(BLUR, 1);
  far = createGraphics(W, H);
  far.pixelDensity(1);
  far.clear();
  far.noStroke();
  for (let x = 0; x < W; x += 5) {
    let top = 1050 - 250 * noise(x * .006, 8) - 110 * Math.sin(x * .004) ** 2;
    for (let y = top; y < BASE; y += 7) {
      far.fill(100, 22 * clamp((BASE - y) / 180, 0, 1));
      far.circle(x, y, 1.4);
    }
  }
}

// Birds
function initBirds() {
  birds = [];
  const bands = [.10, .25, .42, .60, .78, .92];
  for (let bi = 0; bi < bands.length; bi++) {
    const a = bands[bi];
    const count = bi < 2 ? 5 : 4;
    for (let i = 0; i < count; i++) {
      birds.push({
        a,
        t: random(),
        dir: random() < .55 ? 1 : -1,
        size: map(a, 0, 1, 11, 7) * random(.85, 1.15),
        flap: random(2.3, 4.4),
        drift: random(12, 38),
        offset: random(TWO_PI),
        speed: random(.018, .034),
        alpha: map(a, 0, 1, 135, 90) * random(.8, 1)
      });
    }
  }
}

function fmt(t) {
  let days = Math.floor(t);
  return days + ' ' + (days === 1 ? 'DAY' : 'DAYS');
}

function drawBirds(ox, oy) {
  push();
  translate(ox, oy);
  scale(zoom);
  noFill();
  strokeCap(ROUND);
  strokeJoin(ROUND);
  for (const b of birds) {
    const rel = clamp(Math.pow(localRate(b.a) / localRate(alt), 1), .05, 14);
    b.t = ((b.t + deltaTime / 1000 * DAYS_PER_SECOND * b.speed * rel * b.dir) % 1 + 1) % 1;
    const margin = 160;
    const x = lerp(-margin, W + margin, b.t);
    const yBase = lerp(BASE - 72, TOP + 92, b.a);
    const y = yBase + Math.sin(personal * .18 * rel + b.offset) * b.drift * 0.25;
    if (y > BASE - 20 || y < TOP - 18)
      continue;
    const flap = Math.sin((personal * b.flap * rel + b.offset) * TWO_PI) * 0.55;
    const wing = b.size * (.9 + .65 * Math.abs(flap));
    const lift = b.size * (.33 + .18 * flap);
    const opacity = b.alpha * clamp(1 - Math.abs(y - camY) / 900, .35, 1);
    stroke(25, opacity);
    strokeWeight(1.1 / zoom);
    beginShape();
    vertex(x - wing, y);
    quadraticVertex(x - wing * .35, y - lift, x, y);
    quadraticVertex(x + wing * .35, y - lift, x + wing, y);
    endShape();
    if (rel > 2.5) {
      stroke(25, opacity * .28);
      strokeWeight(.7 / zoom);
      line(x - wing * .55, y + 1.5, x - wing * .2, y + 1.5);
      line(x + wing * .2, y + 1.5, x + wing * .55, y + 1.5);
    }
  }
  pop();
}

// Camera and time
function draw() {
  let now = performance.now(), dt = Math.max(0, (now - last) / 1000);
  last = now;
  alt = lerp(alt, target, 1 - Math.exp(-Math.min(dt, .1) * 7));
  if (Math.abs(alt - target) < .0001)
    alt = target;
  personal += dt * DAYS_PER_SECOND;
  world += dt * DAYS_PER_SECOND / localRate(alt);
  skyDays += dt / localRate(alt) / VISUAL_DAY_SECONDS;
  el('world').textContent = fmt(world);
  el('personal').textContent = fmt(personal);
  el('height').textContent = String(Math.round(alt * MAX_ALT)).padStart(4, '0') + ' M';
  el('ratio').textContent = (1 / localRate(alt)).toFixed(2) + '× WORLD RATE';
  el('indicator').style.bottom = (alt * 100) + '%';
  background(255);
  let fit = Math.min(width / W, height / H), z = focus >= 0 ? zones[focus] : null;
  let full = fit * .92;
  let climbZoom = Math.max(fit, width / W * .86, height / 1050);
  let blend = clamp(alt / .12, 0, 1);
  blend = blend * blend * (3 - 2 * blend);
  let desired = overview ? full : (z ? climbZoom * 1.45 : lerp(full, climbZoom, blend));
  let ease = 1 - Math.exp(-Math.min(dt, .1) * 6);
  zoom = lerp(zoom, desired, ease);
  camX = lerp(camX, overview ? W / 2 : (z ? (focus === 3 ? 700 : z.x) : 700 + Math.sin(alt * Math.PI * 2) * 35), ease);
  camY = lerp(camY, overview ? H / 2 : (z ? z.y : lerp(H / 2, 1180 - alt * 955, blend)), ease);
  let ox = width / 2 - camX * zoom, oy = height * .52 - camY * zoom;
  push();
  translate(ox, oy);
  scale(zoom);
  image(far, 0, 0);
  image(scene, 0, 0);
  image(reflection, 0, BASE);
  pop();
  drawBirds(ox, oy);
  if (DAY_NIGHT_ENABLED)
    drawDayNight(oy);
  const c = drawingContext;
  c.fillStyle = `rgba(255,255,255,${alt * .12})`;
  c.fillRect(0, 0, width, height);
  markers = [];
  for (let i = 0; i < zones.length; i++) {
    let a = zones[i], x = ox + a.x * zoom, y = oy + a.y * zoom;
    if (x < 12 || x > width - 12 || y < 85 || y > height - 65)
      continue;
    let label = String(i + 1).padStart(2, '0');
    markers.push({ x, y, i });
    stroke(50);
    strokeWeight(.8);
    fill(255);
    circle(x, y, 13);
    noStroke();
    fill(35);
    circle(x, y, 3);
    textSize(10);
    textFont('Arial');
    let lx = x + 13, ly = y - 10;
    fill(255, 245);
    rect(lx - 3, ly - 11, 26, 16);
    fill(60);
    text(label, lx, ly);
  }
  if (focus >= 0 && !overview)
    positionRecord(ox + zones[focus].x * zoom, oy + zones[focus].y * zoom);
}

// Day and night
function drawDayNight(oy) {
  const c = drawingContext;
  const alpha = zones.map(z => NIGHT_STRENGTH * (1 - Math.cos((skyDays * localRate(z.a) % 1) * TWO_PI)) / 2);
  const sample = a => {
    let i = 0;
    while (i < 2 && a > zones[i + 1].a)
      i++;
    let t = clamp((a - zones[i].a) / (zones[i + 1].a - zones[i].a), 0, 1);
    t = t * t * (3 - 2 * t);
    return lerp(alpha[i], alpha[i + 1], t);
  };
  const gradient = c.createLinearGradient(0, 0, 0, Math.max(1, height));
  for (let i = 0; i <= 64; i++) {
    const u = i / 64;
    const a = clamp((BASE - (u * height - oy) / zoom) / (BASE - TOP), 0, 1);
    gradient.addColorStop(u, `rgba(33,42,62,${sample(a)})`);
  }
  c.save();
  c.fillStyle = gradient;
  c.fillRect(0, 0, width, height);
  c.restore();
}

// Archive
function positionRecord(x, y) {
  const panel = el("record"), gap = 27, pad = 12;
  const w = panel.offsetWidth, h = panel.offsetHeight;
  if (!w || !h)
    return;
  const left = focus % 2 === 0;
  let px = left ? x - gap - w : x + gap;
  if (px < pad || px + w > width - pad) {
    const other = left ? x + gap : x - gap - w;
    if (other >= pad && other + w <= width - pad)
      px = other;
  }
  panel.style.left = clamp(px, pad, Math.max(pad, width - w - pad)) + "px";
  panel.style.top = clamp(y - h / 2, pad, Math.max(pad, height - h - pad)) + "px";
}

function closeRecord() {
  focus = -1;
  el('record').style.display = 'none';
}

// Overview
function setOverview(active) {
  overview = active;
  const button = el("overview");
  button.textContent = active ? "RETURN" : "OVERVIEW";
  button.setAttribute("aria-pressed", String(active));
  el("record").style.display = (!active && focus >= 0) ? "block" : "none";
}

// Navigation
function move(d) {
  if (overview)
    return;
  closeRecord();
  let amount = clamp(d, -240, 240) * SCROLL_SENSITIVITY;
  target = clamp(target + amount * (amount > 0 ? efficiency(target) : Math.max(.35, efficiency(target))), 0, 1);
}

function mouseWheel(e) {
  if (e.target.tagName !== 'CANVAS')
    return;
  let d = e.deltaY ?? e.delta;
  if (e.deltaMode === 1)
    d *= 16;
  if (e.deltaMode === 2)
    d *= height;
  move(-d);
  return false;
}

function mousePressed(e) {
  if (overview || e.target.tagName !== 'CANVAS')
    return;
  for (let m of markers) {
    if (dist(mouseX, mouseY, m.x, m.y) < 23) {
      focus = m.i;
      let z = zones[focus];
      el('recordId').textContent = 'RECORD ' + String(focus + 1).padStart(2, '0') + ' / ' + Math.round(z.a * MAX_ALT) + ' M';
      el('name').textContent = z.name;
      el('desc').textContent = z.desc;
      el('question').textContent = z.q;
      el('record').style.display = 'block';
      positionRecord(m.x, m.y);
      break;
    }
  }
}

function keyPressed() {
  if (keyCode === UP_ARROW) {
    move(100);
    return false;
  }
  if (keyCode === DOWN_ARROW) {
    move(-100);
    return false;
  }
  if (keyCode === ESCAPE) {
    if (overview)
      setOverview(false);
    else
      closeRecord();
  }
}

function touchStarted(e) {
  if (e.target.tagName === 'CANVAS')
    touchY = touches[0]?.y;
}

function touchMoved(e) {
  if (e.target.tagName === 'CANVAS' && touches.length && touchY !== null) {
    let y = touches[0].y;
    move(touchY - y);
    touchY = y;
    return false;
  }
}

function touchEnded() {
  touchY = null;
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}
