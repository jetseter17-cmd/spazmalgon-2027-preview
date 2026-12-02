import { THREE, gsap } from './engine.js';

const compactQuery = '(max-width: 700px), (pointer: coarse)';
const stateDurations = { idle: .6, hover: .45, activation: 2.15, convergence: 1.5, reveal: .5, result: 1, reset: 1 };
const particleCounts = { desktop: 5000, compact: 1500 };
const bounds = {
  size: [.25, 2.5], speed: [0, 2.5], turbulence: [0, 2], fogDensity: [0, 2],
  fogOpacity: [0, 1], bloom: [0, 2], clearRadius: [0, .75], cursorStrength: [0, 2]
};
const resting = { hover: 0, spin: 0, collapse: 0, waveGlow: 0, flash: 0, open: 0, result: 0 };
const stages = {
  idle: resting,
  hover: { ...resting, hover: 1 },
  activation: { ...resting, spin: 1, collapse: .12 },
  convergence: { ...resting, spin: .85, collapse: 1 },
  result: { ...resting, open: 1, result: 1 },
  reset: resting
};
const sequence = ['activation', 'convergence', 'reveal', 'result'];
const clamp = (x, min, max) => Math.min(max, Math.max(min, x));

export function defaultOrbSettings(compact = false) {
  return {
    count: particleCounts[compact ? 'compact' : 'desktop'], size: 2.5, speed: 2.5, turbulence: 1,
    fogDensity: 1.15, fogOpacity: 1, coolColor: '#268aeb', warmColor: '#c619a9',
    bloom: 2, clearRadius: .46, cursorStrength: 2, durations: { ...stateDurations }
  };
}

// A timeline owns the optical transitions. The visible-time clock also drives
// the shader, so tab suspension cannot skip a phase or advance the star field.
export class MagicOrb {
  constructor({ surface, canvas, prediction, onStateChange, onModeChange, onStats }) {
    this.surface = surface;
    this.canvas = canvas;
    this.prediction = prediction;
    this.onStateChange = onStateChange;
    this.onModeChange = onModeChange;
    this.onStats = onStats;
    this.compactMedia = matchMedia(compactQuery);
    this.motionMedia = matchMedia('(prefers-reduced-motion: reduce)');
    this.compact = this.compactMedia.matches;
    this.counts = { ...particleCounts };
    this.settings = defaultOrbSettings(this.compact);
    this.phase = { ...resting, wave: 0 };
    this.state = 'idle';
    this.clock = 0;
    this.coreTurn = 0;
    this.frame = 0;
    this.dirty = true;
    this.visible = false;
    this.quality = 1;
    this.pixelRatio = 1;
    this.pointer = { x: 0, y: 0 };
    this.target = { x: 0, y: 0 };
    this.focus = { x: 0, y: 0 };
    this.queue = [];
    this.events = new AbortController();
    this.requestFrame = this.requestFrame.bind(this);
    this.renderFrame = this.renderFrame.bind(this);
    this.resize = this.resize.bind(this);
    const listen = (element, name, fn) => element.addEventListener(name, fn, { signal: this.events.signal });

    this.changeMode('static');
    listen(canvas, 'webglcontextlost', event => {
      event.preventDefault();
      this.changeMode('static');
      this.requestFrame();
    });
    listen(canvas, 'webglcontextrestored', () => {
      if (!this.field) return;
      this.changeMode('webgl');
      this.resize();
    });
    listen(surface, 'pointerenter', event => {
      if (event.pointerType === 'touch') return;
      this.updatePointer(event);
      if (this.state === 'idle') this.setState('hover');
    });
    listen(surface, 'pointermove', event => {
      if (event.pointerType !== 'touch') this.updatePointer(event);
    });
    listen(surface, 'pointerleave', () => {
      this.target.x = this.target.y = 0;
      if (this.state === 'hover') this.setState('idle');
    });
    listen(document, 'visibilitychange', this.requestFrame);
    listen(this.motionMedia, 'change', () => {
      if (this.motionMedia.matches && this.timeline) this.finishReduced();
      this.dirty = true;
      this.requestFrame();
    });
    listen(this.compactMedia, 'change', () => {
      this.compact = this.compactMedia.matches;
      this.settings.count = this.counts[this.compact ? 'compact' : 'desktop'];
      this.field?.setCompact?.(this.compact);
      this.quality = 1;
      this.resize();
    });
    listen(window, 'resize', this.resize);
    this.resizeObserver = new ResizeObserver(this.resize);
    this.resizeObserver.observe(surface);
    this.intersection = new IntersectionObserver(([entry]) => {
      this.visible = entry.isIntersecting && entry.intersectionRatio > 0;
      this.requestFrame();
    });
    this.intersection.observe(surface);
    this.surface.dataset.state = this.state;
    this.onStateChange?.(this.state);
    this.writeText();
    this.resize();
  }

