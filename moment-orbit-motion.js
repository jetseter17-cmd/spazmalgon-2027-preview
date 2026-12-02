const svgNamespace = 'http://www.w3.org/2000/svg';
let mountCount = 0;

// The downloaded drawing also plays on its own. In the landing only its static
// symbols enter the document; the authored SMIL timelines are read as data.
function installArt(layer, artwork) {
  const prefix = 'moment-orbit-' + ++mountCount + '-';
  const defs = document.importNode(artwork.querySelector('defs'), true);
  const ids = new Map(Array.from(defs.querySelectorAll('[id]'), node => [node.id, prefix + node.id]));
  for (const node of defs.querySelectorAll('*')) {
    if (node.id) node.id = ids.get(node.id);
    for (const attr of node.attributes) {
      if (attr.localName === 'href' && attr.value.startsWith('#')) {
        attr.value = '#' + ids.get(attr.value.slice(1));
      } else if (attr.value.includes('url(#')) {
        attr.value = attr.value.replace(/url\(#([^)]+)\)/g, (_, id) => 'url(#' + ids.get(id) + ')');
      }
    }
  }
  const bank = document.createElementNS(svgNamespace, 'svg');
  bank.style.cssText = 'position:absolute;width:0;height:0;pointer-events:none';
  bank.append(defs);
  layer.replaceChildren(bank);
  return function draw(host, names) {
    const svg = document.createElementNS(svgNamespace, 'svg');
    svg.setAttribute('viewBox', '0 0 256 256');
    svg.setAttribute('preserveAspectRatio', 'none');
    for (const name of names) {
      const use = document.createElementNS(svgNamespace, 'use');
      use.setAttribute('href', '#' + ids.get('orbit-' + name));
      svg.append(use);
    }
    host.append(svg);
  };
}

function plane(parent, extra = '') {
  const el = document.createElement('div');
  el.style.cssText = 'position:absolute;inset:0;pointer-events:none;' + extra;
  parent.append(el);
  return el;
}

function track(node) {
  return {
    times: node.getAttribute('keyTimes').split(';').map(Number),
    values: node.getAttribute('values').split(';').map(row => row.trim().split(/\s+/).map(Number)),
  };
}

function sample(track, t) {
  const end = track.times.findIndex(key => key >= t);
  if (end === 0) return track.values[0][0];
  const start = end - 1;
  const weight = (t - track.times[start]) / (track.times[end] - track.times[start]);
  return track.values[start][0] * (1 - weight) + track.values[end][0] * weight;
}

export function mountOrbit(layer, artwork) {
  const draw = installArt(layer, artwork);
  const tilt = artwork.querySelector('animateTransform[type="scale"]');
  const dashSource = artwork.querySelector('animate[attributeName="stroke-dasharray"]');
  const dropSource = artwork.querySelector('animateTransform[type="translate"]');
  const duration = parseFloat(tilt.getAttribute('dur')) * 1000;
  const animations = [];
  function animate(element, times, frame) {
    const keyframes = times.map((offset, i) => ({offset, ...frame(i)}));
    const a = element.animate(keyframes, {duration, iterations: Infinity, fill: 'both'});
    a.pause();
    a.currentTime = 0;
    animations.push(a);
  }
  function follow(element, source, frame) {
    const curve = track(source);
    animate(element, curve.times, i => frame(curve.values[i]));
  }
  function opacity(element, sourceParent) {
    follow(element, sourceParent.querySelector(':scope > animate[attributeName="opacity"]'),
      ([value]) => ({opacity: value}));
  }
  function sprite(parent, name) {
    const el = plane(parent);
    draw(el, [name]);
    return el;
  }

  sprite(layer, 'bank');
  const lens = plane(layer);
  follow(lens, tilt, ([, y]) => ({transform: 'rotate(-52deg) scaleY(' + y + ') rotate(52deg)'}));
  opacity(lens, dashSource.parentElement.parentElement);
  const face = sprite(lens, 'lens-face');
  opacity(face, tilt.parentElement.querySelector('use[href="#orbit-face-ink"]'));

  // Intersect two half-plane clips per arc. Rotating the inner half changes
  // its length, while the inverse rotation keeps the artwork's colour fixed.
  const length = track(dashSource);
  const start = track(dashSource.parentElement.querySelector('animate[attributeName="stroke-dashoffset"]'));
  const arcTimes = [...new Set([...length.times, ...start.times])].sort((a, b) => a - b);
  const arcs = arcTimes.map(t => {
    const dash = sample(length, t), offset = sample(start, t);
    if (t <= .50) {
      const degrees = 1.8 * dash;
      return {axis: degrees - 1.8 * offset - 180, right: 180 - degrees, left: 180 - degrees};
    }
    if (t >= .70) return {axis: 0, right: 0, left: 0};
    const remaining = 180 - .9 * dash;
    return {axis: .9 * dash - 1.8 * offset, right: remaining, left: -remaining};
  });
  const arcAxis = plane(lens);
  animate(arcAxis, arcTimes, i => ({transform: 'rotate(' + arcs[i].axis + 'deg)'}));
  for (const side of ['left', 'right']) {
    const halfBox = side === 'right' ? 'left:50%;' : 'right:50%;';
    const fullBox = side === 'right' ? 'left:-100%;' : 'right:-100%;';
    const window = plane(arcAxis, halfBox + 'overflow:hidden;');
    const rotor = plane(window, fullBox);
    const rotatingWindow = plane(rotor, halfBox + 'overflow:hidden;');
    const ink = plane(rotatingWindow, fullBox);
    draw(ink, ['half-left', 'half-right']);
    animate(rotor, arcTimes, i => ({transform: 'rotate(' + arcs[i][side] + 'deg)'}));
    animate(ink, arcTimes, i => ({transform: 'rotate(' + (-arcs[i][side] - arcs[i].axis) + 'deg)'}));
  }

  const glint = sprite(layer, 'glint');
  opacity(glint, artwork.querySelector('g[fill="url(#orbit-glance)"]'));

  const bridge = plane(layer);
  opacity(bridge, artwork.querySelector('g[transform="translate(128 222)"]'));
  const neck = sprite(bridge, 'neck');
  neck.style.transformOrigin = '50% 86.71875%';
  const neckTimes = [0,.665,.715,.765,.811,.835,.86,.90,1];
  const neckHeight = [.035,.035,.15,.47,.86,1,.25,.035,.035];
  animate(neck, neckTimes, i => ({transform: 'scaleY(' + neckHeight[i] + ')'}));
  sprite(bridge, 'foot');

  const drop = plane(layer);
  follow(drop, dropSource, ([, y]) => ({transform: 'translateY(' + (100 * (y - 141) / 256) + '%)'}));
  opacity(drop, dropSource.parentElement);
  const bead = sprite(drop, 'droplet');
  bead.style.transformOrigin = '50% 55.078125%';
  const beadTimes = [0,.33,.48,.65,.75,.835,.87,.92,1];
  const beadScales = [[.66,.51],[.66,.51],[.30,.23],[.30,.23],[1,.90],[1,1],[.96,.81],[.66,.51],[.66,.51]];
  animate(bead, beadTimes, i => ({transform: 'scale(' + beadScales[i].join(',') + ')'}));

  let state;
  function sync(paused, reduce) {
    const next = reduce ? 'still' : paused ? 'paused' : 'playing';
    if (next === state) return;
    state = next;
    for (const a of animations) {
      if (next === 'playing') a.play();
      else {
        a.pause();
        if (next === 'still') a.currentTime = 0;
      }
    }
  }
  return {sync};
}
