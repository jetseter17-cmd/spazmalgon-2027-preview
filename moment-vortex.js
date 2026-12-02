'use strict';

// The two gas sheets are generated from a folded density field. Only their light
// and the moving stardust are painted; the clear parts expose the scene behind.
function createMomentVortex(canvas) {
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return null;
  const tau = Math.PI * 2;
  const clamp = value => Math.max(0, Math.min(1, value));
  const mix = (a, b, amount) => a + (b - a) * amount;
  const smooth = value => { const t = clamp(value); return t * t * (3 - 2 * t); };

  let seed = 20271206;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  function surface(size) {
    const layer = document.createElement('canvas');
    layer.width = layer.height = size;
    return layer;
  }

  // The sandbox uses a seeded, smoothly interpolated 64 × 64 noise tile.
  const field = Float32Array.from({ length: 4096 }, random);
  function noise(x, y) {
    const ix = Math.floor(x), iy = Math.floor(y);
    let u = x - ix, v = y - iy;
    u = u * u * (3 - 2 * u);
    v = v * v * (3 - 2 * v);
    const a = (iy & 63) << 6, b = ((iy + 1) & 63) << 6;
    const c = ix & 63, d = (ix + 1) & 63;
    return mix(mix(field[a + c], field[a + d], u), mix(field[b + c], field[b + d], u), v);
  }

  const eddies = [
    [-.72, .12, .29, 2.85], [.72, -.24, .29, -2.35], [.30, .67, .25, 2.65],
    [-.31, -.65, .21, -2.15], [.75, .24, .19, 2.2], [-.53, .53, .18, -1.6]
  ];
  const cold = [[40, 43, 155], [63, 117, 245], [154, 246, 255]];
  const warm = [[74, 39, 150], [167, 73, 226], [255, 188, 247]];

  function gasSheets() {
    const side = 388;
    // The alternate colourways let the balance dial recolour the whole globe,
    // including the opposite bank, without regenerating textures while dragging.
    const sheets = Array.from({ length: 4 }, () => surface(side));
    const contexts = sheets.map(layer => layer.getContext('2d'));
    const rasters = contexts.map(g => g.createImageData(side, side));
    for (let y = 0; y < side; y++) {
      for (let x = 0; x < side; x++) {
        const px = (x + .5) * 2 / side - 1, py = (y + .5) * 2 / side - 1;
        const radius = Math.hypot(px, py);
        if (radius >= .993 || radius < .045) continue;
        // Advect the field backwards through six local vortices. Folds curl
        // around the bright knots instead of tracing complete circular orbits.
        let u = px, v = py;
        for (const [cx, cy, width, spin] of eddies) {
          const dx = u - cx, dy = v - cy, d = (dx * dx + dy * dy) / (width * width);
          if (d > 4.5) continue;
          const angle = spin * (Math.exp(-d) - .011109);
          const co = Math.cos(angle), si = Math.sin(angle);
          u = cx + dx * co - dy * si;
          v = cy + dx * si + dy * co;
        }
        u += .17 * (noise(3 * u + 8.3, 3 * v + 3.1) - .5);
        v += .16 * (noise(3 * u - 1.3, 3 * v + 6.7) - .5);
        const r = Math.hypot(u, v), a = Math.atan2(v, u);
        const bend = .078 * Math.sin(2 * a + .95) + .048 * Math.sin(4 * a - 1.4);
        const main = r - (.759 + bend + .061 * Math.cos(3 * a + .4));
        const veil = r - (.846 + .7 * bend + .088 * Math.sin(3 * a - .7));
        const inner = r - (.667 - .095 * Math.sin(2 * a + .43) + .070 * Math.cos(4 * a));
        const stretched = 9.0 * main;
        const longitudinal = 3.2 * u - 1.9 * v;
        const roll = noise(longitudinal + 7, stretched + 11);
        const body = noise(3.9 * u + 13.2, 3.9 * v - 4.1);
        const small = noise(12 * u + body, 12 * v + roll);
        const grain = noise(31.3 * u, 31.3 * v);
        const drift = noise(longitudinal * 2.2 + 5.2 * roll, stretched * 2.85 + small);
        const strand = noise(longitudinal * 3.8 + 4.1 * drift, stretched * 4.3 + .8 * roll);
        const warp = .069 * (roll - .5) + .028 * (drift - .5) + .012 * (strand - .5);
        const d0 = main + warp, d1 = veil - warp, d2 = inner + warp;
        // A broad scattering lobe and a narrow caustic at the lip of each fold.
        const broad = .53 * Math.exp(-d0*d0 / .020) + .31 * Math.exp(-d1*d1 / .014)
          + .21 * Math.exp(-d2*d2 / .010);
        const filament = Math.exp(-Math.abs(d0) * 80) + .63 * Math.exp(-Math.abs(d1) * 99)
          + .43 * Math.exp(-Math.abs(d2) * 115);
        const billow = noise(2.7 * longitudinal + .8 * small, d0 * 21.3 + roll * 2.4);
        const lace = noise(5.3 * longitudinal + 1.7 * billow, d1 * 35 + drift * 2);
        const fold = Math.pow(1 - Math.abs(2 * billow - 1), 6);
        const thread = Math.pow(1 - Math.abs(2 * lace - 1), 9);
        const fringe = broad * (.74 * fold + .47 * thread) * (.30 + .70 * strand);
        const knots = Math.exp(-((px - .53)**2 + (py - .58)**2) / .062)
          + .65 * Math.exp(-((px + .70)**2 + (py - .23)**2) / .068);
        const clump = .40 + .91 * body + .22 * knots;
        const dustMist = Math.exp(-((r - .58) ** 2) / .064) * (.2 + .8 * body)
          * (.35 + .65 * drift);
        // Two fine, wavering filaments from the outer folds continue into the funnel.
        const innerAngle = Math.atan2(py, px) + 2.1 * Math.log(radius) + .42 * (drift - .5);
        const wisp = Math.exp(-7 * Math.abs(Math.sin(innerAngle))) * (.25 + .75 * small)
          * smooth((radius - .045) / .15) * smooth((.76 - radius) / .22);
        const light = clamp(clump * (broad * (.45 + .40 * roll) + .55 * filament + .32 * fringe) + .42 * wisp);
        const bankAlpha = (broad * (.38 + body * .56) + filament * .41 + fringe * .40 + .22 * dustMist)
          * clump * smooth((radius - .23) / .23);
        const alpha = clamp(bankAlpha + .45 * wisp) * smooth((.996 - radius) / .095);
        const split = smooth(.5 + (-px + .12 * py + .10 * Math.sin(7 * py)) * 1.55);
        const index = (y * side + x) * 4;
        for (let k = 0; k < rasters.length; k++) {
          const tint = k % 2 ? warm : cold;
          const data = rasters[k].data;
          const hue = clamp(light * .96 + .035 * grain);
          const hot = smooth((hue - .57) / .45);
          for (let c = 0; c < 3; c++) {
            const mid = mix(tint[0][c], tint[1][c], smooth(hue * 1.32));
            data[index+c] = mix(mid, tint[2][c], hot);
          }
          data[index + 3] = 255 * alpha * (k < 2 ? split : 1 - split);
        }
      }
    }
    contexts.forEach((g, index) => g.putImageData(rasters[index], 0, 0));
    return sheets;
  }

  function starSprite(color) {
    const layer = surface(52), g = layer.getContext('2d');
    const ink = g.createRadialGradient(26, 26, 0, 26, 26, 25);
    ink.addColorStop(0, '#fff');
    ink.addColorStop(.05, '#fff');
    ink.addColorStop(.13, color + 'e8');
    ink.addColorStop(.31, color + '64');
    ink.addColorStop(.60, color + '20');
    ink.addColorStop(1, color + '00');
    g.fillStyle = ink;
    g.fillRect(0, 0, 52, 52);
    return layer;
  }

  const coreMask = surface(192);
  const maskCtx = coreMask.getContext('2d');
  const maskInk = maskCtx.createRadialGradient(96, 96, 0, 96, 96, 82);
  maskInk.addColorStop(0, '#fff');
  maskInk.addColorStop(.24, '#fff');
  maskInk.addColorStop(.50, '#ffffffcf');
  maskInk.addColorStop(.80, '#ffffff35');
  maskInk.addColorStop(1, '#ffffff00');
  maskCtx.fillStyle = maskInk;
  maskCtx.fillRect(0, 0, coreMask.width, coreMask.height);

  let sheets, glows;
  const starColors = ['#7aa7ff', '#94dfff', '#cc9af6', '#ffd0f6'];
  const knots = [-2.32, 2.75, 2.13, -.64, .75, 1.45];
  const motes = Array.from({ length: 1080 }, () => {
    const knot = random() < .47 ? Math.floor(random() * knots.length) : -1;
    const spread = random() + random() + random() - 1.5;
    const angle = knot < 0 ? random() * tau : knots[knot] + .25 * spread;
    const depth = random();
    return {
      angle, scatter: (random() + random() + random() - 1.5) * (knot < 0 ? 1 : .65),
      lane: random(), phase: random() * tau, flare: random(), energy: random(), depth,
      travel: knot < 0 ? .45 + .40 * depth : .54 + .025 * knot + .035 * depth
    };
  });
  let width = 0, height = 0, previousTime = null, dustTime = 0, fogTime = 0;
  const pointer = { x: 0, y: 0, targetX: 0, targetY: 0, strength: 0, targetStrength: 0 };

  function setPointer(x, y) {
    const px = 2 * x - 1, py = 2 * y - 1;
    if (!Number.isFinite(x) || !Number.isFinite(y) || px * px + py * py > 1) {
      pointer.targetStrength = 0;
      return;
    }
    if (pointer.strength < .015) {
      pointer.x = px;
      pointer.y = py;
    }
    pointer.targetX = px;
    pointer.targetY = py;
    pointer.targetStrength = 1;
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    width = Math.round(rect.width * dpr);
    height = Math.round(rect.height * dpr);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
  }

  function paintBank(bank, weight, tint, s) {
    if (weight <= .001) return;
    const side = bank === 0 ? -1 : 1;
    // The leading folds and the diffuse wake turn out of phase. The slight
    // stretch reads as flowing gas while leaving the enclosing glass still.
    const drift = .12 * s.motion * Math.sin(fogTime * .77 + side);
    const angle = fogTime * .16 + drift + side * (s.twist - .55) * .63;
    ctx.save();
    ctx.rotate(angle);
    const breath = .016 * Math.sin(fogTime * .68 + side) * s.motion;
    ctx.scale(1 + breath, 1 - breath);
    ctx.globalAlpha = weight * .49 * s.fog;
    ctx.save();
    ctx.rotate(side * (.08 + .19 * s.twist) + .07 * Math.sin(fogTime * .92 + side));
    ctx.scale(.96, 1.015);
    ctx.drawImage(sheets[bank * 2 + tint], -1, -1, 2, 2);
    ctx.restore();
    ctx.globalAlpha = weight * Math.min(1, 1.55 * s.fog);
    ctx.drawImage(sheets[bank * 2 + tint], -1, -1, 2, 2);
    ctx.restore();
  }

  const projected = { x: 0, y: 0, angle: 0, opacity: 1, cycle: 0, influence: 0 };
  function project(p, t, s, out) {
    const travel = p.angle + t * p.travel;
    const centre = .72 + .066 * Math.sin(travel * 2 + 1) + .061 * Math.cos(travel * 3 + .4);
    const wobble = Math.sin(travel * 4 + p.phase) * .036 + Math.sin(travel * 6.4 - p.phase) * .015;
    const spread = p.lane < .78 ? .11 : .24;
    let r = Math.min(.985, Math.max(.25, centre + spread * p.scatter + wobble * s.motion
      + .046 * Math.sin(travel * 1.6 + p.phase)));
    let a = travel + (r - .73) * (1.65 + 6.8 * s.twist) + wobble * 2.3 * s.motion;
    // At low pull only the innermost streams peel away from the circular current.
    // Their age is staggered, so individual grains renew instead of resetting a ring.
    const capture = smooth(((s.inflow ?? .45) - .72 * p.lane) / .28);
    out.cycle = 0;
    out.opacity = 1;
    if (capture > 0) {
      const age = p.phase / tau + t * (.084 + .058 * p.depth);
      out.cycle = Math.floor(age);
      const life = age - out.cycle;
      const inward = life ** 1.6;
      r = mix(r, mix(Math.min(.96, r + .09), .045 + .065 * p.depth, inward), capture);
      a += capture * inward * (1.15 + 3.2 * s.twist);
      const fade = smooth(life / .095) * smooth((1 - life) / .16);
      out.opacity = mix(1, fade, smooth(capture * 4));
    }
    out.x = Math.cos(a) * r;
    out.y = Math.sin(a) * r;
    out.angle = a;
    out.influence = 0;
    if (pointer.strength > .001) {
      const dx = out.x - pointer.x, dy = out.y - pointer.y;
      const vicinity = clamp(1 - (dx * dx + dy * dy) / .24);
      if (vicinity > 0) {
        const influence = vicinity * vicinity * pointer.strength;
        const turn = influence * (1.85 + .25 * Math.sin(t + p.phase));
        const co = Math.cos(turn), si = Math.sin(turn), pull = 1 - .30 * influence;
        out.x = pointer.x + (dx * co - dy * si) * pull;
        out.y = pointer.y + (dx * si + dy * co) * pull;
        out.influence = influence;
      }
    }
  }

  function paintDust(s) {
    const count = Math.round(motes.length * s.density);
    for (let i = 0; i < count; i++) {
      const p = motes[i];
      project(p, dustTime, s, projected);
      const x = projected.x, y = projected.y;
      const coolSide = .5 - .5 * Math.cos(projected.angle - fogTime * .16);
      const warm = coolSide - 2 * (s.balance - .5) < p.energy * .24 + .38;
      const tint = (warm ? 2 : 0) + (p.flare > .65 ? 1 : 0);
      const wave = .78 + .22 * Math.sin(dustTime * 1.37 + p.phase);
      const birthCycle = projected.cycle;
      const alpha = clamp((.24 + .61 * p.energy) * wave * projected.opacity * (1 + .65 * projected.influence));
      const r = (.0010 + .0034 * p.flare ** 3) * (.35 + 1.85 * s.size) * (.75 + p.depth * .5);
      if (s.trail > .005 && s.speed > 0) {
        const exposure = (.018 + .46 * p.flare ** 1.5) * s.trail ** 3.4 * (.38 + s.speed);
        const segments = s.trail > .63 ? 3 : 1;
        let headX = x, headY = y;
        ctx.strokeStyle = starColors[tint];
        for (let j = 1; j <= segments; j++) {
          const fraction = j / segments;
          project(p, dustTime - exposure * fraction, s, projected);
          if (projected.cycle !== birthCycle) break;
          const taper = 1 - .7 * (j - 1) / segments;
          ctx.lineWidth = r * 1.16 * taper;
          ctx.globalAlpha = alpha * .57 * taper;
          ctx.beginPath();
          ctx.moveTo(headX, headY); ctx.lineTo(projected.x, projected.y); ctx.stroke();
          headX = projected.x; headY = projected.y;
        }
      }
      if (p.flare > .957) {
        const spread = r * (p.flare > .988 ? 13 : 7);
        ctx.globalAlpha = alpha * .95;
        ctx.drawImage(glows[tint], x - spread, y - spread, 2 * spread, 2 * spread);
      }
      ctx.fillStyle = starColors[tint];
      ctx.globalAlpha = alpha;
      ctx.beginPath(); ctx.arc(x, y, r, 0, tau); ctx.fill();
    }
  }

  function draw(time, s) {
    if (!ctx || !width || !height) return;
    if (!sheets) {
      sheets = gasSheets();
      glows = starColors.map(starSprite);
    }
    const dt = previousTime === null ? time : Math.max(0, time - previousTime);
    previousTime = time;
    const follow = 1 - Math.exp(-10 * dt);
    pointer.x = mix(pointer.x, pointer.targetX, follow);
    pointer.y = mix(pointer.y, pointer.targetY, follow);
    pointer.strength = mix(pointer.strength, pointer.targetStrength, 1 - Math.exp(-7 * dt));
    dustTime += dt * s.speed * .60;
    fogTime += dt * s.rotation * .68;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.setTransform(width / 2, 0, 0, height / 2, width / 2, height / 2);
    ctx.save();
    ctx.beginPath(); ctx.arc(0, 0, .998, 0, tau); ctx.clip();
    ctx.globalCompositeOperation = 'lighter';
    const warmLeft = clamp((s.balance - .5) * 2), coolRight = clamp((.5 - s.balance) * 2);
    paintBank(0, 1 - warmLeft, 0, s);
    paintBank(0, warmLeft, 1, s);
    paintBank(1, coolRight, 0, s);
    paintBank(1, 1 - coolRight, 1, s);
    paintDust(s);
    ctx.globalCompositeOperation = 'destination-out';
    ctx.globalAlpha = s.coreTransparency ?? .64;
    ctx.drawImage(coreMask, -1, -1, 2, 2);
    ctx.restore();
  }

  resize();
  return { draw, resize, setPointer };
}