  getSettings() {
    return { ...this.settings, durations: { ...this.settings.durations } };
  }

  setSettings(patch = {}) {
    const s = this.settings;
    for (const [key, [min, max]] of Object.entries(bounds)) {
      if (Number.isFinite(patch[key])) s[key] = clamp(patch[key], min, max);
    }
    if (Number.isFinite(patch.count)) {
      const limits = this.compact ? [500, 1500] : [2000, 5000];
      s.count = Math.round(clamp(patch.count, ...limits));
      this.counts[this.compact ? 'compact' : 'desktop'] = s.count;
    }
    for (const key of ['coolColor', 'warmColor']) {
      if (/^#[0-9a-f]{6}$/i.test(patch[key])) s[key] = patch[key];
    }
    for (const key of Object.keys(stateDurations)) {
      const v = patch.durations?.[key];
      if (Number.isFinite(v)) s.durations[key] = clamp(v, .1, 6);
    }
    this.dirty = true;
    this.requestFrame();
  }

  // Optical coordinates relative to the glass; positive Y points upwards.
  // The host can frame a different point on the glass when the camera moves.
  setFocus(x, y) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const scale = .86 / Math.max(.86, Math.hypot(x, y));
    this.focus.x = x * scale;
    this.focus.y = y * scale;
    this.dirty = true;
    this.requestFrame();
  }

  setSuspended(value) {
    this.suspended = Boolean(value);
    this.requestFrame();
  }

  play() {
    this.queue = sequence.slice(1);
    this.startStage(sequence[0]);
  }

  setState(name, progress = 0) {
    if (!Object.hasOwn(stateDurations, name)) return;
    this.queue = [];
    this.startStage(name);
    // A cold-loaded renderer can join a calculation that is already on screen.
    if (this.timeline && progress > 0) {
      this.progress = Math.min(1, progress);
      this.timeline.progress(this.progress);
      if (this.progress === 1) this.finishStage();
    }
  }

  reset() {
    this.setState('reset');
  }

  startStage(name) {
    this.timeline?.kill();
    this.state = name;
    this.surface.dataset.state = name;
    this.onStateChange?.(name);
    this.progress = 0;
    const timeline = gsap.timeline({ paused: true, defaults: { ease: 'sine.inOut', lazy: false } });
    this.timeline = timeline;
    if (name === 'reveal') {
      // The ring originates in the compact core; its leading edge leaves the
      // glass before the words appear. Fade an interrupted crest before rewinding.
      timeline.to(this.phase, { waveGlow: 0, duration: .10 }, 0)
        .set(this.phase, { wave: 0 }, .10)
        .to(this.phase, { waveGlow: 1, duration: .12 }, .10)
        .to(this.phase, { wave: 1, duration: .84, ease: 'power2.out' }, .16)
        .to(this.phase, { flash: .9, collapse: .91, duration: .16 }, 0)
        .to(this.phase, { flash: 0, collapse: .08, spin: .20, open: .58, duration: .84 }, .16)
        .to(this.phase, { hover: 0, result: 0, duration: .20 }, 0);
    } else {
      timeline.to(this.phase, { ...stages[name], duration: 1 }, 0);
    }
    if (this.motionMedia.matches) this.finishReduced();
    this.dirty = true;
    this.requestFrame();
  }

  finishReduced() {
    // Skip the flash and intervening motion when playing the full sequence.
    if (this.queue.length) {
      this.queue = [];
      this.startStage('result');
      return;
    }
    this.timeline?.progress(1);
    if (this.state === 'reveal') this.phase.flash = this.phase.waveGlow = 0;
    this.finishStage();
    this.writeText();
  }

  finishStage() {
    this.timeline?.kill();
    this.timeline = null;
    if (this.queue.length) this.startStage(this.queue.shift());
    else if (this.state === 'reset') {
      this.state = 'idle';
      this.surface.dataset.state = 'idle';
      this.onStateChange?.('idle');
    }
  }

  changeMode(mode) {
    this.mode = mode;
    this.surface.dataset.render = mode;
    this.onModeChange?.(mode);
  }

  updatePointer(event) {
    const r = this.surface.getBoundingClientRect();
    this.target.x = clamp((event.clientX - r.left) / r.width * 2 - 1, -1, 1);
    this.target.y = clamp(1 - (event.clientY - r.top) / r.height * 2, -1, 1);
  }

