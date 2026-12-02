'use strict';

const wishes = [
  'Пусть в новом году чаще находится время для тех, кого хочется обнять.',
  'Пусть любимые люди почаще собираются за одним столом.',
  'Пусть у давно отложенного «когда-нибудь» появится дата.',
  'Пусть знакомые дороги иногда приводят в новые места.',
  'Пусть в повседневности будет больше маленьких поводов для праздника.',
  'Желаем чаще говорить «да» тому, что давно хочется попробовать.',
  'Пусть в доме почаще звучит смех, который слышно даже в соседней комнате.',
  'Пусть найдётся время на любимое дело и останется немного на мечты.',
  'Пусть в новом году будет больше вечеров, которые хочется запомнить.',
];

const scene = document.querySelector('.scene');
const canvas = document.querySelector('.fog');
const ctx = canvas.getContext('2d');
const ambient = document.querySelector('.ambient');
const ambientCtx = ambient?.getContext('2d');
const stage = document.querySelector('.stage');
const clock = document.querySelector('.counter');
const digits = Array.from(clock.querySelectorAll('b'));
const startButton = document.querySelector('.cta--start');
const againButton = document.querySelector('.cta--again');
const wishPanel = document.querySelector('.wish');
const predictions = document.querySelector('.predictions');
const wishText = document.querySelector('#wish');
const wishCanvas = document.querySelector('.wish-assembly');
const wishCtx = wishCanvas?.getContext('2d');
const resultDigit = document.querySelector('.digit');
const digitSum = document.querySelector('.sum-digits');
const sumReduction = document.querySelector('.sum-reduction');
const digitGlyph = resultDigit.querySelector('b');
const heading = document.querySelector('#heading');
const headingCanvas = document.querySelector('.heading-assembly');
const headingCtx = headingCanvas.getContext('2d');
const intro = document.querySelector('#intro');
const status = document.querySelector('#status');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const mobile = matchMedia('(max-width: 800px)');
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
const drawDuration = 2850;
const moscowOffset = 3 * 60 * 60 * 1000;

let drawingStartedAt = 0;
let resultStartedAt = 0;
let displayed = [];
let drawFrame = 0;
let previousFrame = 0;
let animationTime = 0;
let previousAmbientDraw = -Infinity;
let ambientScale = 1;
const ambientGlobe = {x: 0, y: 0, size: 0};
let headingAssembly;
let digitAssembly;
let wishAssembly;
const hover = {x: .5, y: .5, targetX: .5, targetY: .5, strength: 0, targetStrength: 0};

function countdown(now = Date.now()) {
  const yearInMoscow = new Date(now + moscowOffset).getUTCFullYear();
  const nextNewYear = Date.UTC(yearInMoscow + 1, 0, 1) - moscowOffset;
  const seconds = Math.ceil((nextNewYear - now) / 1000);
  return [
    Math.floor(seconds / 86400),
    Math.floor((seconds / 3600) % 24),
    Math.floor((seconds / 60) % 60),
    seconds % 60,
  ].map(value => String(value).padStart(2, '0'));
}

function showClock(readout) {
  displayed = readout;
  digits.forEach((digit, index) => {
    if (digit.textContent !== readout[index]) digit.textContent = readout[index];
  });
}

function showAddition(readout) {
  let terms = Array.from(readout.join(''), Number);
  const equations = [];
  let sum;
  do {
    sum = terms.reduce((total, digit) => total + digit, 0);
    equations.push(terms.join(' + ') + ' = ' + sum);
    terms = Array.from(String(sum), Number);
  } while (sum > 9);
  digitSum.textContent = equations[0];
  sumReduction.textContent = equations.slice(1).join('   →   ');
  return sum;
}

function moveGlobe(previous) {
  if (reduce.matches) return;
  const next = stage.getBoundingClientRect();
  const dx = previous.left - next.left;
  const dy = previous.top - next.top;
  const scale = previous.width / next.width;
  stage.animate([
    { transform: `translate(${dx}px, ${dy}px) scale(${scale})` },
    { transform: 'none' },
  ], { duration: 650, easing: 'cubic-bezier(.25,.7,.2,1)' });
}

function reveal(number, button, keyboard) {
  const previous = stage.getBoundingClientRect();
  resultStartedAt = performance.now();
  finishHeadingAssembly();
  scene.dataset.state = 'result';
  heading.textContent = 'Ваше новогоднее пожелание';
  intro.hidden = true;
  clock.hidden = true;
  startButton.parentElement.hidden = true;
  digitGlyph.textContent = String(number);
  resultDigit.hidden = false;
  wishPanel.hidden = false;
  wishPanel.removeAttribute('aria-busy');
  wishText.textContent = wishes[number - 1];
  againButton.hidden = false;
  if (ctx) resizeOrb();
  startDigitAssembly();
  startWishAssembly();
  button.removeAttribute('aria-disabled');
  moveGlobe(previous);
  status.textContent = `Ваше число — ${number}. ${wishes[number - 1]}`;
  if (keyboard) againButton.focus({ preventScroll: true });
  if (keyboard || mobile.matches || !finePointer.matches) {
    (predictions || wishPanel).scrollIntoView({block: 'nearest', behavior: reduce.matches ? 'instant' : 'smooth'});
  }
  requestDraw();
}

