// Particle Digit-Alchemy Engine
// Handles the complete typographic & particle lifecycle on a single crisp HiDPI canvas:
// frozen timer zoom -> gentle pair opening -> magnetic pull -> stardust dispersion ->
// orbital convergence -> crisp sum crystallization -> curved flight into the gold medallion.

const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (t) => {
  const x = clamp(t);
  return x * x * (3 - 2 * x);
};
const easeInQuad = (t) => {
  const x = clamp(t);
  return x * x;
};
const easeOutCubic = (t) => {
  const x = 1 - clamp(t);
  return 1 - x * x * x;
};
const easeInOutCubic = (t) => {
  const x = clamp(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
const easeOutQuart = (t) => {
  const x = 1 - clamp(t);
  return 1 - x * x * x * x;
};

// Exact cubic-bezier evaluator for matching CSS camera curves
function cubicBezier(x1, y1, x2, y2) {
  const sample = (t, a, b) => 3 * (1 - t) * (1 - t) * t * a + 3 * (1 - t) * t * t * b + t * t * t;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0, hi = 1;
    for (let i = 0; i < 14; i++) {
      const mid = (lo + hi) * 0.5;
      if (sample(mid, x1, x2) < x) lo = mid;
      else hi = mid;
    }
    return sample((lo + hi) * 0.5, y1, y2);
  };
}

export const CAMERA_EASE = cubicBezier(0.32, 0, 0.18, 1);

const FONT_FAMILY = '"Moment Myriad", "Moment Inter", Arial, sans-serif';
const PALETTE = [
  '#8be2ff', // ice cyan
  '#caa8ff', // cosmic lavender
  '#f4a8ea', // nebula rose
  '#ffe09c', // warm gold
];

// Deterministic fast PRNG so particle clouds look lush and consistent
function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Pre-bake fine pinpoint stardust sprites for silky, ethereal additive dust
function createSparkSprites() {
  const colors = ['#ffffff', '#90e5ff', '#d6b6ff', '#f9b4f0', '#ffe4a6'];
  return colors.map((hex) => {
    const c = document.createElement('canvas');
    c.width = c.height = 32;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0.0, '#ffffff');
    grad.addColorStop(0.14, hex);
    grad.addColorStop(0.36, hex + '70');
    grad.addColorStop(0.68, hex + '14');
    grad.addColorStop(1.0, hex + '00');
    g.fillStyle = grad;
    g.fillRect(0, 0, 32, 32);
    return c;
  });
}

function createFlareSprite() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0.0, 'rgba(255, 250, 255, 0.95)');
  grad.addColorStop(0.22, 'rgba(218, 200, 255, 0.55)');
  grad.addColorStop(0.55, 'rgba(138, 212, 255, 0.18)');
  grad.addColorStop(1.0, 'rgba(138, 212, 255, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return c;
}

// Measure ink metrics and sample crisp silhouette points for any numeric string (e.g. "12", "10", "27", "9")
class GlyphCache {
  constructor() {
    this.measureCanvas = document.createElement('canvas');
    this.measureCtx = this.measureCanvas.getContext('2d', { willReadFrequently: true });
    this.cache = new Map();
  }

  clear() {
    this.cache.clear();
  }

  get(text, fontSize, compact = false) {
    const roundedSize = Math.max(16, Math.round(fontSize * 2) / 2);
    const key = `${text}|${roundedSize}|${compact ? 1 : 0}`;
    if (this.cache.has(key)) return this.cache.get(key);

    const ctx = this.measureCtx;
    const font = `700 ${roundedSize}px ${FONT_FAMILY}`;
    ctx.font = font;

    // Layout individual characters with tight optical tracking matching Myriad Pro Bold
    const chars = [...String(text)];
    const tracking = roundedSize * (chars.length > 1 ? 0.032 : 0);
    const glyphs = [];
    let cursorX = 0;
    let maxAsc = 0;
    let maxDesc = 0;

    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      const m = ctx.measureText(ch);
      const leftBear = m.actualBoundingBoxLeft;
      const rightBear = m.actualBoundingBoxRight;
      const inkW = Math.max(1, leftBear + rightBear);
      const asc = m.actualBoundingBoxAscent || roundedSize * 0.72;
      const desc = m.actualBoundingBoxDescent || 0;
      glyphs.push({ ch, drawX: cursorX + leftBear, inkW, asc, desc });
      cursorX += inkW + (i < chars.length - 1 ? tracking : 0);
      if (asc > maxAsc) maxAsc = asc;
      if (desc > maxDesc) maxDesc = desc;
    }

    const totalInkW = Math.max(1, cursorX);
    const totalInkH = Math.max(1, maxAsc + maxDesc);