  writeText() {
    const opacity = this.phase.result.toFixed(3);
    if (this.lastTextOpacity === opacity) return;
    this.lastTextOpacity = opacity;
    this.surface.style.setProperty('--orb-text', opacity);
    if (this.prediction) this.prediction.setAttribute('aria-hidden', opacity < .5 ? 'true' : 'false');
  }

  resize() {
    if (this.disposed) return;
    const width = this.surface.clientWidth, height = this.surface.clientHeight;
    if (width <= 0 || height <= 0) return;
    const cap = this.compact ? 1.45 : 1.65;
    const maxPixels = this.compact ? 455 : 740;
    this.pixelRatio = Math.min(devicePixelRatio || 1, cap, maxPixels / Math.max(width, height)) * this.quality;
    if (this.mode === 'webgl') this.field.resize(width, height, this.pixelRatio);
    this.dirty = true;
    this.requestFrame();
  }

  requestFrame() {
    const inView = !this.disposed && !this.suspended && this.visible && !document.hidden;
    if (inView && !this.attemptedField) {
      this.attemptedField = true;
      try {
        this.field = createOrbField(this.canvas, this.compact);
        this.changeMode('webgl');
        const width = this.surface.clientWidth, height = this.surface.clientHeight;
        this.field.resize(width, height, this.pixelRatio);
      } catch (error) {
        this.field?.dispose();
        this.field = null;
        this.changeMode('static');
        console.info('MagicOrb: статичный режим.', error.message);
      }
    }
    const active = inView && Boolean(this.dirty || this.timeline || (this.mode === 'webgl' && !this.motionMedia.matches));
    const flag = String(active);
    if (this.surface.dataset.active !== flag) {
      this.surface.dataset.active = flag;
      if (!active && this.statsStart) {
        this.onStats?.({ fps: 0, count: this.settings.count, pixelRatio: this.pixelRatio });
      }
    }
    if (active && !this.frame) this.frame = requestAnimationFrame(this.renderFrame);
    if (!active) {
      cancelAnimationFrame(this.frame);
      this.frame = 0;
      this.lastFrame = this.statsStart = this.statsFrames = 0;
    }
  }

  renderFrame(now) {
    const since = this.lastFrame ? Math.max(0, (now - this.lastFrame) / 1000) : 0;
    this.lastFrame = now;
    if (this.timeline) {
      this.progress = Math.min(1, this.progress + since / this.settings.durations[this.state]);
      this.timeline.progress(this.progress);
      if (this.progress >= 1) this.finishStage();
    }
    if (!this.motionMedia.matches) {
      const dt = Math.min(.09, since);
      // The central knot keeps breathing during the calculation, with no reset of its clock.
      const opticalSpeed = (1 + 1.65 * this.phase.spin) * (1 - .86 * this.phase.collapse) * (1 - .72 * this.phase.result);
      this.clock += dt * this.settings.speed * opticalSpeed;
      // Only a gathered knot acquires this extra angular velocity. Integrating
      // the angle keeps the two streams continuous when the flash releases it.
      const gathered = clamp((this.phase.collapse - .92) / .08, 0, 1);
      this.coreTurn += dt * this.settings.speed * .34 * gathered * gathered * (3 - 2 * gathered);
      const ease = 1 - Math.exp(-5 * dt);
      this.pointer.x += (this.target.x - this.pointer.x) * ease;
      this.pointer.y += (this.target.y - this.pointer.y) * ease;
    }
    if (this.mode === 'webgl') {
      try {
        this.field.render(this.clock, this.settings, this.phase, this.pointer, this.focus, this.coreTurn);
      } catch (error) {
        this.field.dispose();
        this.field = null;
        this.changeMode('static');
        console.info('MagicOrb: статичный режим.', error.message);
      }
    }
    this.writeText();
    this.dirty = false;
    this.measure(now);
    this.frame = 0;
    this.requestFrame();
  }

  measure(now) {
    if (!this.statsStart) {
      this.statsStart = now;
      this.statsFrames = 0;
      return;
    }
    this.statsFrames++;
    const elapsed = now - this.statsStart;
    if (elapsed < 1000) return;
    const fps = this.statsFrames * 1000 / elapsed;
    this.onStats?.({ fps: Math.round(fps), count: this.settings.count, pixelRatio: this.pixelRatio });
    this.statsStart = now;
    this.statsFrames = 0;
    if (this.mode !== 'webgl' || this.motionMedia.matches || !['hover', 'idle'].includes(this.state)) return;
    // Lower fill cost only after consecutive slow samples. The geometry and
    // requested star count are preserved; the supplied glass always stays sharp.
    this.slowSamples = fps < 48 ? (this.slowSamples || 0) + 1 : 0;
    if (this.slowSamples >= 2 && this.quality > .62) {
      this.quality = Math.max(.62, this.quality - .14);
      this.slowSamples = 0;
      this.resize();
    }
  }

