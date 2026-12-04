// Pure WebGL1/WebGL2 cosmic orb renderer — zero Three.js / GSAP dependency.
// Renders the dual-stream cyan/magenta cosmic nebula, 3D orbiting star dust,
// convergence halo, arithmetic energy pulses, and final shockwave flash.

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

const ORB_FRONTS_GLSL = /* glsl */ `
  uniform float uCoreTurn;
  float currentTurn(float t, float radius, float depth) {
    float inner = 1.0 - clamp(radius, 0.0, 1.0);
    return 0.098 * t + uCoreTurn
         + (0.10 + 0.19 * inner) * sin(0.17 * t + 0.63 * depth)
         + 0.11 * depth * sin(0.12 * t);
  }
  vec2 fronts(float a) {
    return vec2(
      0.655 + 0.110 * sin(2.0 * a - 0.78) + 0.125 * cos(3.0 * a + 0.66) + 0.071 * sin(a + 0.43),
      0.690 + 0.117 * cos(2.0 * a + 0.90) + 0.095 * sin(3.0 * a - 0.33) - 0.064 * cos(a + 0.51)
    );
  }
`;

const GAS_VERTEX = /* glsl */ `
  attribute vec2 aPos;
  varying vec2 vDisk;
  void main() {
    vDisk = aPos;
    gl_Position = vec4(aPos, 0.0, 1.0);
  }
`;