    // Offscreen bitmap sprite with crisp white text + soft shadow for legibility
    const pad = Math.ceil(roundedSize * 0.16);
    const cw = Math.ceil(totalInkW + pad * 2);
    const ch = Math.ceil(totalInkH + pad * 2);
    const sprite = document.createElement('canvas');
    const spriteScale = 2; // Always render crisp 2x glyph sprite
    sprite.width = cw * spriteScale;
    sprite.height = ch * spriteScale;
    const sg = sprite.getContext('2d');
    sg.scale(spriteScale, spriteScale);
    sg.font = font;
    sg.textBaseline = 'alphabetic';
    sg.fillStyle = '#fff9ff';
    sg.shadowColor = 'rgba(14, 16, 48, 0.72)';
    sg.shadowBlur = Math.max(3, roundedSize * 0.08);
    sg.shadowOffsetY = Math.max(1, roundedSize * 0.02);

    const baseY = pad + maxAsc;
    for (const g of glyphs) {
      sg.fillText(g.ch, pad + g.drawX, baseY);
    }

    // Crisp unshadowed mask for accurate silhouette particle sampling
    const maskW = Math.ceil(totalInkW) + 6;
    const maskH = Math.ceil(totalInkH) + 6;
    const maskCanvas = this.measureCanvas;
    maskCanvas.width = maskW;
    maskCanvas.height = maskH;
    const mg = this.measureCtx;
    mg.clearRect(0, 0, maskW, maskH);
    mg.font = font;
    mg.textBaseline = 'alphabetic';
    mg.fillStyle = '#ffffff';
    for (const g of glyphs) {
      mg.fillText(g.ch, 3 + g.drawX, 3 + maxAsc);
    }
    const imgData = mg.getImageData(0, 0, maskW, maskH).data;
    const alphaAt = (x, y) => {
      if (x < 0 || y < 0 || x >= maskW || y >= maskH) return 0;
      return imgData[(y * maskW + x) * 4 + 3];
    };

    // Sample dense fine ink grains cleanly relative to optical center (0, 0)
    const centerX = 3 + totalInkW * 0.5;
    const centerY = 3 + totalInkH * 0.5;
    const targetDensity = compact ? 0.056 : 0.041;
    const step = clamp(roundedSize * targetDensity, 1.8, 4.4);
    const inset = Math.max(1, Math.round(step * 1.15));
    const points = [];
    const rng = makeRng(text.charCodeAt(0) * 7919 + Math.round(roundedSize) * 131);

    for (let row = 1, n = 0; row < maskH - 1; row += step, n++) {
      for (let col = 1 + (n % 2) * step * 0.5; col < maskW - 1; col += step) {
        const x = Math.round(col + (rng() - 0.5) * step * 0.55);
        const y = Math.round(row + (rng() - 0.5) * step * 0.55);
        if (alphaAt(x, y) < 85) continue;
        const isEdge =
          Math.min(
            alphaAt(x - inset, y),
            alphaAt(x + inset, y),
            alphaAt(x, y - inset),
            alphaAt(x, y + inset)
          ) < 110;
        points.push({
          x: x - centerX,
          y: y - centerY,
          edge: isEdge,
        });
      }
    }

    const entry = {
      text: String(text),
      fontSize: roundedSize,
      inkW: totalInkW,
      inkH: totalInkH,
      pad,
      cw,
      ch,
      sprite,
      points,
    };
    this.cache.set(key, entry);
    return entry;
  }
}

export class DigitAlchemy {
  constructor(canvas, { onPulse = () => {} } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onPulse = onPulse;
    this.glyphs = new GlyphCache();
    this.sparks = createSparkSprites();
    this.flare = createFlareSprite();
    this.width = 0;
    this.height = 0;
    this.dpr = 1;
    this.compact = false;
    this.active = false;
    this.mode = 'idle'; // 'idle' | 'zoom' | 'expand' | 'merge' | 'hold' | 'dock' | 'done'

    // Active render state
    this.zoomState = null;
    this.expandState = null;
    this.mergeState = null;
    this.holdState = null;
    this.dockState = null;
    this.dockSparks = [];
    this.ambientEmbers = [];
    this.ringShimmer = null;
  }

  invalidateFonts() {
    this.glyphs.clear();
  }

  resize(width, height, compact = false) {
    this.width = width;
    this.height = height;
    this.compact = compact;
    this.dpr = Math.min(compact ? 1.75 : 2, window.devicePixelRatio || 1);
    const cw = Math.max(1, Math.round(width * this.dpr));
    const ch = Math.max(1, Math.round(height * this.dpr));
    if (this.canvas.width !== cw || this.canvas.height !== ch) {
      this.canvas.width = cw;
      this.canvas.height = ch;
    }
  }

  clear() {
    this.active = false;
    this.mode = 'idle';
    this.zoomState = null;
    this.expandState = null;
    this.mergeState = null;
    this.holdState = null;
    this.dockState = null;
    this.dockSparks = [];
    this.ambientEmbers = [];
    this.ringShimmer = null;
    if (this.ctx) {
      this.ctx.setTransform(1, 0, 0, 1, 0, 0);
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }
  }