function predict(event) {
  if (scene.dataset.state === 'drawing') return;

  const button = event.currentTarget;
  const repeat = button === againButton;
  const value = repeat ? countdown() : displayed;
  const keyboard = event.detail === 0;
  finishHeadingAssembly();
  finishDigitAssembly();
  finishWishAssembly();
  const previous = stage.getBoundingClientRect();
  stage.getAnimations().forEach(animation => animation.cancel());
  const pressed = button.getBoundingClientRect();
  button.style.setProperty('--pressed-top', pressed.top + 'px');
  button.style.setProperty('--pressed-left', pressed.left + 'px');
  button.style.setProperty('--pressed-width', pressed.width + 'px');
  button.style.setProperty('--pressed-height', pressed.height + 'px');
  showClock(value);
  const number = showAddition(value);
  scene.dataset.round = repeat ? 'repeat' : 'first';
  scene.dataset.state = 'drawing';
  drawingStartedAt = performance.now();
  resultDigit.hidden = true;
  clock.hidden = false;
  status.textContent = `Отсчёт остановлен. Складываем цифры. ${digitSum.textContent}. ${sumReduction.textContent}`;
  button.setAttribute('aria-disabled', 'true');

  moveGlobe(previous);
  if (repeat) wishPanel.setAttribute('aria-busy', 'true');
  if (mobile.matches) {
    // Let the button respond before bringing a cropped calculation into view.
    window.setTimeout(() => {
      if (scene.dataset.state !== 'drawing' || document.hidden) return;
      const globe = canvas.getBoundingClientRect();
      if (globe.top < 0 || globe.bottom > window.innerHeight) {
        stage.scrollIntoView({block: 'center', behavior: reduce.matches ? 'instant' : 'smooth'});
      }
    }, 480);
  }
  requestDraw();
  window.setTimeout(() => reveal(number, button, keyboard), drawDuration);
}

startButton.addEventListener('click', predict);
againButton.addEventListener('click', predict);
showClock(countdown());
window.setInterval(() => {
  if (mobile.matches && scene.dataset.state === 'idle') showClock(countdown());
}, 180);

const tau = Math.PI * 2;
const limit = (value, low = 0, high = 1) => Math.max(low, Math.min(high, value));
const blend = (first, second, progress) => first + (second - first) * progress;

function smooth(start, end, value) {
  const progress = limit((value - start) / (end - start));
  return progress * progress * (3 - 2 * progress);
}

function randomGenerator(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

const random = randomGenerator(2027);

function noisePoint(x, y, seed) {
  const number = Math.sin(x * 120.9 + y * 89.7 + seed * 22.71) * 43758.5453;
  return number - Math.floor(number);
}

function noise(x, y, seed) {
  const column = Math.floor(x);
  const row = Math.floor(y);
  const dx = smooth(0, 1, x - column);
  const dy = smooth(0, 1, y - row);
  return blend(
    blend(noisePoint(column, row, seed), noisePoint(column + 1, row, seed), dx),
    blend(noisePoint(column, row + 1, seed), noisePoint(column + 1, row + 1, seed), dx),
    dy,
  );
}

function smokeSprite(seed, color) {
  const sprite = document.createElement('canvas');
  const size = 66;
  sprite.width = sprite.height = size;
  const drawing = sprite.getContext('2d');
  const pixels = drawing.createImageData(size, size);
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const x = (column / size - .5) * 2;
      const y = (row / size - .5) * 2;
      const blanket = 1 - smooth(.08, .99, Math.hypot(x, y));
      const curved = y + Math.sin(x * 3 + seed) * .36;
      const texture =
        noise(x * 2.35 + 4, curved * 2.55 + 3, seed) * .62 +
        noise(x * 5.3 + 8, curved * 5.9 + 9, seed) * .26 +
        noise(x * 14.9 + 11, curved * 15 + 10, seed) * .12;
      const index = (row * size + column) * 4;
      pixels.data.set(color, index);
      pixels.data[index + 3] = Math.round(255 * blanket ** 1.8 * smooth(.21, .82, texture));
    }
  }
  drawing.putImageData(pixels, 0, 0);
  return sprite;
}

function makeParticles(count) {
  return Array.from({ length: count }, () => ({
    phase: random() * tau,
    radius: .23 + random() * .21,
    speed: .11 + random() * .18,
    offset: random(),
    width: .085 + random() * .20,
    height: .062 + random() * .103,
    depth: .35 + random() * .65,
    route: random() > .47,
  }));
}

const smoke = makeParticles(68);
const motes = makeParticles(105);
const billows = makeParticles(102);
const lilacSprites = ctx ? [
  smokeSprite(2, [119, 50, 175]),
  smokeSprite(4, [157, 62, 209]),
  smokeSprite(7, [176, 94, 232]),
] : [];
const redSprites = ctx ? [
  smokeSprite(1, [223, 30, 83]),
  smokeSprite(3, [237, 47, 118]),
  smokeSprite(6, [216, 51, 119]),
] : [];

