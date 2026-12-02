const predictions = [
  'С Новым 2027 годом!',
  'Начало, смелость, самостоятельность — сделай первый шаг к тому, что важно',
  'Чуткость, доверие, согласие — найди время для тех, кто рядом',
  'Воображение, радость, творчество — дай своей идее прозвучать',
  'Порядок, опора, терпение — береги то, на чём держится твой мир',
  'Свобода, движение, любопытство — позволь знакомой дороге удивить тебя',
  'Забота, тепло, близость — собери за одним столом дорогих тебе людей',
  'Тишина, поиск, интуиция — прислушайся к тому, о чём давно думаешь',
  'Сила, выдержка, решимость — доведи важное для тебя дело до конца',
  'Число мудрости, сострадания и альтруизма. Появится больше хороших людей и встреч.'
];

// Myriad Pro Bold outlines with each glyph trimmed to its ink bounds.
const badgeFigures = {
  "1": ["0 0 298 650", "M151 650L151 135L149 135L25 194L0 80L173 0L298 0L298 650Z"],
  "2": ["0 0 461 661", "M461 661L0 661L0 569L83 494Q199 390 247 330.50Q295 271 296 217Q296 175 269.50 148.50Q243 122 190 122Q123 122 51 175L8 67Q95 0 220 0Q328 0 388 56.50Q448 113 448 204Q448 279 403 345Q358 411 275 484L215 534L215 536L461 536Z"],
  "3": ["0 0 459 672", "M0 627L31 512Q103 552 182 552Q239 552 270 528Q301 504 301 466Q301 420 263 396Q225 372 171 372L109 372L109 263L168 263Q213 263 248 244.50Q283 226 283 188Q283 157 258.50 138.50Q234 120 187 120Q115 120 52 159L21 49Q53 29 107.50 14.50Q162 0 222 0Q322 0 379.50 46Q437 92 437 162Q437 273 318 313L318 315Q379 326 419 369Q459 412 459 474Q459 561 387 616.50Q315 672 193 672Q74 672 0 627Z"],
  "4": ["0 0 509 650", "M432 650L288 650L288 495L0 495L0 396L245 0L432 0L432 381L509 381L509 495L432 495ZM141 381L288 381L288 237Q288 200 292 116L289 116Q235 223 228 237L142 379Z"],
  "5": ["0 0 460 661", "M434 0L434 125L182 125L168 225Q196 223 210 223Q317 223 381 270Q460 323 460 433Q460 528 384 594.50Q308 661 181 661Q70 661 0 624L28 510Q92 542 174 542Q227 542 265.50 516.50Q304 491 304 443Q304 335 121 335Q73 335 34 341L76 0Z"],
  "6": ["0 0 498 670.8", "M427 0.80L427 117.80Q406 116.80 368 119.80Q274 126.80 222 169.30Q170 211.80 156 274.80L159 274.80Q210 223.80 297 223.80Q382 223.80 440 280.80Q498 337.80 498 435.80Q498 533.80 430 602.30Q362 670.80 259 670.80Q134 670.80 67 590.30Q0 509.80 0 386.80Q0 204.80 116 96.80Q211 9.80 366 1.80Q396 -1.20 427 0.80ZM256 558.80L257 558.80Q296 558.80 320 526.30Q344 493.80 344 443.80Q344 395.80 319 363.80Q294 331.80 247 331.80Q217 331.80 193 347.80Q169 363.80 158 388.80Q151 401.80 151 427.80Q153 483.80 180 521.30Q207 558.80 256 558.80Z"],
  "7": ["0 0 459 650", "M0 0L459 0L459 95L191 650L30 650L298 127L298 125L0 125Z"],
  "8": ["0 0 491 672", "M250 0L251 0Q357 0 411.50 50Q466 100 466 167Q466 263 371 310L371 313Q423 333 457 374Q491 415 491 474Q491 563 422.50 617.50Q354 672 241 672Q125 672 62.50 618Q0 564 0 491Q0 379 116 328L116 326Q22 277 22 183Q22 102 87 51Q152 0 250 0ZM246 567L247 567Q286 567 311 544Q336 521 336 486Q336 407 234 379Q197 389 176 415Q155 441 155 476Q154 513 179.50 540Q205 567 246 567ZM245 103L244 103Q207 103 186.50 124.50Q166 146 166 178Q166 238 257 266Q284 258 303.50 235.50Q323 213 323 184Q323 150 303.50 126.50Q284 103 245 103Z"],
  "9": ["0 0 491 671", "M59 670L59 551Q79 554 125 551Q200 548 254 511Q318 469 336 391L334 390Q287 437 202 437Q117 437 58.50 381.50Q0 326 0 234Q0 137 69.50 68.50Q139 0 245 0Q365 0 428 79.50Q491 159 491 280Q491 474 378 579Q286 664 128 670Q99 672 59 670ZM241 111L240 111Q201 111 176 142.50Q151 174 151 225Q151 269 175 299Q199 329 243 329Q302 329 329 287Q336 273 336 248Q337 191 313 151Q289 111 241 111Z"],
  "2027": ["0 0 2130 672", "M461 661L0 661L0 569L83 494Q199 390 247 330.50Q295 271 296 217Q296 175 269.50 148.50Q243 122 190 122Q123 122 51 175L8 67Q95 0 220 0Q328 0 388 56.50Q448 113 448 204Q448 279 403 345Q358 411 275 484L215 534L215 536L461 536ZM789 672L788 672Q668 672 607 578Q546 484 545 337Q545 188 608 94Q671 0 792 0Q914 0 974 94Q1034 188 1034 333Q1034 488 971.50 580Q909 672 789 672ZM790 557L791 557Q882 557 882 335Q882 115 790 115Q746 115 721.50 171Q697 227 697 335Q696 445 720.50 501Q745 557 790 557ZM1571 661L1110 661L1110 569L1193 494Q1309 390 1357 330.50Q1405 271 1406 217Q1406 175 1379.50 148.50Q1353 122 1300 122Q1233 122 1161 175L1118 67Q1205 0 1330 0Q1438 0 1498 56.50Q1558 113 1558 204Q1558 279 1513 345Q1468 411 1385 484L1325 534L1325 536L1571 536ZM1671 11L2130 11L2130 106L1862 661L1701 661L1969 138L1969 136L1671 136Z"]
};