const GAS_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform sampler2D uNoise;
  uniform float uTime, uDensity, uOpacity, uBloom, uHole, uTurbulence, uCursor;
  uniform float uHover, uSpin, uCollapse, uFocusMix, uPulse, uWave, uWaveGlow, uFlash, uOpen, uShade;
  uniform vec2 uPointer, uFocus;
  uniform vec3 uCool, uWarm;
  varying vec2 vDisk;
  ${ORB_FRONTS_GLSL}

  vec3 lattice(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    return texture2D(uNoise, (i + f * f * (3.0 - 2.0 * f) + 0.5) / 128.0).rgb - 0.5;
  }

  vec3 fbm(vec2 p) {
    mat2 bias = mat2(1.63, 1.17, -1.17, 1.63);
    vec3 n = lattice(p) * 0.58;
    p = bias * p + vec2(23.8, 41.3);
    n += lattice(p) * 0.28;
    p = bias * p + vec2(19.2, 13.7);
    return n + lattice(p) * 0.14;
  }

  float cloud(float distanceToFront, vec3 fold, vec3 grain, float phase, float density) {
    float wide = 0.135 + 0.065 * density;
    float d = distanceToFront + 0.36 * fold.x + 0.112 * grain.y;
    float bank = exp2(-d * d / (wide * wide));
    float billows = clamp(0.45 + 1.26 * fold.z + 1.05 * grain.x, 0.05, 1.18);
    float ridge = d + 0.125 * fold.z + 0.052 * sin(phase + 10.0 * fold.y + 3.0 * grain.y);
    float small = 0.070 * grain.x + 0.022 * grain.z;
    float lip = exp2(-abs(ridge + small) * 105.0);
    float fold2 = exp2(-abs(ridge - 0.067 + 0.115 * fold.y - 0.060 * grain.z) * 138.0);
    float cracks = exp2(-abs(grain.z + 0.72 * fold.y + 0.40 * fold.x) * 22.0);
    float lace = exp2(-abs(grain.y - 0.70 * grain.x + 0.55 * fold.z) * 33.0);
    return density * (
      0.82 * bank * billows
      + 1.16 * lip * (0.28 + billows)
      + 0.62 * fold2 * billows
      + bank * billows * (0.58 * cracks + 0.28 * lace)
    );
  }

  void main() {
    vec2 p = vDisk;
    float r = length(p);
    if (r >= 1.0) discard;

    float t = uTime;
    float z = sqrt(max(0.0, 1.0 - r * r));

    // Keep the core pinned to uFocus throughout convergence AND reveal flash,
    // so it never drifts away from the final numeral on mobile screens.
    vec2 center = uFocus * uFocusMix;

    // Gentle compression to 0.29 (not choked to 0.16) so the orb stays alive
    // and luminous during calculation instead of turning into a dark empty circle.
    float focusScale = 0.97 - 0.68 * uCollapse;
    vec2 field = (p - center) / max(focusScale, 0.28);
    float fieldR = length(field);
    float a = atan(field.y, field.x + 1.0e-6);
    float twist = uSpin * (0.19 + 0.54 * (1.0 - r)) + uCollapse * 0.72;
    a += twist + currentTurn(t, fieldR, z);

    vec2 rotated = vec2(cos(a), sin(a));
    vec2 d = rotated * fieldR;
    d += uPointer * uCursor * uHover * 0.034 * (0.20 + 0.65 * z);

    vec2 drift = vec2(0.051 * t, -0.034 * t);
    vec3 coarse = fbm(d * 2.83 + vec2(0.65 * z, -0.42 * z) + drift);
    vec3 fold = fbm(d * 5.45 + coarse.xy * (2.25 + 0.80 * uTurbulence) - drift * 0.83 + vec2(11.9, 4.7));
    vec3 grain = fbm(d * 17.5 + fold.yz * 2.65 + coarse.xz * 1.60 + drift * 0.57);

    vec2 lane = fronts(a);
    float gain = clamp(uDensity, 0.0, 2.5);
    float sideCool = smoothstep(-0.77, 0.70, dot(rotated, vec2(-0.87, 0.49)) + 0.61 * coarse.x);
    float sideWarm = smoothstep(-0.84, 0.64, dot(rotated, vec2(0.94, -0.34)) - 0.63 * coarse.z);
    float cool = cloud(fieldR - lane.x + 0.11 * coarse.y, fold, grain, a * 1.5, gain) * sideCool;
    float warm = cloud(fieldR - lane.y - 0.14 * coarse.z, fold.zyx, grain.yxz, a * 1.7 + 1.6, gain) * sideWarm;

    // Keep soft peripheral cosmic mist alive during zoomed calculation.
    float outerA = atan(p.y, p.x + 1.0e-6) + currentTurn(t * 0.65, r, z);
    vec2 outerDir = vec2(cos(outerA), sin(outerA));
    float outerSide = smoothstep(-0.6, 0.7, dot(outerDir, vec2(-0.8, 0.6)) + 0.5 * coarse.x);
    float outerNebula = uCollapse * 0.28 * smoothstep(0.32, 0.92, r) * (0.45 + 0.55 * abs(coarse.y + fold.x));

    float inside = smoothstep(uHole * 0.47, uHole + 0.17, r);
    float bankFade = mix(inside, 1.0, uCollapse) * (1.0 - 0.20 * uOpen);
    cool *= bankFade * uOpacity;
    warm *= bankFade * uOpacity;

    vec3 electricBlue = vec3(56.0, 123.0, 255.0) / 255.0;
    vec3 violetInk = vec3(140.0, 70.0, 255.0) / 255.0;
    vec3 cobalt = mix(0.53 * electricBlue, uCool * vec3(0.50, 0.78, 0.98), 0.48);
    vec3 violet = mix(0.53 * violetInk, uWarm * vec3(0.76, 0.55, 0.88), 0.44);

    vec3 light = cobalt * cool * 0.92 + violet * warm * 0.92;
    light += pow(min(cool, 3.0), 1.85) * (0.55 * uCool + vec3(0.058, 0.093, 0.13));
    light += pow(min(warm, 3.0), 1.85) * (0.55 * uWarm + vec3(0.075, 0.035, 0.15));
    light += outerNebula * mix(violet * 0.95, cobalt * 1.05, outerSide);

    float hot = max(cool, warm);
    light *= 1.0 + uBloom * 0.12 * smoothstep(0.35, 1.9, hot) + 0.17 * uHover + 0.24 * uPulse;

    // Luminous braided halo around the gathered core
    float gatheredRim = smoothstep(0.65, 1.0, uCollapse) * smoothstep(0.36, 0.74, fieldR);
    light += gatheredRim * (0.72 * uCool * cool + 0.78 * uWarm * warm);

    // Core glow + arithmetic pulse halo anchored tightly at center
    float coreR = length((p - center) * vec2(1.0, 1.04));
    float coreGlow = exp2(-coreR * coreR / 0.0085) * (0.65 * uCollapse + 0.85 * uPulse);
    float atmosphere = exp2(-coreR * 8.2) * (0.55 * uCollapse + 0.45 * uPulse);
    light += (0.54 * uCool + 0.66 * uWarm) * (0.72 * atmosphere + 1.05 * coreGlow);

    // Built-in soft reading velvet right behind the arithmetic line (zero DOM reflows!)
    float velvet = exp2(-dot((p - center) * vec2(1.5, 2.5), (p - center) * vec2(1.5, 2.5)) * 6.5);
    light *= 1.0 - 0.46 * uShade * velvet;

    // Subtle crisp core heart during convergence (suppresses during reading shade, flares on pulse)
    float heart = exp2(-coreR * coreR / 0.00055) * (0.45 * uCollapse * (1.0 - 0.65 * uShade) + 1.15 * uPulse);
    light += vec3(0.92, 0.96, 1.0) * heart;

    // Climax flash & expanding cosmic shockwave ring anchored strictly at uFocus
    float waveDistance = length(p - uFocus);
    float flash = uFlash * (
      0.95 * exp2(-waveDistance * waveDistance / 0.048)
      + 0.22 * exp2(-waveDistance * waveDistance / 0.36)
    );
    light += vec3(0.90, 0.93, 1.0) * flash;

    float waveR = 0.045 + (0.96 + length(uFocus)) * uWave;
    float crest = exp2(-abs(waveDistance - waveR + 0.014 * fold.z) * 62.0);
    float waveEnv = max(0.0, sin(3.141593 * uWave)) * uWaveGlow;
    light += (0.48 * uCool + 0.42 * uWarm + vec3(0.22, 0.22, 0.30)) * crest * waveEnv * 1.35;

    vec3 deepIndigo = vec3(11.0, 16.0, 51.0) / 255.0;
    vec3 base = deepIndigo * (0.52 + 0.37 * r) + vec3(0.009, 0.014, 0.026) * max(0.0, z + coarse.z);
    vec3 color = base + (1.0 - base) * (1.0 - exp(-light));
    gl_FragColor = vec4(color, 1.0 - smoothstep(0.992, 1.0, r));
  }
