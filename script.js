
const W = 1400, H = 1640;
const BASE = 1320, TOP = 215, MAX_ALT = 4000;

const SCROLL_SENSITIVITY = 0.00015;
const DAYS_PER_SECOND = 1;
const NIGHT_STRENGTH = 0.6;
const VISUAL_DAY_SECONDS = 12;

let scene, reflection, far;
let alt = 0, target = 0;
let personal = 0, world = 0;
let camX = 700, camY = 820, zoom = 1;
let focus = -1, overview = false;
let dayNight = true;
let birds = [], markers = [];
let touchY = null;

const zones = [
  {
    x: 570, y: 1260, a: 0,
   name: "Existence",
   desc: "Everything here is at normal speed. There seems no different with before.",
   q: "If this is not enough, then what are we looking for?"
 },
 {
   x: 790, y: 925, a: 0.33,
   name: "Desire",
   desc: "I have spent years reaching this altitude. I’m on the right road.",
   q: "Do we desire the destination, or the feeling of pursuing it?"
 },
 {
   x: 630, y: 575, a: 0.66,
   name: "Possession",
   desc: "Everything I once wanted is here. I’ve never felt better than this.",
   q: "Does possession bring freedom and dependence?"
 },
 {
   x: 746, y: 207, a: 1,
   name: "The Void",
   desc: "I’m here, the highest point. Is this all I want? It must be all I want.",
   q: "The things that we fight against time are…"

  }
];

const el = id => document.getElementById(id);
const localRate = a => 1 / pow(100, pow(constrain(a, 0, 1), 0.65));
const efficiency = a => 1 - 0.995 * pow(a, 0.75);

// Setup

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  frameRate(45);
  noiseSeed(31);
  randomSeed(31);

  makeLandscape();
  initBirds();
  zoom = min(width / W, height / H) * 0.92;

  el("loading").style.display = "none";
  el("close").onclick = closeRecord;
  el("overview").onclick = toggleOverview;
  el("daynight").onclick = () => {
    dayNight = !dayNight;
    el("daynight").textContent = dayNight ? "DAY / NIGHT" : "DAYLIGHT ONLY";
    el("daynight").setAttribute("aria-pressed", dayNight);
  };
}

// Mountain

function ridge(x) {
  let shape = exp(-pow(abs((x - 700) / 285), 1.6));
  return BASE - 1100 * shape + noise(x * 0.013) * 75 - 35;
}

function makeTerrain(g) {
  let edges = [];
  for (let x = 0; x <= W; x++) edges[x] = ridge(x);

  g.stroke(25);
  g.strokeCap(SQUARE);

  for (let k = 0; k < W + BASE; k += 8) {
    for (let x = max(35, k - BASE); x < min(W - 35, k); x += 4) {
      let y = k - x;
      if (y < edges[x] || y > BASE) continue;

      let n = noise(x * 0.012, y * 0.012);
      let fade = map(y, TOP, BASE, 0.35, 1);
      let mist = abs(y - 820 - sin(x * 0.009) * 45);
      let weight = n * fade * constrain(mist / 45, 0.15, 1) * 6;

      g.strokeWeight(weight);
      g.line(x, y, x + 4, y - 4);
    }
  }

  // Road
  g.noFill();
  g.stroke(255);
  g.strokeWeight(7);
  g.beginShape();
  g.vertex(240, 1310);
  g.bezierVertex(1170, 1240, 1050, 1140, 620, 1080);
  g.bezierVertex(260, 1030, 1050, 920, 760, 870);
  g.bezierVertex(470, 810, 900, 680, 660, 610);
  g.bezierVertex(490, 535, 805, 410, 700, 220);
  g.endShape();
}

// Buildings

function tower(g, x, y, w, h, type) {
  g.noStroke();
  g.fill(35, 180);
  g.rectMode(CENTER);

  for (let yy = y - h + 2; yy < y - 2; yy += 4) {
    for (let xx = x + 2; xx < x + w - 2; xx += 4) {
      let r = random(2, 3.2);

      if (type === 0) g.circle(xx, yy, r);
      if (type === 1) g.square(xx, yy, r);

      if (type === 2) {
        g.quad(xx, yy-r/2, xx+r/2, yy, xx, yy+r/2, xx-r/2, yy);
      }
    }
  }
}

