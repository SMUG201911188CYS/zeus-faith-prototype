let shrineCells = new Set(); // set per map from FaithSanctuaryTable
const shrineQuery = new URLSearchParams(location.search);
const shrineStyle = shrineQuery.get('shrine') || 'ruin';
let activeRegion = 0;

// Keep the exact quadratic from the first owner of every shared grid edge,
// including the edges that are stored in the opposite winding direction.
function shrinePerimeter(edges) {
  const rim = edges.filter(({cell, other}) =>
    shrineCells.has(cell.id) !== Boolean(other && shrineCells.has(other.id)));
  const first = rim[0];
  let end = first.b;
  let path = first.path;
  const remaining = new Set(rim.slice(1));
  while (remaining.size) {
    const edge = [...remaining].find(e => xy(e.a) === xy(end) || xy(e.b) === xy(end));
    if (!edge) throw new Error('성소 둘레가 이어지지 않습니다.');
    end = xy(edge.a) === xy(end) ? edge.b : edge.a;
    path += 'Q' + xy(edge.control) + ' ' + xy(end);
    remaining.delete(edge);
  }
  if (xy(end) !== xy(first.a)) throw new Error('성소 둘레가 닫히지 않습니다.');
  return path + 'Z';
}

function ruinSketch() {
  // A few chips with short parallel strokes, placed in the paper pockets.
  // The different lengths and branching joints survive the 1x reduction.
  const chips = [
    [326,127,6,-10], [295,151,4,13], [356,198,5,-16],
    [382,155,4,11], [418,126,4,-7], [442,193,6,16],
    [334,226,5,-15], [365,281,6,8], [403,254,3,-9],
    [415,222,4,18], [490,218,5,-8], [462,281,5,9]
  ];
  const hatches = chips.map(([x,y,n,angle],i) => {
    let path = '';
    for (let k=0; k<n; k++) {
      const u = (k-n/2)*3.5;
      const v = Math.sin((i+2)*(k+1))*1.6;
      const length = 3.2 + 5.4*Math.sin((k+1)*Math.PI/(n+1));
      path += `M${u.toFixed(2)} ${v.toFixed(2)}q2.8 -2.3 ${length.toFixed(2)} ${(-length*.94).toFixed(2)}`;
    }
    return `<path transform="translate(${x} ${y}) rotate(${angle})" d="${path}"/>`;
  }).join('');
  const fissures = 'M306 137l10 -3 5 1 8 -7 3 1 8 -4m-19 10 5 4 4 -1 ' +
    'M341 192l5 3 6 1 5 6 6 -2 4 3 9 -2 8 5 7 -2m-34 -2 -1 6 3 3m17 -10 2 -5 4 -3 ' +
    'M400 130l8 -2 5 2 8 -4 4 2 9 -5m-21 7 3 4 5 1 ' +
    'M428 202l7 -9 5 1 6 -5 7 2 5 -5m-18 8 1 6 4 2 ' +
    'M337 214l3 9 -4 6 4 8 -2 8m-2 -16 -5 1 -2 5 ' +
    'M351 271l8 1 5 8 7 -1 3 4 11 -2m-21 -1 -2 4 ' +
    'M404 244l3 8 5 2 1 8 4 5m-5 -13 5 -2 2 -4 ' +
    'M447 280l8 -4 5 3 5 -4 8 1 7 -5m-20 8 4 5 ' +
    'M405 216l6 -4 3 -5 7 -1 4 -4 4 1m-15 4 -2 -5 -4 -2';
  return `<g fill="none" stroke-linecap="round" stroke-linejoin="round">
    <g stroke="#544a3f" stroke-width=".92" opacity=".69">${hatches}</g>
    <path d="${fissures}" transform="translate(0 1.12)" stroke="#e2d4b2" stroke-width="1.4" opacity=".74"/>
    <path d="${fissures}" stroke="#494038" stroke-width="1.2" opacity=".84"/></g>`;
}