  dispose() {
    this.disposed = true;
    this.events.abort();
    this.intersection.disconnect();
    this.resizeObserver.disconnect();
    this.timeline?.kill();
    this.field?.dispose();
    this.requestFrame();
  }
}

// The same two displaced fronts guide the gas and the embedded dust. In the
// particle pass the free stars have independent, inclined orbits in 3D.
const orbFrontsGLSL = /* glsl */ `
  uniform float uCoreTurn;
  // One continuous travel angle with bounded differential shear. This keeps the
  // coloured streams coherent even after leaving the countdown open for hours.
  float currentTurn(float t, float radius, float depth) {
    float inner = 1. - clamp(radius, 0., 1.);
    return .098*t + uCoreTurn + (.10 + .19*inner)*sin(.17*t + .63*depth)
         + .11*depth*sin(.12*t);
  }
  vec2 fronts(float a) {
    return vec2(
      .655 + .110 * sin(2. * a - .78) + .125 * cos(3. * a + .66) + .071 * sin(a + .43),
      .690 + .117 * cos(2. * a + .90) + .095 * sin(3. * a - .33) - .064 * cos(a + .51)
    );
  }
`;

const orbGasVertex = /* glsl */ `
  varying vec2 vDisk;
  void main() {
    vDisk = position.xy;
    gl_Position = vec4(position.xy, .6, 1.);
  }
`;

