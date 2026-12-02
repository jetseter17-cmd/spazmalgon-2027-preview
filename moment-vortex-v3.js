export const particleCapacity = 8400;

const cameraDistance = 3.1;
const focalLength = Math.sqrt(cameraDistance * cameraDistance - 1);

// Coordinates are in the glass sphere's unit volume. Positive z faces the viewer.
// A parcel moves in its own slowly precessing plane; the renderer supplies the camera.
function createGlobeFlow() {
  const count = particleCapacity;
  const tau = 2 * Math.PI;
  const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));
  const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
  let randomState = 0x4fe2811b;
  function random() {
    randomState = (Math.imul(randomState, 1664525) + 1013904223) >>> 0;
    return randomState / 4294967296;
  }

  const field = Float32Array.from({ length: 1024 }, random);
  function noise(x) {
    const i = Math.floor(x), f = x - i;
    const a = field[i & 1023], b = field[(i + 1) & 1023];
    return a + (b - a) * f * f * (3 - 2 * f);
  }

  const knots = [0.64, 1.65, 2.85, 3.78, 4.93, 5.85];
  const parcels = Array.from({ length: count }, () => {
    const strand = random() < .5 ? -1 : 1;
    const k = Math.floor(random() * knots.length);
    const population = random();
    const filament = population < .35;
    const outer = population >= .68;
    const spread = random() + random() + random() - 1.5;
    const longitude = filament ? knots[k] + .24 * spread : tau * random();
    // Cube-root radial sampling fills the interior at constant volume density.
    // The mantle adds ice near the glass, including outside the cloud banks.
    let meanRadius = .962 * Math.cbrt(random());
    if (filament) meanRadius = .75 + .06 * Math.sin(knots[k] * 2.4) + .09 * spread;
    if (outer) meanRadius = .864 + .113 * Math.sqrt(random());
    const lat = (filament ? .25 : .42) * (2 * random() - 1);
    // Diffuse parcels sample normals over the whole sphere. The two streams
    // retain narrower, distinct normals and change orientation through time.
    const tilt = filament ? strand * (.54 + .23 * Math.cos(longitude) + .39 * random())
      : strand * Math.acos(2 * random() - 1);
    const axisAzimuth = strand < 0 ? -.66 : .72;
    const azimuth = filament ? axisAzimuth + .31 * (2 * random() - 1) : tau * random();
    const phase = random() * tau;
    return {
      strand, longitude, meanRadius, lat, tilt, azimuth, outer, filament,
      phase, noiseId: filament ? k * 7.31 + random() * .85 : random() * 443,
      lane: outer ? .74 + .26 * random() : random(), birth: random(), lifespan: 17 + 20 * random(),
      innerRadius: .065 + random() * .10, rate: .19 + .025 * random(),
      lightId: random() * 977, lightRate: .36 + 1.15 * random(),
      seed: random(), sizeSeed: random(), kindSeed: random(),
      phaseNow: longitude, omega: 0, lastTime: 0,
      lightTick: -Infinity, light0: 0, light1: 0, tint0: 0, tint1: 0
    };
  });

  // Breathing has a coherent, wide component along a filament and a smaller
  // irregular component from local pressure. Capture peels only some parcels away.
  function radiusAt(p, t, capture, motion) {
    const pattern = p.longitude + p.strand * t * .13;
    const broad = .091 * Math.sin(pattern * 2.11 + .35 * Math.sin(t * .21 + p.phase))
      + .061 * Math.cos(pattern * 3.17 + p.noiseId * .23);
    const pressure = .19 * (noise(p.noiseId + t * .27) - .5)
      + .085 * (noise(p.lightId + t * .59) - .5);
    const displacement = (.42 + .58 * motion) * broad + motion * pressure;
    const envelope = clamp(p.meanRadius + (p.outer ? .24 : .93) * displacement, .065, .984);
    if (!capture) return envelope;
    const age = p.birth + t / p.lifespan;
    const life = age - Math.floor(age);
    const pinch = life * life * (1.35 - .35 * life);
    const falling = envelope + .024 * (1 - life) - pinch * (envelope - p.innerRadius);
    return Math.min(.984, envelope + capture * (falling - envelope));
  }

  function angularRate(p, radius, shear) {
    // Smooth inverse-radius rotation, capped near the sink. Radius here is the
    // current 3D orbital radius, including the breathing and inward advection.
    const relative = .78 / Math.max(.25, radius);
    return p.rate * (1 + shear * (relative * Math.sqrt(relative) - 1));
  }

  function incidentLight(p, t) {
    return .22 + .61 * noise(p.lightId + t * p.lightRate)
      + .20 * noise(p.noiseId + 85 + t * (.29 + .59 * p.seed));
  }

  function sample(index, time, s, out) {
    const p = parcels[index];
    const motion = s.motion ?? .45, shear = s.shear ?? .68;
    const tiltSpread = s.obliquity ?? .70;
    const twist = s.twist ?? .55, inflow = s.inflow ?? .45;
    const capture = ease((inflow - .72 * p.lane) / .28);
    if (time < p.lastTime) {
      p.lastTime = 0;
      p.phaseNow = p.longitude;
      p.omega = 0;
    }
    const dt = time - p.lastTime;
    const radius = radiusAt(p, time, capture, motion);
    if (!p.omega) p.omega = angularRate(p, radiusAt(p, 0, capture, motion), shear);
    // Usual frames take one step. A newly visible subset can catch up after a
    // change in density. Integrating shear preserves phase while the dial moves.
    if (dt > 0) {
      const steps = Math.max(1, Math.min(36, Math.ceil(dt / .40)));
      const step = dt / steps;
      const response = 1 - Math.exp(-3.1 * step);
      for (let n = 0; n < steps; n++) {
        const r = n === steps - 1 ? radius : radiusAt(p, p.lastTime + (n + 1) * step, capture, motion);
        const target = angularRate(p, r, shear);
        p.phaseNow += target * step + (p.omega - target) * response / 3.1;
        p.omega += (target - p.omega) * response;
      }
      p.lastTime = time;
    }

    const age = p.birth + time / p.lifespan;
    const life = age - Math.floor(age);
    const a = p.phaseNow + (radius - .76) * (.36 + 2.35 * twist)
      + capture * life * life * (.50 + 1.7 * twist);
    const latitude = p.lat + (.085 + .14 * motion) * Math.sin(2 * a + p.strand * .78)
      + .12 * Math.sin(3 * a - time * .14 + p.phase * .25)
      + .14 * motion * (noise(p.noiseId + .21 * time) - .5);
    const parallel = radius * Math.cos(latitude);
    const u = parallel * Math.cos(a), v = parallel * Math.sin(a), w = radius * Math.sin(latitude);

    // Independent rotations about x and z. A slow precession about y keeps the
    // fronts interleaving instead of projecting a fixed set of concentric rings.
    const tilt = (p.filament ? .19 + .93 * tiltSpread : .27 + 1.04 * tiltSpread) * p.tilt
      + tiltSpread * (.21 * Math.sin(time * .10 + p.strand * 1.5) + .12 * Math.sin(time * .23 + p.phase));
    const azimuth = p.azimuth + tiltSpread * .26 * Math.sin(time * .078 + p.strand * 1.4);
    const yaw = (.13 + .42 * tiltSpread) * Math.sin(time * .095 + p.strand * .91 + .1 * p.phase);
    const ci = Math.cos(tilt), si = Math.sin(tilt);
    const v1 = v * ci - w * si, w1 = v * si + w * ci;
    const ca = Math.cos(azimuth), sa = Math.sin(azimuth);
    const x2 = u * ca - v1 * sa;
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    out.x = x2 * cy + w1 * sy;
    out.y = u * sa + v1 * ca;
    out.z = w1 * cy - x2 * sy;

    const activeCycle = capture > 0;
    out.cycle = activeCycle ? Math.floor(age) : 0;
    // At a recycle both sides vanish. Inflow=0 has no age discontinuity.
    out.opacity = activeCycle ? ease(life / .065) * ease((1 - life) / .12) : 1;
    // Optical fluctuations change much slower than geometry. Interpolate two
    // lighting samples per grain, staggering the work by its own random phase.
    const lightTime = time * 8 + p.seed, tick = Math.floor(lightTime);
    if (tick !== p.lightTick) {
      const t0 = (tick - p.seed) / 8;
      p.light0 = tick === p.lightTick + 1 ? p.light1 : incidentLight(p, t0);
      p.tint0 = tick === p.lightTick + 1 ? p.tint1 : noise(p.noiseId * .83 + .13 * t0);
      p.light1 = incidentLight(p, t0 + .125);
      p.tint1 = noise(p.noiseId * .83 + .13 * (t0 + .125));
      p.lightTick = tick;
    }
    const f = lightTime - tick, currentColour = p.tint0 + f * (p.tint1 - p.tint0);
    out.tint = clamp(.5 + .45 * out.x + .115 * p.strand + .26 * (currentColour - .5));
    out.shimmer = clamp(p.light0 + f * (p.light1 - p.light0));
    out.seed = p.seed;
    out.sizeSeed = p.sizeSeed;
    out.kindSeed = p.kindSeed;
    return out;
  }

  return { count, sample };
}
// Rasterise both depth passes into a small reusable surface. At globe scale most
// crystals occupy a few pixels. Thousands of individual transformed canvas draws
// and per-segment strokes cost considerably more than their actual coverage.
function createVolumeDust() {
  const flow = createGlobeFlow();
  const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));
  const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
  const cell = 32, kinds = 6, shades = 64, levels = 16;
  const stops = [[84,208,255], [127,178,255], [177,161,255], [226,151,248], [255,173,235]];
  const palette = new Uint32Array(shades * levels);
  for (let k = 0; k < shades; k++) {
    const at = k / (shades - 1) * (stops.length - 1);
    const left = Math.min(stops.length - 2, Math.floor(at));
    const color = stops[left].map((c, i) => c + (stops[left + 1][i] - c) * (at - left));
    for (let face = 0; face < levels; face++) {
      const lift = .64 * face / (levels - 1);
      const [r, g, b] = color.map(c => Math.round(c + (255 - c) * lift));
      palette[k * levels + face] = r | (g << 8) | (b << 16);
    }
  }

  // A small alpha/material atlas, sampled directly in the projected frame of
  // each grain. Lighting remains independent of the chosen continuous hue.
  const source = document.createElement('canvas');
  source.width = cell * kinds; source.height = cell;
  const brush = source.getContext('2d');
  function polygon(vertices, light) {
    brush.fillStyle = 'rgb(' + light + ' 0 0)';
    brush.beginPath(); brush.moveTo(vertices[0], vertices[1]);
    for (let i = 2; i < vertices.length; i += 2) brush.lineTo(vertices[i], vertices[i + 1]);
    brush.closePath(); brush.fill();
  }
  for (let k = 0; k < kinds; k++) {
    brush.setTransform(cell/48, 0, 0, cell/48, (k + .5) * cell, .5 * cell);
    if (k === 0) {
      polygon([-16,-5,-9,-16,7,-13,15,-3,13,9,-3,15,-15,8], 52);
      polygon([-13,-6,-8,-15,5,-12,0,-5], 165);
    } else if (k === 1) {
      polygon([-21,0,-6,-8,14,-6,21,-1,5,7,-9,6], 72);
      polygon([-15,-1,-6,-7,14,-5,3,-1], 222);
    } else if (k === 2) {
      brush.fillStyle = 'rgb(135 0 0)';
      brush.beginPath(); brush.moveTo(-21,5);
      brush.quadraticCurveTo(-3,-10,21,-5); brush.quadraticCurveTo(3,-4,-7,4);
      brush.quadraticCurveTo(-13,6,-21,5); brush.fill();
    } else if (k === 3) {
      polygon([-18,3,-5,-15,12,-11,18,0,3,14,-12,10], 54);
      polygon([-18,3,-5,-15,12,-11,2,-2], 249);
      polygon([2,-2,12,-11,18,0,3,14], 112);
    } else {
      const glow = brush.createRadialGradient(0,0,0,0,0,23);
      glow.addColorStop(0, k === 4 ? 'rgba(125,0,0,.68)' : 'rgb(255 0 0)');
      glow.addColorStop(.31, k === 4 ? 'rgba(65,0,0,.47)' : 'rgba(120,0,0,.31)');
      glow.addColorStop(1, 'rgba(28,0,0,0)');
      brush.fillStyle = glow; brush.fillRect(-24,-24,48,48);
      if (k === 5) polygon([-22,1,-2,-1,0,-15,2,-1,22,0,2,2,0,13,-2,2], 245);
    }
  }
  const pixels = brush.getImageData(0,0,source.width,cell).data;
  const mask = new Uint8Array(cell * cell * kinds), facet = new Uint8Array(mask.length);
  for (let k = 0; k < kinds; k++) {
    for (let y = 0; y < cell; y++) {
      for (let x = 0; x < cell; x++) {
        const d = (k * cell + y) * cell + x, src = 4 * (y * source.width + k * cell + x);
        mask[d] = pixels[src + 3]; facet[d] = pixels[src] >> 4;
      }
    }
  }

  const layer = document.createElement('canvas');
  const ink = layer.getContext('2d');
  let width = 0, height = 0, image, rgba;
  const depthBins = 32;
  const first = new Int32Array(depthBins), next = new Int32Array(flow.count);
  const motes = Array.from({length: flow.count}, (_, i) => ({
    index: i, age: 0, cycle: -1, x: 0, y: 0, angle: 0, tint: 0, kind: 0, radius: 0,
    alpha: 0, stretch: 1, haze: 0, glint: 0, hasTrail: false, cosine: 1, sine: 0
  }));
  const sample = {}, memory = 9, samplesPerTrail = 3;
  const pastX = new Float32Array(flow.count * memory), pastY = new Float32Array(pastX.length);
  const stamps = new Float64Array(memory), slots = new Int8Array(samplesPerTrail);
  let head = 0, stamp = 0, now = 0, previousCount = 0, lastTime = -1;
  let previousShape = [], nextBin = 0, exposure = 0;

  function resize(w, h) {
    if (width === w && height === h) return;
    width = layer.width = w; height = layer.height = h;
    if (!w || !h) return;
    image = ink.createImageData(w, h);
    rgba = new Uint32Array(image.data.buffer);
    previousCount = 0;
  }

  function prepare(t, s, dt) {
    now += dt;
    const shape = [s.twist, s.obliquity, s.shear, s.motion, s.inflow];
    const reset = t < lastTime || t - lastTime > .6 || shape.some((v, i) => v !== previousShape[i]);
    previousShape = shape; lastTime = t;
    const record = reset || now - stamp >= .057 || !previousCount;
    if (record) { head = (head + 1) % memory; stamps[head] = stamp = now; }
    exposure = .45 * s.trail ** 1.65;
    // Three control points from actual recent positions preserve a curved path.
    // Pick samples once for all motes. Only the connecting arc is rasterised.
    for (let j = 0; j < samplesPerTrail; j++) {
      const age = exposure * (j + 1) / samplesPerTrail;
      let offset = 0;
      while (offset + 1 < memory && now - stamps[(head + memory - offset - 1) % memory] <= age) offset++;
      slots[j] = offset;
    }
    const count = Math.round(flow.count * clamp(s.density));
    const rScale = Math.min(width, height) * .5 * (.50 + 1.7 * s.size);
    first.fill(-1); nextBin = 0;
    for (let i = 0; i < count; i++) {
      flow.sample(i, t, s, sample);
      const m = motes[i], z = sample.z, lens = focalLength / (cameraDistance - z);
      const u = sample.x * lens, v = sample.y * lens, r2 = u * u + v * v;
      const x = (1 + u) * width * .5 - .5, y = (1 + v) * height * .5 - .5;
      const depth = .5 + .5 * z, seed = sample.seed, fine = sample.sizeSeed, material = sample.kindSeed;
      const coreFade = 1 - s.coreTransparency * (1 - smooth((r2 - .022) / .34)) * .90;
      if (reset || i >= previousCount || m.cycle !== sample.cycle) m.age = 0;
      const kind = material < .37 ? 0 : material < .62 ? 1 : material < .78 ? 2 : 3;
      const facing = kind === 3 ? Math.abs(Math.sin(seed * 19.71 + t * (.16 + .53 * fine) + z * 1.2)) : 1;
      m.haze = material < .30 ? smooth((.40 - depth) / .27) : 0;
      m.glint = material > .944 ? smooth((sample.shimmer - .32) / .37) * smooth((depth - .25) / .42) * (.25 + .75 * facing) : 0;
      const natural = sample.tint, balance = s.balance;
      const tint = balance < .5 ? natural * 2 * balance + .065 * seed * (1 - 2 * balance)
        : natural + (.925 + .075 * seed - natural) * (2 * balance - 1);
      m.tint = Math.round(clamp(tint + (fine - .5) * .045) * (shades - 1)) * levels;
      m.kind = kind; m.stretch = kind === 3 ? .49 + .51 * facing : .88 + .20 * fine;
      const dx = x - m.x, dy = y - m.y;
      if (kind === 2 && m.age) {
        if (dx * dx + dy * dy > .00008) m.angle = Math.atan2(dy, dx) + .25 * (seed - .5);
      } else m.angle = seed * 23 + z * .72 + t * (.04 + .30 * seed);
      m.x = x; m.y = y; m.cycle = sample.cycle;
      m.alpha = Math.min(1, sample.opacity * coreFade * (.55 + .52 * depth) * (.92 + .28 * sample.shimmer));
      const hero = smooth((fine - .72) / .28) * smooth((depth - .30) / .65);
      m.radius = (.0041 + .0090 * fine * fine + .0047 * hero) * rScale * lens;
      if (kind === 3) { m.radius *= 1.26; m.alpha *= .72 + .28 * facing; }
      m.hasTrail = material > .64 && depth > .30;
      if (record) {
        const at = head * flow.count + i; pastX[at] = x; pastY[at] = y;
        m.age = Math.min(memory, m.age + 1);
      }
      if (r2 >= .995 || m.alpha < .001) continue;
      const bin = Math.min(depthBins - 1, Math.max(0, Math.floor(depth * depthBins)));
      next[i] = first[bin]; first[bin] = i;
    }
    previousCount = count;
  }

  // Straight-alpha source-over; a packed word also makes clearing and the
  // first (usually only) write to any pixel cheap.
  function deposit(at, rgb, a) {
    const alpha = Math.min(255, a | 0);
    if (alpha < 1) return;
    const dst = rgba[at], oldAlpha = dst >>> 24;
    if (!oldAlpha || alpha >= 254) { rgba[at] = rgb | (alpha << 24); return; }
    const out = alpha + oldAlpha * (1 - alpha / 255), weight = alpha / out;
    const r = (dst & 255) + ((rgb & 255) - (dst & 255)) * weight;
    const g0 = (dst >> 8) & 255, b0 = (dst >> 16) & 255;
    const g = g0 + (((rgb >> 8) & 255) - g0) * weight;
    const b = b0 + (((rgb >> 16) & 255) - b0) * weight;
    rgba[at] = r | (g << 8) | (b << 16) | ((out + .5) << 24);
  }

  // Area is conserved as a subpixel spark crosses between adjacent pixels.
  function splat(x, y, rgb, a) {
    const ix = Math.floor(x), iy = Math.floor(y);
    if (ix < 0 || iy < 0 || ix + 1 >= width || iy + 1 >= height) return;
    const at = iy * width + ix, fx = x - ix, fy = y - iy;
    const top = a * (1 - fy), bottom = a * fy;
    deposit(at, rgb, top * (1 - fx)); deposit(at + 1, rgb, top * fx);
    deposit(at + width, rgb, bottom * (1 - fx)); deposit(at + width + 1, rgb, bottom * fx);
  }

  function sprite(m, kind, r, opacity) {
    if (opacity < .004 || r <= 0) return;
    if (r < 1.60 && kind < 4) {
      const pointWeight = 1 - smooth((r - 1.30) / .30);
      const area = kind === 1 || kind === 2 ? .80 : 1.25;
      splat(m.x, m.y, palette[m.tint + (kind === 3 ? 13 : 7)], 255 * opacity * pointWeight * Math.min(1.15, .12 + area * r * r));
      if (pointWeight >= 1) return;
      opacity *= 1 - pointWeight;
    }
    const scale = cell / (2 * r);
    const cx = m.cosine * scale, sx = m.sine * scale;
    const cy = -sx / m.stretch, sy = cx / m.stretch;
    const bound = r * 1.16;
    const left = Math.max(0, Math.ceil(m.x - bound)), right = Math.min(width - 1, Math.floor(m.x + bound));
    const top = Math.max(0, Math.ceil(m.y - bound)), bottom = Math.min(height - 1, Math.floor(m.y + bound));
    const base = kind * cell * cell;
    for (let y = top; y <= bottom; y++) {
      let u = (left - m.x) * cx + (y - m.y) * sx + cell * .5;
      let v = (left - m.x) * cy + (y - m.y) * sy + cell * .5;
      let at = y * width + left;
      for (let x = left; x <= right; x++, u += cx, v += cy, at++) {
        if (u < 0 || v < 0 || u >= cell || v >= cell) continue;
        const texel = base + (v | 0) * cell + (u | 0), coverage = mask[texel];
        if (coverage) deposit(at, palette[m.tint + facet[texel]], coverage * opacity);
      }
    }
  }

  function tail(m) {
    const rgb = palette[m.tint + 6], lineWidth = m.radius * .46;
    let x = m.x, y = m.y, startStrength = 1, lastSlot = -1;
    for (let j = 0; j < samplesPerTrail; j++) {
      const offset = slots[j]; if (offset >= m.age) break;
      if (offset === lastSlot) continue;
      const slot = (head + memory - offset) % memory, at = slot * flow.count + m.index;
      const age = now - stamps[slot]; if (age > exposure) break;
      const nx = pastX[at], ny = pastY[at], dx = nx - x, dy = ny - y;
      const steps = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)));
      const endStrength = 1 - age / exposure;
      if (steps) {
        const alpha = 128 * m.alpha * Math.min(lineWidth, 1.20);
        for (let n = 0; n < steps; n++) {
          const t = n / steps, a = alpha * (startStrength + (endStrength - startStrength) * t);
          splat(x + t * dx, y + t * dy, rgb, a);
        }
      }
      x = nx; y = ny; startStrength = endStrength; lastSlot = offset;
    }
  }

  function paintThrough(ctx, z) {
    const endBin = z === 0 ? depthBins / 2 : depthBins;
    if (!previousCount) { nextBin = endBin; return; }
    rgba.fill(0);
    for (; nextBin < endBin; nextBin++) {
      for (let i = first[nextBin]; i >= 0; i = next[i]) {
        const m = motes[i], r = m.radius;
        if (m.hasTrail && m.age > 1 && exposure > .001) tail(m);
        if (r > 1.30 || m.haze > .01 || m.glint > .01) {
          m.cosine = Math.cos(m.angle); m.sine = Math.sin(m.angle);
        }
        if (m.haze > .01) sprite(m, 4, r * 2.2, m.alpha * m.haze);
        sprite(m, m.kind, r, m.alpha * (1 - .76 * m.haze));
        if (m.glint > .01) sprite(m, 5, r * (2.1 + 1.8 * m.glint), Math.min(1, 1.6 * m.alpha * m.glint));
      }
    }
    ink.putImageData(image, 0, 0);
    ctx.drawImage(layer, -1, -1, 2, 2);
  }

  return { prepare, paintThrough, resize };
}

