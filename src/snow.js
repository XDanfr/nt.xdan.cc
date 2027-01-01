// Material 3 Expressive Seasonal Touches snow for nt.xdan.cc
// Physics-driven snowfall tinted strictly with active Material color roles,
// gradual bumpy buildup over UI elements, tap-to-shake, scroll shedding,
// overflow avalanches, and full reduced-motion + disable support.

const SURFACE_BINS = 20;
const MAX_SHED = 120;
const MAX_SINKS = 48;

const MAIN_SURFACE_SELECTOR = [
  ".nt-clock-shape",
  ".nt-search-box",
  ".nt-chip",
  ".nt-shortcut-item .nt-tile",
  ".nt-corner-btn",
  ".nt-settings-button",
  ".nt-widget-pill",
  ".nt-widget-card",
  ".nt-popover",
].join(", ");

const SHEET_SURFACE_SELECTOR = [
  ".nt-sheet",
  ".nt-sheet .nt-group",
  ".nt-sheet .nt-font",
  ".nt-sheet m3e-button",
  ".nt-sheet m3e-segmented-button",
].join(", ");

function parseCssColor(raw, fallback) {
  const s = (raw || "").trim();
  if (/^#[0-9a-f]{6}$/i.test(s)) {
    return [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
  }
  if (/^#[0-9a-f]{3}$/i.test(s)) {
    return [parseInt(s[1] + s[1], 16), parseInt(s[2] + s[2], 16), parseInt(s[3] + s[3], 16)];
  }
  const m = s.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (m) return [Number(m[1]), Number(m[2]), Number(m[3])];
  return parseCssColor(fallback, "#77dd77");
}

function lerpRgb(a, b, t) {
  const r = Math.round(a[0] + (b[0] - a[0]) * t);
  const g = Math.round(a[1] + (b[1] - a[1]) * t);
  const bl = Math.round(a[2] + (b[2] - a[2]) * t);
  return `rgb(${r}, ${g}, ${bl})`;
}

function luminance(rgb) {
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function readMaterialSnowPalette(themeEl) {
  const cs = getComputedStyle(themeEl || document.documentElement);
  const primary = parseCssColor(cs.getPropertyValue("--md-sys-color-primary"), "#77dd77");
  const secondary = parseCssColor(cs.getPropertyValue("--md-sys-color-secondary"), "#52634f");
  const tertiary = parseCssColor(cs.getPropertyValue("--md-sys-color-tertiary"), "#38656a");
  const primaryContainer = parseCssColor(cs.getPropertyValue("--md-sys-color-primary-container"), "#b8f397");
  const onSurface = parseCssColor(cs.getPropertyValue("--md-sys-color-on-surface"), "#e2e3dd");
  const surfaceLowest = parseCssColor(cs.getPropertyValue("--md-sys-color-surface-container-lowest"), "#ffffff");
  const surface = parseCssColor(cs.getPropertyValue("--md-sys-color-surface"), "#10140f");
  const dark = luminance(surface) < 0.5;

  if (dark) {
    return {
      flakes: [
        lerpRgb(primary, onSurface, 0.62),
        lerpRgb(secondary, onSurface, 0.58),
        lerpRgb(tertiary, onSurface, 0.6),
        lerpRgb(primaryContainer, onSurface, 0.72),
      ],
      capFill: lerpRgb(primaryContainer, onSurface, 0.7),
      capHighlight: lerpRgb(primary, onSurface, 0.9),
      capShade: lerpRgb(primary, primary, 0),
      capShadeAlpha: 0.3,
    };
  }
  return {
    flakes: [
      lerpRgb(primary, surfaceLowest, 0.24),
      lerpRgb(secondary, surfaceLowest, 0.2),
      lerpRgb(tertiary, surfaceLowest, 0.24),
      lerpRgb(primaryContainer, primary, 0.35),
    ],
    capFill: lerpRgb(primaryContainer, surfaceLowest, 0.64),
    capHighlight: lerpRgb(surfaceLowest, surfaceLowest, 0),
    capShade: lerpRgb(primary, primary, 0),
    capShadeAlpha: 0.25,
  };
}

function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function surfaceSpecFor(el) {
  const cls = el.classList;
  if (cls.contains("nt-search-box")) return { inset: 26, maxDepth: 4.8, catchChance: 0.56 };
  if (cls.contains("nt-clock-shape")) return { inset: 22, maxDepth: 4.5, catchChance: 0.54 };
  if (cls.contains("nt-settings-button") || cls.contains("nt-corner-btn") || cls.contains("nt-widget-pill")) return { inset: 14, maxDepth: 4.2, catchChance: 0.56 };
  if (cls.contains("nt-popover") || cls.contains("nt-widget-card")) return { inset: 22, maxDepth: 4.5, catchChance: 0.52 };
  if (cls.contains("nt-tile")) return { inset: 10, maxDepth: 3.6, catchChance: 0.48 };
  if (cls.contains("nt-sheet")) return { inset: 26, maxDepth: 4.6, catchChance: 0.46 };
  if (cls.contains("nt-group")) return { inset: 18, maxDepth: 4.0, catchChance: 0.44 };
  if (cls.contains("nt-font")) return { inset: 10, maxDepth: 3.6, catchChance: 0.46 };
  return { inset: 12, maxDepth: 3.8, catchChance: 0.5 };
}

class SnowSimulation {
  constructor(flakeCount) {
    this.flakeCount = flakeCount;
    this.surfaces = [];
    this.nextId = 1;
    this.shedCursor = 0;
    this.sinkCursor = 0;
    this.relaxCounter = 0;
    this.rng = makeRng(20261225);
    this.elapsed = 0;

    this.x = new Float32Array(flakeCount);
    this.y = new Float32Array(flakeCount);
    this.depth = new Float32Array(flakeCount);
    this.radius = new Float32Array(flakeCount);
    this.speedFrac = new Float32Array(flakeCount);
    this.phase = new Float32Array(flakeCount);
    this.swayAmp = new Float32Array(flakeCount);
    this.swayFreq = new Float32Array(flakeCount);
    this.rotation = new Float32Array(flakeCount);
    this.rotSpeed = new Float32Array(flakeCount);
    this.alpha = new Float32Array(flakeCount);
    this.colorSlot = new Uint8Array(flakeCount);
    this.kind = new Uint8Array(flakeCount);

    for (let i = 0; i < flakeCount; i++) {
      const z = this.rng();
      this.depth[i] = z;
      this.x[i] = this.rng();
      this.y[i] = this.rng();
      this.radius[i] = 1.0 + z * 1.85;
      this.speedFrac[i] = 0.02 + z * 0.036;
      this.phase[i] = this.rng() * Math.PI * 2;
      this.swayAmp[i] = 4 + z * 10;
      this.swayFreq[i] = 0.45 + this.rng() * 0.7;
      this.rotation[i] = this.rng() * Math.PI * 2;
      this.rotSpeed[i] = (this.rng() - 0.5) * (0.6 + z * 0.9);
      this.alpha[i] = 0.24 + z * 0.46;
      this.colorSlot[i] = i % 4;
      this.kind[i] = z > 0.76 && i % 4 === 0 ? 2 : z > 0.42 && i % 3 === 0 ? 1 : 0;
    }

    this.sinks = Array.from({ length: MAX_SINKS }, () => ({
      active: false,
      surface: null,
      relX: 0,
      startOffsetY: 0,
      radius: 0,
      age: 0,
      colorSlot: 0,
    }));

    this.sheds = Array.from({ length: MAX_SHED }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      radius: 0,
      alpha: 0,
      colorSlot: 0,
      ignoreSurfaceId: 0,
    }));
  }

  createSurface(inset, maxDepth, catchChance, seed, staticReduced) {
    const s = {
      id: this.nextId++,
      left: 0,
      top: 0,
      right: 0,
      bottom: 0,
      inset,
      maxDepth,
      catchChance,
      seed,
      visible: false,
      positionedOnce: false,
      bins: new Float32Array(SURFACE_BINS),
      targetBins: new Float32Array(SURFACE_BINS),
      totalMass: 0,
    };
    if (staticReduced) {
      const localRng = makeRng(seed * 97 + 13);
      for (let i = 0; i < SURFACE_BINS; i++) {
        const edge = Math.sin(((i + 0.5) / SURFACE_BINS) * Math.PI);
        const bump = 0.35 + 0.65 * Math.pow(Math.sin(i * 0.9 + seed), 2);
        const v = maxDepth * 0.5 * edge * bump * (0.75 + localRng() * 0.35);
        s.bins[i] = v;
        s.targetBins[i] = v;
      }
      this.recalcMass(s);
    }
    this.surfaces.push(s);
    return s;
  }

  removeSurface(s) {
    const idx = this.surfaces.indexOf(s);
    if (idx >= 0) this.surfaces.splice(idx, 1);
  }

  updateBounds(s, left, top, right, bottom, visible, reducedMotion) {
    const wasPositioned = s.positionedOnce;
    const prevLeft = s.left;
    const prevTop = s.top;
    const prevW = s.right - s.left;
    const prevH = s.bottom - s.top;
    s.left = left;
    s.top = top;
    s.right = right;
    s.bottom = bottom;
    s.visible = visible;
    s.positionedOnce = true;

    const sizeChanged = Math.abs(right - left - prevW) > 2 || Math.abs(bottom - top - prevH) > 2;
    if (wasPositioned && visible && !reducedMotion && !sizeChanged && s.totalMass > 4) {
      const dx = left - prevLeft;
      const dy = top - prevTop;
      const dist = Math.hypot(dx, dy);
      if (dist > 8.5 && dist < 420) {
        const strength = Math.max(0.04, Math.min(0.28, (dist - 8.5) / 68));
        this.shedFromSurface(
          s,
          strength,
          Math.max(-75, Math.min(75, dx * 1.8)),
          Math.max(-90, Math.min(100, dy * 1.2 - 14)),
          3,
        );
      }
    }
  }

  shakeSurface(s, strength = 0.5) {
    if (s.totalMass <= 1.2) return;
    this.shedFromSurface(s, strength, 0, -58, 8);
  }

  tryLandFlake(cx, prevY, curY, radiusPx, colorSlot) {
    for (let i = 0; i < this.surfaces.length; i++) {
      const s = this.surfaces[i];
      if (!s.visible) continue;
      const w = s.right - s.left;
      const inset = Math.min(s.inset, w * 0.2);
      const uLeft = s.left + inset;
      const uRight = s.right - inset;
      if (cx < uLeft || cx > uRight || uRight - uLeft < 18) continue;

      const frac = Math.max(0, Math.min(0.999, (cx - uLeft) / (uRight - uLeft)));
      const bin = Math.min(SURFACE_BINS - 1, Math.floor(frac * SURFACE_BINS));
      const moundTopY = s.top - s.bins[bin];

      if (prevY <= moundTopY + 5 && curY >= moundTopY - 1.5) {
        if (this.rng() > s.catchChance) continue;
        this.deposit(s, bin, radiusPx * 0.36);
        const slot = this.sinks[this.sinkCursor];
        this.sinkCursor = (this.sinkCursor + 1) % MAX_SINKS;
        slot.active = true;
        slot.surface = s;
        slot.relX = cx - s.left;
        slot.startOffsetY = moundTopY - s.top;
        slot.radius = radiusPx;
        slot.age = 0;
        slot.colorSlot = colorSlot;
        return true;
      }
    }
    return false;
  }

  step(dtSec, width, height, calm) {
    const dt = Math.max(0, Math.min(0.05, dtSec));
    const speedScale = calm ? 0.65 : 1;
    this.elapsed += dt;
    const gust = Math.sin(this.elapsed * 0.24) * 0.01;
    const canCollide = width > 0 && height > 0;

    for (let i = 0; i < this.flakeCount; i++) {
      const z = this.depth[i];
      const prevY = this.y[i] * height;
      this.y[i] += this.speedFrac[i] * speedScale * dt;
      this.x[i] += gust * (0.35 + z * 0.65) * speedScale * dt;
      this.rotation[i] += this.rotSpeed[i] * speedScale * dt;

      if (canCollide && z >= 0.24) {
        const sway = Math.sin(this.elapsed * this.swayFreq[i] + this.phase[i]) * this.swayAmp[i];
        const cx = this.x[i] * width + sway;
        const curY = this.y[i] * height;
        if (this.tryLandFlake(cx, prevY, curY, this.radius[i], this.colorSlot[i])) {
          this.y[i] = -0.02 - (i % 7) * 0.015;
          this.x[i] = (this.x[i] + 0.371 * (i + 1) + this.elapsed * 0.07) % 1;
          if (this.x[i] < 0) this.x[i] += 1;
          continue;
        }
      }

      if (this.y[i] > 1.04) {
        this.y[i] -= 1.08;
        this.x[i] = (this.x[i] + 0.371 * (i + 1)) % 1;
        if (this.x[i] < 0) this.x[i] += 1;
      }
      if (this.x[i] < -0.04) this.x[i] += 1.08;
      else if (this.x[i] > 1.04) this.x[i] -= 1.08;
    }

    for (let i = 0; i < MAX_SINKS; i++) {
      const p = this.sinks[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= 0.24) {
        p.active = false;
        p.surface = null;
      }
    }

    const riseAlpha = Math.min(1, dt * 3.4);
    const fallAlpha = Math.min(1, dt * 9.5);
    for (let si = 0; si < this.surfaces.length; si++) {
      const s = this.surfaces[si];
      if (s.totalMass <= 0.01) continue;
      for (let b = 0; b < SURFACE_BINS; b++) {
        const diff = s.targetBins[b] - s.bins[b];
        if (Math.abs(diff) > 0.01) {
          s.bins[b] += diff * (diff > 0 ? riseAlpha : fallAlpha);
        } else {
          s.bins[b] = s.targetBins[b];
        }
      }
    }

    const gravity = 310;
    for (let i = 0; i < MAX_SHED; i++) {
      const p = this.sheds[i];
      if (!p.active) continue;
      const prevY = p.y;
      p.vy += gravity * dt;
      p.vx *= Math.max(0.75, 1 - 1.3 * dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.alpha -= 0.22 * dt;
      if (p.y > height + 24 || p.x < -24 || p.x > width + 24 || p.alpha <= 0.04) {
        p.active = false;
        continue;
      }
      if (p.vy > 0) {
        for (let si = 0; si < this.surfaces.length; si++) {
          const s = this.surfaces[si];
          if (!s.visible || s.id === p.ignoreSurfaceId) continue;
          const w = s.right - s.left;
          const inset = Math.min(s.inset, w * 0.2);
          const uLeft = s.left + inset;
          const uRight = s.right - inset;
          if (p.x < uLeft || p.x > uRight) continue;
          const frac = Math.max(0, Math.min(0.999, (p.x - uLeft) / (uRight - uLeft)));
          const bin = Math.min(SURFACE_BINS - 1, Math.floor(frac * SURFACE_BINS));
          const moundTopY = s.top - s.bins[bin];
          if (prevY <= moundTopY + 6 && p.y >= moundTopY) {
            this.deposit(s, bin, p.radius * 0.42);
            p.active = false;
            break;
          }
        }
      }
    }

    this.relaxCounter++;
    if (this.relaxCounter >= 3) {
      this.relaxCounter = 0;
      const maxSlope = 1.9;
      for (let si = 0; si < this.surfaces.length; si++) {
        const s = this.surfaces[si];
        if (!s.visible || s.totalMass <= 0.5) continue;
        const bins = s.targetBins;
        let changed = false;

        for (let b = 0; b < SURFACE_BINS - 1; b++) {
          const diff = bins[b] - bins[b + 1];
          if (diff > maxSlope) {
            const transfer = (diff - maxSlope) * 0.22;
            bins[b] -= transfer;
            bins[b + 1] += transfer;
            changed = true;
          } else if (diff < -maxSlope) {
            const transfer = (-diff - maxSlope) * 0.22;
            bins[b + 1] -= transfer;
            bins[b] += transfer;
            changed = true;
          }
        }

        const w = s.right - s.left;
        const inset = Math.min(s.inset, w * 0.2);
        const uLeft = s.left + inset;
        const uWidth = w - inset * 2;
        if (uWidth > 16) {
          for (let b = 0; b < SURFACE_BINS; b++) {
            const isEdge = b === 0 || b === SURFACE_BINS - 1;
            const cap = isEdge ? s.maxDepth * 0.72 : s.maxDepth;
            if (bins[b] > cap) {
              const drop = bins[b] * (0.36 + this.rng() * 0.14);
              bins[b] = Math.max(0, bins[b] - drop);
              if (b > 0) bins[b - 1] *= 0.88;
              if (b < SURFACE_BINS - 1) bins[b + 1] *= 0.88;
              changed = true;
              const px = uLeft + ((b + 0.5) / SURFACE_BINS) * uWidth;
              const py = s.top - s.bins[b];
              const dirOut = b === 0 ? -1 : b === SURFACE_BINS - 1 ? 1 : this.rng() < 0.5 ? 1 : -1;
              const clumps = 1 + (this.rng() < 0.5 ? 1 : 0);
              for (let c = 0; c < clumps; c++) {
                this.spawnShed(
                  px + (this.rng() - 0.5) * 5,
                  py,
                  dirOut * (14 + this.rng() * 26),
                  -10 + this.rng() * 18,
                  1.2 + this.rng() * 1.2,
                  s.id,
                );
              }
            }
          }
        }
        if (changed) this.recalcMass(s);
      }
    }
  }

  deposit(s, bin, mass) {
    const bins = s.targetBins;
    bins[bin] += mass * 0.58;
    if (bin > 0) bins[bin - 1] += mass * 0.24;
    if (bin < SURFACE_BINS - 1) bins[bin + 1] += mass * 0.24;
    if (bin > 1) bins[bin - 2] += mass * 0.08;
    if (bin < SURFACE_BINS - 2) bins[bin + 2] += mass * 0.08;
    const hardCap = s.maxDepth * 1.22 + 0.8;
    for (let k = Math.max(0, bin - 2); k <= Math.min(SURFACE_BINS - 1, bin + 2); k++) {
      if (bins[k] > hardCap) bins[k] = hardCap;
    }
    this.recalcMass(s);
  }

  shedFromSurface(s, strength, baseVx, baseVy, maxParticles) {
    const w = s.right - s.left;
    const inset = Math.min(s.inset, w * 0.2);
    const uLeft = s.left + inset;
    const uWidth = w - inset * 2;
    if (uWidth <= 12) return;
    let spawned = 0;
    for (let b = 0; b < SURFACE_BINS; b++) {
      const h = s.targetBins[b];
      if (h < 0.6) continue;
      const factor = Math.max(0.08, Math.min(0.78, strength * (0.65 + this.rng() * 0.7)));
      const removed = h * factor;
      s.targetBins[b] = Math.max(0, h - removed);
      if (spawned < maxParticles && removed > 0.45 && (this.rng() < 0.6 || spawned < 2)) {
        const px = uLeft + ((b + 0.5) / SURFACE_BINS) * uWidth;
        const py = s.top - s.bins[b];
        this.spawnShed(
          px + (this.rng() - 0.5) * 4,
          py - 0.8,
          baseVx + (this.rng() - 0.5) * 85,
          baseVy + (this.rng() - 0.5) * 40,
          1.1 + Math.min(1.4, removed * 0.55),
          s.id,
        );
        spawned++;
      }
    }
    this.recalcMass(s);
  }

  spawnShed(x, y, vx, vy, radius, ignoreSurfaceId) {
    const p = this.sheds[this.shedCursor];
    this.shedCursor = (this.shedCursor + 1) % MAX_SHED;
    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.radius = radius;
    p.alpha = 0.9;
    p.colorSlot = this.shedCursor % 4;
    p.ignoreSurfaceId = ignoreSurfaceId;
  }

  recalcMass(s) {
    let sum = 0;
    for (let i = 0; i < SURFACE_BINS; i++) sum += Math.max(s.bins[i], s.targetBins[i]);
    s.totalMass = sum;
  }
}

function drawClover(ctx, cx, cy, r, angle) {
  const po = r * 0.44;
  const pr = r * 0.52;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  ctx.beginPath();
  ctx.arc(cx + c * po, cy + s * po, pr, 0, Math.PI * 2);
  ctx.arc(cx - c * po, cy - s * po, pr, 0, Math.PI * 2);
  ctx.arc(cx - s * po, cy + c * po, pr, 0, Math.PI * 2);
  ctx.arc(cx + s * po, cy - c * po, pr, 0, Math.PI * 2);
  ctx.fill();
}

function drawCrystal(ctx, cx, cy, r, angle) {
  const sw = Math.max(1.1, r * 0.34);
  ctx.lineWidth = sw;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (let arm = 0; arm < 3; arm++) {
    const a = angle + (arm * Math.PI) / 3;
    const dx = Math.cos(a) * r;
    const dy = Math.sin(a) * r;
    ctx.moveTo(cx - dx, cy - dy);
    ctx.lineTo(cx + dx, cy + dy);
  }
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, sw * 0.72, 0, Math.PI * 2);
  ctx.fill();
}