const orbGasFragment = /* glsl */ `
  precision highp float;
  uniform sampler2D uNoise;
  uniform float uTime, uDensity, uOpacity, uBloom, uHole, uTurbulence, uCursor;
  uniform float uHover, uSpin, uCollapse, uWave, uWaveGlow, uFlash, uOpen;
  uniform vec2 uPointer, uFocus;
  uniform vec3 uCool, uWarm;
  varying vec2 vDisk;
  ${orbFrontsGLSL}

  // Three decorrelated channels per lookup; interpolate the lattice with a
  // Hermite curve before the hardware bilinear fetch.
  vec3 lattice(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    return texture2D(uNoise, (i + f*f*(3.-2.*f) + .5) / 128.).rgb - .5;
  }
  vec3 fbm(vec2 p) {
    mat2 bias = mat2(1.63, 1.17, -1.17, 1.63);
    vec3 n = lattice(p) * .55;
    p = bias * p + vec2(23.8, 41.3);
    n += lattice(p) * .27;
    p = bias * p + vec2(19.2, 13.7);
    n += lattice(p) * .14;
    return n + lattice(bias * p + 7.3) * .07;
  }

  // A broad scattering bank, then separate tangles at either shear boundary.
  // Detail tightens into filaments where the folded density field crosses zero.
  float cloud(float distanceToFront, vec3 fold, vec3 grain, float phase, float density) {
    float wide = .133 + .066 * density;
    float d = distanceToFront + .36 * fold.x + .112 * grain.y;
    float bank = exp2(-d*d/(wide*wide));
    float billows = clamp(.45 + 1.28*fold.z + 1.1*grain.x, .04, 1.18);
    float ridge = d + .125*fold.z + .052*sin(phase + 10.*fold.y + 3.*grain.y);
    float small = .072*grain.x + .023*grain.z;
    float lip = exp2(-abs(ridge+small) * 112.);
    float fold2 = exp2(-abs(ridge - .067 + .115*fold.y - .060*grain.z) * 148.);
    float cracks = exp2(-abs(grain.z + .72*fold.y + .40*fold.x) * 23.);
    float lace = exp2(-abs(grain.y - .7*grain.x + .55*fold.z) * 35.);
    return density * (.80 * bank*billows + 1.18 * lip*(.28+billows)
         + .65 * fold2*billows + bank * billows * (.60*cracks + .30*lace));
  }

  void main() {
    vec2 p = vDisk;
    float r = length(p);
    if (r >= 1.) discard;
    float t = uTime, z = sqrt(max(0., 1.-r*r));
    float focus = .97 - .81*uCollapse;
    vec2 center = uFocus * uCollapse;
    vec2 field = (p-center)/max(focus, .16);
    float fieldR = length(field);
    float a = atan(field.y, field.x + 1.e-6);
    float twist = uSpin*(.19 + .56*(1.-r)) + uCollapse*.81;
    a += twist + currentTurn(t, fieldR, z);
    vec2 rotated = vec2(cos(a), sin(a));
    vec2 d = rotated * fieldR;
    d += uPointer * uCursor * uHover*.034*(.2+.65*z);

    // Different drift rates in three warp domains continually re-form the filaments
    // as the stream fronts travel around the bowl.
    vec2 drift = vec2(.051*t, -.034*t);
    vec3 coarse = fbm(d*2.83 + vec2(.65*z, -.42*z) + drift);
    vec3 fold = fbm(d*5.45 + coarse.xy*(2.3+.82*uTurbulence) - drift*.83 + vec2(11.9, 4.7));
    vec3 grain = fbm(d*18.6 + fold.yz*2.85 + coarse.xz*1.7 + drift*.57);
    vec2 lane = fronts(a);
    float gain = clamp(uDensity, 0., 2.5);
    float sideCool = smoothstep(-.77, .70, dot(rotated, vec2(-.87,.49)) + .61*coarse.x);
    float sideWarm = smoothstep(-.84, .64, dot(rotated, vec2(.94,-.34)) - .63*coarse.z);
    float cool = cloud(fieldR-lane.x+.11*coarse.y, fold, grain, a*1.5, gain)*sideCool;
    float warm = cloud(fieldR-lane.y-.14*coarse.z, fold.zyx, grain.yxz, a*1.7+1.6, gain)*sideWarm;

    // Rare thin veins sit inside each bank, alternately near and behind the dust.
    float inside = smoothstep(uHole*.47, uHole+.17, r);
    float bankFade = mix(inside, 1., uCollapse) * (1.-.24*uOpen);
    cool *= bankFade*uOpacity; warm *= bankFade*uOpacity;
    vec3 electricBlue = vec3(56.,123.,255.) / 255.;
    vec3 violetInk = vec3(140.,70.,255.) / 255.;
    vec3 cobalt = mix(.53*electricBlue, uCool*vec3(.50,.78,.98), .48);
    vec3 violet = mix(.53*violetInk, uWarm*vec3(.76,.55,.88), .44);
    vec3 light = cobalt*cool*.92 + violet*warm*.92;
    light += pow(min(cool, 3.), 1.85)*(.55*uCool + vec3(.058,.093,.13));
    light += pow(min(warm, 3.), 1.85)*(.55*uWarm + vec3(.075,.035,.15));
    float hot = max(cool,warm);
    light *= 1. + uBloom*.12*smoothstep(.35,1.9,hot) + .17*uHover;
    float gatheredRim = smoothstep(.92,1.,uCollapse) * smoothstep(.42,.78,fieldR);
    light += gatheredRim * (.76*uCool*cool + .82*uWarm*warm);

    float coreR = length((p-center)*vec2(1.,1.05));
    float core = exp2(-coreR*coreR/.0031)*uCollapse;
    float atmosphere = exp2(-coreR*11.)*uCollapse;
    light += (.52*uCool+.65*uWarm)*(.81*atmosphere + 1.55*core);
    light += vec3(.92,.97,1.)*exp2(-coreR*coreR/.00032)*1.58*uCollapse;
    float waveDistance = length(p-uFocus);
    float flash = uFlash*(.78*exp2(-waveDistance*waveDistance/.039) + .12*exp2(-waveDistance*waveDistance/.35));
    light += vec3(.85,.89,1.) * flash;
    float waveR = .055 + (.94+length(uFocus))*uWave;
    float crest = exp2(-abs(waveDistance-waveR + .014*fold.z)*75.);
    float wave = max(0.,sin(3.141593*uWave)) * uWaveGlow;
    light += (.46*uCool + .39*uWarm + vec3(.13,.13,.20))*crest*wave;
    vec3 deepIndigo = vec3(11.,16.,51.) / 255.;
    vec3 base = deepIndigo*(.52+.37*r) + vec3(.009,.014,.026)*max(0.,z+coarse.z);
    // Soft shoulder retains colour in the compressed core and bright rims.
    vec3 color = base + (1.-base)*(1.-exp(-light));
    gl_FragColor = vec4(color, 1.-smoothstep(.992,1.,r));
  }
`;

