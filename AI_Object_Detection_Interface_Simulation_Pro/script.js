const canvas = document.getElementById("visionCanvas");
const ctx = canvas.getContext("2d");
const frame = document.getElementById("cameraFrame");
const reticle = document.getElementById("reticle");

const fpsValue = document.getElementById("fpsValue");
const objectValue = document.getElementById("objectValue");
const accuracyValue = document.getElementById("accuracyValue");
const latencyValue = document.getElementById("latencyValue");
const classList = document.getElementById("classList");
const detectionList = document.getElementById("detectionList");
const logStream = document.getElementById("logStream");
const pauseBtn = document.getElementById("pauseBtn");
const resetBtn = document.getElementById("resetBtn");

let width = 0;
let height = 0;
let dpr = 1;
let time = 0;
let paused = false;
let frameCount = 0;
let lastLog = 0;

const mouse = {
  x: 0,
  y: 0,
  active: false
};

const objects = [
  { label: "Person", color: "#45ffe0", confidence: 0.98, x: 0.18, y: 0.32, w: 0.14, h: 0.38, vx: 0.00055, vy: 0.00028 },
  { label: "Drone", color: "#58a6ff", confidence: 0.94, x: 0.62, y: 0.20, w: 0.16, h: 0.16, vx: -0.00044, vy: 0.00036 },
  { label: "Vehicle", color: "#ffc36a", confidence: 0.91, x: 0.46, y: 0.62, w: 0.25, h: 0.18, vx: 0.00038, vy: -0.00018 },
  { label: "Backpack", color: "#6dff9d", confidence: 0.88, x: 0.28, y: 0.68, w: 0.12, h: 0.16, vx: 0.00028, vy: -0.00023 },
  { label: "Signal Tower", color: "#b18cff", confidence: 0.86, x: 0.78, y: 0.42, w: 0.10, h: 0.34, vx: -0.00022, vy: 0.00018 }
];

const classStats = [
  ["Person", 124],
  ["Vehicle", 78],
  ["Drone", 32],
  ["Backpack", 51],
  ["Signal Tower", 17]
];

const logs = [
  "frame: preprocessing image tensor",
  "model: VisionNet-Pro inference completed",
  "nms: filtering overlapping detections",
  "tracker: object ID updated",
  "alert: high-confidence detection locked",
  "stream: edge-ai packet synchronized",
  "heatmap: attention region recalculated",
  "latency: optimized inference path active"
];

const particles = [];
const dataLines = [];
const heatPoints = [];

function resizeCanvas() {
  const rect = frame.getBoundingClientRect();
  dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2));
  width = rect.width;
  height = rect.height;

  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  initVisuals();
}

function initVisuals() {
  particles.length = 0;
  dataLines.length = 0;
  heatPoints.length = 0;

  for (let i = 0; i < 130; i++) {
    particles.push({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: Math.random() * 0.5 + 0.1,
      vy: (Math.random() - 0.5) * 0.16,
      r: Math.random() * 1.4 + 0.35,
      alpha: Math.random() * 0.22 + 0.05
    });
  }

  for (let i = 0; i < 42; i++) {
    dataLines.push({
      x: Math.random() * width,
      y: Math.random() * height,
      len: Math.random() * 160 + 50,
      speed: Math.random() * 1.3 + 0.25,
      alpha: Math.random() * 0.11 + 0.025
    });
  }

  for (let i = 0; i < 24; i++) {
    heatPoints.push({
      x: Math.random() * width,
      y: Math.random() * height,
      r: Math.random() * 90 + 40,
      alpha: Math.random() * 0.10 + 0.03,
      phase: Math.random() * Math.PI * 2
    });
  }

  renderClassList();
}

function renderClassList() {
  classList.innerHTML = classStats.map(([name, count]) => `
    <li><span>${name}</span><strong>${count}</strong></li>
  `).join("");
}