  // Helper: lay out a horizontal row of token groups cleanly centered at (cx, cy),
  // automatically scaling font size so even 3-digit days or narrow 320px screens never clip.
  layoutRow(items, cx, cy, baseFontSize, { gapEm = 0.44, innerGapEm = 0.36, maxWidthRatio = 0.88 } = {}) {
    const maxW = this.width * maxWidthRatio;
    const measureAt = (fs) => {
      const gap = fs * gapEm;
      const innerGap = fs * innerGapEm;
      let totalW = 0;
      const measured = items.map((item, idx) => {
        if (Array.isArray(item)) {
          // Group of single digits separated by plus signs (e.g., ['1', '2'])
          const parts = item.map((ch) => this.glyphs.get(ch, fs, this.compact));
          let gw = 0;
          parts.forEach((g, j) => {
            gw += g.inkW + (j < parts.length - 1 ? innerGap : 0);
          });
          totalW += gw + (idx < items.length - 1 ? gap : 0);
          return { kind: 'group', parts, width: gw };
        }
        const g = this.glyphs.get(String(item), fs, this.compact);
        totalW += g.inkW + (idx < items.length - 1 ? gap : 0);
        return { kind: 'token', glyph: g, width: g.inkW };
      });
      return { totalW, gap, innerGap, measured };
    };

    let fs = baseFontSize;
    let layout = measureAt(fs);
    if (layout.totalW > maxW && layout.totalW > 1) {
      fs = Math.max(18, Math.floor((fs * maxW) / layout.totalW));
      layout = measureAt(fs);
    }

    let x = cx - layout.totalW * 0.5;
    const tokens = [];
    const pluses = [];

    layout.measured.forEach((m, idx) => {
      if (m.kind === 'group') {
        const groupCenterX = x + m.width * 0.5;
        let gx = x;
        m.parts.forEach((g, j) => {
          tokens.push({
            text: g.text,
            glyph: g,
            x: gx + g.inkW * 0.5,
            y: cy,
            groupIndex: idx,
            groupCenterX,
          });
          gx += g.inkW;
          if (j < m.parts.length - 1) {
            pluses.push({
              x: gx + layout.innerGap * 0.5,
              y: cy,
              size: fs,
              groupIndex: idx,
            });
            gx += layout.innerGap;
          }
        });
      } else {
        tokens.push({
          text: m.glyph.text,
          glyph: m.glyph,
          x: x + m.width * 0.5,
          y: cy,
          groupIndex: idx,
          groupCenterX: x + m.width * 0.5,
        });
      }
      x += m.width;
      if (idx < layout.measured.length - 1) {
        if (m.kind === 'token') {
          pluses.push({
            x: x + layout.gap * 0.5,
            y: cy,
            size: fs,
            groupIndex: idx,
            betweenTokens: true,
          });
        }
        x += layout.gap;
      }
    });

    return { fontSize: fs, tokens, pluses, totalW: layout.totalW, cx, cy };
  }

  // Stage 1: Zoom frozen timer digits from countdown positions to calculation line
  startZoom({ snapshot, startRects, startFontSize, targetCx, targetCy, targetFontSize }) {
    this.active = true;
    this.mode = 'zoom';
    const targetRow = this.layoutRow(snapshot, targetCx, targetCy, targetFontSize, {
      gapEm: 0.46,
    });
    const pairs = snapshot.map((str, i) => {
      const from = startRects[i];
      const to = targetRow.tokens[i];
      return {
        text: str,
        startGlyph: this.glyphs.get(str, startFontSize, this.compact),
        targetGlyph: to.glyph,
        fromX: from.x,
        fromY: from.y,
        fromScale: startFontSize / to.glyph.fontSize,
        toX: to.x,
        toY: to.y,
      };
    });
    this.zoomState = { pairs, progress: 0, targetRow };
  }

  setZoomProgress(p) {
    if (this.zoomState) this.zoomState.progress = clamp(p);
  }

  // Stage 2: Smoothly open each frozen pair (e.g. "12" -> "1 + 2") left-to-right
  startExpand({ snapshot, cx, cy, fontSize, staggerFrac = 0.14 }) {
    this.active = true;
    this.mode = 'expand';
    const closedRow = this.layoutRow(snapshot, cx, cy, fontSize, { gapEm: 0.46 });
    const digitGroups = snapshot.map((s) => [...s]);
    const openedRow = this.layoutRow(digitGroups, cx, cy, fontSize, {
      gapEm: 0.46,
      innerGapEm: 0.36,
    });

    // Compute exact closed position of every digit inside its closed pair
    const closedDigitPositions = [];
    closedRow.tokens.forEach((pairTok) => {
      const chars = [...pairTok.text];
      const fs = openedRow.fontSize;
      const tracking = fs * 0.032;
      const gs = chars.map((c) => this.glyphs.get(c, fs, this.compact));
      let totalW = 0;
      gs.forEach((g, i) => (totalW += g.inkW + (i < gs.length - 1 ? tracking : 0)));
      let x = pairTok.x - totalW * 0.5;
      gs.forEach((g) => {
        closedDigitPositions.push({ x: x + g.inkW * 0.5, y: pairTok.y });
        x += g.inkW + tracking;
      });
    });

    const items = openedRow.tokens.map((tok, i) => ({
      ...tok,
      fromX: closedDigitPositions[i].x,
      fromY: closedDigitPositions[i].y,
      fromScale: closedRow.fontSize / openedRow.fontSize,
    }));

    this.expandState = {
      items,
      pluses: openedRow.pluses,
      openedRow,
      groupCount: snapshot.length,
      staggerFrac,
      progress: 0,
    };
    return openedRow;
  }