`;

const DUST_VERTEX = /* glsl */ `
  precision highp float;
  attribute vec3 aPos;
  attribute vec4 aGrain;
  uniform float uTime, uPointScale, uSize, uTurbulence, uHole, uMaxPoint;
  uniform float uHover, uSpin, uCollapse, uFocusMix, uPulse, uWave, uWaveGlow, uOpen, uCursor;
  uniform vec2 uPointer, uFocus;
  uniform vec3 uCool, uWarm;
  varying vec3 vInk;
  varying vec2 vDirection;
  varying float vLight, vType, vTail, vBloomMask;
  ${ORB_FRONTS_GLSL}

  vec3 curlNoise(vec3 p, float t) {
    return vec3(0.22, -0.71, 0.59) * cos(dot(p, vec3(2.17, 1.13, 0.55)) + 0.23 * t)
         + vec3(-0.72, 0.23, -0.33) * cos(dot(p, vec3(-0.44, 2.38, 2.62)) - 0.19 * t + 1.36)
         + vec3(0.18, 0.57, 0.60) * cos(dot(p, vec3(2.01, -1.92, 1.22)) + 0.28 * t + 4.15);
  }
  mat2 rotate2(float a) {
    float c = cos(a), s = sin(a);
    return mat2(c, s, -s, c);
  }

  void main() {
    float t = uTime;
    float lane = step(0.41, aGrain.w);
    float loose = 1.0 - lane;
    vec3 q = aPos;
    vec3 flow = curlNoise(q * 1.52, t + 6.0 * aGrain.y);

    q.xz = rotate2(0.32 * sin(t * 0.097 + aGrain.z * 5.0) * loose) * q.xz;
    q.yz = rotate2(0.27 * sin(t * 0.073 + aGrain.y * 7.0) * loose) * q.yz;

    float a = atan(q.y, q.x + 1.0e-6);
    float r = length(q.xy);
    float z = q.z;
    float id = step(0.70, aGrain.w);
    float travel = t * (0.034 + 0.016 * aGrain.x) / (r + 0.43);
    float da = (0.19 * lane + 0.37 * loose) * sin(travel + aGrain.z * 6.28318);
    float spiral = uSpin * (0.70 + 1.32 * (1.0 - r) + 0.32 * z) + 0.85 * uCollapse;
    float laneAngle = a + da;
    float guide = mix(fronts(laneAngle).x - fronts(a).x, fronts(laneAngle).y - fronts(a).y, id);
    r += lane * guide;

    float turn = currentTurn(t, r, z);
    float projectedAngle = laneAngle - spiral - turn;
    q.xy = vec2(cos(projectedAngle), sin(projectedAngle)) * r;
    q += (0.047 + 0.038 * loose) * uTurbulence * flow;
    q.xy *= 1.0 + 0.115 * q.z;

    vec2 delta = q.xy - uPointer;
    q.xy += uHover * uCursor * 0.085 * delta * exp2(-dot(delta, delta) * 6.0);

    float radius = length(q.xy);
    vec2 radial = q.xy / max(radius, 0.001);

    // Keep ~25% of loose outer stars orbiting the periphery even when collapsed,
    // while stream particles gather into a vivid glowing ring around the reading focus.
    float staysOuter = loose * step(0.55, aGrain.z);
    float gatheredR = mix((0.065 + 0.21 * radius) * (0.72 + 0.36 * aGrain.z), radius * 0.88, staysOuter);
    radius = mix(radius, gatheredR, uCollapse);

    // Gentle outward kick on arithmetic pulse
    radius += uPulse * 0.028 * (1.0 - staysOuter);

    vec2 center = uFocus * uFocusMix * (1.0 - staysOuter * 0.85);
    float waveEnv = max(0.0, sin(3.141593 * uWave)) * uWaveGlow;
    float waveDistance = length(radial * radius + center - uFocus);
    float swept = exp2(-abs(waveDistance - (0.045 + (0.96 + length(uFocus)) * uWave)) * 12.0) * waveEnv;
    radius += swept * 0.075;

    float space = min(0.77, uHole + 0.11);
    radius = mix(radius, space + (1.0 - space) * min(radius, 0.97), uOpen * 0.95);
    radius = min(radius, 0.93) + 0.048 * (1.0 - exp(-max(0.0, radius - 0.93) * 12.0));

    vec2 pos = radial * radius + center;
    gl_Position = vec4(pos, 0.0, 1.0);

    float depth = clamp(0.53 + 0.54 * z, 0.0, 1.0);
    float talent = aGrain.x;
    float bright = smoothstep(0.91, 1.0, talent);
    float tail = step(0.987, talent);
    float flare = step(0.971, talent) * (1.0 - tail);

    // Reduce sprite diameter slightly when tightly compressed to prevent mobile GPU overdraw.
    float collapseScale = 1.0 - 0.28 * uCollapse * (1.0 - staysOuter);
    float px = (0.92 + 1.32 * talent * talent + 0.55 * depth + 4.8 * bright + 4.6 * tail)
             * uPointScale * uSize * collapseScale;
    gl_PointSize = clamp(px, 1.0, uMaxPoint);

    float tiny = clamp(px, 0.0, 1.0);
    float twinkle = 0.74 + 0.17 * sin(t * (0.37 + 1.22 * aGrain.z) + 37.0 * aGrain.x)
                  + 0.09 * sin(t * (0.33 + 0.67 * aGrain.y) + 51.0 * aGrain.z);
    float clear = mix(0.20, 1.0, smoothstep(uHole * 0.57, uHole + 0.20, radius));
    clear = mix(clear, 0.72, uCollapse);
    float edge = 1.0 - smoothstep(0.90, 0.989, length(pos));

    vLight = twinkle * clear * edge * tiny * (0.17 + 0.42 * depth + 0.48 * bright)
           * (1.0 + 0.23 * uHover + swept * 1.15 + uPulse * 0.45);
    vLight *= 1.0 - 0.42 * uCollapse * (1.0 - staysOuter);

    float thread = 0.5 + 0.5 * cos(2.0 * a - 2.4 * r + 0.65 * z + 0.32 * flow.y);
    float compactLight = mix(0.22, 0.76, smoothstep(0.18, 0.84, thread));
    vLight *= mix(1.0, compactLight, smoothstep(0.85, 1.0, uCollapse) * (1.0 - staysOuter));

    float warm = clamp(0.50 + 0.49 * cos(laneAngle) - 0.13 * sin(laneAngle) + 0.23 * sin(12.0 * aGrain.z + 4.0 * aGrain.y), 0.0, 1.0);
    warm = mix(warm, id, 0.54 * lane);
    vInk = mix(uCool * 0.86, uWarm * 0.94, warm);
    vInk = mix(vInk, vec3(238.0, 247.0, 255.0) / 255.0, 0.12 + 0.47 * bright + 0.17 * depth);
    vType = flare;
    vTail = tail;
    vBloomMask = bright;

    vec2 tangent = vec2(radial.y, -radial.x) + 0.64 * flow.xy;
    tangent.y = -tangent.y;
    vDirection = normalize(tangent + vec2(0.0001));
  }