function shrineLayers(edges, shrineRestored) {
  if (shrineStyle === 'none') return {defs:'', ground:'', rim:''};
  const shape = shrinePerimeter(edges);
  const wash = shrineStyle === 'wash' || shrineStyle === 'both';
  const outline = shrineStyle === 'rim' || shrineStyle === 'both';
  const aged = shrineStyle === 'ruin';
  const tint = shrineRestored ? '#9ab5ff' : '#303c83';
  const strength = shrineRestored ? .87 : .66;
  const stroke = shrineRestored ? 'url(#shrine-gold)' : '#35374b';
  const defs = `<path id="shrine-shape" d="${shape}"/>
    <clipPath id="shrine-shape-clip"><use href="#shrine-shape"/></clipPath>
    <clipPath id="shrine-footprint"><path/></clipPath>
    <filter id="shrine-wash-grain" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency=".052 .07" numOctaves="3" seed="22"/>
      <feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  .45 .45 .45 0 .18"/>
      <feComposite in="SourceGraphic" operator="in"/>
    </filter>
    <linearGradient id="shrine-gold" gradientUnits="userSpaceOnUse" x1="308" y1="132" x2="477" y2="276">
      <stop stop-color="#c48b2b"/><stop offset=".36" stop-color="#edc263"/>
      <stop offset=".69" stop-color="#be8428"/><stop offset="1" stop-color="#e7b34d"/>
    </linearGradient>
    <radialGradient id="shrine-light" gradientUnits="userSpaceOnUse" cx="392" cy="200" r="150">
      <stop stop-color="#fff7d3" stop-opacity=".82"/><stop offset=".65" stop-color="#ffedb5" stop-opacity=".68"/>
      <stop offset="1" stop-color="#f8e2a2" stop-opacity=".53"/>
    </radialGradient>`;
  let groundInk = '';
  if (wash) groundInk = `<use href="#shrine-shape" fill="${tint}" opacity="${strength}" filter="url(#shrine-wash-grain)"/>`;
  if (aged) groundInk = shrineRestored
    ? '<use href="#shrine-shape" fill="url(#shrine-light)"/>'
    : '<use href="#shrine-shape" fill="#766d62" opacity=".39"/>' + ruinSketch();
  const clipped = (ink, kind) => ink ? `<g data-shrine="${kind}" clip-path="url(#shrine-footprint)"><g clip-path="url(#shrine-shape-clip)">${ink}</g></g>` : '';
  const rimInk = `<use href="#shrine-shape" fill="none" stroke="${stroke}" stroke-width="9.4" stroke-linejoin="round"/>`;
  return {defs, ground:clipped(groundInk,'ground'), rim:clipped(outline ? rimInk : '', 'rim')};
}

// Match the original map's pixel-centre rule on the outer edge. The footprint
// depends only on the shrine perimeter and stays in place for the whole visit.
function placeShrine() {
  const footprint = document.querySelector('#shrine-footprint path');
  if (!footprint) return;
  const shape = document.querySelector('#shrine-shape');
  const m = shape.getScreenCTM();
  const box = shape.getBBox();
  const x0 = Math.floor(m.a * box.x + m.e) - 2;
  const y0 = Math.floor(m.d * box.y + m.f) - 2;
  const x1 = x0 + Math.ceil(m.a * box.width) + 5;
  const y1 = y0 + Math.ceil(m.d * box.height) + 5;
  const ctx = document.createElement('canvas').getContext('2d');
  ctx.setTransform(m);
  const perimeter = new Path2D(shape.getAttribute('d'));
  const runs = [];
  for (let y = y0; y < y1; y++) {
    let start = null;
    for (let x = x0; x <= x1; x++) {
      const inside = x < x1 && ctx.isPointInPath(perimeter, x + .5, y + .5);
      if (inside && start === null) start = x;
      if (!inside && start !== null) {
        runs.push(`M${start} ${y}h${x-start}v1h-${x-start}Z`);
        start = null;
      }
    }
  }
  const inv = m.inverse();
  footprint.setAttribute('transform', `matrix(${[inv.a,inv.b,inv.c,inv.d,inv.e,inv.f].join(' ')})`);
  footprint.setAttribute('d', runs.join(''));
}