// Folded density field and two gas banks from the first sandbox. The raster
// geometry is identical; azure and rose have lighter, coloured midtones.
function createVolumeMist() {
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
  const cold = [[56, 70, 165], [75, 156, 250], [177, 248, 255]];
  const warm = [[93, 52, 152], [199, 101, 225], [255, 203, 244]];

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

  const layer = document.createElement('canvas');
  const ctx = layer.getContext('2d');
  const sheets = gasSheets();

  function paintBank(bank, weight, tint, fogTime, s) {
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

  function resize(width, height) {
    if (layer.width !== width) layer.width = width;
    if (layer.height !== height) layer.height = height;
  }

  function paint(target, fogTime, s) {
    if (s.fog <= 0) return;
    const { width, height } = layer;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.setTransform(width / 2, 0, 0, height / 2, width / 2, height / 2);
    ctx.save();
    // Only the two translucent exposures of the original mist add together.
    ctx.globalCompositeOperation = 'lighter';
    const warmLeft = clamp((s.balance - .5) * 2), coolRight = clamp((.5 - s.balance) * 2);
    paintBank(0, 1 - warmLeft, 0, fogTime, s);
    paintBank(0, warmLeft, 1, fogTime, s);
    paintBank(1, coolRight, 0, fogTime, s);
    paintBank(1, 1 - coolRight, 1, fogTime, s);
    ctx.globalCompositeOperation = 'destination-out';
    ctx.globalAlpha = s.coreTransparency ?? .64;
    ctx.drawImage(coreMask, -1, -1, 2, 2);
    ctx.restore();
    target.drawImage(layer, -1, -1, 2, 2);
  }

  return { resize, paint };
}

export function createMomentVortexV3(canvas) {
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return null;
  const dust = createVolumeDust();
  const mist = createVolumeMist();
  let previousTime = null, dustTime = 0, mistTime = 0;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    const width = Math.round(rect.width * dpr), height = Math.round(rect.height * dpr);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    // Gas sheets are 388 px across. Render their moving folds near their native
    // resolution while the sharper grains retain the full device-pixel canvas.
    const gasScale = Math.min(1, 448 / Math.max(1, width, height));
    mist.resize(Math.round(width * gasScale), Math.round(height * gasScale));
    dust.resize(width, height);
  }
  function draw(time, s) {
    const { width, height } = canvas;
    if (!width || !height) return;
    const dt = previousTime === null ? 0 : Math.max(0, Math.min(.12, time - previousTime));
    previousTime = time;
    dustTime += dt * s.speed * 2;
    mistTime += dt * s.rotation * .68;
    dust.prepare(dustTime, s, dt);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    ctx.setTransform(width / 2, 0, 0, height / 2, width / 2, height / 2);
    ctx.beginPath(); ctx.arc(0, 0, .994, 0, 2 * Math.PI); ctx.clip();
    dust.paintThrough(ctx, 0);
    mist.paint(ctx, mistTime, s);
    dust.paintThrough(ctx, Infinity);
    ctx.restore();
  }
  resize();
  return { draw, resize };
}