function makeCity(g) {
  g.blendMode(MULTIPLY);

  for (let i = 0; i < 111; i++) {
    let large = i < 36;
    let x = large ? 65 + i * 35 : random(45, 1320);
    let y = BASE - random(0, 25);
    let w = large ? random(25, 87) : random(10, 37);
    let h = large ? random(65, 225) : random(13, 65);
    tower(g, x, y, w, h, i % 3);
  }

  for (let i = 0; i < 37; i++) {
    let high = i >= 29;
    let x = high ? random(550, 805) : random(380, 1040);
    let y = high ? random(510, 665) : random(870, 995);
    let w = random(20, 65);
    if (y - 40 > max(ridge(x), ridge(x + w))) {
      tower(g, x, y, w, random(25, 80), i % 3);
    }
  }

  // Medical star
  g.blendMode(BLEND);
  g.fill("#bd2035");
  g.noStroke();
  g.push();
  g.translate(700, 207);

  for (let a = 0; a < 3; a++) {
    g.rotate(PI / 3);
    for (let x = -10; x <= 10; x += 3.3) {
      for (let y = -38; y <= 38; y += 3.3) {
        g.circle(x, y, 2.8);
      }
    }
  }
  g.pop();
}

// Landscape

function makeLandscape() {
  scene = createGraphics(W, H);
  makeTerrain(scene);
  makeCity(scene);

  // Reflection
  reflection = createGraphics(W, 300);
  reflection.push();
  reflection.translate(0, 0);
  reflection.scale(1, -0.65);
  reflection.tint(255, 45);
  reflection.image(scene, 0, -BASE);
  reflection.pop();
  reflection.filter(BLUR, 2);

  // Distant mountains
  far = createGraphics(W, H);
  far.noStroke();
  far.fill(100, 18);

  for (let x = 0; x < W; x += 6) {
    let y = 1050 - noise(x * 0.006) * 250;
    for (; y < BASE; y += 8) far.circle(x, y, 1.5);
  }
}

// Birds

function initBirds() {
  for (let a of [0.1, 0.25, 0.42, 0.6, 0.78, 0.92]) {
    for (let i = 0; i < 4; i++) {
      birds.push({
        a, x: random(W), speed: random(30, 58),
        dir: random([-1, 1]), phase: random(TWO_PI),
        size: random(7, 11), flap: random(2.3, 4.4)
      });
    }
  }
}

function drawBirds(dt) {
  noFill();
  stroke(35, 125);
  strokeWeight(1.1 / zoom);

  for (let b of birds) {
    let rel = constrain(localRate(b.a) / localRate(alt), 0.05, 14);
    b.x += b.speed * b.dir * rel * dt;
    b.x = ((b.x + 100) % (W + 200) + W + 200) % (W + 200) - 100;
    b.phase += dt * b.flap * rel * TWO_PI;

    let y = lerp(BASE - 72, TOP + 92, b.a);
    let wing = b.size * (1 + sin(b.phase) * 0.25);
    let lift = b.size * 0.4;

    beginShape();
    vertex(b.x - wing, y);
    quadraticVertex(b.x - wing/2, y-lift, b.x, y);
    quadraticVertex(b.x + wing/2, y-lift, b.x+wing, y);
    endShape();
  }
}

// Time

function updateTime(dt) {
  alt = lerp(alt, target, 0.12);
  if (abs(alt - target) < 0.0001) alt = target;

  let rate = 1 / localRate(alt);
  personal += dt * DAYS_PER_SECOND;
  world += dt * DAYS_PER_SECOND * rate;

  el("personal").textContent = floor(personal) + " DAYS";
  el("world").textContent = floor(world) + " DAYS";
  el("height").textContent = round(alt * MAX_ALT) + " M";
  el("ratio").textContent = rate.toFixed(2) + "× WORLD RATE";
  el("indicator").style.bottom = alt * 100 + "%";
}

// Camera

function updateCamera() {
  let fit = min(width / W, height / H) * 0.92;
  let close = max(width / W * 0.86, height / 1050);
  let blend = constrain(alt / 0.12, 0, 1);

  let x = W / 2;
  let y = lerp(H / 2, 1180 - alt * 955, blend);
  let z = lerp(fit, close, blend);

  if (focus >= 0) {
    x = zones[focus].x;
    y = zones[focus].y;
    z = close * 1.45;
  }

  if (overview) {
    x = W / 2;
    y = H / 2;
    z = fit;
  }

  camX = lerp(camX, x, 0.1);
  camY = lerp(camY, y, 0.1);
  zoom = lerp(zoom, z, 0.1);
}