function digitSum(value) {
  return [...String(value)].reduce((sum, digit) => sum + Number(digit), 0);
}

// Use the measured side bearings of the actual face. A narrow 1 and a wide
// 8 then leave the same visible whitespace on either side of an operator.
const figureMeasure = document.createElement('canvas').getContext('2d');
const figureMetrics = new Map();
function fitFigure(element) {
  if (!figureMeasure) return;
  const digit = element.textContent;
  let m = figureMetrics.get(digit);
  if (!m) {
    figureMeasure.font = '700 1000px "Moment Myriad", "Moment Inter", Arial, sans-serif';
    m = figureMeasure.measureText(digit);
    figureMetrics.set(digit, m);
  }
  element.style.setProperty('--ink-left', m.actualBoundingBoxLeft / 1000 + 'em');
  element.style.setProperty('--ink-right', (m.actualBoundingBoxRight - m.width) / 1000 + 'em');
  const mid = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent -
    m.fontBoundingBoxAscent + m.fontBoundingBoxDescent) / 2000;
  if (Number.isFinite(mid)) element.style.setProperty('--ink-mid', mid + 'em');
}

function setNumeral(element, value) {
  element.replaceChildren(...Array.from(String(value), digit => {
    const figure = document.createElement('em');
    figure.className = 'moment-char';
    figure.textContent = digit;
    fitFigure(figure);
    return figure;
  }));
  return element;
}

function glyph(value) {
  const element = document.createElement('b');
  element.className = 'moment-operand';
  return setNumeral(element, value);
}

function plusSign() {
  const plus = document.createElement('i');
  plus.textContent = '+';
  return plus;
}

function withOperators(terms) {
  return terms.flatMap((term, index) => index ? [plusSign(), term] : [term]);
}

function expression(value) {
  const group = document.createElement('span');
  group.append(...withOperators(Array.from(String(value), glyph)));
  return group;
}

// Keep each digit on the same line as the number it is opening out of.
// Range preserves the source's kerning even when the pair contains two equal digits.
function openExpression(source, group, duration = 270) {
  const walker = document.createTreeWalker(source, NodeFilter.SHOW_TEXT);
  const characters = [];
  while (walker.nextNode()) {
    const text = walker.currentNode;
    for (let i = 0; i < text.length; i++) characters.push({ text, i });
  }
  const digits = [...group.querySelectorAll('b')];
  if (characters.length !== digits.length) return;
  const range = document.createRange();
  const moves = digits.map((digit, index) => {
    const { text, i } = characters[index];
    range.setStart(text, i);
    range.setEnd(text, i + 1);
    const from = range.getBoundingClientRect();
    const to = digit.getBoundingClientRect();
    const metrics = figureMetrics.get(text.data[i]);
    const size = parseFloat(getComputedStyle(text.parentElement).fontSize);
    const center = metrics ? (metrics.actualBoundingBoxRight - metrics.actualBoundingBoxLeft) * size / 2000 : from.width / 2;
    return from.left + center - to.left - to.width / 2;
  });
  const timing = {duration, easing:'cubic-bezier(.36,0,.32,1)'};
  digits.forEach((digit, index) => {
    digit.animate([{transform:'translateX(' + moves[index] + 'px)'}, {transform:'none'}], timing);
  });
  for (const plus of group.querySelectorAll('i')) {
    plus.animate([{opacity:0}, {opacity:0, offset:.16}, {opacity:1}], timing);
  }
}