const orbDustVertex = /* glsl */ `
  precision highp float;
  attribute vec4 grain;
  uniform float uTime, uPointScale, uSize, uTurbulence, uHole;
  uniform float uHover, uSpin, uCollapse, uWave, uWaveGlow, uOpen, uResult, uCursor;
  uniform vec2 uPointer, uFocus;
  uniform vec3 uCool, uWarm;
  varying vec3 vInk;
  varying vec2 vDirection;
  varying float vLight, vType, vTail, vBloomMask;
  ${orbFrontsGLSL}

  // Curl of a three-mode, time-evolving vector potential. Each wave contributes
  // cross(k, amplitude)*cos(k·p+phase), hence the sum is divergence-free.
  vec3 curlNoise(vec3 p, float t) {
    return vec3(.22,-.71,.59)*cos(dot(p,vec3(2.17,1.13,.55)) + .23*t)
         + vec3(-.72,.23,-.33)*cos(dot(p,vec3(-.44,2.38,2.62)) - .19*t+1.36)
         + vec3(.18,.57,.60)*cos(dot(p,vec3(2.01,-1.92,1.22)) + .28*t+4.15);
  }
  mat2 rotate2(float a) { float c=cos(a), s=sin(a); return mat2(c,s,-s,c); }
  void main() {
    float t=uTime;
    float lane = step(.41, grain.w);
    vec3 q = position;
    vec3 flow = curlNoise(q*1.52, t + 6.*grain.y);
    float loose = 1.-lane;
    q.xz = rotate2(.32*sin(t*.097+grain.z*5.)*loose)*q.xz;
    q.yz = rotate2(.27*sin(t*.073+grain.y*7.)*loose)*q.yz;
    float a = atan(q.y,q.x+1.e-6);
    float r=length(q.xy), z=q.z;
    float id = step(.70,grain.w);
    float travel = t*(.034+.016*grain.x)/(r+.43);
    float da = (.19*lane + .37*loose)*sin(travel+grain.z*6.28);
    float spiral = uSpin*(.70+1.32*(1.-r)+.32*z) + .90*uCollapse;
    float laneAngle = a+da;
    float guide = mix(fronts(laneAngle).x-fronts(a).x,fronts(laneAngle).y-fronts(a).y,id);
    r += lane*guide;
    float turn = currentTurn(t, r, z);
    float projectedAngle = laneAngle - spiral - turn;
    q.xy = vec2(cos(projectedAngle),sin(projectedAngle))*r;
    q += (.047+.038*loose)*uTurbulence*flow;
    q.xy *= 1.+.115*q.z;  // front and rear particles occupy different projected depths
    vec2 delta = q.xy-uPointer;
    q.xy += uHover*uCursor*.085*delta*exp2(-dot(delta,delta)*6.);
    float radius=length(q.xy);
    vec2 radial=q.xy/max(radius,.001);
    float wave=max(0.,sin(3.141593*uWave))*uWaveGlow;
    radius=mix(radius,(.028+.115*radius)*(.74+.32*grain.z),uCollapse);
    vec2 center=uFocus*uCollapse;
    float waveDistance=length(radial*radius+center-uFocus);
    float swept=exp2(-abs(waveDistance-(.055+(.94+length(uFocus))*uWave))*13.)*wave;
    radius+=swept*.064;
    float space=min(.77,uHole+.11);
    radius=mix(radius,space+(1.-space)*min(radius,.97),uOpen*.97);
    // Smoothly fold the outer cloud into the dark meniscus, also leaving room
    // for the largest sprites; the DOM clips the full optical opening.
    radius=min(radius,.93)+.048*(1.-exp(-max(0.,radius-.93)*12.));
    vec2 pos=radial*radius+center;
    gl_Position=vec4(pos,0.,1.);

    float depth=clamp(.53+.54*z,0.,1.);
    float talent=grain.x;
    float bright=smoothstep(.91,1.,talent);
    float tail=step(.987,talent);
    float flare=step(.971,talent)*(1.-tail);
    float px=(.92+1.32*talent*talent+.55*depth+5.4*bright+5.2*tail) * uPointScale * uSize;
    gl_PointSize=clamp(px,1.,54.);
    float tiny=clamp(px,0.,1.);
    float twinkle=.74+.17*sin(t*(.37+1.22*grain.z)+37.*grain.x)
                  +.09*sin(t*(.33+.67*grain.y)+51.*grain.z);
    float hush=mix(.19,.035,uResult);
    float clear=mix(hush,1.,smoothstep(uHole*.57,uHole+.20,radius));
    clear=mix(clear,.66,uCollapse);
    float edge=1.-smoothstep(.90,.989,length(pos));
    vLight=twinkle*clear*edge*tiny*(.16+.42*depth+.48*bright)*(1.+.23*uHover+swept*.9);
    vLight*=1.-.52*uCollapse; // the compact core stays luminous without clipping
    // At full compression the additive sprites overlap. Give both original
    // streams a bright moving rim and a gap where their violet gas shows through.
    float thread = .5 + .5*cos(2.*a - 2.4*r + .65*z + .32*flow.y);
    float compactLight = mix(.12,.64,smoothstep(.18,.84,thread));
    vLight *= mix(1.,compactLight,smoothstep(.92,1.,uCollapse));
    float warm=clamp(.50+.49*cos(laneAngle)-.13*sin(laneAngle)+.23*sin(12.*grain.z+4.*grain.y),0.,1.);
    warm=mix(warm,id,.54*lane);
    vInk=mix(uCool*.86,uWarm*.94,warm);
    vInk=mix(vInk,(vec3(238.,247.,255.) / 255.),.10+.47*bright+.17*depth);
    vType=flare; vTail=tail; vBloomMask=bright;
    vec2 tangent = vec2(radial.y,-radial.x) + .64*flow.xy;
    tangent.y=-tangent.y; // gl_PointCoord is oriented downwards
    vDirection=normalize(tangent+vec2(.0001));
  }
`;