// Day and night

function drawDayNight(oy) {
  let c = drawingContext;
  let gradient = c.createLinearGradient(
    0, oy + TOP * zoom, 0, oy + BASE * zoom
  );

  for (let z of zones) {
    let phase = world * localRate(z.a) / VISUAL_DAY_SECONDS;
    let darkness = (1 - cos(phase * TWO_PI)) / 2;
    gradient.addColorStop(1 - z.a, `rgba(33,42,62,${darkness * NIGHT_STRENGTH})`);
  }

  c.save();
  c.fillStyle = gradient;
  c.fillRect(0, 0, width, height);
  c.restore();
}

// Draw

function draw() {
  let dt = deltaTime / 1000;
  updateTime(dt);
  updateCamera();
  background(255);

  let ox = width / 2 - camX * zoom;
  let oy = height * 0.52 - camY * zoom;

  push();
  translate(ox, oy);
  scale(zoom);
  image(far, 0, 0);
  image(scene, 0, 0);
  image(reflection, 0, BASE);
  drawBirds(dt);
  pop();

  if (dayNight) drawDayNight(oy);

  markers = [];
  for (let i = 0; i < zones.length; i++) {
    let x = ox + zones[i].x * zoom;
    let y = oy + zones[i].y * zoom;

    if (x < 12 || x > width-12 || y < 85 || y > height-65) continue;

    markers.push({ x, y, i });
    stroke(50);
    strokeWeight(0.8);
    fill(255);
    circle(x, y, 13);
    noStroke();
    fill(35);
    circle(x, y, 3);
    textSize(10);
    text("0" + (i + 1), x + 13, y - 8);
  }

  if (focus >= 0 && !overview) {
    positionRecord(ox + zones[focus].x * zoom, oy + zones[focus].y * zoom);
  }
}

// Archive

function positionRecord(x, y) {
  let panel = el("record");
  let w = panel.offsetWidth, h = panel.offsetHeight;
  let px = focus % 2 === 0 ? x - w - 27 : x + 27;

  panel.style.left = constrain(px, 12, max(12, width-w-12)) + "px";
  panel.style.top = constrain(y-h/2, 12, max(12, height-h-12)) + "px";
}

function mousePressed(e) {
  if (overview || e.target.tagName !== "CANVAS") return;
  for (let m of markers) {
    if (dist(mouseX, mouseY, m.x, m.y) > 23) continue;
    focus = m.i;
    let z = zones[focus];
    el("recordId").textContent = "RECORD 0" + (focus + 1) + " / " + round(z.a * MAX_ALT) + " M";
    el("name").textContent = z.name;
    el("desc").textContent = z.desc;
    el("question").textContent = z.q;
    el("record").style.display = "block";
    positionRecord(m.x, m.y);
    break;
  }
}

function closeRecord() {
  focus = -1;
  el("record").style.display = "none";
}

// Overview

function toggleOverview() {
  overview = !overview;
  el("overview").textContent = overview ? "RETURN" : "OVERVIEW";
  el("overview").setAttribute("aria-pressed", overview);
  el("record").style.display = !overview && focus >= 0 ? "block" : "none";
}

// Navigation

function move(d) {
  if (overview) return;
  closeRecord();
  let amount = constrain(d, -240, 240) * SCROLL_SENSITIVITY;
  let speed = amount > 0 ? efficiency(target) : max(0.35, efficiency(target));
  target = constrain(target + amount * speed, 0, 1);
}

function mouseWheel(e) {
  if (e.target.tagName !== "CANVAS") return;
  let d = e.deltaY ?? e.delta;
  if (e.deltaMode === 1) d *= 16;
  if (e.deltaMode === 2) d *= height;
  move(-d);
  return false;
}

function keyPressed() {
  if (keyCode === UP_ARROW) { move(100); return false; }
  if (keyCode === DOWN_ARROW) { move(-100); return false; }
  if (keyCode === ESCAPE) {
    if (overview) toggleOverview();
    else closeRecord();
  }
}

function touchStarted(e) {
  if (e.target.tagName === "CANVAS") touchY = touches[0]?.y;
}

function touchMoved(e) {
  if (touchY === null || !touches.length || e.target.tagName !== "CANVAS") return;
  move(touchY - touches[0].y);
  touchY = touches[0].y;
  return false;
}

function touchEnded() { touchY = null; }

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}
