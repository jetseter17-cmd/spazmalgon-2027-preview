// Unified Timeline Director, Real Asset Preloader & Application Entry
// One visible-time clock drives WebGL orb, particle digit alchemy, atmosphere,
// camera transitions, and unhurried ceremonial finale — zero competing loops.

import { CosmicOrb } from './orb-gl.js';
import { DigitAlchemy, CAMERA_EASE } from './digit-alchemy.js';
import { Atmosphere } from './atmosphere.js';

const PREDICTIONS = [
  'С Новым 2027 годом!',
  'Начало, смелость, самостоятельность — сделай первый шаг к тому, что важно',
  'Чуткость, доверие, согласие — найди время для тех, кто рядом',
  'Воображение, радость, творчество — дай своей идее прозвучать',
  'Порядок, опора, терпение — береги то, на чём держится твой мир',
  'Свобода, движение, любопытство — позволь знакомой дороге удивить тебя',
  'Забота, тепло, близость — собери за одним столом дорогих тебе людей',
  'Тишина, поиск, интуиция — прислушайся к тому, о чём давно думаешь',
  'Сила, выдержка, решимость — доведи важное для тебя дело до конца',
  'Число мудрости, сострадания и альтруизма. Появится больше хороших людей и встреч.',
];

// Crisp Myriad Pro Bold SVG vector paths trimmed to exact optical ink bounds
const BADGE_FIGURES = {
  '1': ['0 0 298 650', 'M151 650L151 135L149 135L25 194L0 80L173 0L298 0L298 650Z'],
  '2': ['0 0 461 661', 'M461 661L0 661L0 569L83 494Q199 390 247 330.50Q295 271 296 217Q296 175 269.50 148.50Q243 122 190 122Q123 122 51 175L8 67Q95 0 220 0Q328 0 388 56.50Q448 113 448 204Q448 279 403 345Q358 411 275 484L215 534L215 536L461 536Z'],
  '3': ['0 0 459 672', 'M0 627L31 512Q103 552 182 552Q239 552 270 528Q301 504 301 466Q301 420 263 396Q225 372 171 372L109 372L109 263L168 263Q213 263 248 244.50Q283 226 283 188Q283 157 258.50 138.50Q234 120 187 120Q115 120 52 159L21 49Q53 29 107.50 14.50Q162 0 222 0Q322 0 379.50 46Q437 92 437 162Q437 273 318 313L318 315Q379 326 419 369Q459 412 459 474Q459 561 387 616.50Q315 672 193 672Q74 672 0 627Z'],
  '4': ['0 0 509 650', 'M432 650L288 650L288 495L0 495L0 396L245 0L432 0L432 381L509 381L509 495L432 495ZM141 381L288 381L288 237Q288 200 292 116L289 116Q235 223 228 237L142 379Z'],
  '5': ['0 0 460 661', 'M434 0L434 125L182 125L168 225Q196 223 210 223Q317 223 381 270Q460 323 460 433Q460 528 384 594.50Q308 661 181 661Q70 661 0 624L28 510Q92 542 174 542Q227 542 265.50 516.50Q304 491 304 443Q304 335 121 335Q73 335 34 341L76 0Z'],
  '6': ['0 0 498 670.8', 'M427 0.80L427 117.80Q406 116.80 368 119.80Q274 126.80 222 169.30Q170 211.80 156 274.80L159 274.80Q210 223.80 297 223.80Q382 223.80 440 280.80Q498 337.80 498 435.80Q498 533.80 430 602.30Q362 670.80 259 670.80Q134 670.80 67 590.30Q0 509.80 0 386.80Q0 204.80 116 96.80Q211 9.80 366 1.80Q396 -1.20 427 0.80ZM256 558.80L257 558.80Q296 558.80 320 526.30Q344 493.80 344 443.80Q344 395.80 319 363.80Q294 331.80 247 331.80Q217 331.80 193 347.80Q169 363.80 158 388.80Q151 401.80 151 427.80Q153 483.80 180 521.30Q207 558.80 256 558.80Z'],
  '7': ['0 0 459 650', 'M0 0L459 0L459 95L191 650L30 650L298 127L298 125L0 125Z'],
  '8': ['0 0 491 672', 'M250 0L251 0Q357 0 411.50 50Q466 100 466 167Q466 263 371 310L371 313Q423 333 457 374Q491 415 491 474Q491 563 422.50 617.50Q354 672 241 672Q125 672 62.50 618Q0 564 0 491Q0 379 116 328L116 326Q22 277 22 183Q22 102 87 51Q152 0 250 0ZM246 567L247 567Q286 567 311 544Q336 521 336 486Q336 407 234 379Q197 389 176 415Q155 441 155 476Q154 513 179.50 540Q205 567 246 567ZM245 103L244 103Q207 103 186.50 124.50Q166 146 166 178Q166 238 257 266Q284 258 303.50 235.50Q323 213 323 184Q323 150 303.50 126.50Q284 103 245 103Z'],
  '9': ['0 0 491 671', 'M59 670L59 551Q79 554 125 551Q200 548 254 511Q318 469 336 391L334 390Q287 437 202 437Q117 437 58.50 381.50Q0 326 0 234Q0 137 69.50 68.50Q139 0 245 0Q365 0 428 79.50Q491 159 491 280Q491 474 378 579Q286 664 128 670Q99 672 59 670ZM241 111L240 111Q201 111 176 142.50Q151 174 151 225Q151 269 175 299Q199 329 243 329Q302 329 329 287Q336 273 336 248Q337 191 313 151Q289 111 241 111Z'],
  '2027': ['0 0 2130 672', 'M461 661L0 661L0 569L83 494Q199 390 247 330.50Q295 271 296 217Q296 175 269.50 148.50Q243 122 190 122Q123 122 51 175L8 67Q95 0 220 0Q328 0 388 56.50Q448 113 448 204Q448 279 403 345Q358 411 275 484L215 534L215 536L461 536ZM789 672L788 672Q668 672 607 578Q546 484 545 337Q545 188 608 94Q671 0 792 0Q914 0 974 94Q1034 188 1034 333Q1034 488 971.50 580Q909 672 789 672ZM790 557L791 557Q882 557 882 335Q882 115 790 115Q746 115 721.50 171Q697 227 697 335Q696 445 720.50 501Q745 557 790 557ZM1571 661L1110 661L1110 569L1193 494Q1309 390 1357 330.50Q1405 271 1406 217Q1406 175 1379.50 148.50Q1353 122 1300 122Q1233 122 1161 175L1118 67Q1205 0 1330 0Q1438 0 1498 56.50Q1558 113 1558 204Q1558 279 1513 345Q1468 411 1385 484L1325 534L1325 536L1571 536ZM1671 11L2130 11L2130 106L1862 661L1701 661L1969 138L1969 136L1671 136Z'],
};

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (t) => {
  const x = clamp(t);
  return x * x * (3 - 2 * x);
};
const easeOutQuad = (t) => 1 - (1 - clamp(t)) ** 2;
const digitSum = (n) => [...String(n)].reduce((s, d) => s + Number(d), 0);