function drawBackground() {
  const gradient = ctx.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, "#061126");
  gradient.addColorStop(0.45, "#071a2e");
  gradient.addColorStop(1, "#030716");

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  drawPerspectiveGrid();
  drawHeatmap();
  drawDataLines();
  drawParticles();
  drawSceneSilhouettes();
}

function drawPerspectiveGrid() {
  ctx.save();

  const horizon = height * 0.48;
  ctx.strokeStyle = "rgba(120,255,232,0.055)";
  ctx.lineWidth = 1;

  for (let i = 0; i < 18; i++) {
    const t = i / 17;
    const y = horizon + Math.pow(t, 1.8) * height * 0.55;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  for (let i = -12; i <= 12; i++) {
    const x = width / 2 + i * width * 0.08;
    ctx.beginPath();
    ctx.moveTo(width / 2, horizon);
    ctx.lineTo(x, height);
    ctx.stroke();
  }

  ctx.restore();
}

function drawHeatmap() {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";

  for (const h of heatPoints) {
    const pulse = 0.7 + Math.sin(time * 1.8 + h.phase) * 0.3;
    const g = ctx.createRadialGradient(h.x, h.y, 0, h.x, h.y, h.r * pulse);
    g.addColorStop(0, `rgba(69,255,224,${h.alpha})`);
    g.addColorStop(0.5, `rgba(88,166,255,${h.alpha * 0.45})`);
    g.addColorStop(1, "rgba(0,0,0,0)");

    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(h.x, h.y, h.r * pulse, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawDataLines() {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";

  for (const line of dataLines) {
    line.x += line.speed;
    if (line.x - line.len > width) {
      line.x = -line.len;
      line.y = Math.random() * height;
    }

    const grad = ctx.createLinearGradient(line.x, line.y, line.x + line.len, line.y);
    grad.addColorStop(0, "rgba(69,255,224,0)");
    grad.addColorStop(0.5, `rgba(69,255,224,${line.alpha})`);
    grad.addColorStop(1, "rgba(69,255,224,0)");

    ctx.beginPath();
    ctx.moveTo(line.x, line.y);
    ctx.lineTo(line.x + line.len, line.y + Math.sin(time + line.x * 0.01) * 5);
    ctx.strokeStyle = grad;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  ctx.restore();
}

function drawParticles() {
  ctx.save();

  for (const p of particles) {
    p.x += p.vx;
    p.y += p.vy;

    if (p.x > width + 5) p.x = -5;
    if (p.y < -5) p.y = height + 5;
    if (p.y > height + 5) p.y = -5;

    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(210,245,255,${p.alpha})`;
    ctx.fill();
  }

  ctx.restore();
}

function drawSceneSilhouettes() {
  ctx.save();

  // floor / road shape
  const floorGrad = ctx.createLinearGradient(0, height * 0.45, 0, height);
  floorGrad.addColorStop(0, "rgba(0,0,0,0.05)");
  floorGrad.addColorStop(1, "rgba(0,0,0,0.34)");

  ctx.fillStyle = floorGrad;
  ctx.beginPath();
  ctx.moveTo(0, height * 0.60);
  ctx.lineTo(width, height * 0.52);
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.closePath();
  ctx.fill();

  // building blocks
  ctx.fillStyle = "rgba(0,0,0,0.22)";
  for (let i = 0; i < 7; i++) {
    const bw = width * (0.06 + Math.random() * 0.035);
    const bh = height * (0.08 + Math.random() * 0.12);
    const bx = i * width * 0.15 + Math.sin(i) * 25;
    const by = height * 0.54 - bh;
    ctx.fillRect(bx, by, bw, bh);
  }

  ctx.restore();
}

function updateObjects() {
  for (const obj of objects) {
    obj.x += obj.vx * (1 + Math.sin(time + obj.x) * 0.3);
    obj.y += obj.vy * (1 + Math.cos(time + obj.y) * 0.3);

    if (obj.x < 0.06 || obj.x + obj.w > 0.94) obj.vx *= -1;
    if (obj.y < 0.08 || obj.y + obj.h > 0.88) obj.vy *= -1;

    obj.confidence += Math.sin(time * 1.7 + obj.x * 10) * 0.0008;
    obj.confidence = Math.max(0.76, Math.min(0.99, obj.confidence));
  }
}

function drawDetections() {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";

  for (const obj of objects) {
    const x = obj.x * width;
    const y = obj.y * height;
    const w = obj.w * width;
    const h = obj.h * height;
    const pulse = 0.72 + Math.sin(time * 4 + x * 0.01) * 0.28;

    drawBoundingBox(x, y, w, h, obj.color, pulse);
    drawLabel(x, y, obj);
    drawTrackingPoints(x, y, w, h, obj.color);
  }

  ctx.restore();
}

function drawBoundingBox(x, y, w, h, color, pulse) {
  ctx.lineWidth = 2;
  ctx.strokeStyle = hexToRgba(color, 0.64 + pulse * 0.22);
  ctx.shadowBlur = 18;
  ctx.shadowColor = hexToRgba(color, 0.72);
  ctx.strokeRect(x, y, w, h);

  const c = 16;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x, y + c);
  ctx.lineTo(x, y);
  ctx.lineTo(x + c, y);

  ctx.moveTo(x + w - c, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + c);

  ctx.moveTo(x + w, y + h - c);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x + w - c, y + h);

  ctx.moveTo(x + c, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x, y + h - c);
  ctx.strokeStyle = hexToRgba(color, 0.94);
  ctx.stroke();

  // vertical measuring scan
  const scanY = y + ((time * 80) % h);
  ctx.beginPath();
  ctx.moveTo(x, scanY);
  ctx.lineTo(x + w, scanY);
  ctx.strokeStyle = hexToRgba(color, 0.34);
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawLabel(x, y, obj) {
  const text = `${obj.label} ${(obj.confidence * 100).toFixed(1)}%`;
  ctx.font = "13px Arial";
  const textWidth = ctx.measureText(text).width + 18;

  ctx.shadowBlur = 14;
  ctx.shadowColor = hexToRgba(obj.color, 0.60);
  ctx.fillStyle = hexToRgba(obj.color, 0.90);
  ctx.fillRect(x, y - 28, textWidth, 22);

  ctx.shadowBlur = 0;
  ctx.fillStyle = "#061126";
  ctx.fillText(text, x + 9, y - 12);
}

function drawTrackingPoints(x, y, w, h, color) {
  const points = [
    [x + w * 0.5, y + h * 0.5],
    [x + w * 0.22, y + h * 0.26],
    [x + w * 0.75, y + h * 0.68]
  ];

  for (const [px, py] of points) {
    ctx.beginPath();
    ctx.arc(px, py, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = hexToRgba(color, 0.88);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(px, py, 12 + Math.sin(time * 4) * 2, 0, Math.PI * 2);
    ctx.strokeStyle = hexToRgba(color, 0.22);
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function drawNeuralOverlay() {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";

  for (let i = 0; i < objects.length; i++) {
    for (let j = i + 1; j < objects.length; j++) {
      const a = objects[i];
      const b = objects[j];

      const ax = (a.x + a.w / 2) * width;
      const ay = (a.y + a.h / 2) * height;
      const bx = (b.x + b.w / 2) * width;
      const by = (b.y + b.h / 2) * height;

      const dist = Math.hypot(ax - bx, ay - by);
      if (dist < width * 0.42) {
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.strokeStyle = `rgba(69,255,224,${Math.max(0, 0.16 - dist / width * 0.22)})`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
  }

  ctx.restore();
}

function drawMouseReticle() {
  if (!mouse.active) return;

  reticle.style.left = `${mouse.x}px`;
  reticle.style.top = `${mouse.y}px`;

  ctx.save();
  ctx.globalCompositeOperation = "lighter";

  const g = ctx.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, 130);
  g.addColorStop(0, "rgba(69,255,224,0.12)");
  g.addColorStop(1, "rgba(69,255,224,0)");

  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(mouse.x, mouse.y, 130, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawHUDText() {
  ctx.save();
  ctx.font = "12px Consolas, monospace";
  ctx.fillStyle = "rgba(185,255,238,0.60)";
  ctx.fillText(`FRAME ${String(frameCount).padStart(6, "0")}`, 18, height - 22);
  ctx.fillText(`MODEL VisionNet-Pro / EDGE-AI`, width - 250, height - 22);
  ctx.restore();
}

function renderSidePanels() {
  objectValue.textContent = objects.length;
  fpsValue.textContent = paused ? "00" : String(58 + Math.floor(Math.sin(time * 3) * 2));
  accuracyValue.textContent = `${(96 + Math.sin(time * 1.2) * 2).toFixed(0)}%`;
  latencyValue.textContent = `${(10 + Math.abs(Math.sin(time * 2.2)) * 8).toFixed(0)}ms`;

  detectionList.innerHTML = objects
    .sort((a, b) => b.confidence - a.confidence)
    .map(obj => `
      <div class="detection-card">
        <div class="top">
          <strong>${obj.label}</strong>
          <span>${(obj.confidence * 100).toFixed(1)}%</span>
        </div>
        <div class="confidence">
          <i style="width:${obj.confidence * 100}%"></i>
        </div>
      </div>
    `).join("");
}

function addLog() {
  const now = performance.now();
  if (now - lastLog < 850) return;

  lastLog = now;
  const log = logs[Math.floor(Math.random() * logs.length)];
  const stamp = new Date().toLocaleTimeString("en-GB", { hour12: false });

  const p = document.createElement("p");
  p.textContent = `[${stamp}] ${log}`;
  logStream.prepend(p);

  while (logStream.children.length > 12) {
    logStream.removeChild(logStream.lastChild);
  }
}

function hexToRgba(hex, alpha) {
  const n = parseInt(hex.replace("#", ""), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r},${g},${b},${alpha})`;
}

function animate() {
  if (!paused) {
    time += 0.016;
    frameCount++;

    updateObjects();
    drawBackground();
    drawNeuralOverlay();
    drawDetections();
    drawMouseReticle();
    drawHUDText();

    renderSidePanels();
    addLog();
  }

  requestAnimationFrame(animate);
}

window.addEventListener("resize", resizeCanvas);

frame.addEventListener("mousemove", (e) => {
  const rect = frame.getBoundingClientRect();
  mouse.x = e.clientX - rect.left;
  mouse.y = e.clientY - rect.top;
  mouse.active = true;
});

frame.addEventListener("mouseleave", () => {
  mouse.active = false;
  reticle.style.left = "-200px";
  reticle.style.top = "-200px";
});

frame.addEventListener("click", (e) => {
  const rect = frame.getBoundingClientRect();
  const mx = e.clientX - rect.left;
  const my = e.clientY - rect.top;

  heatPoints.push({
    x: mx,
    y: my,
    r: 120,
    alpha: 0.16,
    phase: Math.random() * Math.PI * 2
  });

  setTimeout(() => {
    if (heatPoints.length > 28) heatPoints.shift();
  }, 1200);
});

pauseBtn.addEventListener("click", () => {
  paused = !paused;
  pauseBtn.textContent = paused ? "Resume" : "Pause";
});

resetBtn.addEventListener("click", () => {
  frameCount = 0;
  for (const obj of objects) {
    obj.confidence = 0.82 + Math.random() * 0.16;
  }
  initVisuals();
});

resizeCanvas();
reticle.style.left = "-200px";
reticle.style.top = "-200px";
animate();