const orbDustFragment = /* glsl */ `
  precision mediump float;
  uniform float uBloom;
  varying vec3 vInk;
  varying vec2 vDirection;
  varying float vLight, vType, vTail, vBloomMask;
  void main() {
    vec2 p=gl_PointCoord*2.-1.;
    float d2=dot(p,p);
    float body=exp2(-d2*mix(6.7,30.,vBloomMask));
    float halo=exp2(-d2*5.6)*uBloom*.22*vBloomMask;
    float edge=1.-smoothstep(.70,1.,d2);
    float spikes=exp2(-min(abs(p.x)*31.+abs(p.y)*4.7,abs(p.y)*31.+abs(p.x)*4.7));
    float axial=dot(p,vDirection), across=dot(p,vec2(-vDirection.y,vDirection.x));
    float trail=0.;
    if (vTail>.5) {
      vec2 head=p-vDirection*.26;
      body=exp2(-dot(head,head)*43.);
      trail=exp2(-abs(across)*21.)*exp2(-max(0.,.26-axial)*3.5)*(1.-smoothstep(.22,.37,axial));
    }
    float alpha=(body+.35*vType*spikes+vTail*.75*trail+halo)*vLight*edge;
    gl_FragColor=vec4(vInk,alpha);
  }
`;

function createOrbField(canvas, compact) {
  const attributes = {
    alpha:true, antialias:false, stencil:false, depth:false,
    premultipliedAlpha:false, powerPreference:'high-performance',
  };
  const context = canvas.getContext('webgl2',attributes);
  if (!context) throw new Error('WebGL 2 unavailable');
  const renderer = new THREE.WebGLRenderer({canvas,context,...attributes});
  const scene = new THREE.Scene();
  const camera = new THREE.Camera(); // all vertices are emitted directly in clip space
  const resources = [];
  let shaderError = '';
  renderer.debug.onShaderError = (gl, program, vertex, fragment) => {
    shaderError = [gl.getProgramInfoLog(program), gl.getShaderInfoLog(vertex), gl.getShaderInfoLog(fragment)]
      .filter(Boolean).join('\n') || 'WebGL shader link failed';
  };
  function keep(resource) {
    resources.push(resource);
    return resource;
  }
  function dispose() {
    resources.forEach(resource => resource.dispose());
    renderer.dispose();
  }
  let seed = 0x7d13cc91;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  try {
    const texels = new Uint8Array(128*128*4);
    for (let i=0; i<texels.length; i+=4) {
      texels[i] = random()*256; texels[i+1] = random()*256;
      texels[i+2] = random()*256; texels[i+3] = 255;
    }
    const noise = keep(new THREE.DataTexture(texels,128,128));
    noise.wrapS = noise.wrapT = THREE.RepeatWrapping;
    noise.minFilter = noise.magFilter = THREE.LinearFilter;
    noise.needsUpdate = true;

    const uniforms = {
      uNoise: {value:noise}, uPointer: {value:new THREE.Vector2()}, uFocus: {value:new THREE.Vector2()},
      uCool: {value:new THREE.Vector3()}, uWarm: {value:new THREE.Vector3()},
    };
    for (const name of ['Time','CoreTurn','PointScale','Size','Turbulence','Density','Opacity','Bloom','Hole',
      'Hover','Spin','Collapse','Wave','WaveGlow','Flash','Open','Result','Cursor']) {
      uniforms['u'+name] = {value:0};
    }
    function makeMaterial(vertexShader, fragmentShader, additive) {
      return keep(new THREE.ShaderMaterial({
        uniforms, vertexShader, fragmentShader, transparent:additive,
        depthWrite:false, depthTest:false,
        blending:additive ? THREE.AdditiveBlending : THREE.NoBlending,
      }));
    }
    const disk = new THREE.Mesh(keep(new THREE.PlaneGeometry(2,2)),makeMaterial(orbGasVertex,orbGasFragment,false));
    disk.frustumCulled = false;
    disk.renderOrder = 0;
    scene.add(disk);

    const capacity = 5000;
    const positions = new Float32Array(capacity*3);
    const seeds = new Float32Array(capacity*4);
    for (let i=0; i<capacity; i++) {
      const spark=random(), jitter=random(), depth=random(), group=random();
      seeds.set([spark,jitter,depth,group],i*4);
      let a=random()*Math.PI*2, radius, z;
      if (group < .41) {
        const height=2*random()-1, shell=Math.cbrt(random())*.94;
        radius=shell*Math.sqrt(1-height*height); z=shell*height;
      } else {
        const warm = group>=.70;
        const axis = warm ? -.37 : 2.64;
        // The narrowest arms have knots and windows; leave a few off-axis motes.
        if (jitter > .17) a = axis+(random()+random()+random()-1.5)*1.78;
        const front = warm
          ? .690+.117*Math.cos(2*a+.90)+.095*Math.sin(3*a-.33)-.064*Math.cos(a+.51)
          : .655+.110*Math.sin(2*a-.78)+.125*Math.cos(3*a+.66)+.071*Math.sin(a+.43);
        radius=Math.max(.08,front+(random()+random()-1)*(.081+.18*jitter));
        z=(random()*2-1)*Math.sqrt(Math.max(.02,1-radius*radius))*.96;
      }
      positions.set([radius*Math.cos(a),radius*Math.sin(a),z],i*3);
    }
    const geometry = keep(new THREE.BufferGeometry());
    geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
    geometry.setAttribute('grain',new THREE.BufferAttribute(seeds,4));
    geometry.setDrawRange(0,0);
    const points = new THREE.Points(geometry,makeMaterial(orbDustVertex,orbDustFragment,true));
    points.renderOrder = 1;
    points.frustumCulled = false;
    scene.add(points);

    let width=1,height=1,dpr=1,coolHex,warmHex;
    function resize(cssWidth,cssHeight,pixelRatio) {
      width=cssWidth; height=cssHeight; dpr=pixelRatio;
      const scale = Math.min(dpr,(compact ? 450 : 760)/Math.max(1,width,height));
      const w=Math.max(1,Math.round(width*scale)), h=Math.max(1,Math.round(height*scale));
      if (canvas.width !== w || canvas.height !== h) renderer.setSize(w,h,false);
      uniforms.uPointScale.value = Math.min(w,h)/400;
    }
    function setCompact(value) {
      compact=value;
      resize(width,height,dpr);
    }
    function setInk(uniform,hex) {
      const rgb=parseInt(hex.slice(1),16);
      uniform.value.set(((rgb>>>16)&255)/255,((rgb>>>8)&255)/255,(rgb&255)/255);
    }
    function render(clock,settings,phase,pointer,focus,coreTurn) {
      uniforms.uTime.value=clock;
      uniforms.uCoreTurn.value=coreTurn;
      uniforms.uSize.value=settings.size;
      uniforms.uTurbulence.value=settings.turbulence;
      uniforms.uDensity.value=settings.fogDensity;
      uniforms.uOpacity.value=settings.fogOpacity;
      uniforms.uBloom.value=settings.bloom;
      uniforms.uHole.value=settings.clearRadius;
      uniforms.uCursor.value=settings.cursorStrength;
      uniforms.uSpin.value=phase.spin; uniforms.uHover.value=phase.hover;
      uniforms.uCollapse.value=phase.collapse; uniforms.uWave.value=phase.wave;
      uniforms.uWaveGlow.value=phase.waveGlow; uniforms.uFlash.value=phase.flash;
      uniforms.uOpen.value=phase.open; uniforms.uResult.value=phase.result;
      uniforms.uPointer.value.set(pointer.x,pointer.y);
      uniforms.uFocus.value.set(focus.x,focus.y);
      if (settings.coolColor!==coolHex) setInk(uniforms.uCool,coolHex=settings.coolColor);
      if (settings.warmColor!==warmHex) setInk(uniforms.uWarm,warmHex=settings.warmColor);
      const n = Math.min(capacity,Math.max(0,Math.round(settings.count)));
      if (geometry.drawRange.count!==n) geometry.setDrawRange(0,n);
      renderer.render(scene,camera);
    }

    renderer.setClearColor(0,0);
    renderer.setSize(2,2,false);
    geometry.setDrawRange(0,1);
    renderer.render(scene,camera);
    if (shaderError) throw new Error(shaderError);
    return {resize,render,setCompact,dispose};
  } catch (error) {
    dispose();
    throw error;
  }
}