function parseDemoTimer(raw) {
  if (!raw) return null;
  const parts = String(raw).trim().split(':');
  if (parts.length !== 4 || !parts.every((p) => /^\d{1,4}$/.test(p))) return null;
  return parts.map((p) => p.padStart(2, '0'));
}

function loadImageDecoded(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (img.decode) img.decode().catch(() => {}).finally(() => resolve(true));
      else resolve(true);
    };
    img.onerror = () => resolve(false);
    img.src = src;
  });
}

export function initScene() {
  const scene = document.querySelector('.moment');
  if (!scene) return;

  const preloader = scene.querySelector('.moment-preloader');
  const pctEl = scene.querySelector('.moment-preloader-pct');
  const stageEl = scene.querySelector('.moment-stage');
  const volume = scene.querySelector('.moment-volume');
  const orbCanvas = scene.querySelector('.moment-vortex');
  const alchemyCanvas = scene.querySelector('.moment-alchemy');
  const clock = scene.querySelector('.moment-clock');
  const clockDigits = [...clock.querySelectorAll('b[data-part]')];
  const stopBtn = scene.querySelector('.moment-button');
  const reward = scene.querySelector('.moment-reward');
  const badge = scene.querySelector('.moment-badge-number');
  const wish = scene.querySelector('.moment-wish');
  const instructionsLink = scene.querySelector('.moment-instructions');
  const statusEl = scene.querySelector('.moment-status');

  const compactMedia = matchMedia('(width <= 800px)');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const wideMedia = matchMedia('(min-width: 1750px), (min-width: 801px) and (min-resolution: 1.5dppx) and (pointer: fine)');

  const search = new URLSearchParams(location.search);
  const demoSnapshot = parseDemoTimer(search.get('demo'));

  // Prepare SVG medallion numeral container
  const svgNS = 'http://www.w3.org/2000/svg';
  const badgeSvg = document.createElementNS(svgNS, 'svg');
  const badgePath = document.createElementNS(svgNS, 'path');
  badgeSvg.setAttribute('aria-hidden', 'true');
  badgeSvg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  badgePath.setAttribute('fill', 'currentColor');
  badgeSvg.append(badgePath);

  const orb = new CosmicOrb({ surface: volume, canvas: orbCanvas });
  const atmosphere = new Atmosphere(scene);
  const alchemy = new DigitAlchemy(alchemyCanvas, {
    onPulse: (strength) => orb.triggerPulse(strength),
  });

  // Sync canvas size cleanly with stage element
  function syncAlchemySize() {
    const r = stageEl.getBoundingClientRect();
    if (r.width && r.height) {
      alchemy.resize(r.width, r.height, compactMedia.matches);
    }
  }
  new ResizeObserver(syncAlchemySize).observe(stageEl);
  syncAlchemySize();

  // =========================================================================
  // Real Functional Preloader (Fonts + Decoded Images + Min 3s Starry Sky)
  // Strictly monotonic, silky-smooth progression with zero jumps or snap-backs.
  // =========================================================================
  const preloadState = {
    real: 0,
    maxTarget: 0,
    display: 0,
    completedAt: null,
    done: false,
    startedAt: performance.now(),
    minDuration: reducedMotion.matches ? 0 : 3000,
    holdAtFullMs: reducedMotion.matches ? 0 : 220,
  };

  function runPreloadPipeline() {
    const useWide = wideMedia.matches;
    const tasks = [
      { weight: 18, promise: loadImageDecoded(useWide ? 'assets/sky-wide.webp' : 'assets/sky.webp') },
      { weight: 16, promise: loadImageDecoded(useWide ? 'assets/ground-wide.webp' : 'assets/ground.webp') },
      { weight: 10, promise: loadImageDecoded('assets/globe-mount.webp') },
      { weight: 6, promise: loadImageDecoded('assets/shadow.webp') },
      { weight: 6, promise: loadImageDecoded('assets/glass.svg') },
      { weight: 6, promise: loadImageDecoded('assets/button-stop.svg') },
      { weight: 4, promise: loadImageDecoded('assets/logo-tnt.webp') },
      { weight: 4, promise: loadImageDecoded('assets/logo-teva.webp') },
      { weight: 10, promise: loadImageDecoded('assets/plaque-crest.webp') },
      { weight: 8, promise: loadImageDecoded('assets/pack.webp') },
      { weight: 4, promise: loadImageDecoded('assets/orb-fallback.webp') },
      {
        weight: 8,
        promise: Promise.all([
          document.fonts.load('700 48px "Moment Myriad"', '0123456789ПустьНовыйгод'),
          document.fonts.load('italic 600 18px "Moment Myriad"', 'Число'),
          document.fonts.load('400 14px "Moment Inter"', 'Инструкция'),
          document.fonts.load('300 32px "Moment Akrobat"', 'ИМЕЮТСЯ'),
          document.fonts.ready,
        ]).catch(() => {}),
      },
    ];

    const totalWeight = tasks.reduce((sum, t) => sum + t.weight, 0);
    let loadedWeight = 0;

    Promise.all(
      tasks.map((task) =>
        task.promise.finally(() => {
          loadedWeight += task.weight;
          preloadState.real = Math.min(1, loadedWeight / totalWeight);
        })
      )
    ).finally(() => {
      if (useWide) scene.classList.add('is-wide-art');
      alchemy.invalidateFonts();
      preloadState.real = 1;
    });
  }

  function stepPreloader(dt, now) {
    if (preloadState.done) return;

    const safeDt = Math.min(0.05, Math.max(0.008, dt || 0.016));
    const elapsedMs = Math.max(0, now - preloadState.startedAt);
    const rawT = preloadState.minDuration > 0 ? clamp(elapsedMs / preloadState.minDuration) : 1;

    // Silky monotonic curve: gentle start, steady luminous glide, smooth cushion toward 100%
    const timeCurve = 0.45 * rawT + 0.55 * smoothstep(rawT);
    // While assets are still loading (e.g. slow connection > 3s), gently hold below 95%
    const realCeiling = preloadState.real < 1 ? 0.08 + preloadState.real * 0.87 : 1;
    const desired = Math.min(timeCurve, realCeiling);
    preloadState.maxTarget = Math.max(preloadState.maxTarget, desired);

    if (preloadState.real >= 1 && rawT >= 1) {
      // Smoothly finish the remaining ~1-3% without any abrupt speed jump
      const step = Math.max(0.08, (1 - preloadState.display) * 5.0) * safeDt;
      preloadState.display = Math.min(1, preloadState.display + step);
    } else {
      const follow = 1 - Math.exp(-5.0 * safeDt);
      preloadState.display = Math.max(
        preloadState.display,
        preloadState.display + (preloadState.maxTarget - preloadState.display) * follow
      );
    }

    const pct = Math.min(100, Math.round(preloadState.display * 100));
    preloader.style.setProperty('--load-progress', preloadState.display.toFixed(4));
    preloader.setAttribute('aria-valuenow', String(pct));
    if (pctEl.textContent !== `${pct}%`) pctEl.textContent = `${pct}%`;

    if (preloadState.display >= 1) {
      if (preloadState.completedAt === null) {
        preloadState.completedAt = now;
      }
      if (now - preloadState.completedAt >= preloadState.holdAtFullMs) {
        preloadState.done = true;
        scene.dataset.loading = 'ready';
        stopBtn.disabled = false;
        updateClock();
        orb.resize();
        syncAlchemySize();
      }
    }
  }

  // Live countdown to 2027-01-01 00:00 Moscow time
  const NEW_YEAR = Date.parse('2027-01-01T00:00:00+03:00');
  let clockTimer = 0;

  function updateClock() {
    clearTimeout(clockTimer);
    if (document.hidden || scene.dataset.state !== 'countdown') return;
    if (demoSnapshot) {
      clockDigits.forEach((el, i) => {
        if (el.textContent !== demoSnapshot[i]) el.textContent = demoSnapshot[i];
      });
      return;
    }
    const left = Math.max(0, NEW_YEAR - Date.now());
    const sec = Math.ceil(left / 1000);
    const vals = [
      Math.floor(sec / 86400),
      Math.floor(sec / 3600) % 24,
      Math.floor(sec / 60) % 60,
      sec % 60,
    ];
    clockDigits.forEach((el, i) => {
      const str = String(vals[i]).padStart(2, '0');
      if (el.textContent !== str) el.textContent = str;
    });
    if (left > 0) clockTimer = setTimeout(updateClock, (left % 1000 || 1000) + 1);
  }

  // Soft luminous mist reveal across centered prediction lines
  function setWishCopy(text) {
    const tokens = text.split(/(\s+)/);
    let idx = 0;
    wish.replaceChildren(
      ...tokens.map((tok) => {
        if (/^\s+$/.test(tok)) return document.createTextNode(tok);
        const span = document.createElement('span');
        span.className = 'moment-wish-word';
        span.textContent = tok;
        span.style.setProperty('--word-delay', `${160 + idx * 52}ms`);
        idx++;
        return span;
      })
    );
  }

  function getStageMetrics() {
    const st = stageEl.getBoundingClientRect();
    const cs = getComputedStyle(scene);
    const u = parseFloat(cs.getPropertyValue('--u')) || st.height / 900;
    const isMobile = compactMedia.matches;
    const cx = st.width * 0.5;
    const lineY = isMobile ? 371.5 * u : st.height * 0.508;
    const heroY = isMobile ? 336 * u : st.height * 0.508;
    const calcFont = isMobile ? 53 * u : 94 * u;
    const heroFont = isMobile ? 164 * u : 210 * u;
    return { st, u, isMobile, cx, lineY, heroY, calcFont, heroFont };
  }

  function alignOrbFocusToY(stageY) {
    const st = stageEl.getBoundingClientRect();
    const vol = volume.getBoundingClientRect();
    if (!vol.width || !vol.height) return;
    const targetClientX = st.left + st.width * 0.5;
    const targetClientY = st.top + stageY;
    const nx = ((targetClientX - vol.left) / vol.width) * 2 - 1;
    const ny = 1 - ((targetClientY - vol.top) / vol.height) * 2;
    orb.setFocus(nx, ny);
  }

  function measureBadgeTarget() {
    const st = stageEl.getBoundingClientRect();
    const r = badgePath.getBoundingClientRect();
    if (!r.width || !r.height) {
      const box = badge.getBoundingClientRect();
      return {
        x: box.left + box.width * 0.5 - st.left,
        y: box.top + box.height * 0.5 - st.top,
        height: box.height * 0.72,
        radius: Math.max(box.width, box.height) * 0.78,
      };
    }
    const box = badge.getBoundingClientRect();
    return {
      x: r.left + r.width * 0.5 - st.left,
      y: r.top + r.height * 0.5 - st.top,
      height: r.height,
      radius: Math.max(box.width, box.height) * 0.76,
    };
  }

  let seq = null;

  function setStage(name) {
    scene.dataset.state = name;
  }

  function prepareResultCard(snapshot, pairs, steps, value) {
    const shown = String(value || 2027);
    const [viewBox, d] = BADGE_FIGURES[shown];
    badgeSvg.setAttribute('viewBox', viewBox);
    badgePath.setAttribute('d', d);
    badge.replaceChildren(badgeSvg);
    badge.setAttribute('aria-label', value ? `Твоё число года — ${shown}` : '2027 год');
    setWishCopy(PREDICTIONS[value]);
    reward.toggleAttribute('data-new-year', !value);
    delete reward.dataset.stage;
    reward.inert = true;
    return shown;
  }

  function finishImmediately(snapshot, pairs, steps, value, keyboard) {
    seq = null;
    alchemy.clear();
    setStage('reward');
    orb.setSuspended(true);
    orb.setPhase({
      spin: 0,
      collapse: 0,
      focusMix: 0,
      shade: 0,
      flash: 0,
      wave: 0,
      waveGlow: 0,
      open: 0,
    });
    reward.dataset.stage = 'complete';
    reward.inert = false;
    const shown = String(value || 2027);
    statusEl.textContent = value
      ? `${snapshot.join(':')}. ${pairs.join(' + ')} = ${steps.join(' → ')}. Твоё число года — ${shown}. ${PREDICTIONS[value]}`
      : PREDICTIONS[0];
    if (keyboard && instructionsLink) instructionsLink.focus({ preventScroll: true });
  }

  function buildSequence(snapshot, keyboard) {
    const pairs = snapshot.map(digitSum);
    const steps = [pairs.reduce((a, b) => a + b, 0)];
    while (steps.at(-1) > 9) steps.push(digitSum(steps.at(-1)));
    const value = steps.at(-1);
    const shown = prepareResultCard(snapshot, pairs, steps, value);

    if (reducedMotion.matches) {
      finishImmediately(snapshot, pairs, steps, value, keyboard);
      return;
    }

    syncAlchemySize();
    const metrics = getStageMetrics();
    const startRects = clockDigits.map((el) => {
      const r = el.getBoundingClientRect();
      return {
        x: r.left + r.width * 0.5 - metrics.st.left,
        y: r.top + r.height * 0.5 - metrics.st.top,
      };
    });
    const startFontSize = parseFloat(getComputedStyle(clockDigits[0]).fontSize) || 32;

    statusEl.textContent = `Отсчёт остановлен: ${snapshot.join(':')}.`;

    const segments = [];
    let cursor = 0;
    const addSeg = (name, duration, handlers) => {
      const seg = { name, start: cursor, end: cursor + duration, duration, entered: false, ...handlers };
      segments.push(seg);
      cursor += duration;
      return seg;
    };

    let currentRow = null;
    let heroToken = null;
    let flashTriggeredAt = null;
    let focusY = metrics.lineY;

    // 1. Calm Camera Zoom (980ms)
    addSeg('zoom', 980, {
      enter() {
        setStage('zoom');
        clock.setAttribute('aria-hidden', 'true');
        orb.setSuspended(false);
        alchemy.startZoom({
          snapshot,
          startRects,
          startFontSize,
          targetCx: metrics.cx,
          targetCy: metrics.lineY,
          targetFontSize: metrics.calcFont,
        });
      },
      update(p) {
        alchemy.setZoomProgress(p);
        alignOrbFocusToY(metrics.lineY);
        orb.setPhase({
          spin: 0.85 * Math.sin(p * Math.PI * 0.85),
          collapse: smoothstep(p),
          focusMix: smoothstep(p),
          shade: smoothstep((p - 0.35) / 0.65),
          flash: 0,
          wave: 0,
          waveGlow: 0,
          open: 0,
        });
      },
    });

    if (value > 0) {
      // 2. Pair Expansion (480ms)
      addSeg('expand', 480, {
        enter() {
          setStage('calc');
          alignOrbFocusToY(metrics.lineY);
          currentRow = alchemy.startExpand({
            snapshot,
            cx: metrics.cx,
            cy: metrics.lineY,
            fontSize: metrics.calcFont,
            staggerFrac: 0.14,
          });
        },
        update(p) {
          alchemy.setExpandProgress(p);
        },
      });

      addSeg('hold-opened', 240, {
        enter() {
          alchemy.startHold({ tokens: currentRow.tokens, pluses: currentRow.pluses, showPlusesFrom: 0, showPlusesTo: 0.01 });
        },
        update(p) {
          alchemy.setHoldProgress(p);
        },
      });

      // 3. Merge Pairs -> Subtotals (1180ms)
      let subtotalsRow = null;
      addSeg('merge-pairs', 1180, {
        enter() {
          const pairStrings = pairs.map(String);
          subtotalsRow = alchemy.layoutRow(pairStrings, metrics.cx, metrics.lineY, metrics.calcFont, {
            gapEm: 0.48,
          });
          const routes = pairs.map((_, gIdx) => ({
            sources: currentRow.tokens.filter((t) => t.groupIndex === gIdx),
            target: subtotalsRow.tokens[gIdx],
            pluses: currentRow.pluses.filter((pl) => pl.groupIndex === gIdx),
            delayFrac: gIdx * 0.055,
          }));
          alchemy.startMerge({ routes, isClimax: false, seed: 2027 });
        },
        update(p) {
          alchemy.setMergeProgress(p);
        },
      });

      // 4. Read Subtotals + Bloom Golden '+' signs (620ms)
      addSeg('hold-subtotals', 620, {
        enter() {
          alchemy.startHold({
            tokens: subtotalsRow.tokens,
            pluses: subtotalsRow.pluses,
            showPlusesFrom: 0.28,
            showPlusesTo: 0.78,
          });
        },
        update(p) {
          alchemy.setHoldProgress(p);
        },
      });

      if (steps.length === 1) {
        // Direct single-digit result -> Climax Merge (1380ms)
        const directSeg = addSeg('merge-hero', 1380, {
          enter() {
            focusY = metrics.heroY;
            alignOrbFocusToY(metrics.heroY);
            const heroRow = alchemy.layoutRow([shown], metrics.cx, metrics.heroY, metrics.heroFont, {
              maxWidthRatio: 0.72,
            });
            heroToken = heroRow.tokens[0];
            alchemy.startMerge({
              routes: [
                {
                  sources: subtotalsRow.tokens,
                  target: heroToken,
                  pluses: subtotalsRow.pluses,
                  delayFrac: 0,
                },
              ],
              isClimax: true,
              seed: 4054,
            });
          },
          update(p) {
            alchemy.setMergeProgress(p);
          },
        });
        flashTriggeredAt = directSeg.start + directSeg.duration * 0.56;
      } else {
        // 5. Merge Subtotals -> Total (1220ms)
        let totalRow = null;
        addSeg('merge-total', 1220, {
          enter() {
            totalRow = alchemy.layoutRow([String(steps[0])], metrics.cx, metrics.lineY, metrics.calcFont * 1.12);
            alchemy.startMerge({
              routes: [
                {
                  sources: subtotalsRow.tokens,
                  target: totalRow.tokens[0],
                  pluses: subtotalsRow.pluses,
                  delayFrac: 0,
                },
              ],
              isClimax: false,
              seed: 3041,
            });
          },
          update(p) {
            alchemy.setMergeProgress(p);
          },
        });

        // 6. Reduction step(s): e.g. 27 -> 2 + 7 -> Ceremonial BIG 9
        for (let i = 0; i < steps.length - 1; i++) {
          const prevStr = String(steps[i]);
          const nextStr = String(steps[i + 1]);
          const isFinal = i === steps.length - 2;
          let openedStep = null;

          addSeg(`hold-step-${i}`, 520, {
            enter() {
              alchemy.startHold({ tokens: totalRow.tokens });
            },
            update(p) {
              alchemy.setHoldProgress(p);
            },
          });

          addSeg(`open-step-${i}`, 420, {
            enter() {
              openedStep = alchemy.startExpand({
                snapshot: [prevStr],
                cx: metrics.cx,
                cy: metrics.lineY,
                fontSize: metrics.calcFont * 1.12,
                staggerFrac: 0,
              });
            },
            update(p) {
              alchemy.setExpandProgress(p);
            },
          });

          // Final reduction is deliberately grand & serene (1380ms)
          const mergeSeg = addSeg(`merge-step-${i}`, isFinal ? 1380 : 1080, {
            enter() {
              const targetY = isFinal ? metrics.heroY : metrics.lineY;
              focusY = targetY;
              alignOrbFocusToY(targetY);
              const targetFs = isFinal ? metrics.heroFont : metrics.calcFont * 1.12;
              const nextRow = alchemy.layoutRow([nextStr], metrics.cx, targetY, targetFs, {
                maxWidthRatio: 0.72,
              });
              if (isFinal) heroToken = nextRow.tokens[0];
              totalRow = nextRow;
              alchemy.startMerge({
                routes: [
                  {
                    sources: openedStep.tokens,
                    target: nextRow.tokens[0],
                    pluses: openedStep.pluses,
                    delayFrac: 0,
                  },
                ],
                isClimax: isFinal,
                seed: 5100 + i * 333,
              });
            },
            update(p) {
              alchemy.setMergeProgress(p);
            },
          });
          if (isFinal) {
            flashTriggeredAt = mergeSeg.start + mergeSeg.duration * 0.56;
          }
        }
      }
    } else {
      // Special New Year 00:00:00:00 -> 2027 vortex (1420ms)
      const nySeg = addSeg('merge-newyear', 1420, {
        enter() {
          setStage('calc');
          focusY = metrics.heroY;
          alignOrbFocusToY(metrics.heroY);
          const zeroRow = alchemy.layoutRow(snapshot, metrics.cx, metrics.lineY, metrics.calcFont, {
            gapEm: 0.46,
          });
          const heroRow = alchemy.layoutRow(['2027'], metrics.cx, metrics.heroY, metrics.heroFont * 0.58, {
            maxWidthRatio: 0.78,
          });
          heroToken = heroRow.tokens[0];
          alchemy.startMerge({
            routes: [{ sources: zeroRow.tokens, target: heroToken, pluses: [], delayFrac: 0 }],
            isClimax: true,
            seed: 2027,
          });
        },
        update(p) {
          alchemy.setMergeProgress(p);
        },
      });
      flashTriggeredAt = nySeg.start + nySeg.duration * 0.56;
    }

    // 7. Unhurried Hero Hold (1250ms): let the visitor savor their personal number
    addSeg('hero-hold', 1250, {
      enter() {
        setStage('hero');
        alchemy.startHold({ tokens: [heroToken], isHero: true });
      },
      update(p) {
        alchemy.setHoldProgress(p);
      },
    });

    // 8. Calm Orb Descent (640ms lead while numeral rests proudly at center)
    addSeg('exit-lead', 640, {
      enter() {
        setStage('exit');
      },
      update() {},
    });

    // 9. Plaque & Product Frame Materialize First (480ms) so the empty glowing gold medallion awaits the digit
    addSeg('frame-arrive', 480, {
      enter() {
        reward.dataset.stage = 'frame';
      },
      update() {},
    });

    // 10. Velvety, unhurried curved flight into the gold medallion (1360ms)
    addSeg('dock', 1360, {
      enter() {
        setStage('dock');
        const target = measureBadgeTarget();
        alchemy.startDock({
          heroToken,
          targetX: target.x,
          targetY: target.y,
          targetHeight: target.height,
        });
      },
      update(p, dt) {
        const target = measureBadgeTarget();
        alchemy.updateDockTarget(target.x, target.y, target.height);
        alchemy.setDockProgress(p, dt);
      },
    });

    // 11. Exact Arrival Handoff -> Crisp SVG numeral + Medallion Shimmer + Soft Prediction Bloom + Instructions Link
    addSeg('complete', 40, {
      enter() {
        setStage('reward');
        orb.setSuspended(true);
        const target = measureBadgeTarget();
        alchemy.triggerMedallionShimmer(target.x, target.y, target.radius);
        reward.dataset.stage = 'complete';
        reward.inert = false;
        statusEl.textContent = value
          ? `${snapshot.join(':')}. ${pairs.join(' + ')} = ${steps.join(' → ')}. Твоё число года — ${shown}. ${PREDICTIONS[value]}`
          : PREDICTIONS[0];
        if (keyboard && instructionsLink) instructionsLink.focus({ preventScroll: true });
      },
      update() {},
    });

    seq = {
      elapsed: 0,
      segments,
      flashAt: flashTriggeredAt,
      focusY,
      snapshot,
      pairs,
      steps,
      value,
      keyboard,
    };
  }

  function stepSequence(dt) {
    if (!seq) return;
    seq.elapsed += dt * 1000;
    const t = seq.elapsed;

    // Wider, calmer climax flash & cosmic shockwave (1250ms) pinned dead-center behind the numeral
    if (seq.flashAt !== null && t >= seq.flashAt) {
      const fp = clamp((t - seq.flashAt) / 1250);
      const flashRise = smoothstep(fp / 0.16);
      const flashFall = 1 - smoothstep((fp - 0.16) / 0.76);
      const waveP = easeOutQuad(clamp((fp - 0.06) / 0.94));
      const release = smoothstep((fp - 0.14) / 0.80);
      alignOrbFocusToY(seq.focusY);
      orb.setPhase({
        spin: lerp(0.8, 0.2, release),
        collapse: lerp(1.0, 0.06, release),
        focusMix: 1.0,
        shade: 1 - smoothstep(fp / 0.24),
        flash: flashRise * flashFall * 1.12,
        wave: waveP,
        waveGlow: smoothstep((fp - 0.06) / 0.14) * (1 - smoothstep((fp - 0.84) / 0.16)),
        open: lerp(0, 0.56, release),
      });
    }

    let activeSeg = null;
    for (const seg of seq.segments) {
      if (t >= seg.start && !seg.entered) {
        seg.entered = true;
        seg.enter();
      }
      if (t >= seg.start && t < seg.end) {
        activeSeg = seg;
        const p = clamp((t - seg.start) / Math.max(1, seg.duration));
        seg.update(p, dt);
        break;
      }
    }

    if (!activeSeg && t >= seq.segments.at(-1).end) {
      seq = null;
    }
  }

  stopBtn.addEventListener('click', () => {
    if (!preloadState.done || stopBtn.disabled || scene.dataset.state !== 'countdown') return;
    const snapshot = clockDigits.map((el) => el.textContent.trim());
    const keyboard = stopBtn.matches(':focus-visible');
    clearTimeout(clockTimer);
    stopBtn.disabled = true;
    buildSequence(snapshot, keyboard);
  });

  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches && seq) {
      finishImmediately(seq.snapshot, seq.pairs, seq.steps, seq.value, seq.keyboard);
    }
  });

  // Single master visible-time RAF loop
  let rafId = 0;
  let lastTs = 0;

  function tick(ts) {
    if (document.hidden) {
      rafId = 0;
      lastTs = 0;
      return;
    }
    const dt = lastTs ? Math.min(0.05, Math.max(0, (ts - lastTs) / 1000)) : 0;
    lastTs = ts;

    stepPreloader(dt, ts);
    stepSequence(dt);
    atmosphere.renderFrame(dt, scene.dataset.state, reducedMotion.matches, !preloadState.done);
    if (preloadState.done) {
      orb.renderFrame(dt, reducedMotion.matches);
      alchemy.render(dt);
    }

    rafId = requestAnimationFrame(tick);
  }

  function syncVisibility() {
    atmosphere.setPaused(document.hidden);
    if (document.hidden) {
      cancelAnimationFrame(rafId);
      rafId = 0;
      lastTs = 0;
      clearTimeout(clockTimer);
    } else {
      updateClock();
      if (!rafId) rafId = requestAnimationFrame(tick);
    }
  }

  document.addEventListener('visibilitychange', syncVisibility);
  updateClock();
  runPreloadPipeline();
  rafId = requestAnimationFrame(tick);
}

initScene();