`;

const DUST_FRAGMENT = /* glsl */ `
  precision mediump float;
  uniform float uBloom;
  varying vec3 vInk;
  varying vec2 vDirection;
  varying float vLight, vType, vTail, vBloomMask;

  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float d2 = dot(p, p);
    if (d2 > 1.0) discard;
    float body = exp2(-d2 * mix(6.7, 28.0, vBloomMask));
    float halo = exp2(-d2 * 5.4) * uBloom * 0.22 * vBloomMask;
    float edge = 1.0 - smoothstep(0.70, 1.0, d2);
    float spikes = exp2(-min(abs(p.x) * 31.0 + abs(p.y) * 4.7, abs(p.y) * 31.0 + abs(p.x) * 4.7));
    float axial = dot(p, vDirection);
    float across = dot(p, vec2(-vDirection.y, vDirection.x));
    float trail = 0.0;
    if (vTail > 0.5) {
      vec2 head = p - vDirection * 0.26;
      body = exp2(-dot(head, head) * 43.0);
      trail = exp2(-abs(across) * 21.0) * exp2(-max(0.0, 0.26 - axial) * 3.5) * (1.0 - smoothstep(0.22, 0.37, axial));
    }
    float alpha = (body + 0.35 * vType * spikes + vTail * 0.75 * trail + halo) * vLight * edge;
    gl_FragColor = vec4(vInk * alpha, alpha);
  }