function addSkyLights(nebula) {
  const field = document.createElement('span');
  field.className = 'moment-sky-knots';
  // Coordinates from the 1585 × 992 Figma sky, shared by every image resolution.
  const plateWidth = 1585, plateHeight = 992;
  for (const [x, y] of [[1395,656], [1046,237], [1334,353], [1175,459], [820,407]]) {
    const cloud = document.createElement('i');
    cloud.style.left = (100 * x / plateWidth) + '%';
    cloud.style.top = (100 * y / plateHeight) + '%';
    field.append(cloud);
  }
  const starsByTint = [
    ['128 194 255', [
      [1369,550,46], [574,484,42], [1038,418,42], [1425,215,41], [1296,244,40],
      [1378,474,39], [875,264,38], [1163,580,36], [910,357,36],
    ]],
    ['189 164 255', [
      [352,190,55], [46,419,52], [183,465,51], [133,775,51], [225,543,51],
      [327,311,50], [1487,477,50], [574,209,48], [452,182,47], [211,225,43],
      [651,196,42], [409,392,41], [844,196,40], [764,582,40], [1438,853,40],
      [1030,556,38], [364,538,38], [747,448,36],
    ]],
    ['246 161 236', [
      [146,266,57], [375,653,56], [86,487,52], [315,422,50], [492,334,49],
      [441,772,49], [46,219,49], [327,844,48], [404,293,45], [995,327,45],
      [814,515,45], [419,473,43], [961,736,43], [305,614,42], [1180,871,39],
      [1512,881,35],
    ]],
  ];
  for (const [tint, stars] of starsByTint) {
    for (const [x, y, diameter] of stars) {
      const star = document.createElement('span');
      star.className = diameter >= 45 ? 'moment-sky-star has-rays' : 'moment-sky-star';
      star.style.left = (100 * x / plateWidth) + '%';
      star.style.top = (100 * y / plateHeight) + '%';
      star.style.width = (100 * diameter / plateWidth) + '%';
      const period = 2.6 + (x % 41) * .058;
      star.style.setProperty('--starlight', tint);
      star.style.setProperty('--period', period.toFixed(2) + 's');
      star.style.setProperty('--phase', (-period * ((x + y) % 97) / 97).toFixed(2) + 's');
      star.style.setProperty('--angle', ((y % 32) - 16) + 'deg');
      field.append(star);
    }
  }
  nebula.append(field);
}