function ambientSprite(color, coreOpacity) {
  const sprite = document.createElement('canvas');
  const size = 28;
  const center = size / 2;
  sprite.width = sprite.height = size;
  const drawing = sprite.getContext('2d');
  const light = drawing.createRadialGradient(center, center, 0, center, center, center);
  light.addColorStop(0, `rgba(${color},${coreOpacity})`);
  light.addColorStop(.22, `rgba(${color},${coreOpacity * .48})`);
  light.addColorStop(.56, `rgba(${color},${coreOpacity * .14})`);
  light.addColorStop(1, `rgba(${color},0)`);
  drawing.fillStyle = light;
  drawing.fillRect(0, 0, size, size);
  return sprite;
}

const ambientSprites = ambientCtx ? [
  ambientSprite('168, 130, 198', .83),
  ambientSprite('212, 155, 226', .89),
  ambientSprite('177, 125, 205', .54),
] : [];
const ambientRandom = randomGenerator(8705);
const ambientMotes = Array.from({length: 76}, (_, index) => {
  const plane = index % 15 < 8 ? 0 : index % 15 < 14 ? 1 : 2;
  return {
    x: ambientRandom(),
    y: ambientRandom(),
    phase: ambientRandom() * tau,
    drift: .0026 + .0027 * plane + ambientRandom() * .0018,
    size: 2.4 + 1.45 * plane + ambientRandom() * 2,
    strength: .23 + ambientRandom() * .35,
    plane,
  };
});

function paintAmbient(time, now) {
  const width = ambient.width / ambientScale;
  const height = ambient.height / ambientScale;
  const state = scene.dataset.state;
  const progress = state === 'drawing' ? limit((now - drawingStartedAt) / drawDuration) : 0;
  const energy = reduce.matches ? 0 : state === 'result'
    ? .28 * (1 - smooth(0, 900, now - resultStartedAt))
    : smooth(0, .48, progress) * (1 - .72 * smooth(.73, 1, progress));
  const centerX = ambientGlobe.x;
  const size = ambientGlobe.size;
  const centerY = ambientGlobe.y;
  const horizon = Math.min(height, ambientGlobe.y + size * .40);
  const count = mobile.matches ? 40 : ambientMotes.length;

  ambientCtx.setTransform(ambientScale, 0, 0, ambientScale, 0, 0);
  ambientCtx.clearRect(0, 0, width, height);
  // The same rose and lilac smoke used inside the glass lights up the surrounding mist.
  if (lilacSprites.length) {
    for (let i = 0; i < 4; i += 1) {
      const side = i % 2 === 0 ? -1 : 1;
      const phase = i * 2.4 + time * .16;
      const w = Math.min(size * (.48 + .12 * energy), width * .31);
      const h = size * (.23 + .08 * Math.cos(phase + .7));
      const x = centerX + side * (width - w) * (.465 + .03 * Math.cos(phase) - .02 * energy);
      const y = limit(centerY + size * (.04 + .23 * Math.sin(phase) + side * .12 * energy), h / 2, height - h / 2);
      const sprite = side < 0 ? redSprites[i % redSprites.length] : lilacSprites[i % lilacSprites.length];
      ambientCtx.globalAlpha = (side < 0 ? .10 : .055) + .52 * energy;
      ambientCtx.drawImage(sprite, x - w / 2, y - h / 2, w, h);
    }
  }
  for (let index = 0; index < count; index += 1) {
    const mote = ambientMotes[index];
    const flow = mote.phase + time * (.12 + .052 * mote.plane);
    const across = (1 + mote.x + time * mote.drift + .023 * Math.sin(flow)) % 1;
    const heightFraction = .08 + .91 * mote.y ** .70;
    const dx = across * width - centerX;
    const dy = heightFraction * horizon + Math.sin(flow * .91) * (8 + mote.plane * 5) - centerY;
    const pull = energy * Math.max(0, 1 - (dx * dx + dy * dy) / (size * size * 2));
    const x = centerX + dx * (1 - .32 * pull) - .36 * dy * pull;
    const y = centerY + dy * (1 - .32 * pull) + .36 * dx * pull;
    const diameter = mote.size * (1.18 + .8 * pull);
    const fade = smooth(0, .12, x / width) * (1 - smooth(.88, 1, x / width))
      * smooth(0, .12, y / height) * (1 - smooth(.86, 1, y / height));
    const catchLight = (.43 + .53 * smooth(.25, .82, across)) * (.45 + .55 * heightFraction);
    const shimmer = .57 + .43 * Math.sin(flow * .83) ** 2;
    ambientCtx.globalAlpha = Math.min(1, mote.strength * fade * (catchLight * shimmer + .78 * pull));
    ambientCtx.drawImage(ambientSprites[mote.plane], x - diameter / 2, y - diameter / 2, diameter, diameter);
  }
}