  setExpandProgress(p) {
    if (this.expandState) this.expandState.progress = clamp(p);
  }

  // Stage 3: Particle Alchemy Merge
  // Routes: array of { sources: [token...], target: token, pluses: [plus...], delayFrac, colorIndex }
  startMerge({ routes, isClimax = false, seed = 2027 }) {
    this.active = true;
    this.mode = 'merge';
    const rng = makeRng(seed);

    const groups = routes.map((route, gIdx) => {
      const target = route.target;
      const targetPts = target.glyph.points;
      const totalSrcCount = route.sources.length;
      const maxParticlesPerSource = this.compact
        ? isClimax
          ? 200
          : totalSrcCount > 2
            ? 105
            : 120
        : isClimax
          ? 340
          : totalSrcCount > 2
            ? 185
            : 225;

      // Shuffle target points so incoming streams weave across the whole destination numeral
      const shuffledTarget = targetPts.slice();
      for (let i = shuffledTarget.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [shuffledTarget[i], shuffledTarget[j]] = [shuffledTarget[j], shuffledTarget[i]];
      }

      const particles = [];
      const sources = route.sources.map((src, sIdx) => {
        const dx = target.x - src.x;
        const dy = target.y - src.y;
        const dist = Math.hypot(dx, dy);
        // Perpendicular vector for graceful orbital swirl
        const nx = dist > 1 ? -dy / dist : 0;
        const ny = dist > 1 ? dx / dist : -1;
        // Alternate swirl curvature so opposing digits visibly braid & arc around each other
        const swirlDir =
          totalSrcCount > 2
            ? -Math.sign(ny || 1) // fan upward gracefully for 4-way total merge
            : sIdx % 2 === 0
              ? -1
              : 1;
        const arcAmp =
          totalSrcCount > 2
            ? Math.min(72, Math.max(18, dist * 0.25)) * swirlDir
            : Math.min(34, Math.max(12, dist * 0.22 + 10)) * swirlDir;

        const srcPts = src.glyph.points;
        const count = Math.min(maxParticlesPerSource, Math.max(48, srcPts.length));

        for (let k = 0; k < count; k++) {
          const sp = srcPts[Math.floor((k * srcPts.length) / count)];
          const tpIndex = (sIdx + k * totalSrcCount) % Math.max(1, shuffledTarget.length);
          const tp = shuffledTarget[tpIndex] || { x: 0, y: 0, edge: false };

          // Outer edge dust peels off first, interior follows smoothly as digits glide inward
          const release = (sp.edge ? 0.03 : 0.12) + rng() * 0.14;
          const arrive = 0.67 + (tp.edge ? 0.08 : 0.02) + rng() * 0.15;

          const heroStar = rng() > 0.87;
          const spriteIdx = isClimax
            ? rng() > 0.42
              ? 4 // golden-white climax dust
              : rng() > 0.5
                ? 0
                : 1 + (gIdx % 3)
            : heroStar
              ? 0 // crisp pinpoint white star
              : rng() > 0.68
                ? 4 // warm gold grain
                : 1 + ((gIdx + sIdx + (rng() > 0.5 ? 1 : 0)) % 3);

          const baseGrain = this.compact ? 1.55 : 1.95;
          particles.push({
            srcIndex: sIdx,
            ax: sp.x,
            ay: sp.y,
            bx: tp.x,
            by: tp.y,
            nx,
            ny,
            arc: arcAmp * (0.55 + rng() * 0.85) + (rng() - 0.5) * 20,
            swirl: (rng() - 0.5) * (isClimax ? 40 : 24),
            phase: rng() * Math.PI * 2,
            freq: 4.5 + rng() * 3.5,
            release,
            arrive,
            size: heroStar ? baseGrain * (1.7 + rng() * 0.9) : baseGrain * (0.68 + rng() * 0.95),
            alpha: heroStar ? 0.88 + rng() * 0.12 : 0.52 + rng() * 0.36,
            sprite: this.sparks[spriteIdx],
            hasTrail: rng() > 0.44,
            trailLen: 0.65 + rng() * 0.85,
          });
        }

        return {
          ...src,
          dx,
          dy,
          dist,
          nx,
          ny,
          swirlDir,
        };
      });

      // Plus signs dissolve into warm golden sparks
      const plusSparks = [];
      for (const plus of route.pluses || []) {
        const count = this.compact ? 10 : 16;
        for (let k = 0; k < count; k++) {
          const angle = rng() * Math.PI * 2;
          const speed = (14 + rng() * 34) * (plus.size / 80);
          plusSparks.push({
            x: plus.x + (rng() - 0.5) * plus.size * 0.16,
            y: plus.y + (rng() - 0.5) * plus.size * 0.16,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 8,
            toX: target.x,
            toY: target.y,
            size: 2.2 + rng() * 2.8,
            sprite: this.sparks[4],
          });
        }
      }

      return {
        sources,
        target,
        pluses: route.pluses || [],
        plusSparks,
        particles,
        delayFrac: route.delayFrac || 0,
        pulsed: false,
        isClimax,
      };
    });

    this.mergeState = { groups, progress: 0, isClimax };
  }