// Opening-map pigments were painted directly on parchment in v44. Give that
// foreground paint its original paper backing above the complete shrine floor.
function placeOpeningPaper() {
  const svg = document.querySelector('.hexboard');
  const shape = svg.querySelector('#shrine-shape');
  if (!shape) return;
  const make = name => document.createElementNS(svg.namespaceURI, name);
  const matrix = svg.getScreenCTM(), inverse = matrix.inverse();
  const toBoard = `matrix(${[inverse.a,inverse.b,inverse.c,inverse.d,inverse.e,inverse.f].join(' ')})`;
  const bounds = shape.getBBox();
  const x0 = Math.floor(bounds.x*matrix.a+matrix.e)-2, y0 = Math.floor(bounds.y*matrix.d+matrix.f)-2;
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(bounds.width*matrix.a)+5;
  canvas.height = Math.ceil(bounds.height*matrix.d)+5;
  const ctx = canvas.getContext('2d', {willReadFrequently:true});
  const perimeter = new Path2D(shape.getAttribute('d'));
  const defs = make('defs'), layer = make('g'), paper = make('image');
  defs.setAttribute('data-opening-defs','');
  layer.setAttribute('data-opening-paper','');
  // HTML paints atlasInner into a pixel-snapped rectangle. Use the same sampling
  // coordinates for the parchment on the back of each translucent impression.
  const source = document.querySelector('.atlasInner'), sheet = source.getBoundingClientRect();
  paper.id = 'opening-parchment';
  paper.setAttribute('href', source.getAttribute('src'));
  paper.setAttribute('preserveAspectRatio','none');
  paper.setAttribute('transform',toBoard);
  for (const key of ['x','y','width','height']) paper.setAttribute(key,Math.round(sheet[key]));
  defs.append(paper);
  svg.querySelector('defs').append(defs);
  svg.insertBefore(layer, svg.querySelector('[data-shared]').parentNode);

  for (const mark of svg.querySelectorAll('[data-land] circle,[data-pair]')) {
    const b = mark.getBoundingClientRect();
    if (b.right<x0-2 || b.left>x0+canvas.width+2 || b.bottom<y0-2 || b.top>y0+canvas.height+2) continue;
    ctx.resetTransform();
    ctx.clearRect(0,0,canvas.width,canvas.height);
    const m = mark.getScreenCTM();
    ctx.setTransform(m.a,m.b,m.c,m.d,m.e-x0,m.f-y0);
    let ids;
    if (mark.localName === 'circle') {
      ids = mark.closest('[data-land]').dataset.land;
      ctx.beginPath();
      ctx.arc(0,0,badgeRadius+.12,0,Math.PI*2);
      ctx.fill();
    } else {
      ids = mark.dataset.pair;
      const edge = mark.querySelector(':scope > path[stroke]');
      const fill = mark.querySelector('path[fill^="url(#wash"]');
      if (!edge || !fill) continue;
      ctx.fill(new Path2D(mark.dataset.originalFill || fill.getAttribute('d')));
      ctx.lineWidth = Number(edge.getAttribute('stroke-width'))+.32;
      ctx.stroke(new Path2D(mark.dataset.originalEdge || edge.getAttribute('d')));
    }
    const alpha = ctx.getImageData(0,0,canvas.width,canvas.height).data;
    ctx.setTransform(matrix.a,matrix.b,matrix.c,matrix.d,matrix.e-x0,matrix.f-y0);
    const runs = [];
    for (let y=0; y<canvas.height; y++) {
      let start = null;
      for (let x=0; x<=canvas.width; x++) {
        const painted = x<canvas.width && alpha[4*(y*canvas.width+x)+3] && ctx.isPointInPath(perimeter,x+.5,y+.5);
        if (painted && start===null) start=x;
        if (!painted && start!==null) {
          runs.push(`M${x0+start} ${y0+y}h${x-start}v1h-${x-start}Z`);
          start=null;
        }
      }
    }
    if (!runs.length) continue;
    const clip = make('clipPath'), maskShape = make('path'), stamp = make('use');
    clip.id='opening-paint-'+layer.childElementCount;
    maskShape.setAttribute('transform',toBoard);
    maskShape.setAttribute('d',runs.join(''));
    clip.append(maskShape);
    defs.append(clip);
    stamp.setAttribute('href','#opening-parchment');
    stamp.setAttribute('clip-path','url(#'+clip.id+')');
    stamp.dataset.paperFor=ids;
    layer.append(stamp);
  }
}