// Red pulses enter from the left and join a violet funnel, following the third storyboard frame.
const redPath = [
  [[.038, .47], [.141, .40], [.152, .57], [.206, .445]],
  [[.206, .445], [.24, .37], [.27, .185], [.291, .304]],
  [[.291, .304], [.314, .469], [.383, .779], [.392, .592]],
  [[.392, .592], [.402, .475], [.421, .445], [.44, .524]],
  [[.44, .524], [.471, .61], [.572, .68], [.658, .615]],
];

function redStream(progress, time) {
  const index = Math.min(Math.floor(progress * redPath.length), redPath.length - 1);
  const t = progress * redPath.length - index;
  const inverse = 1 - t;
  const points = redPath[index];
  const axis = (dimension) =>
    inverse ** 3 * points[0][dimension] +
    3 * inverse ** 2 * t * points[1][dimension] +
    3 * inverse * t ** 2 * points[2][dimension] +
    t ** 3 * points[3][dimension];

  return {
    x: axis(0),
    y: axis(1) + .014 * Math.sin(progress * 24 - time * 7) * Math.sin(Math.PI * progress),
  };
}

function violetFunnel(progress, time, phase = 0) {
  const angle = progress * tau * 4.15 - time * 3.1 + phase;
  const radius = .193 * (1 - progress) ** 1.4 + .013;
  return {
    x: .744 - .105 * progress + radius * Math.cos(angle),
    y: .46 + .39 * progress + radius * .43 * Math.sin(angle),
  };
}

function driftingPoint(particle, time) {
  const angle = particle.phase + particle.speed * time;
  const radius = particle.radius + .036 * Math.cos(angle * 3 + particle.offset * tau);
  return {
    x: .5 + Math.cos(angle) * radius + .084 * Math.sin(angle * 2.0 + .41 * time),
    y: .54 + Math.sin(angle) * radius * .83 + .072 * Math.cos(angle * 3.0 - .38 * time),
    angle,
  };
}

function paintSmoke(time, gather, rush, afterglow) {
  for (let i = 0; i < smoke.length; i += 1) {
    const particle = smoke[i];
    const drift = driftingPoint(particle, time);
    const swirl = 1 - gather * .73;
    let x = drift.x;
    let y = drift.y;
    if (gather > 0) {
      const progress = (particle.offset + time * (.22 + particle.speed)) % 1;
      const route = particle.route ? violetFunnel : redStream;
      const destination = route(progress, time);
      x = blend(x, destination.x + Math.sin(drift.angle * 2) * .043, gather);
      y = blend(y, destination.y + Math.cos(drift.angle * 2) * .041, gather);
    }
    const fade = .48 + .52 * (Math.cos(drift.angle + particle.phase) * .5 + .5);
    ctx.globalAlpha = fade * particle.depth * (.30 + rush * .41 + afterglow * .07);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(drift.angle + time * .14);
    ctx.drawImage(
      lilacSprites[i % lilacSprites.length],
      -particle.width * .5 * swirl,
      -particle.height * .5,
      particle.width * swirl,
      particle.height,
    );
    ctx.restore();
  }
}

function paintBillows(time, progress, rush) {
  const rising = smooth(.10, .40, progress);
  const violetArrival = smooth(.23, .52, progress);
  for (let i = 0; i < billows.length; i += 1) {
    const puff = billows[i];
    const violet = puff.route;
    const lifetime = (puff.offset + time * (.14 + puff.speed * .65)) % 1;
    const spread = .05 + .07 * puff.depth;
    const phase = puff.phase + time * (.9 + puff.speed);
    const origin = violet
      ? violetFunnel(lifetime, time, puff.depth * 2.4)
      : redStream(lifetime * .87, time);
    const x = origin.x + Math.cos(phase) * spread + (violet ? -.023 : -.02);
    const y = origin.y + Math.sin(phase) * spread + (violet ? .029 : .018);
    const body = violet ? lilacSprites : redSprites;
    const fade = smooth(0, .16, lifetime) * (1 - smooth(.80, 1, lifetime));
    const opacity = violet ? violetArrival * .84 : rising * .97;

    ctx.globalAlpha = rush * opacity * fade * puff.depth;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(phase + lifetime * tau);
    const width = puff.width * 1.14 + .04;
    const height = puff.height * 1.48 + .021;
    ctx.drawImage(body[i % body.length], -width / 2, -height / 2, width, height);
    ctx.restore();
  }
}

function paintTrace(getPoint, time, offset, extent, intensity, gradient) {
  if (intensity < .015) return;
  const steps = Math.max(12, Math.ceil(extent * 64));
  const trace = new Path2D();
  for (let i = 0; i <= steps; i += 1) {
    const progress = (i / steps) * extent;
    const point = getPoint(progress, time, offset);
    const ripple = offset * .017 * Math.sin(progress * 32 - time * 9 + offset);
    const x = point.x + ripple;
    const y = point.y + ripple * .63;
    if (i === 0) trace.moveTo(x, y);
    else trace.lineTo(x, y);
  }
  ctx.strokeStyle = gradient;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const strokes = offset === 0 ? [[.064, .10], [.028, .23], [.010, .49], [.0033, .76]] : [[.014, .24], [.0023, .48]];
  for (const [width, alpha] of strokes) {
    ctx.globalAlpha = intensity * alpha;
    ctx.lineWidth = width;
    ctx.stroke(trace);
  }
}