  setMergeProgress(p) {
    if (!this.mergeState) return;
    this.mergeState.progress = clamp(p);
    // Fire subtle orb energy pulse at the collision apex of each merge
    for (const g of this.mergeState.groups) {
      const span = 1 - g.delayFrac;
      const localP = clamp((p - g.delayFrac) / Math.max(0.01, span));
      if (!g.pulsed && localP >= 0.46) {
        g.pulsed = true;
        this.onPulse(g.isClimax ? 1.0 : 0.45);
      }
    }
  }

  // Stage 4: Hold crisp row (with optional pluses blooming in for the next step!) or hold big Hero digit
  startHold({ tokens, pluses = [], showPlusesFrom = 0, showPlusesTo = 0.5, isHero = false }) {
    this.active = true;
    this.mode = 'hold';
    this.holdState = {
      tokens,
      pluses,
      showPlusesFrom,
      showPlusesTo,
      isHero,
      progress: 0,
    };
    if (isHero && tokens.length === 1) {
      this.spawnHeroEmbers(tokens[0]);
    }
  }

  spawnHeroEmbers(heroTok) {
    const rng = makeRng(9091);
    const count = this.compact ? 18 : 30;
    this.ambientEmbers = Array.from({ length: count }, () => {
      const angle = rng() * Math.PI * 2;
      const rad = heroTok.glyph.inkH * (0.28 + rng() * 0.42);
      return {
        x: heroTok.x + Math.cos(angle) * rad * 0.85,
        y: heroTok.y + Math.sin(angle) * rad * 0.85,
        vx: (rng() - 0.5) * 18,
        vy: -12 - rng() * 24,
        phase: rng() * Math.PI * 2,
        size: 2.2 + rng() * 3.0,
        life: 0.4 + rng() * 0.6,
        sprite: this.sparks[rng() > 0.5 ? 4 : rng() > 0.5 ? 1 : 2],
      };
    });
  }

  setHoldProgress(p) {
    if (this.holdState) this.holdState.progress = clamp(p);
  }

  // Stage 5: Graceful curved flight of the Hero numeral into the already-visible gold medallion
  startDock({ heroToken, targetX, targetY, targetHeight }) {
    this.active = true;
    this.mode = 'dock';
    const targetScale = targetHeight / Math.max(1, heroToken.glyph.inkH);
    const dx = targetX - heroToken.x;
    const dy = targetY - heroToken.y;
    // Slight elegant arc upward/sideways instead of rigid linear slide
    const arcX = Math.abs(dx) > 20 ? -Math.sign(dx) * 14 : 0;
    const arcY = Math.abs(dx) > 20 ? -Math.min(44, Math.abs(dx) * 0.14) : 0;

    this.dockState = {
      glyph: heroToken.glyph,
      fromX: heroToken.x,
      fromY: heroToken.y,
      toX: targetX,
      toY: targetY,
      arcX,
      arcY,
      targetScale,
      progress: 0,
      lastX: heroToken.x,
      lastY: heroToken.y,
      emitCarry: 0,
    };
    this.dockSparks = [];
  }

  updateDockTarget(targetX, targetY, targetHeight) {
    if (!this.dockState) return;
    this.dockState.toX = targetX;
    this.dockState.toY = targetY;
    this.dockState.targetScale = targetHeight / Math.max(1, this.dockState.glyph.inkH);
  }

  setDockProgress(p, dt) {
    if (!this.dockState) return;
    const d = this.dockState;
    d.progress = clamp(p);
    const tPos = easeInOutCubic(d.progress);
    const arch = 4 * tPos * (1 - tPos);
    const cx = lerp(d.fromX, d.toX, tPos) + d.arcX * arch;
    const cy = lerp(d.fromY, d.toY, tPos) + d.arcY * arch;

    // Emit delicate golden stardust embers along the flight path
    if (d.progress > 0.04 && d.progress < 0.90 && dt > 0) {
      d.emitCarry += dt * (this.compact ? 42 : 68);
      while (d.emitCarry >= 1) {
        d.emitCarry -= 1;
        const spread = lerp(d.glyph.inkW * 0.34, d.glyph.inkW * d.targetScale * 0.32, tPos);
        this.dockSparks.push({
          x: cx + (Math.random() - 0.5) * spread,
          y: cy + (Math.random() - 0.5) * spread,
          vx: (cx - d.lastX) * 4 + (Math.random() - 0.5) * 26,
          vy: (cy - d.lastY) * 4 + (Math.random() - 0.5) * 26 - 10,
          age: 0,
          maxAge: 0.36 + Math.random() * 0.32,
          size: 2.2 + Math.random() * 3.2,
          sprite: this.sparks[Math.random() > 0.35 ? 4 : 0],
        });
      }
    }
    d.lastX = cx;
    d.lastY = cy;

    // Step flight trail sparks
    for (let i = this.dockSparks.length - 1; i >= 0; i--) {
      const s = this.dockSparks[i];
      s.age += dt;
      if (s.age >= s.maxAge) {
        this.dockSparks.splice(i, 1);
        continue;
      }
      s.vx *= Math.exp(-3.2 * dt);
      s.vy *= Math.exp(-3.2 * dt);
      s.x += s.vx * dt;
      s.y += s.vy * dt;
    }
  }