export function createMomentReveal(scene, resetCountdown, onOrbCue = () => {}) {
  const get = selector => scene.querySelector(selector);
  const clock = get('.moment-clock');
  const clockPairs = [...clock.querySelectorAll('b')];
  const proof = get('.moment-proof');
  const addends = get('.moment-addends');
  const subtotals = get('.moment-subtotals');
  const total = get('.moment-total');
  const reduction = get('.moment-reduction');
  const result = get('.moment-result');
  const hero = get('.moment-number');
  const card = get('.moment-reward');
  const badge = get('.moment-badge-number');
  const svgNS = 'http://www.w3.org/2000/svg';
  const badgeDrawing = document.createElementNS(svgNS, 'svg');
  const outline = document.createElementNS(svgNS, 'path');
  badgeDrawing.setAttribute('aria-hidden', 'true');
  badgeDrawing.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  outline.setAttribute('fill', 'currentColor');
  badgeDrawing.append(outline);
  const wish = get('.moment-wish');
  const again = get('.moment-again');
  const status = get('.moment-status');
  const magic = createNumberMagic(get('.moment-number-magic'), () => elapsed);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const hues = ['#9de2ff', '#beaaff', '#f3b4ea', '#ffd69e'];
  const lit = (element, on = true) => element.classList.toggle('is-lit', on);
  const stage = name => { scene.dataset.state = name; };
  let frame = 0, last = null, elapsed = 0, finish = null;
  let cues = [];
  let numberFlight = null, flightStart = 0;
  let outgoingCard = null, returningGlobe = null;

  addSkyLights(get('.moment-nebula'));

  const inkMeasure = document.createElement('canvas').getContext('2d');
  function alignInk(element) {
    if (!inkMeasure || !element.textContent) return;
    inkMeasure.font = '700 1000px "Moment Myriad", Arial, sans-serif';
    const ink = inkMeasure.measureText(element.textContent);
    const shift = (ink.width + ink.actualBoundingBoxLeft - ink.actualBoundingBoxRight) / 2000;
    element.style.setProperty('--ink-x', shift + 'em');
  }
  // The font engine rounds the baseline at each optical size. Align the
  // crossbars to the ink after this rounding, including mobile orientation changes.
  function alignOperators() {
    const figure = addends.querySelector('.moment-char');
    const plus = addends.querySelector('i');
    if (!inkMeasure || !figure || !plus) return;
    const style = getComputedStyle(figure);
    inkMeasure.font = style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily;
    const m = inkMeasure.measureText(figure.textContent);
    const range = document.createRange();
    range.selectNodeContents(figure);
    const text = range.getBoundingClientRect();
    const centerY = text.top + (text.height + m.fontBoundingBoxAscent - m.fontBoundingBoxDescent
      - m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) / 2;
    const slot = plus.getBoundingClientRect();
    if (Number.isFinite(centerY)) proof.style.setProperty('--plus-mid', (centerY - slot.top - slot.height / 2) + 'px');
  }
  // Match the visible ink of the large numeral to the printed SVG inside the
  // ring. The target differs for every glyph, for 2027, and in portrait.
  function dockNumber(start) {
    numberFlight?.cancel();
    numberFlight = null;
    if (!inkMeasure) return;
    const style = getComputedStyle(hero);
    inkMeasure.font = style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily;
    const m = inkMeasure.measureText(hero.textContent);
    const range = document.createRange();
    range.selectNodeContents(hero);
    const text = range.getBoundingClientRect();
    const box = hero.getBoundingClientRect(), target = outline.getBoundingClientRect();
    const width = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
    const height = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
    if (!width || !height || !target.width || !target.height) return;
    const x = text.left - m.actualBoundingBoxLeft + width / 2;
    const y = text.top + (text.height + m.fontBoundingBoxAscent - m.fontBoundingBoxDescent
      - m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) / 2;
    const dx = target.left + target.width / 2 - x, dy = target.top + target.height / 2 - y;
    hero.style.transformOrigin = (x - box.left) + 'px ' + (y - box.top) + 'px';
    const opticalOffset = parseFloat(style.translate) || 0;
    // The ink narrows just ahead of its movement across the page. Each property
    // has its own eased path, both start and finish at rest on the same timeline.
    numberFlight = hero.animate([
      {offset:0, translate:opticalOffset + 'px 0px', easing:'cubic-bezier(.44,0,.47,1)'},
      {offset:0, transform:'scale(1)', easing:'cubic-bezier(.27,0,.28,1)'},
      {offset:1, translate:(opticalOffset + dx) + 'px ' + dy + 'px'},
      {offset:1, transform:'scale(' + target.width / width + ',' + target.height / height + ')'}
    ], {duration:1240, fill:'both'});
    flightStart = start;
    numberFlight.pause();
    numberFlight.currentTime = elapsed - start;
  }
  new ResizeObserver(() => {
    alignOperators();
    if (numberFlight) dockNumber(flightStart);
  }).observe(proof);
  document.fonts.load('700 96px "Moment Myriad"', '0123456789').then(() => {
    alignInk(hero);
    figureMetrics.clear();
    scene.querySelectorAll('.moment-char').forEach(fitFigure);
    alignOperators();
  });
  document.fonts.load('italic 600 18px "Moment Myriad"', 'Число');
  function clearCard() {
    card.removeAttribute('data-new-year');
    delete card.dataset.reveal;
  }
  again.addEventListener('click', () => {
    if (scene.dataset.state !== 'reward' || card.inert) return;
    if (reduced.matches) { resetCountdown(true); return; }
    card.inert = true;
    card.dataset.returning = '';
    outgoingCard = card.animate([{opacity:1}, {opacity:0}],
      {duration:310, easing:'cubic-bezier(.36,0,.50,1)', fill:'both'});
    // Keep the actual product in place until the incoming globe takes its light.
    // The timer is already interactive if the visitor wants to stop it again.
    outgoingCard.finished.then(() => {
      delete card.dataset.returning;
      clearCard();
      outgoingCard.cancel();
      outgoingCard = null;
    });
    resetCountdown(true);
    returningGlobe = get('.moment-center[aria-hidden]').animate([{opacity:0}, {opacity:1}],
      {duration:360, easing:'cubic-bezier(.32,0,.44,1)'});
    returningGlobe.onfinish = () => { returningGlobe = null; };
  });

  function freezeClock(snapshot) {
    const digitCount = snapshot.join('').length;
    scene.style.setProperty('--equation-scale', Math.min(1, 8 / digitCount));
    clockPairs.forEach((face, i) => setNumeral(face, snapshot[i]));
    clock.classList.add('is-frozen');
  }

  function clear(keepFrozen = false) {
    clockPairs.forEach(face => face.classList.remove('is-opened'));
    if (!keepFrozen && clock.classList.contains('is-frozen')) {
      clock.classList.remove('is-frozen');
      clockPairs.forEach(face => face.replaceChildren(face.textContent));
      scene.style.removeProperty('--equation-scale');
    }
    cancelAnimationFrame(frame);
    frame = 0; last = null; elapsed = 0; cues = []; finish = null;
    numberFlight?.cancel(); numberFlight = null;
    hero.style.removeProperty('transform-origin');
    magic.clear();
    for (const element of [addends, subtotals, total, reduction, result]) lit(element, false);
    result.hidden = true;
    card.inert = true;
    if (!outgoingCard) clearCard();
  }

  // Count only visible time. A tab switch should never skip the calculation.
  function tick(now) {
    if (!finish || document.hidden) { last = null; frame = 0; return; }
    if (last !== null) elapsed += now - last;
    last = now;
    while (cues.length && elapsed >= cues[0].at) cues.shift().action();
    magic.sample(elapsed);
    if (numberFlight) numberFlight.currentTime = elapsed - flightStart;
    if (finish) frame = requestAnimationFrame(tick);
  }
  const heldAnimations = new Set();
  document.addEventListener('visibilitychange', () => {
    // The compositor and the visible-time cue clock must stop on the same frame.
    // The numeral flight is already paused and scrubbed directly by the cue clock.
    if (document.hidden) {
      for (const animation of scene.getAnimations({subtree:true})) {
        if (animation.playState !== 'running') continue;
        const time = animation.currentTime;
        animation.pause();
        if (time !== null) animation.currentTime = time;
        heldAnimations.add(animation);
      }
    } else {
      for (const animation of heldAnimations) {
        if (animation.playState === 'paused') animation.play();
      }
      heldAnimations.clear();
    }
    if (!finish) return;
    cancelAnimationFrame(frame);
    last = null;
    if (!document.hidden) frame = requestAnimationFrame(tick);
  });
  reduced.addEventListener('change', () => {
    if (!reduced.matches) return;
    outgoingCard?.finish();
    returningGlobe?.finish();
    if (finish) finish();
  });

  function start(snapshot, keyboard) {
    clear(true);
    if (!clock.classList.contains('is-frozen')) freezeClock(snapshot);
    const pairs = snapshot.map(digitSum);
    const steps = [pairs.reduce((a, b) => a + b, 0)];
    while (steps.at(-1) > 9) steps.push(digitSum(steps.at(-1)));
    const value = steps.at(-1);
    const shown = String(value || 2027);
    result.hidden = false;
    hero.textContent = shown;
    alignInk(hero);
    const [bounds, path] = badgeFigures[shown];
    badgeDrawing.setAttribute('viewBox', bounds);
    outline.setAttribute('d', path);
    badge.replaceChildren(shown, badgeDrawing);
    badge.setAttribute('aria-label', value ? 'Твоё число года — ' + shown : '2027 год');
    wish.textContent = predictions[value];
    card.toggleAttribute('data-new-year', !value);
    const groups = snapshot.map(expression);
    groups.forEach(group => { group.style.visibility = 'hidden'; });
    const partials = pairs.map(glyph);
    addends.replaceChildren(...groups);
    subtotals.replaceChildren(...withOperators(partials));
    setNumeral(total, steps[0]);
    alignOperators();
    reduction.replaceChildren();
    status.textContent = 'Отсчёт остановлен. ' + snapshot.join(':') + '.';
    finish = () => {
      cancelAnimationFrame(frame);
      finish = null; cues = []; frame = 0;
      magic.clear();
      lit(result, false);
      result.hidden = true;
      numberFlight?.cancel(); numberFlight = null;
      stage('reward');
      card.dataset.reveal = 'prediction';
      card.inert = false;
      status.textContent = value
        ? snapshot.join(':') + '. ' + pairs.join(' + ') + ' = ' + steps.join(' → ') +
          '. Твоё число года — ' + shown + '. ' + predictions[value]
        : predictions[0];
      if (keyboard) again.focus({preventScroll:true});
    };
    if (reduced.matches) { finish(); return; }

    let at = 0;
    function after(ms, action) {
      at += ms;
      cues.push({at, action});
    }
    function unite(sources, target, color) {
      return Array.from(sources, (from, index) => ({from, to:target, color:color || hues[index % hues.length]}));
    }
    function revealNumber(routes) {
      stage('number');
      magic.play(routes, 565);
    }
    function handOff(source, target) {
      lit(source, false);
      lit(target);
    }

    if (value) {
      // The four faces open in one passing beat without leaving the baseline.
      groups.forEach((group, index) => {
        after(index ? 54 : 1060, () => {
          if (!index) {
            stage('pairs');
            lit(addends);
          }
          // Exchange the ink in a single paint. The two separated glyphs start
          // at the exact positions of the frozen pair, then slide apart.
          const face = clockPairs[index];
          openExpression(face, group, 270);
          face.classList.add('is-opened');
          group.style.removeProperty('visibility');
        });
      });
      // Keep ink at one or both ends of each flight as its particles travel.
      after(628, () => {
        magic.play(groups.flatMap((group, i) => unite(group.querySelectorAll('b'), partials[i], hues[i])), 630);
      });
      after(245, () => handOff(addends, subtotals));
      after(440, () => stage('sum'));
      after(480, () => magic.play(unite(partials, total), 760));
      after(345, () => handOff(subtotals, total));
      for (let i = 0; i < steps.length - 1; i++) {
        const previous = steps[i], next = steps[i + 1], finalDigit = i === steps.length - 2;
        after(605, () => {
          const group = expression(previous);
          reduction.replaceChildren(group);
          openExpression(total, group);
          handOff(total, reduction);
        });
        after(580, () => {
          const sources = reduction.querySelectorAll('b');
          if (finalDigit) revealNumber(unite(sources, hero));
          else {
            setNumeral(total, next);
            magic.play(unite(sources, total), 640);
          }
        });
        if (!finalDigit) after(300, () => handOff(reduction, total));
      }
      if (steps.length === 1) {
        after(605, () => revealNumber(unite([total], hero)));
      }
    } else {
      after(1400, () => stage('number'));
    }
    const magicGlobe = scene.dataset.orb === 'magic';
    after(value ? 450 : 660, () => {
      if (value) handOff(steps.length > 1 ? reduction : total, result);
      else lit(result);
      if (magicGlobe) onOrbCue('reveal');
    });
    after(magicGlobe ? 500 : 1150, () => {
      if (!magicGlobe) lit(result, false);
      stage('exit');
    });
    // The pack catches the last part of the glass descent. Keep the numeral
    // in the reading plane until the rim has travelled out of view.
    after(365, () => { card.dataset.reveal = 'pack'; });
    after(425, () => {
      stage('reward');
      if (magicGlobe) dockNumber(elapsed);
    });
    after(420, () => { card.dataset.reveal = 'heading'; });
    after(magicGlobe ? 765 : 460, () => { card.dataset.reveal = 'prediction'; });
    after(480, () => finish());
    frame = requestAnimationFrame(tick);
  }

  return {start, clear, freezeClock, get returning() { return outgoingCard?.finished; }};
}
// Read the actual character cells so kerning, grid alignment and the responsive
// Figma layout determine both ends of each flight. Labels under the digits stay put.
function numberMask(element, origin) {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  const cells = [];
  let left = Infinity,
    right = -Infinity,
    top = Infinity,
    bottom = -Infinity;
  while (walker.nextNode()) {
    const text = walker.currentNode;
    if (!/\d/.test(text.data)) continue;
    const parent = text.parentElement;
    const style = getComputedStyle(parent);
    const scale = parent.offsetWidth ? parent.getBoundingClientRect().width / parent.offsetWidth : 1;
    const size = parseFloat(style.fontSize) * scale;
    const font = `${style.fontStyle} ${style.fontWeight} ${size}px ${style.fontFamily}`;
    for (let i = 0; i < text.length; i++) {
      if (!/\d/.test(text.data[i])) continue;
      range.setStart(text, i);
      range.setEnd(text, i + 1);
      const box = range.getBoundingClientRect();
      if (box.width < 0.5 || box.height < 1) continue;
      cells.push({ digit: text.data[i], font, size, x: box.x, y: box.y, height: box.height });
      left = Math.min(left, box.left);
      top = Math.min(top, box.top);
      right = Math.max(right, box.right);
      bottom = Math.max(bottom, box.bottom);
    }
  }
  if (!cells.length) return null;

  const mask = document.createElement('canvas');
  const width = (mask.width = Math.ceil(right - left) + 4);
  const height = (mask.height = Math.ceil(bottom - top) + 4);
  const ink = mask.getContext('2d', { willReadFrequently: true });
  if (!ink) return null;
  for (const cell of cells) {
    ink.font = cell.font;
    const metrics = ink.measureText(cell.digit);
    const asc = metrics.fontBoundingBoxAscent ?? cell.size * 0.8;
    const desc = metrics.fontBoundingBoxDescent ?? cell.size * 0.2;
    ink.fillText(cell.digit, cell.x - left + 2, cell.y - top + 2 + (cell.height + asc - desc) * 0.5);
  }
  const data = ink.getImageData(0, 0, width, height).data;
  const alpha = (x, y) => (x < 0 || y < 0 || x >= width || y >= height ? 0 : data[(y * width + x) * 4 + 3]);
  const maxSize = Math.max(...cells.map((cell) => cell.size));
  const step = Math.max(1.45, Math.min(3.2, maxSize * 0.058));
  const inset = Math.max(1, Math.round(step * 1.15));
  const points = [];
  let sx = 0,
    sy = 0;
  for (let row = 1, n = 0; row < height - 1; row += step, n++) {
    for (let col = 1 + ((n % 2) * step) / 2; col < width - 1; col += step) {
      const noise = Math.imul(Math.round(col) + 71, 0x27d4eb2d) ^ Math.imul(n + 317, 0x45d9f3b);
      const x = Math.round(col + ((noise & 255) / 255 - 0.5) * step * 0.5);
      const y = Math.round(row + (((noise >>> 8) & 255) / 255 - 0.5) * step * 0.5);
      if (alpha(x, y) < 70) continue;
      const edge =
        Math.min(alpha(x - inset, y), alpha(x + inset, y), alpha(x, y - inset), alpha(x, y + inset)) < 100;
      const px = x + left - origin.x - 2,
        py = y + top - origin.y - 2;
      points.push({ x: px, y: py, edge });
      sx += px;
      sy += py;
    }
  }
  return points.length ? { points, x: sx / points.length, y: sy / points.length, step } : null;
}