function paintVortex(time, progress, rush) {
  const red = ctx.createLinearGradient(.025, .32, .69, .60);
  red.addColorStop(0, '#ba315600');
  red.addColorStop(.19, '#ff375e');
  red.addColorStop(.43, '#ff89a5');
  red.addColorStop(.74, '#ff436e');
  red.addColorStop(1, '#d65dba73');

  const violet = ctx.createLinearGradient(.52, .405, .77, .84);
  violet.addColorStop(0, '#a742f20a');
  violet.addColorStop(.24, '#bf83ff');
  violet.addColorStop(.51, '#d9adff');
  violet.addColorStop(.77, '#b270ff');
  violet.addColorStop(1, '#be78ff05');

  const redExtent = .22 + .78 * smooth(.12, .48, progress);
  const violetExtent = .25 + .75 * smooth(.34, .62, progress);
  const violetIntensity = rush * smooth(.23, .54, progress);
  const pulse = .83 + .17 * Math.sin(time * 18);
  paintTrace(redStream, time, -.85, redExtent, rush * .35, red);
  paintTrace(redStream, time, .73, redExtent, rush * .37, red);
  paintTrace(redStream, time, 0, redExtent, rush * pulse, red);
  paintTrace(violetFunnel, time, -.54, violetExtent, violetIntensity * .67, violet);
  paintTrace(violetFunnel, time, .62, violetExtent, violetIntensity * .54, violet);
  paintTrace(violetFunnel, time, 0, violetExtent, violetIntensity, violet);
}

const headingMotion = {
  duration: 880,
  opacityFloor: .12,
  textStart: .38,
  cap: 470,
  spacing: {ratio: .068, min: 4, max: 6},
  glowStart: 0,
  sparkScale: 1,
  colors: ['#c48ce3', '#e6b5ff', '#f7ebff'],
  light: headingCtx && ambientSprite('224, 168, 252', .74),
};
const digitMotion = {
  duration: 820,
  opacityFloor: 0,
  textStart: .47,
  cap: 280,
  spacing: {ratio: .031, min: 2, max: 4},
  glowStart: .23,
  sparkScale: 1.25,
  colors: ['#d58f62', '#ffcc72', '#fff0b5'],
  light: ctx && ambientSprite('255, 185, 108', .85),
};
const wishMotion = {
  duration: 1130,
  opacityFloor: 0,
  textStart: .41,
  cap: 540,
  spacing: {ratio: .09, min: 2, max: 3},
  glowStart: .14,
  sparkScale: .77,
  colors: ['#eab888', '#f6d7ad', '#fff0dc', '#e4adf4'],
  light: wishCtx && ambientSprite('255, 202, 166', .82),
};

function glyphMask(node) {
  const bounds = node.getBoundingClientRect();
  const style = getComputedStyle(node);
  if (bounds.width < 1 || bounds.height < 1) return null;
  // The orb zoom scales the DOM range coordinates and the visible type together.
  const zoom = node.offsetWidth ? bounds.width / node.offsetWidth : 1;
  const fontSize = parseFloat(style.fontSize) * zoom;

  const mask = document.createElement('canvas');
  const width = Math.ceil(bounds.width);
  const height = Math.ceil(bounds.height);
  mask.width = width;
  mask.height = height;
  const drawing = mask.getContext('2d', {willReadFrequently: true});
  if (!drawing) return null;

  drawing.font = `${style.fontStyle} ${style.fontWeight} ${fontSize}px ${style.fontFamily}`;
  const metrics = drawing.measureText('Н');
  const ascent = metrics.fontBoundingBoxAscent ?? fontSize * .8;
  const descent = metrics.fontBoundingBoxDescent ?? fontSize * .2;
  // Native text ranges keep the mask aligned through wrapping and font fallback.
  const range = document.createRange();
  const text = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
  while (text.nextNode()) {
    const item = text.currentNode;
    for (let index = 0; index < item.length; index += 1) {
      const character = item.data[index];
      if (!character.trim()) continue;
      range.setStart(item, index);
      range.setEnd(item, index + 1);
      const cell = range.getBoundingClientRect();
      const baseline = cell.top - bounds.top + (cell.height + ascent - descent) / 2;
      drawing.fillText(character, cell.left - bounds.left, baseline);
    }
  }
  return {bounds, fontSize, width, height, pixels: drawing.getImageData(0, 0, width, height).data};
}