function createMomentTuner(root, onChange, particleCapacity) {
  const tuner = root.querySelector('.moment-tune');
  const groups = [
    ['Частицы', [
      ['size', 'Размер', 0], ['density', 'Количество', 1344], ['speed', 'Скорость', 100],
      ['trail', 'Длина хвоста', 25], ['motion', 'Турбулентность', 100],
    ]],
    ['Туманность', [
      ['fog', 'Плотность', 52], ['rotation', 'Скорость вращения', 100],
    ]],
    ['Спираль', [
      ['inflow', 'Втягивание к центру', 0], ['coreTransparency', 'Прозрачность центра', 70],
      ['twist', 'Закрутка', 0], ['balance', 'Голубой / розовый', 50],
    ]],
  ];
  groups.unshift(['Объём', [
    ['obliquity', 'Наклон орбит', 100], ['shear', 'Разница скоростей', 100],
  ]]);
  const storageKey = 'spazmalgon.moment.vortex.' + particleCapacity + '.fast-1344';
  const countFormat = new Intl.NumberFormat('ru-RU');
  const maximum = key => key === 'density' ? particleCapacity : 100;
  const settings = {};
  const defaults = {};
  let stored;
  try {
    stored = JSON.parse(localStorage.getItem(storageKey));
    if (!stored) {
      const previous = JSON.parse(localStorage.getItem('spazmalgon.moment.vortex.' + particleCapacity + '.test-6826'));
      if (previous) {
        stored = { ...previous };
        delete stored.density;
        delete stored.trail;
      }
    }
  } catch {}
  for (const [, parameters] of groups) {
    for (const [key, , initial] of parameters) {
      defaults[key] = initial / maximum(key);
      const saved = stored?.[key];
      settings[key] = Number.isFinite(saved) && saved >= 0 && saved <= 1
        ? Math.round(saved * maximum(key)) / maximum(key) : defaults[key];
    }
  }
  function updateGlassTint() {
    root.style.setProperty('--moment-core-opacity', String(1 - settings.coreTransparency));
  }
  updateGlassTint();
  if (!tuner || new URLSearchParams(location.search).get('tune') !== '1') {
    if (tuner) tuner.hidden = true;
    return { settings };
  }
  const panel = tuner.querySelector('.moment-tune-panel');
  const toggle = tuner.querySelector('.moment-tune-toggle');
  const fields = new Map();
  for (const [name, parameters] of groups) {
    const group = document.createElement('fieldset');
    group.className = 'moment-tune-group';
    const legend = document.createElement('legend');
    legend.textContent = name;
    group.append(legend);
    for (const [key, title] of parameters) {
      const field = document.createElement('div');
      field.className = 'moment-tune-field';
      const input = document.createElement('input');
      input.type = 'range';
      input.min = '0';
      input.max = String(maximum(key));
      input.step = '1';
      input.dataset.param = key;
      input.id = 'moment-tune-' + key;
      const label = document.createElement('label');
      label.htmlFor = input.id;
      label.textContent = title;
      const value = document.createElement('span');
      value.className = 'moment-tune-value';
      value.setAttribute('aria-hidden', 'true');
      field.append(label, value, input);
      fields.set(key, { input, value });
      group.append(field);
    }
    tuner.querySelector('.moment-tune-controls').append(group);
  }

  function render(key) {
    const { input, value } = fields.get(key);
    const position = Math.round(settings[key] * maximum(key));
    input.value = String(position);
    input.style.setProperty('--tune-fill', (settings[key] * 100) + '%');
    if (key === 'density') {
      value.textContent = countFormat.format(position);
      input.setAttribute('aria-valuetext', value.textContent);
      return;
    }
    const percent = position;
    const balance = key === 'balance';
    value.textContent = balance ? (100 - percent) + ' / ' + percent : percent + '%';
    input.setAttribute('aria-valuetext', balance
      ? 'Голубой ' + (100 - percent) + '%, розовый ' + percent + '%'
      : percent + '%');
  }

  function save() {
    let saved;
    try { saved = JSON.parse(localStorage.getItem(storageKey)); } catch {}
    try {
      localStorage.setItem(storageKey, JSON.stringify({ ...saved, ...settings }));
    } catch {}
  }

  function setOpen(open) {
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    toggle.querySelector('span').textContent = open ? 'Свернуть' : 'Настройки';
  }

  function closeOnEscape(event) {
    if (event.key === 'Escape' && !panel.hidden && tuner.getClientRects().length) {
      setOpen(false);
      toggle.focus({ preventScroll: true });
    }
  }

  panel.addEventListener('input', event => {
    const key = event.target.dataset.param;
    if (!fields.has(key)) return;
    settings[key] = event.target.valueAsNumber / maximum(key);
    render(key);
    if (key === 'coreTransparency') updateGlassTint();
    onChange(settings);
  });
  // Native range controls commit on pointer release and after keyboard steps.
  panel.addEventListener('change', save);
  tuner.querySelector('.moment-tune-reset').addEventListener('click', () => {
    Object.assign(settings, defaults);
    updateGlassTint();
    fields.forEach((field, key) => render(key));
    save();
    onChange(settings);
  });
  toggle.addEventListener('click', () => setOpen(panel.hidden));
  document.addEventListener('keydown', closeOnEscape);
  fields.forEach((field, key) => render(key));
  tuner.hidden = false;
  setOpen(true);
  return { settings };
}