`;

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader) || 'Shader compile error';
    gl.deleteShader(shader);
    throw new Error(log);
  }
  return shader;
}

function createProgram(gl, vsSrc, fsSrc) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(prog) || 'Program link error';
    gl.deleteProgram(prog);
    throw new Error(log);
  }
  return prog;
}

function parseHexRGB(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [((n >>> 16) & 255) / 255, ((n >>> 8) & 255) / 255, (n & 255) / 255];
}

export class CosmicOrb {
  constructor({ surface, canvas }) {
    this.surface = surface;
    this.canvas = canvas;
    this.compactMedia = matchMedia('(max-width: 800px), (pointer: coarse)');
    this.compact = this.compactMedia.matches;
    this.quality = 1;
    this.clock = 0;
    this.coreTurn = 0;
    this.pointer = { x: 0, y: 0 };
    this.targetPointer = { x: 0, y: 0 };
    this.focus = { x: 0, y: 0 };
    this.hover = 0;
    this.hoverTarget = 0;
    this.pulse = 0;
    this.suspended = false;
    this.ready = false;
    this.mode = 'static';

    // Controlled by director.js
    this.phase = {
      spin: 0,
      collapse: 0,
      focusMix: 0,
      shade: 0,
      flash: 0,
      wave: 0,
      waveGlow: 0,
      open: 0,
    };

    this.settings = {
      speed: 2.35,
      size: 2.3,
      turbulence: 1.0,
      fogDensity: 1.15,
      fogOpacity: 1.0,
      bloom: 1.9,
      clearRadius: 0.45,
      cursorStrength: 1.8,
      cool: parseHexRGB('#268aeb'),
      warm: parseHexRGB('#c619a9'),
    };

    this.gl = null;
    this.resources = null;
    this.events = new AbortController();
    const listen = (el, ev, fn) => el.addEventListener(ev, fn, { signal: this.events.signal });

    listen(canvas, 'webglcontextlost', (e) => {
      e.preventDefault();
      this.setMode('static');
    });
    listen(canvas, 'webglcontextrestored', () => {
      this.initGL();
    });
    listen(surface, 'pointerenter', (e) => {
      if (e.pointerType === 'touch') return;
      this.updatePointer(e);
      this.hoverTarget = 1;
    });
    listen(surface, 'pointermove', (e) => {
      if (e.pointerType !== 'touch') this.updatePointer(e);
    });
    listen(surface, 'pointerleave', () => {
      this.targetPointer.x = this.targetPointer.y = 0;
      this.hoverTarget = 0;
    });
    listen(this.compactMedia, 'change', () => {
      this.compact = this.compactMedia.matches;
      this.quality = 1;
      this.resize();
    });

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(surface);

    this.initGL();
  }

  setMode(mode) {
    this.mode = mode;
    this.surface.dataset.render = mode;
  }

  initGL() {
    this.disposeGL();
    const attrs = {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: true,
      powerPreference: 'high-performance',
    };
    const gl =
      this.canvas.getContext('webgl2', attrs) ||
      this.canvas.getContext('webgl', attrs) ||
      this.canvas.getContext('experimental-webgl', attrs);

    if (!gl) {
      this.setMode('static');
      return;
    }

    try {
      const gasProg = createProgram(gl, GAS_VERTEX, GAS_FRAGMENT);
      const dustProg = createProgram(gl, DUST_VERTEX, DUST_FRAGMENT);

      // Deterministic PRNG for noise lattice + 3D dust cloud
      let seed = 0x7d13cc91;
      const rand = () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
      };

      const texels = new Uint8Array(128 * 128 * 4);
      for (let i = 0; i < texels.length; i += 4) {
        texels[i] = rand() * 256;
        texels[i + 1] = rand() * 256;
        texels[i + 2] = rand() * 256;
        texels[i + 3] = 255;
      }
      const noiseTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, noiseTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 128, 128, 0, gl.RGBA, gl.UNSIGNED_BYTE, texels);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

      // Full-disk quad buffer
      const quadBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
        gl.STATIC_DRAW
      );

      // Dust particles interleaved (x, y, z, g0, g1, g2, g3)
      const capacity = 3600;
      const strideFloats = 7;
      const dustData = new Float32Array(capacity * strideFloats);
      for (let i = 0; i < capacity; i++) {
        const spark = rand(), jitter = rand(), depth = rand(), group = rand();
        let a = rand() * Math.PI * 2, radius, z;
        if (group < 0.41) {
          const height = 2 * rand() - 1;
          const shell = Math.cbrt(rand()) * 0.94;
          radius = shell * Math.sqrt(1 - height * height);
          z = shell * height;
        } else {
          const warm = group >= 0.70;
          const axis = warm ? -0.37 : 2.64;
          if (jitter > 0.17) a = axis + (rand() + rand() + rand() - 1.5) * 1.78;
          const front = warm
            ? 0.690 + 0.117 * Math.cos(2 * a + 0.90) + 0.095 * Math.sin(3 * a - 0.33) - 0.064 * Math.cos(a + 0.51)
            : 0.655 + 0.110 * Math.sin(2 * a - 0.78) + 0.125 * Math.cos(3 * a + 0.66) + 0.071 * Math.sin(a + 0.43);
          radius = Math.max(0.08, front + (rand() + rand() - 1) * (0.081 + 0.18 * jitter));
          z = (rand() * 2 - 1) * Math.sqrt(Math.max(0.02, 1 - radius * radius)) * 0.96;
        }
        const o = i * strideFloats;
        dustData[o] = radius * Math.cos(a);
        dustData[o + 1] = radius * Math.sin(a);
        dustData[o + 2] = z;
        dustData[o + 3] = spark;
        dustData[o + 4] = jitter;
        dustData[o + 5] = depth;
        dustData[o + 6] = group;
      }
      const dustBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, dustBuf);
      gl.bufferData(gl.ARRAY_BUFFER, dustData, gl.STATIC_DRAW);

      const getUniforms = (prog, names) => {
        const map = {};
        for (const n of names) map[n] = gl.getUniformLocation(prog, n);
        return map;
      };

      const gasU = getUniforms(gasProg, [
        'uNoise', 'uTime', 'uCoreTurn', 'uDensity', 'uOpacity', 'uBloom', 'uHole', 'uTurbulence', 'uCursor',
        'uHover', 'uSpin', 'uCollapse', 'uFocusMix', 'uPulse', 'uWave', 'uWaveGlow', 'uFlash', 'uOpen', 'uShade',
        'uPointer', 'uFocus', 'uCool', 'uWarm',
      ]);
      const dustU = getUniforms(dustProg, [
        'uTime', 'uCoreTurn', 'uPointScale', 'uSize', 'uTurbulence', 'uHole', 'uMaxPoint',
        'uHover', 'uSpin', 'uCollapse', 'uFocusMix', 'uPulse', 'uWave', 'uWaveGlow', 'uOpen', 'uCursor',
        'uPointer', 'uFocus', 'uCool', 'uWarm',
      ]);

      this.gl = gl;
      this.resources = {
        gasProg,
        dustProg,
        noiseTex,
        quadBuf,
        dustBuf,
        capacity,
        gasPosLoc: gl.getAttribLocation(gasProg, 'aPos'),
        dustPosLoc: gl.getAttribLocation(dustProg, 'aPos'),
        dustGrainLoc: gl.getAttribLocation(dustProg, 'aGrain'),
        gasU,
        dustU,
      };
      this.setMode('webgl');
      this.resize();
      this.renderFrame(0);
      this.surface.dataset.ready = 'true';
    } catch (err) {
      console.info('CosmicOrb fallback to static:', err.message);
      this.disposeGL();
      this.setMode('static');
    }
  }

  updatePointer(e) {
    const r = this.surface.getBoundingClientRect();
    if (!r.width || !r.height) return;
    this.targetPointer.x = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1);
    this.targetPointer.y = clamp(1 - ((e.clientY - r.top) / r.height) * 2, -1, 1);
  }

  setFocus(nx, ny) {
    if (!Number.isFinite(nx) || !Number.isFinite(ny)) return;
    const mag = Math.hypot(nx, ny);
    const scale = mag > 0.86 ? 0.86 / mag : 1;
    this.focus.x = nx * scale;
    this.focus.y = ny * scale;
  }

  setPhase(patch) {
    Object.assign(this.phase, patch);
  }

  triggerPulse(strength = 1) {
    this.pulse = Math.max(this.pulse, clamp(strength, 0, 1.4));
  }

  setSuspended(v) {
    this.suspended = Boolean(v);
  }

  resize() {
    if (!this.gl) return;
    const width = this.surface.clientWidth;
    const height = this.surface.clientHeight;
    if (!width || !height) return;
    const maxPx = this.compact ? 420 : 680;
    const cap = this.compact ? 1.35 : 1.5;
    const scale = Math.min(devicePixelRatio || 1, cap, maxPx / Math.max(width, height)) * this.quality;
    const w = Math.max(2, Math.round(width * scale));
    const h = Math.max(2, Math.round(height * scale));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }

  renderFrame(dt, reducedMotion = false) {
    if (this.suspended || this.mode !== 'webgl' || !this.gl || !this.resources) return;
    const gl = this.gl;
    if (gl.isContextLost()) return;

    const safeDt = Math.min(0.06, Math.max(0, dt));
    if (!reducedMotion) {
      const p = this.phase;
      const opticalSpeed = (1 + 1.55 * p.spin) * (1 - 0.78 * p.collapse);
      this.clock += safeDt * this.settings.speed * opticalSpeed;
      const gathered = clamp((p.collapse - 0.80) / 0.20, 0, 1);
      this.coreTurn += safeDt * this.settings.speed * 0.42 * gathered * gathered * (3 - 2 * gathered);

      const ease = 1 - Math.exp(-5.5 * safeDt);
      this.pointer.x += (this.targetPointer.x - this.pointer.x) * ease;
      this.pointer.y += (this.targetPointer.y - this.pointer.y) * ease;
      this.hover += (this.hoverTarget - this.hover) * ease;
      this.pulse *= Math.exp(-4.8 * safeDt);
      if (this.pulse < 0.002) this.pulse = 0;
    }

    const r = this.resources;
    const s = this.settings;
    const ph = this.phase;
    const w = this.canvas.width;
    const h = this.canvas.height;
    if (w < 2 || h < 2) return;

    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);

    // Pass 1: Cosmic gas disk
    gl.disable(gl.BLEND);
    gl.useProgram(r.gasProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, r.noiseTex);
    gl.uniform1i(r.gasU.uNoise, 0);
    gl.uniform1f(r.gasU.uTime, this.clock);
    gl.uniform1f(r.gasU.uCoreTurn, this.coreTurn);
    gl.uniform1f(r.gasU.uDensity, s.fogDensity);
    gl.uniform1f(r.gasU.uOpacity, s.fogOpacity);
    gl.uniform1f(r.gasU.uBloom, s.bloom);
    gl.uniform1f(r.gasU.uHole, s.clearRadius);
    gl.uniform1f(r.gasU.uTurbulence, s.turbulence);
    gl.uniform1f(r.gasU.uCursor, s.cursorStrength);
    gl.uniform1f(r.gasU.uHover, this.hover * (1 - ph.collapse));
    gl.uniform1f(r.gasU.uSpin, ph.spin);
    gl.uniform1f(r.gasU.uCollapse, ph.collapse);
    gl.uniform1f(r.gasU.uFocusMix, ph.focusMix);
    gl.uniform1f(r.gasU.uPulse, this.pulse);
    gl.uniform1f(r.gasU.uWave, ph.wave);
    gl.uniform1f(r.gasU.uWaveGlow, ph.waveGlow);
    gl.uniform1f(r.gasU.uFlash, ph.flash);
    gl.uniform1f(r.gasU.uOpen, ph.open);
    gl.uniform1f(r.gasU.uShade, ph.shade);
    gl.uniform2f(r.gasU.uPointer, this.pointer.x, this.pointer.y);
    gl.uniform2f(r.gasU.uFocus, this.focus.x, this.focus.y);
    gl.uniform3fv(r.gasU.uCool, s.cool);
    gl.uniform3fv(r.gasU.uWarm, s.warm);

    gl.bindBuffer(gl.ARRAY_BUFFER, r.quadBuf);
    gl.enableVertexAttribArray(r.gasPosLoc);
    gl.vertexAttribPointer(r.gasPosLoc, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    // Pass 2: 3D orbiting cosmic dust & star sparkles (premultiplied additive)
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(r.dustProg);
    gl.uniform1f(r.dustU.uTime, this.clock);
    gl.uniform1f(r.dustU.uCoreTurn, this.coreTurn);
    gl.uniform1f(r.dustU.uPointScale, Math.min(w, h) / 400);
    gl.uniform1f(r.dustU.uSize, s.size);
    gl.uniform1f(r.dustU.uTurbulence, s.turbulence);
    gl.uniform1f(r.dustU.uHole, s.clearRadius);
    gl.uniform1f(r.dustU.uMaxPoint, this.compact ? 22.0 : 36.0);
    gl.uniform1f(r.dustU.uHover, this.hover * (1 - ph.collapse));
    gl.uniform1f(r.dustU.uSpin, ph.spin);
    gl.uniform1f(r.dustU.uCollapse, ph.collapse);
    gl.uniform1f(r.dustU.uFocusMix, ph.focusMix);
    gl.uniform1f(r.dustU.uPulse, this.pulse);
    gl.uniform1f(r.dustU.uWave, ph.wave);
    gl.uniform1f(r.dustU.uWaveGlow, ph.waveGlow);
    gl.uniform1f(r.dustU.uOpen, ph.open);
    gl.uniform1f(r.dustU.uCursor, s.cursorStrength);
    gl.uniform2f(r.dustU.uPointer, this.pointer.x, this.pointer.y);
    gl.uniform2f(r.dustU.uFocus, this.focus.x, this.focus.y);
    gl.uniform3fv(r.dustU.uCool, s.cool);
    gl.uniform3fv(r.dustU.uWarm, s.warm);

    const stride = 7 * 4;
    gl.bindBuffer(gl.ARRAY_BUFFER, r.dustBuf);
    gl.enableVertexAttribArray(r.dustPosLoc);
    gl.vertexAttribPointer(r.dustPosLoc, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(r.dustGrainLoc);
    gl.vertexAttribPointer(r.dustGrainLoc, 4, gl.FLOAT, false, stride, 3 * 4);

    const count = this.compact ? 1200 : r.capacity;
    gl.drawArrays(gl.POINTS, 0, count);
    gl.disableVertexAttribArray(r.dustGrainLoc);
  }

  disposeGL() {
    if (!this.gl || !this.resources) return;
    const gl = this.gl;
    const r = this.resources;
    gl.deleteProgram(r.gasProg);
    gl.deleteProgram(r.dustProg);
    gl.deleteTexture(r.noiseTex);
    gl.deleteBuffer(r.quadBuf);
    gl.deleteBuffer(r.dustBuf);
    this.resources = null;
    this.gl = null;
  }

  dispose() {
    this.events.abort();
    this.resizeObserver.disconnect();
    this.disposeGL();
  }
}