function makeGlyphAssembly(glyph, text, motion, origin) {
  const mask = glyphMask(glyph);
  if (!mask) return null;

  const {bounds, fontSize, width, height, pixels} = mask;
  const random = randomGenerator(4501 + glyph.textContent.length);
  const {ratio, min, max} = motion.spacing;
  const step = Math.round(limit(fontSize * ratio, min, max));
  const samples = [];
  for (let y = 1; y < height; y += step) {
    for (let x = 1; x < width; x += step) {
      const u = Math.min(width - 1, x + Math.floor(random() * step));
      const v = Math.min(height - 1, y + Math.floor(random() * step));
      if (pixels[(v * width + u) * 4 + 3] > 185) samples.push({x: u, y: v});
    }
  }
  const count = Math.min(samples.length, motion.cap);
  if (!count) return null;

  const particles = Array.from({length: count}, (_, index) => {
    const target = samples[Math.floor((index + random()) * samples.length / count)];
    const start = origin(target, bounds, fontSize, random, index);
    const distance = Math.hypot(target.x - start.x, target.y - start.y) || 1;
    const bend = (random() - .37) * Math.min(39, distance * .43);
    return {
      x: start.x,
      y: start.y,
      dx: target.x - start.x,
      dy: target.y - start.y,
      curlX: (start.y - target.y) / distance * bend,
      curlY: (target.x - start.x) / distance * bend,
      delay: random() * .26,
      arrive: .56 + random() * .33,
      size: .55 + random() ** 1.4 * 1.22,
      shade: Math.floor(random() * motion.colors.length),
      phase: random() * tau,
      flare: random() > .83,
    };
  });
  text.style.opacity = motion.opacityFloor;
  return {bounds, config: motion, particles, text, startedAt: performance.now()};
}

function startHeadingAssembly() {
  if (!headingCtx || reduce.matches || document.hidden) return;
  headingAssembly = makeGlyphAssembly(heading, heading, headingMotion, (target, bounds, fontSize, random) => {
    const theta = random() * tau;
    const distance = 11 + random() * Math.min(43, fontSize * .64);
    return {x: target.x + distance * Math.cos(theta), y: target.y + distance * Math.sin(theta) * .81};
  });
  if (!headingAssembly) return;

  placeGlyphCanvas(headingAssembly, headingCanvas, 60);
}

function placeGlyphCanvas(assembly, surface, margin) {
  const {width, height, left, top} = assembly.bounds;
  const parent = surface.parentElement;
  const origin = parent.getBoundingClientRect();
  const scale = Math.min(1.6, devicePixelRatio);
  surface.width = Math.ceil((width + margin * 2) * scale);
  surface.height = Math.ceil((height + margin * 2) * scale);
  surface.style.width = `${width + margin * 2}px`;
  surface.style.height = `${height + margin * 2}px`;
  surface.style.left = `${left - origin.left - parent.clientLeft - margin}px`;
  surface.style.top = `${top - origin.top - parent.clientTop - margin}px`;
  assembly.viewport = {scale, margin};
  surface.hidden = false;
}

function finishHeadingAssembly() {
  if (!headingAssembly) return;
  heading.style.removeProperty('opacity');
  headingCanvas.hidden = true;
  headingAssembly = null;
}

function startDigitAssembly() {
  if (!ctx || reduce.matches || document.hidden) return;
  const globe = canvas.getBoundingClientRect();
  digitAssembly = makeGlyphAssembly(digitGlyph, resultDigit, digitMotion, (target, bounds, fontSize, random, index) => {
    const source = random() < .78
      ? violetFunnel(random() * .81 + .10, animationTime)
      : driftingPoint(motes[index % motes.length], animationTime);
    const spread = .11;
    return {
      x: globe.left - bounds.left + (source.x + (random() - .5) * spread) * globe.width,
      y: globe.top - bounds.top + (source.y + (random() - .5) * spread) * globe.height,
    };
  });
  if (digitAssembly) digitAssembly.viewport = globe;
}

function finishDigitAssembly() {
  if (!digitAssembly) return;
  resultDigit.style.removeProperty('opacity');
  digitAssembly = null;
}

function startWishAssembly() {
  if (!wishCtx || reduce.matches || document.hidden) return;
  wishAssembly = makeGlyphAssembly(wishText, wishText, wishMotion, (target, bounds, fontSize, random) => {
    const distance = fontSize * (.45 + random() * .85);
    const direction = target.x < bounds.width * .5 ? -1 : 1;
    return {
      x: target.x + direction * distance * (.45 + random() * .55),
      y: target.y + (random() - .64) * distance * 1.5,
    };
  });
  if (wishAssembly) placeGlyphCanvas(wishAssembly, wishCanvas, 36);
}

function finishWishAssembly() {
  if (!wishAssembly) return;
  wishText.style.removeProperty('opacity');
  wishCanvas.hidden = true;
  wishAssembly = null;
}

function settleGlyphs() {
  finishHeadingAssembly();
  finishDigitAssembly();
  finishWishAssembly();
}