function drawFlake(ctx, sim, i, w, h, palette, alphaScale) {
  const sway = Math.sin(sim.elapsed * sim.swayFreq[i] + sim.phase[i]) * sim.swayAmp[i];
  const cx = sim.x[i] * w + sway;
  const cy = sim.y[i] * h;
  const r = sim.radius[i];
  if (cx < -r * 2 || cx > w + r * 2 || cy < -r * 2 || cy > h + r * 2) return;

  ctx.globalAlpha = Math.max(0, Math.min(1, sim.alpha[i] * alphaScale));
  const color = palette.flakes[sim.colorSlot[i]];
  ctx.fillStyle = color;
  ctx.strokeStyle = color;

  const k = sim.kind[i];
  if (k === 0) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  } else if (k === 1) {
    drawClover(ctx, cx, cy, r * 1.15, sim.rotation[i]);
  } else {
    drawCrystal(ctx, cx, cy, r * 1.3, sim.rotation[i]);
  }
}

function drawBumpySurface(ctx, s, palette) {
  const w = s.right - s.left;
  const inset = Math.min(s.inset, w * 0.2);
  const uLeft = s.left + inset;
  const uWidth = w - inset * 2;
  if (uWidth < 14) return;

  const binW = uWidth / SURFACE_BINS;
  const bins = s.bins;
  const minDraw = 0.35;
  const maxDrape = 2.1;
  const baseEdgeY = s.top + 0.5;

  let b = 0;
  while (b < SURFACE_BINS) {
    while (b < SURFACE_BINS && bins[b] < minDraw) b++;
    if (b >= SURFACE_BINS) break;
    const start = b;
    while (b < SURFACE_BINS && bins[b] >= minDraw) b++;
    const end = b - 1;

    const segLeftX = Math.max(uLeft, uLeft + start * binW - binW * 0.25);
    const segRightX = Math.min(uLeft + uWidth, uLeft + (end + 1) * binW + binW * 0.25);

    const buildBody = (yShift) => {
      ctx.beginPath();
      ctx.moveTo(segLeftX, baseEdgeY + yShift);
      let prevX = segLeftX;
      let prevY = baseEdgeY + yShift;
      let maxSegH = 0;
      for (let i = start; i <= end; i++) {
        const h = bins[i];
        if (h > maxSegH) maxSegH = h;
        const bump = 0.88 + 0.24 * Math.sin(i * 2.15 + s.seed * 0.7);
        const px = uLeft + (i + 0.5) * binW;
        const py = s.top - h * bump + yShift;
        ctx.quadraticCurveTo(prevX, prevY, (prevX + px) * 0.5, (prevY + py) * 0.5);
        prevX = px;
        prevY = py;
      }
      ctx.quadraticCurveTo(prevX, prevY, segRightX, baseEdgeY + yShift);

      let backX = segRightX;
      let backY = baseEdgeY + yShift;
      for (let i = end; i >= start; i--) {
        const drape = Math.min(maxDrape, bins[i] * 0.44) * (0.78 + 0.3 * Math.cos(i * 1.9 + s.seed));
        const px = uLeft + (i + 0.5) * binW;
        const py = s.top + drape + yShift;
        ctx.quadraticCurveTo(backX, backY, (backX + px) * 0.5, (backY + py) * 0.5);
        backX = px;
        backY = py;
      }
      ctx.quadraticCurveTo(backX, backY, segLeftX, baseEdgeY + yShift);
      ctx.closePath();
      return maxSegH;
    };

    const maxSegH = buildBody(0.7);
    const densityAlpha = Math.max(0.35, Math.min(1, maxSegH / 2.4));

    ctx.globalAlpha = palette.capShadeAlpha * densityAlpha;
    ctx.fillStyle = palette.capShade;
    ctx.fill();

    buildBody(0);
    ctx.globalAlpha = 0.94 * densityAlpha;
    ctx.fillStyle = palette.capFill;
    ctx.fill();

    ctx.beginPath();
    let prevX = segLeftX;
    let prevY = baseEdgeY;
    for (let i = start; i <= end; i++) {
      const bump = 0.88 + 0.24 * Math.sin(i * 2.15 + s.seed * 0.7);
      const px = uLeft + (i + 0.5) * binW;
      const py = s.top - bins[i] * bump;
      const midX = (prevX + px) * 0.5;
      const midY = (prevY + py) * 0.5;
      if (i === start) ctx.moveTo(midX, midY);
      else ctx.quadraticCurveTo(prevX, prevY, midX, midY);
      prevX = px;
      prevY = py;
    }
    ctx.quadraticCurveTo(prevX, prevY, (prevX + segRightX) * 0.5, (prevY + baseEdgeY) * 0.5);
    ctx.globalAlpha = 0.68 * densityAlpha;
    ctx.strokeStyle = palette.capHighlight;
    ctx.lineWidth = Math.max(0.75, 1.15 * densityAlpha);
    ctx.lineCap = "round";
    ctx.stroke();
  }
}