export function createNumberMagic(canvas, sceneTime) {
  canvas.style.pointerEvents = 'none';
  const ink = canvas.getContext('2d');
  const compact = matchMedia('(width <= 800px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const palette = ['#acdfff', '#d2bdff', '#ffd391'];
  const highlights = ['#e6f8ff', '#f2eaff', '#fff1d2'];
  const glows = new Map();
  const clamp = (x) => Math.min(1, Math.max(0, x));
  const ease = (x) => x * x * (3 - 2 * x);
  const crossfade = (a, b, t) => a + (b - a) * t;
  let frame = 0,
    run = null;
  const resize = new ResizeObserver(([entry]) => {
    if (!run) return;
    const box = run.geometry.box;
    if (Math.abs(entry.contentRect.width - box.width) > .5 || Math.abs(entry.contentRect.height - box.height) > .5) {
      run.resize = true;
    }
  });

  function glow(color) {
    if (glows.has(color)) return glows.get(color);
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = 32;
    const g = sprite.getContext('2d');
    const gradient = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    gradient.addColorStop(0, '#fff');
    gradient.addColorStop(0.18, color);
    gradient.addColorStop(1, 'transparent');
    g.fillStyle = gradient;
    g.fillRect(0, 0, 32, 32);
    glows.set(color, sprite);
    return sprite;
  }

  function measure(routes) {
    const box = canvas.getBoundingClientRect();
    if (!box.width || !box.height) return null;
    const dpr = Math.min(compact.matches ? 1.5 : 2, window.devicePixelRatio || 1);
    const width = Math.round(box.width * dpr),
      height = Math.round(box.height * dpr);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    const cache = new Map();
    function mask(element) {
      if (!cache.has(element)) cache.set(element, numberMask(element, box));
      return cache.get(element);
    }
    const groups = [];
    for (const route of routes) {
      if (!route?.from?.isConnected || !route.to?.isConnected) continue;
      const start = mask(route.from),
        end = mask(route.to);
      if (start && end) groups.push({ start, end, color: route.color });
    }
    if (!groups.length) return null;
    const byEnd = new Map(),
      byStart = new Map();
    for (const group of groups) {
      for (const [map, key] of [
        [byEnd, group.end],
        [byStart, group.start]
      ]) {
        if (!map.has(key)) map.set(key, []);
        map.get(key).push(group);
      }
    }
    let seed = 0xacf321;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    // Interleave shared silhouettes. Two incoming routes meet like a single glyph.
    function portion(mask, lanes, group) {
      const offset = lanes.indexOf(group);
      return mask.points.filter((_, i) => i % lanes.length === offset);
    }
    for (let i = 0; i < groups.length; i++) {
      const group = groups[i],
        { start, end } = group;
      const from = portion(start, byStart.get(start), group),
        to = portion(end, byEnd.get(end), group);
      if (!from.length || !to.length) {
        group.sparks = [];
        continue;
      }
      const dx = end.x - start.x,
        dy = end.y - start.y;
      const distance = Math.hypot(dx, dy);
      group.nx = distance > 1 ? -dy / distance : 0.86;
      group.ny = distance > 1 ? dx / distance : -0.51;
      const lanes = byEnd.get(end);
      // Bend consistently for one flight; opposing origins approach on different tangents.
      const side = lanes.length > 1 ? (lanes.indexOf(group) % 2 ? 1 : -1) : i % 2 ? 1 : -1;
      // Neighbouring digits join over a small curve. The four subtotals share
      // an upward fan whose outer paths rise earlier and higher than its centre.
      const fan = lanes.length > 2;
      group.bend = fan ? -Math.sign(group.ny || 1) * Math.min(43, distance * .23)
        : side * Math.max(3, Math.min(10, distance * .09));
      group.dx = dx;
      group.dy = dy;
      const custom = group.color && CSS.supports('color', group.color) ? group.color : null;
      const main = custom || palette[i % 3];
      const secondary = custom || palette[(i + 1) % 2];
      group.sparks = [];
      const count = Math.min(360, Math.max(from.length, to.length));
      const stride = Math.max(1, Math.floor(to.length * 0.62));
      const shuffled = to.slice();
      for (let k = shuffled.length - 1; k > 0; k--) {
        const ix = Math.floor(random() * (k + 1));
        [shuffled[k], shuffled[ix]] = [shuffled[ix], shuffled[k]];
      }
      for (let k = 0; k < count; k++) {
        const a = from[Math.floor((k * from.length) / count)],
          b = shuffled[(Math.floor((k * to.length) / count) + stride) % to.length];
        const lane = Math.floor(random() * 3) - 1;
        const spec = random();
        const color = !custom && lane === 1 && spec > 0.55 ? palette[2] : lane === -1 ? secondary : main;
        group.sparks.push({
          ax: a.x - start.x,
          ay: a.y - start.y,
          bx: b.x - end.x,
          by: b.y - end.y,
          // The exterior lets go first. The remaining strokes briefly hold their shape.
          release: (a.edge ? 0.008 : 0.13) + random() * 0.15,
          arrival: 0.7 + (b.edge ? 0.03 : 0.09) + random() * 0.13,
          lane: lane * Math.min(fan ? 6 : 3.5, 2 + distance * .021) + (random() - .5) * 2,
          phase: random() * Math.PI * 2,
          length: 0.7 + random() * 0.6,
          radius: 0.55 + random() * 0.48,
          alpha: 0.68 + random() * 0.32,
          color: spec > 0.94 ? (color === palette[2] ? highlights[2] : highlights[i % 3]) : color,
          glow: spec > 0.915 ? glow(color) : null,
          tail: spec > 0.64
        });
      }
    }
    return { box, groups };
  }

  function paint(progress) {
    const { box, groups } = run.geometry;
    ink.setTransform(canvas.width / box.width, 0, 0, canvas.height / box.height, 0, 0);
    ink.clearRect(0, 0, box.width, box.height);
    // After crossing the midpoint, the printed ink takes over the luminous strokes.
    const arrival = 1 - .32 * ease(clamp((progress - .44) / .42));
    const envelope = arrival * ease(clamp(progress / .055)) * (1 - ease(clamp((progress - .92) / .08)));
    for (const g of groups) {
      for (const p of g.sparks) {
        const f = ease(clamp((progress - p.release) / (p.arrival - p.release)));
        const arch = 4 * f * (1 - f),
          wave = Math.sin(f * 7 + p.phase);
        const bend = arch * (g.bend * (0.72 + 0.35 * f) + p.lane + wave * 1.35);
        const startSpread = (1 - f) ** 2,
          endSpread = f * f;
        const x = g.start.x + g.dx * f + g.nx * bend + p.ax * startSpread + p.bx * endSpread;
        const y = g.start.y + g.dy * f + g.ny * bend + p.ay * startSpread + p.by * endSpread;
        const radius = p.radius * crossfade(g.start.step, g.end.step, f) * (0.54 - 0.23 * arch);
        ink.globalAlpha = envelope * p.alpha;
        ink.fillStyle = p.color;
        if (p.tail && arch > 0.18) {
          const tangent = 4 * (1 - 2 * f) * (g.bend + p.lane);
          const vx = g.dx + tangent * g.nx - 2 * (1 - f) * p.ax + 2 * f * p.bx;
          const vy = g.dy + tangent * g.ny - 2 * (1 - f) * p.ay + 2 * f * p.by;
          const speed = Math.hypot(vx, vy) || 1,
            tail = Math.min(9, speed * 0.038) * arch * p.length;
          ink.strokeStyle = p.color;
          ink.globalAlpha = envelope * p.alpha * arch * 0.47;
          ink.lineWidth = Math.max(0.56, radius * 0.79);
          ink.beginPath();
          ink.moveTo(x - (vx / speed) * tail, y - (vy / speed) * tail);
          ink.lineTo(x, y);
          ink.stroke();
        }
        if (p.glow && arch > 0.04) {
          const shimmer = 0.59 + 0.41 * Math.sin(p.phase + f * 10) ** 2;
          const r = radius * (2.9 + 1.6 * arch);
          ink.globalAlpha = envelope * p.alpha * shimmer * 0.66;
          ink.drawImage(p.glow, x - r, y - r, 2 * r, 2 * r);
        }
        ink.globalAlpha = envelope * p.alpha;
        ink.fillRect(x - radius * 0.68, y - radius * 0.68, radius * 1.36, radius * 1.36);
      }
    }
    ink.globalAlpha = 1;
  }

  function clear() {
    cancelAnimationFrame(frame);
    frame = 0;
    run = null;
    resize.disconnect();
    document.removeEventListener('visibilitychange', onVisibilityChange);
    if (ink) {
      ink.setTransform(1, 0, 0, 1, 0, 0);
      ink.clearRect(0, 0, canvas.width, canvas.height);
    }
  }
  function onVisibilityChange() {
    if (document.hidden) clear();
  }
  function sample(now) {
    if (!run) return;
    if (reduced.matches || !canvas.isConnected) {
      clear();
      return;
    }
    const progress = clamp((now - run.started) / run.duration);
    if (progress >= 1) {
      clear();
      return;
    }
    if (run.resize) {
      run.resize = false;
      run.geometry = measure(run.routes);
      if (!run.geometry) {
        clear();
        return;
      }
    }
    paint(progress);
    if (!sceneTime) frame = requestAnimationFrame(sample);
  }
  function play(routes, duration) {
    clear();
    if (
      !ink ||
      !Array.isArray(routes) ||
      !Number.isFinite(duration) ||
      duration <= 0 ||
      reduced.matches ||
      document.hidden
    )
      return;
    const geometry = measure(routes);
    if (!geometry) return;
    run = { geometry, routes, duration, started: sceneTime ? sceneTime() : performance.now() };
    resize.observe(canvas);
    if (!sceneTime) {
      document.addEventListener('visibilitychange', onVisibilityChange);
      frame = requestAnimationFrame(sample);
    }
  }
  return { play, clear, sample };
}