function paintGlyphAssembly(assembly, drawing, progress) {
  const {config, particles, text} = assembly;
  const textOpacity = smooth(config.textStart, .95, progress);
  text.style.opacity = blend(config.opacityFloor, 1, textOpacity);
  const bloom = blend(config.glowStart, 1, smooth(0, .14, progress)) * (1 - smooth(.57, 1, progress));
  if (bloom <= 0) return;

  drawing.globalCompositeOperation = 'lighter';
  for (const particle of particles) {
    const flight = 1 - (1 - smooth(particle.delay, particle.arrive, progress)) ** 1.35;
    const arc = Math.sin(flight * Math.PI);
    const x = particle.x + particle.dx * flight + particle.curlX * arc;
    const y = particle.y + particle.dy * flight + particle.curlY * arc;
    const flare = 0.7 + .3 * Math.sin(particle.phase + progress * 11);
    const radius = particle.size * config.sparkScale * (1 - .33 * flight);
    const strength = bloom * flare;
    if (particle.flare) {
      const diameter = radius * 8.5;
      drawing.globalAlpha = strength * .69;
      drawing.drawImage(config.light, x - diameter / 2, y - diameter / 2, diameter, diameter);
    }
    drawing.globalAlpha = strength;
    drawing.fillStyle = config.colors[particle.shade];
    const side = radius * 1.77;
    drawing.fillRect(x - side / 2, y - side / 2, side, side);
  }
}

function paintTextAssembly(now, assembly, drawing, finish) {
  if (!assembly) return;
  const progress = limit((now - assembly.startedAt) / assembly.config.duration);
  if (progress === 1) {
    finish();
    return;
  }
  const {scale, margin} = assembly.viewport;
  drawing.resetTransform();
  drawing.clearRect(0, 0, drawing.canvas.width, drawing.canvas.height);
  drawing.setTransform(scale, 0, 0, scale, margin * scale, margin * scale);
  paintGlyphAssembly(assembly, drawing, progress);
}

function paintDigitAssembly(now) {
  if (!digitAssembly) return;
  const progress = limit((now - digitAssembly.startedAt) / digitMotion.duration);
  if (progress === 1) {
    finishDigitAssembly();
    return;
  }
  const {bounds, viewport} = digitAssembly;
  const sx = canvas.width / viewport.width;
  const sy = canvas.height / viewport.height;
  ctx.setTransform(sx, 0, 0, sy, (bounds.left - viewport.left) * sx, (bounds.top - viewport.top) * sy);
  paintGlyphAssembly(digitAssembly, ctx, progress);
}

function updateHover(elapsed) {
  const ease = 1 - Math.exp(-elapsed * .014);
  hover.strength = blend(hover.strength, hover.targetStrength, ease);
  hover.x = blend(hover.x, hover.targetX, ease);
  hover.y = blend(hover.y, hover.targetY, ease);
}

function clearHover() {
  hover.targetStrength = 0;
}

function trackHover(event) {
  if (!finePointer.matches || reduce.matches || event.pointerType === 'touch') return;

  const rect = canvas.getBoundingClientRect();
  const x = (event.clientX - rect.left) / rect.width;
  const y = (event.clientY - rect.top) / rect.height;
  if ((x - .5) ** 2 + (y - .5) ** 2 >= .47 ** 2) {
    clearHover();
    return;
  }
  if (hover.targetStrength === 0 && hover.strength < .09) {
    hover.x = x;
    hover.y = y;
  }
  hover.targetX = x;
  hover.targetY = y;
  hover.targetStrength = 1;
}

function paintMotes(time, gather, rush, allowHover) {
  const response = allowHover ? hover.strength : 0;
  for (const mote of motes) {
    const drift = driftingPoint(mote, time * (1.17 + .78 * mote.depth));
    const ribbon = Math.sin(mote.phase + time * (1.1 + 1.9 * mote.speed));
    let x = drift.x + ribbon * .024 * mote.depth;
    let y = drift.y + Math.cos(drift.angle * 1.4 + time * .8) * .021 * mote.depth;
    let influence = 0;
    if (gather > 0) {
      const travel = (mote.offset + time * (.44 + mote.speed)) % 1;
      const route = mote.route ? violetFunnel : redStream;
      const trajectory = route(travel, time);
      const scatter = (.010 + mote.depth * .020) * ribbon;
      x = blend(x, trajectory.x + scatter, gather);
      y = blend(y, trajectory.y + scatter * .7, gather);
    }
    if (response > .015) {
      const dx = hover.x - x;
      const dy = hover.y - y;
      const proximity = 1 - smooth(.0025, .082, dx * dx + dy * dy);
      influence = response * proximity * (.44 + mote.depth * .56);
      x += (dx * .27 + dy * .35) * influence;
      y += (dy * .27 - dx * .35) * influence;
    }
    const shimmer = .28 + .72 * (.5 + .5 * Math.sin(time * (1.8 + mote.speed * 2) + mote.phase)) ** 2;
    const radius = .0008 + mote.depth ** 2 * .0027 + rush * .0012;
    const opacity = shimmer * mote.depth * (.53 + rush * .25) + influence * .28;
    ctx.fillStyle = rush > .26 && !mote.route ? '#ff8fba' : mote.depth > .8 ? '#e6c2ff' : '#ad7ced';
    if (mote.depth > .84 && opacity > .35) {
      ctx.globalAlpha = opacity * .12;
      ctx.beginPath();
      ctx.arc(x, y, radius * 2.35, 0, tau);
      ctx.fill();
    }
    ctx.globalAlpha = opacity;
    const side = radius * 1.77;
    ctx.fillRect(x - side / 2, y - side / 2, side, side);
  }
}