  // Brief celebratory golden ring shimmer right when the digit seats into the medallion
  triggerMedallionShimmer(x, y, radius) {
    this.mode = 'done';
    this.dockState = null;
    const rng = makeRng(2027);
    const burst = Array.from({ length: this.compact ? 16 : 26 }, (_, i) => {
      const a = (i / (this.compact ? 16 : 26)) * Math.PI * 2 + (rng() - 0.5) * 0.25;
      const spd = radius * (0.45 + rng() * 0.65);
      return {
        x: x + Math.cos(a) * radius * 0.92,
        y: y + Math.sin(a) * radius * 0.92,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 2.4 + rng() * 3.0,
        sprite: this.sparks[rng() > 0.3 ? 4 : 0],
      };
    });
    this.ringShimmer = { x, y, radius, age: 0, duration: 0.70, burst };
  }

  // Draw crisp glyph sprite centered at (x, y)
  drawGlyph(ctx, glyph, x, y, scale = 1, alpha = 1) {
    if (alpha <= 0.004 || scale <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = clamp(alpha);
    ctx.translate(x, y);
    if (scale !== 1) ctx.scale(scale, scale);
    ctx.drawImage(glyph.sprite, -glyph.cw * 0.5, -glyph.ch * 0.5, glyph.cw, glyph.ch);
    ctx.restore();
  }

  // Draw crisp luminous golden plus sign centered at (x, y)
  drawPlus(ctx, x, y, fontSize, alpha = 1, scale = 1) {
    if (alpha <= 0.004 || scale <= 0.01) return;
    const arm = fontSize * 0.205 * scale;
    const thick = Math.max(1.8, fontSize * 0.043 * scale);
    ctx.save();
    ctx.globalAlpha = clamp(alpha);
    ctx.translate(x, y);
    ctx.fillStyle = '#ffdfa6';
    ctx.shadowColor = 'rgba(255, 198, 128, 0.72)';
    ctx.shadowBlur = Math.max(4, fontSize * 0.14);
    ctx.beginPath();
    ctx.roundRect(-arm * 0.5, -thick * 0.5, arm, thick, thick * 0.35);
    ctx.roundRect(-thick * 0.5, -arm * 0.5, thick, arm, thick * 0.35);
    ctx.fill();
    ctx.restore();
  }

  render(dt) {
    if (!this.active || !this.ctx || !this.width || !this.height) return;
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);

    if (this.mode === 'zoom' && this.zoomState) {
      const t = CAMERA_EASE(this.zoomState.progress);
      for (const p of this.zoomState.pairs) {
        const x = lerp(p.fromX, p.toX, t);
        const y = lerp(p.fromY, p.toY, t);
        const s = lerp(p.fromScale, 1, t);
        this.drawGlyph(ctx, p.targetGlyph, x, y, s, 1);
      }
      return;
    }

    if (this.mode === 'expand' && this.expandState) {
      const { items, pluses, groupCount, staggerFrac, progress } = this.expandState;
      const totalStagger = staggerFrac * Math.max(0, groupCount - 1);
      const localSpan = Math.max(0.25, 1 - totalStagger);

      for (const it of items) {
        const lp = clamp((progress - it.groupIndex * staggerFrac) / localSpan);
        const e = easeOutCubic(lp);
        const x = lerp(it.fromX, it.x, e);
        const y = lerp(it.fromY, it.y, e);
        const sc = lerp(it.fromScale, 1, e);
        this.drawGlyph(ctx, it.glyph, x, y, sc, 1);
      }
      for (const pl of pluses) {
        const lp = clamp((progress - pl.groupIndex * staggerFrac) / localSpan);
        const pa = smoothstep((lp - 0.18) / 0.65);
        const ps = lerp(0.55, 1, easeOutCubic(lp));
        this.drawPlus(ctx, pl.x, pl.y, pl.size, pa, ps);
      }
      return;
    }

    if (this.mode === 'merge' && this.mergeState) {
      const { groups, progress } = this.mergeState;

      // Pass 1: Solid glyphs (pulling in & dissolving) + solid target glyphs (crystallizing)
      for (const g of groups) {
        const span = Math.max(0.15, 1 - g.delayFrac);
        const p = clamp((progress - g.delayFrac) / span);

        // Outgoing operands physically glide magnetically toward the target center as they crumble into dust
        const pull = easeInQuad(clamp(p / 0.38));
        const srcAlpha = 1 - smoothstep((p - 0.06) / 0.28);
        const srcScale = lerp(1, 0.84, pull);
        if (srcAlpha > 0.005) {
          for (const s of g.sources) {
            const sx = s.x + s.dx * pull * 0.56;
            const sy = s.y + s.dy * pull * 0.56 + s.ny * s.swirlDir * 8 * pull;
            this.drawGlyph(ctx, s.glyph, sx, sy, srcScale, srcAlpha);
          }
        }

        // Outgoing plus signs fade smoothly as operands pull past them
        const plusAlpha = 1 - smoothstep((p - 0.02) / 0.20);
        if (plusAlpha > 0.005) {
          for (const pl of g.pluses) {
            this.drawPlus(ctx, pl.x, pl.y, pl.size, plusAlpha, lerp(1, 0.6, 1 - plusAlpha));
          }
        }

        // Incoming target numeral ONLY appears once source ink has fully turned to dust (p >= 0.62)
        const dstAlpha = smoothstep((p - 0.62) / 0.24);
        if (dstAlpha > 0.005) {
          const dstScale = lerp(g.isClimax ? 0.88 : 0.93, 1.0, easeOutCubic(clamp((p - 0.62) / 0.32)));
          this.drawGlyph(ctx, g.target.glyph, g.target.x, g.target.y, dstScale, dstAlpha);
        }
      }

      // Pass 2: Additive luminous stardust, trails, and collision apex flare
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      for (const g of groups) {
        const span = Math.max(0.15, 1 - g.delayFrac);
        const p = clamp((progress - g.delayFrac) / span);
        if (p <= 0.01 || p >= 0.995) continue;

        // Soft collision bloom right when stardust streams meet at target center
        const bloomEnv = Math.sin(clamp((p - 0.30) / 0.46) * Math.PI);
        if (bloomEnv > 0.01) {
          const r = g.target.glyph.inkH * (g.isClimax ? 1.45 : 0.95) * (0.7 + 0.45 * bloomEnv);
          ctx.globalAlpha = bloomEnv * bloomEnv * (g.isClimax ? 0.82 : 0.48);
          ctx.drawImage(this.flare, g.target.x - r, g.target.y - r, r * 2, r * 2);
        }

        // Plus sign gold sparks swept into the merge center
        if (p > 0.04 && p < 0.65) {
          const pp = clamp((p - 0.04) / 0.56);
          const pe = easeInOutCubic(pp);
          const pa = Math.sin(pp * Math.PI);
          for (const ps of g.plusSparks) {
            const x = lerp(ps.x + ps.vx * pp * 0.55, ps.toX, pe * pe);
            const y = lerp(ps.y + ps.vy * pp * 0.55, ps.toY, pe * pe);
            ctx.globalAlpha = pa * 0.85;
            const sz = ps.size * (0.7 + 0.5 * pa);
            ctx.drawImage(ps.sprite, x - sz, y - sz, sz * 2, sz * 2);
          }
        }

        // Main glyph stardust streams
        const globalFadeIn = smoothstep(p / 0.14);
        const globalFadeOut = 1 - smoothstep((p - 0.72) / 0.25);
        const globalEnv = globalFadeIn * globalFadeOut;
        if (globalEnv <= 0.005) continue;

        for (const pt of g.particles) {
          if (p < pt.release) continue;
          const rawF = clamp((p - pt.release) / Math.max(0.05, pt.arrive - pt.release));
          if (rawF <= 0) continue;
          const f = easeInOutCubic(rawF);
          const arch = 4 * f * (1 - f);

          // Launch point tracks where the moving source operand was when this grain peeled off!
          const s = g.sources[pt.srcIndex];
          const launchPull = easeInQuad(clamp(pt.release / 0.38));
          const sx = s.x + s.dx * launchPull * 0.56 + pt.ax * lerp(1, 0.85, launchPull);
          const sy = s.y + s.dy * launchPull * 0.56 + pt.ay * lerp(1, 0.85, launchPull);
          const tx = g.target.x + pt.bx;
          const ty = g.target.y + pt.by;

          const wave = Math.sin(f * pt.freq + pt.phase);
          const perpOffset = arch * (pt.arc + wave * pt.swirl);
          const x = lerp(sx, tx, f) + pt.nx * perpOffset;
          const y = lerp(sy, ty, f) + pt.ny * perpOffset;

          const sparkBoost = 1 + 0.42 * arch;
          const alpha = globalEnv * pt.alpha * (0.45 + 0.55 * Math.sin(Math.min(1, rawF * 1.15) * Math.PI * 0.85));
          if (alpha <= 0.008) continue;

          // Silky luminous ribbon trail along particle velocity
          if (pt.hasTrail && arch > 0.14) {
            const pf = Math.max(0, f - 0.085 * pt.trailLen);
            const parch = 4 * pf * (1 - pf);
            const pwave = Math.sin(pf * pt.freq + pt.phase);
            const px = lerp(sx, tx, pf) + pt.nx * parch * (pt.arc + pwave * pt.swirl);
            const py = lerp(sy, ty, pf) + pt.ny * parch * (pt.arc + pwave * pt.swirl);
            ctx.strokeStyle = g.isClimax ? 'rgba(255, 232, 182, 0.62)' : 'rgba(186, 224, 255, 0.56)';
            ctx.lineWidth = Math.max(0.7, pt.size * 0.38);
            ctx.globalAlpha = alpha * arch * 0.68;
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(x, y);
            ctx.stroke();
          }

          ctx.globalAlpha = clamp(alpha * sparkBoost);
          const r = pt.size * (0.76 + 0.42 * arch);
          ctx.drawImage(pt.sprite, x - r, y - r, r * 2, r * 2);
        }
      }

      ctx.restore();
      return;
    }

    if (this.mode === 'hold' && this.holdState) {
      const { tokens, pluses, showPlusesFrom, showPlusesTo, isHero, progress } = this.holdState;
      for (const tok of tokens) {
        this.drawGlyph(ctx, tok.glyph, tok.x, tok.y, 1, 1);
      }
      if (pluses.length) {
        const pa = smoothstep((progress - showPlusesFrom) / Math.max(0.01, showPlusesTo - showPlusesFrom));
        if (pa > 0.005) {
          for (const pl of pluses) {
            this.drawPlus(ctx, pl.x, pl.y, pl.size, pa, lerp(0.65, 1, easeOutCubic(pa)));
          }
        }
      }
      if (isHero && this.ambientEmbers.length) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const em of this.ambientEmbers) {
          em.x += em.vx * dt;
          em.y += em.vy * dt;
          const shimmer = 0.45 + 0.55 * Math.sin(progress * 9 + em.phase);
          const env = (1 - smoothstep((progress - 0.65) / 0.35)) * shimmer * 0.72;
          if (env <= 0.01) continue;
          ctx.globalAlpha = env;
          ctx.drawImage(em.sprite, em.x - em.size, em.y - em.size, em.size * 2, em.size * 2);
        }
        ctx.restore();
      }
      return;
    }

    if (this.mode === 'dock' && this.dockState) {
      const d = this.dockState;
      const tPos = easeInOutCubic(d.progress);
      const tScale = easeOutQuart(clamp(d.progress * 1.06));
      const arch = 4 * tPos * (1 - tPos);
      const x = lerp(d.fromX, d.toX, tPos) + d.arcX * arch;
      const y = lerp(d.fromY, d.toY, tPos) + d.arcY * arch;
      const sc = lerp(1, d.targetScale, tScale);

      // Draw golden wake embers behind the gliding numeral
      if (this.dockSparks.length) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const s of this.dockSparks) {
          const life = 1 - s.age / s.maxAge;
          ctx.globalAlpha = life * life * 0.8;
          const r = s.size * (0.5 + 0.6 * life);
          ctx.drawImage(s.sprite, s.x - r, s.y - r, r * 2, r * 2);
        }
        ctx.restore();
      }

      this.drawGlyph(ctx, d.glyph, x, y, sc, 1);
      return;
    }

    if (this.mode === 'done' && this.ringShimmer) {
      const rs = this.ringShimmer;
      rs.age += dt;
      const p = clamp(rs.age / rs.duration);
      if (p >= 1 && !this.dockSparks.length) {
        this.ringShimmer = null;
        this.active = false;
        return;
      }

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // Remaining flight tail sparks fade out cleanly
      for (let i = this.dockSparks.length - 1; i >= 0; i--) {
        const s = this.dockSparks[i];
        s.age += dt;
        if (s.age >= s.maxAge) {
          this.dockSparks.splice(i, 1);
          continue;
        }
        const life = 1 - s.age / s.maxAge;
        ctx.globalAlpha = life * life * 0.75;
        ctx.drawImage(s.sprite, s.x - s.size, s.y - s.size, s.size * 2, s.size * 2);
      }

      // Soft golden halo ring pulse around the seated medallion
      if (p < 1) {
        const env = Math.sin(p * Math.PI);
        const rad = rs.radius * lerp(0.88, 1.38, easeOutCubic(p));
        ctx.strokeStyle = 'rgba(255, 226, 158, 0.85)';
        ctx.lineWidth = Math.max(1.5, rs.radius * 0.08 * (1 - p * 0.6));
        ctx.globalAlpha = env * 0.72;
        ctx.beginPath();
        ctx.arc(rs.x, rs.y, rad, 0, Math.PI * 2);
        ctx.stroke();

        for (const b of rs.burst) {
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.vx *= Math.exp(-3.6 * dt);
          b.vy *= Math.exp(-3.6 * dt);
          ctx.globalAlpha = (1 - p) * (1 - p) * 0.85;
          const r = b.size * (0.5 + 0.6 * (1 - p));
          ctx.drawImage(b.sprite, b.x - r, b.y - r, r * 2, r * 2);
        }
      }

      ctx.restore();
    }
  }
}