export { getSeasonalPeriod, resolveSeasonalSnow } from "./modules/storage.js";

export function createSeasonalSnow(themeEl, { isCalm }) {
  let active = false;
  let canvas = null;
  let ctx = null;
  let sim = null;
  let tracked = new Map();
  let palette = null;
  let rafId = 0;
  let lastTs = 0;
  let domSyncTick = 0;
  let seedCounter = 1;
  let width = 0;
  let height = 0;
  let canvasLeft = 0;
  let canvasTop = 0;
  let dpr = 1;
  let backingW = 0;
  let backingH = 0;

  const reducedMq = matchMedia("(prefers-reduced-motion: reduce)");
  let reducedMotion = reducedMq.matches;

  function syncCanvasSize() {
    if (!canvas || !ctx) return;
    const cRect = canvas.getBoundingClientRect();
    const nextW = cRect.width > 0 ? cRect.width : window.innerWidth;
    const nextH = cRect.height > 0 ? cRect.height : window.innerHeight;
    canvasLeft = cRect.width > 0 ? cRect.left : 0;
    canvasTop = cRect.height > 0 ? cRect.top : 0;
    width = nextW;
    height = nextH;
    const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
    const nextBackingW = Math.max(1, Math.round(nextW * nextDpr));
    const nextBackingH = Math.max(1, Math.round(nextH * nextDpr));
    if (nextBackingW !== backingW || nextBackingH !== backingH || nextDpr !== dpr) {
      dpr = nextDpr;
      backingW = nextBackingW;
      backingH = nextBackingH;
      canvas.width = backingW;
      canvas.height = backingH;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  function isElementHidden(el, sheetOpen) {
    if (!el.isConnected) return true;
    if (el.closest("[hidden], [inert]")) return true;
    if (el.classList.contains("nt-morphed")) return true;
    const inSheet = Boolean(el.closest(".nt-sheet"));
    if (sheetOpen && !inSheet) return true;
    if (!sheetOpen && inSheet) return true;
    return false;
  }

  function applyBounds(el, s, sheetOpen, sheetBodyRect) {
    if (isElementHidden(el, sheetOpen)) {
      sim.updateBounds(s, 0, 0, 0, 0, false, reducedMotion);
      return;
    }
    const rect = el.getBoundingClientRect();
    const left = rect.left - canvasLeft;
    const top = rect.top - canvasTop;
    const right = rect.right - canvasLeft;
    const bottom = rect.bottom - canvasTop;

    let clippedInSheet = false;
    if (sheetOpen && sheetBodyRect && el.closest(".nt-sheet-body")) {
      if (top < sheetBodyRect.top + 4 || top > sheetBodyRect.bottom - 4) {
        clippedInSheet = true;
      }
    }

    const visible =
      !clippedInSheet &&
      rect.width >= 24 &&
      rect.height >= 12 &&
      top >= 4 &&
      top <= height - 4 &&
      right >= 8 &&
      left <= width - 8;
    sim.updateBounds(s, left, top, right, bottom, visible, reducedMotion);
  }

  function syncElements() {
    if (!sim) return;
    const sheet = document.getElementById("nt-sheet");
    const sheetOpen = Boolean(sheet?.classList.contains("nt-open"));
    const bodyEl = sheetOpen ? sheet.querySelector(".nt-sheet-body") : null;
    const sheetBodyRect = bodyEl ? bodyEl.getBoundingClientRect() : null;
    const selector = sheetOpen ? SHEET_SURFACE_SELECTOR : MAIN_SURFACE_SELECTOR;
    const nodes = document.querySelectorAll(selector);
    const present = new Set();

    nodes.forEach((el) => {
      if (!el.isConnected) return;
      present.add(el);
      let s = tracked.get(el);
      if (!s) {
        const spec = surfaceSpecFor(el);
        s = sim.createSurface(spec.inset, spec.maxDepth, spec.catchChance, seedCounter++, reducedMotion);
        tracked.set(el, s);
      }
      applyBounds(el, s, sheetOpen, sheetBodyRect);
    });

    for (const [el, s] of tracked.entries()) {
      if (!present.has(el)) {
        sim.removeSurface(s);
        tracked.delete(el);
      }
    }
  }

  function updateExistingRects() {
    if (!sim) return;
    const sheet = document.getElementById("nt-sheet");
    const sheetOpen = Boolean(sheet?.classList.contains("nt-open"));
    const bodyEl = sheetOpen ? sheet.querySelector(".nt-sheet-body") : null;
    const sheetBodyRect = bodyEl ? bodyEl.getBoundingClientRect() : null;
    for (const [el, s] of tracked.entries()) {
      if (!el.isConnected) {
        sim.removeSurface(s);
        tracked.delete(el);
        continue;
      }
      applyBounds(el, s, sheetOpen, sheetBodyRect);
    }
  }

  function render() {
    if (!ctx || !sim || !palette) return;
    ctx.clearRect(0, 0, width, height);
    const calm = Boolean(isCalm?.());
    const alphaScale = (calm ? 0.76 : 1) * (reducedMotion ? 0.58 : 1);

    for (let i = 0; i < sim.flakeCount; i++) {
      if (sim.depth[i] >= 0.45) continue;
      drawFlake(ctx, sim, i, width, height, palette, alphaScale);
    }

    for (let i = 0; i < sim.surfaces.length; i++) {
      const s = sim.surfaces[i];
      if (!s.visible || s.totalMass <= 0.4) continue;
      drawBumpySurface(ctx, s, palette);
    }

    for (let i = 0; i < MAX_SINKS; i++) {
      const p = sim.sinks[i];
      if (!p.active || !p.surface || !p.surface.visible) continue;
      const frac = Math.min(1, p.age / 0.24);
      ctx.globalAlpha = (1 - frac) * 0.82;
      ctx.fillStyle = palette.flakes[p.colorSlot];
      ctx.beginPath();
      ctx.arc(p.surface.left + p.relX, p.surface.top + p.startOffsetY + frac * 3.0, p.radius * (1 - frac * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = 0; i < MAX_SHED; i++) {
      const p = sim.sheds[i];
      if (!p.active) continue;
      ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha));
      ctx.fillStyle = palette.capFill;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = 0; i < sim.flakeCount; i++) {
      if (sim.depth[i] < 0.45) continue;
      drawFlake(ctx, sim, i, width, height, palette, alphaScale);
    }
    ctx.globalAlpha = 1;
  }

  function onPointerDown(e) {
    if (!sim || reducedMotion) return;
    const target = e.target;
    if (!(target instanceof Element)) return;
    const hit = target.closest(`${MAIN_SURFACE_SELECTOR}, ${SHEET_SURFACE_SELECTOR}`);
    if (hit) {
      const s = tracked.get(hit);
      if (s) sim.shakeSurface(s, 0.5);
    }
  }

  function onScroll() {
    syncCanvasSize();
    updateExistingRects();
  }

  function onResize() {
    syncCanvasSize();
    syncElements();
    if (reducedMotion) render();
  }

  function onReducedChange(e) {
    reducedMotion = e.matches;
    if (reducedMotion) {
      if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
      render();
    } else if (active && !rafId) {
      lastTs = performance.now();
      rafId = requestAnimationFrame(tick);
    }
  }

  function tick(now) {
    if (!active) return;
    rafId = requestAnimationFrame(tick);
    if (document.visibilityState === "hidden" || reducedMotion) {
      lastTs = now;
      return;
    }
    const dt = (now - lastTs) / 1000;
    lastTs = now;
    syncCanvasSize();

    domSyncTick++;
    if (domSyncTick >= 8) {
      domSyncTick = 0;
      syncElements();
    } else {
      updateExistingRects();
    }

    sim.step(dt, width, height, Boolean(isCalm?.()));
    render();
  }

  function start() {
    if (active) return;
    active = true;
    canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    canvas.className = "nt-snow-canvas";
    Object.assign(canvas.style, {
      position: "fixed",
      inset: "0",
      width: "100%",
      height: "100%",
      pointerEvents: "none",
      zIndex: "20",
    });
    document.body.append(canvas);
    ctx = canvas.getContext("2d");
    const isDesktop = window.innerWidth >= 840;
    sim = new SnowSimulation(isDesktop ? 42 : 34);
    tracked = new Map();
    seedCounter = 1;
    palette = readMaterialSnowPalette(themeEl);
    syncCanvasSize();
    syncElements();

    window.addEventListener("resize", onResize, { passive: true });
    window.visualViewport?.addEventListener("resize", onResize, { passive: true });
    window.visualViewport?.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true, capture: true });
    document.addEventListener("pointerdown", onPointerDown, { passive: true, capture: true });
    reducedMq.addEventListener("change", onReducedChange);

    if (reducedMotion) {
      render();
    } else {
      lastTs = performance.now();
      rafId = requestAnimationFrame(tick);
    }
  }

  function stop() {
    if (!active) return;
    active = false;
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    window.removeEventListener("resize", onResize);
    window.visualViewport?.removeEventListener("resize", onResize);
    window.visualViewport?.removeEventListener("scroll", onScroll);
    window.removeEventListener("scroll", onScroll, true);
    document.removeEventListener("pointerdown", onPointerDown, true);
    reducedMq.removeEventListener("change", onReducedChange);
    canvas?.remove();
    canvas = null;
    ctx = null;
    sim = null;
    tracked.clear();
  }

  return {
    setEnabled(enabled) {
      if (enabled) start();
      else stop();
    },
    refreshPalette() {
      if (active) {
        palette = readMaterialSnowPalette(themeEl);
        if (reducedMotion) render();
      }
    },
    refreshSurfaces() {
      if (active) {
        syncElements();
        if (reducedMotion) render();
      }
    },
  };
}