function paintOrb(now, time) {
  const drawing = scene.dataset.state === 'drawing';
  const progress = drawing ? limit((now - drawingStartedAt) / drawDuration) : 0;
  const gather = smooth(.04, .63, progress) * (1 - smooth(.74, 1, progress));
  const rush = smooth(.10, .47, progress) * (1 - smooth(.71, .985, progress));
  const afterglow = scene.dataset.state === 'result' && !reduce.matches
    ? 1 - smooth(0, 1000, now - resultStartedAt)
    : 0;

  ctx.setTransform(canvas.width, 0, 0, canvas.height, 0, 0);
  ctx.clearRect(0, 0, 1, 1);
  ctx.globalCompositeOperation = 'source-over';
  paintSmoke(time, gather, rush, afterglow);
  ctx.globalCompositeOperation = 'lighter';
  if (rush > .015) {
    paintBillows(time, progress, rush);
    paintVortex(time, progress, rush);
  }
  paintMotes(time, gather, rush, !drawing && !reduce.matches);
  paintDigitAssembly(now);
}

function draw(now) {
  drawFrame = 0;
  const interval = scene.dataset.state === 'drawing' ? 1000 / 60 : 1000 / 30;
  const elapsed = previousFrame ? Math.min(200, now - previousFrame) : interval;
  if (!reduce.matches && elapsed < interval - 1) {
    requestDraw();
    return;
  }
  previousFrame = now;
  animationTime += reduce.matches ? 0 : elapsed * .001;
  const time = reduce.matches ? 0 : animationTime;
  if (ctx) {
    updateHover(elapsed);
    paintOrb(now, time);
  }
  paintTextAssembly(now, headingAssembly, headingCtx, finishHeadingAssembly);
  paintTextAssembly(now, wishAssembly, wishCtx, finishWishAssembly);
  const ambientInterval = scene.dataset.state === 'drawing' ? 48 : 65;
  if (ambientCtx && (reduce.matches || now - previousAmbientDraw >= ambientInterval)) {
    paintAmbient(time, now);
    previousAmbientDraw = now;
  }
  if (!reduce.matches) requestDraw();
}

function requestDraw() {
  if (mobile.matches && (ctx || ambientCtx || headingAssembly || wishAssembly) && !drawFrame && !document.hidden) {
    drawFrame = requestAnimationFrame(draw);
  }
}

function resizeOrb() {
  // Only the moving mist and sparks use this bitmap. Glass, type and artwork stay sharp.
  const size = Math.min(440, Math.round(canvas.getBoundingClientRect().width * Math.min(devicePixelRatio, 1.25)));
  if (!size || (canvas.width === size && canvas.height === size)) return;
  canvas.width = canvas.height = size;
  requestDraw();
}

function resizeAmbient() {
  const {width, height} = ambient.getBoundingClientRect();
  if (!width || !height) return;
  ambientGlobe.x = width / 2;
  ambientGlobe.y = height / 2;
  ambientGlobe.size = stage.parentElement.clientWidth;
  previousAmbientDraw = -Infinity;
  ambientScale = Math.min(.75, Math.sqrt(144000 / (width * height)));
  const pixelWidth = Math.round(width * ambientScale);
  const pixelHeight = Math.round(height * ambientScale);
  if (ambient.width !== pixelWidth || ambient.height !== pixelHeight) {
    ambient.width = pixelWidth;
    ambient.height = pixelHeight;
  }
  requestDraw();
}

if (ctx) {
  new ResizeObserver(resizeOrb).observe(canvas);
  scene.addEventListener('pointermove', trackHover, {passive: true});
  scene.addEventListener('pointerleave', clearHover);
  scene.addEventListener('pointercancel', clearHover);
  finePointer.addEventListener('change', clearHover);
  resizeOrb();
}
if (ambientCtx) {
  const observer = new ResizeObserver(resizeAmbient);
  observer.observe(ambient);
  observer.observe(stage.parentElement);
  resizeAmbient();
}
if (ctx || ambientCtx || headingCtx || wishCtx) {
  window.addEventListener('resize', settleGlyphs, {passive: true});
  document.fonts?.addEventListener('loadingdone', settleGlyphs);
  reduce.addEventListener('change', () => {
    if (reduce.matches) settleGlyphs();
    clearHover();
    hover.strength = 0;
    previousFrame = 0;
    requestDraw();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      settleGlyphs();
      cancelAnimationFrame(drawFrame);
      drawFrame = 0;
      previousFrame = 0;
      clearHover();
      hover.strength = 0;
    } else {
      requestDraw();
    }
  });
}
startHeadingAssembly();
requestDraw();
