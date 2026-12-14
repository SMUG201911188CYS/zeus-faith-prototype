// Positions and dimensions use the v9 atlas coordinate system (1000 × 630).
const atlasCenter = [500, 315];
const v9Radius = 49.4;
const v9Inset = 3.5;
const v9Apothem = Math.sqrt(3) * v9Radius / 2 - v9Inset;
const directions = [[1,-1],[1,0],[0,1],[-1,1],[-1,0],[0,-1]];
const normals = directions.map((_, i) => [
  Math.cos((i - 1) * Math.PI / 3), Math.sin((i - 1) * Math.PI / 3)
]);
const xy = point => point.map(n => n.toFixed(2)).join(',');
const mix = (a, b, t) => a.map((n, axis) => n + (b[axis] - n) * t);
const contourInk = {color: '#38291e', width: 2.50, opacity: .93, grain: .85};
const gods = godTypes.map(g => enumName('GodType', g));
const gradeColors = ['#72716b','#567245','#486b83','#795b7a','#985a3c'];
const requestedConnection = new URLSearchParams(location.search).get('connection');
const connection = ['A', 'B', 'C'].includes(requestedConnection) ? requestedConnection : 'A';
const badgeRadius = 32.5;

// Each atlas has five grade columns and three impressions per grade.
// Location selects the impression, independently of the grade or god.
function materialPatterns() {
  const tile = 210;
  return gradeColors.flatMap((_, grade) => [0, 1, 2].map(impression =>
    `<pattern id="surface-${grade}-${impression}" width="1" height="1"
       patternUnits="objectBoundingBox" viewBox="${grade*tile} ${impression*tile} ${tile} ${tile}">
       <image href="art/materials/paint.png" width="${5*tile}" height="${3*tile}"/>
     </pattern>`
  )).join('');
}

function badge({x, y, god, grade, id}, active) {
  const narrow = gods[god] === '헤르메스' || gods[god] === '아폴론';
  const runeSize = narrow ? 41 : 38;
  const half = runeSize / 2;
  const [q, r] = id.split(',').map(Number);
  const impression = ((q - r) % 3 + 3) % 3;
  return `<g data-land="${id}" data-active="${active}" data-god="${gods[god]}" data-grade="${grade}" transform="translate(${x} ${y})">
    <circle r="${badgeRadius}" fill="url(#surface-${grade}-${impression})"/>
    <image href="${resource('rune_' + godTypes[god])}" x="${-half}" y="${-half}" width="${runeSize}" height="${runeSize}"/>
  </g>`;
}

// Lands come from the map's board state (BoardSeedTable, then each spread's result).
function boardCells(variant, faithId = activeRegion) {
  const radius = variant === 'compact' ? 2 * v9Apothem / Math.sqrt(3) : v9Radius;
  const apothem = variant === 'expanded' ? v9Apothem + v9Inset : v9Apothem;
  const cells = [], lands = landsOf(faithId);
  for (let r = -3; r <= 3; r++) {
    for (let q = Math.max(-3, -r-3); q <= Math.min(3, 3-r); q++) {
      if (q === 0 && r === 0) continue; // The original board has no centre land.
      const x = atlasCenter[0] + Math.sqrt(3) * radius * (q + r/2);
      const y = atlasCenter[1] + 1.5 * radius * r;
      const corners = normals.map(([nx, ny], i) => {
        const [px, py] = normals[(i+5)%6];
        const det = px*ny - py*nx;
        return [x + apothem * (ny - py) / det, y + apothem * (px - nx) / det];
      });
      const id = q + ',' + r;
      const [god, grade] = lands[id];
      cells.push({id, x, y, corners, god, grade});
    }
  }
  return cells;
}

function sideControl(cell, side) {
  const middle = mix(cell.corners[side], cell.corners[(side+1)%6], .53);
  const wobble = Math.sin(cell.x*2 + cell.y*3 + side) * .96;
  return middle.map((n, axis) => n + normals[side][axis] * wobble);
}

// Reproduce the v9 pilgrimage plate's six curved sides and small rounded turns.
function separatePath(cell) {
  const corners = cell.corners;
  let path = 'M' + xy(mix(corners[0], corners[1], .065));
  for (let i = 0; i < 6; i++) {
    const a = corners[i], b = corners[(i+1)%6], next = corners[(i+2)%6];
    path += 'Q' + xy(sideControl(cell, i)) + ' ' + xy(mix(a, b, .935));
    path += 'Q' + xy(b) + ' ' + xy(mix(b, next, .065));
  }
  return path + 'Z';
}

// A shared side has exactly one curve, with common endpoints at every joint.
function boardEdges(cells) {
  const edges = new Map();
  for (const cell of cells) {
    cell.corners.forEach((a, i) => {
      const b = cell.corners[(i+1)%6];
      const key = [xy(a), xy(b)].sort().join('|');
      if (edges.has(key)) {
        edges.get(key).other = cell;
      } else {
        const control = sideControl(cell, i);
        edges.set(key, {cell, other: null, a, b, control, path: 'M' + xy(a) + 'Q' + xy(control) + ' ' + xy(b)});
      }
    });
  }
  return [...edges.values()];
}

// Work in the frame of the pair, so horizontal and diagonal seams use the same brush.
function linkArt({cell, other}, index) {
  const dx = other.x - cell.x, dy = other.y - cell.y;
  const length = Math.hypot(dx, dy);
  const angle = Math.atan2(dy, dx) * 180 / Math.PI;
  const start = 16.2, end = length - start, mid = length / 2;
  const pair = `data-pair="${cell.id}|${other.id}"`;
  const transform = `translate(${cell.x} ${cell.y}) rotate(${angle})`;
  if (connection === 'C') {
    const bend = index % 2 ? -1 : 1;
    const lift = 7.2 * bend;
    const route = `M26 0 Q${mid} ${lift} ${length-26} 0`;
    const nib = `M26 -1.3 Q${mid} ${lift-3.25} ${length-26} -1.3
      L${length-26} 1.3 Q${mid} ${lift+3.25} 26 1.3Z`;
    return `<g ${pair} transform="${transform}" fill="none" stroke-linecap="round">
      <path d="${route}" stroke="url(#paperBreak)" stroke-width="7.9"/>
      <path d="${nib}" fill="#593724"/></g>`;
  }
  const joinX = 23, oppositeX = length - joinX;
  const joinY = Math.sqrt(badgeRadius ** 2 - joinX ** 2);
  // At each end the quadratic follows the tangent to the badge circle.
  const controlY = joinY - (mid - joinX) * joinX / joinY;
  const top = `M${joinX} ${-joinY} Q${mid} ${-controlY} ${oppositeX} ${-joinY}`;
  const bottom = `M${oppositeX} ${joinY} Q${mid} ${controlY} ${joinX} ${joinY}`;
  const narrowSpan = top + bottom.replace('M','L') + 'Z';
  const sample = (c, suffix) => {
    const [q,r] = c.id.split(',').map(Number);
    const row = ((q-r)%3+3)%3;
    // Anchor the paint to the v17 bounds independent of the narrower silhouette.
    return `<pattern id="wash${index}${suffix}" patternUnits="userSpaceOnUse"
      x="${start}" y="-28.17" width="${end-start}" height="56.34" viewBox="${c.grade*210+33} ${row*210+39} 144 132" preserveAspectRatio="none">
      <image href="art/materials/paint.png" width="1050" height="630"/></pattern>`;
  };
  if (connection === 'A' && cell.grade !== other.grade) {
    return pigmentBridge({pair, transform, index, length, narrowSpan, top, bottom,
      joinX, joinY, controlY, leftHigher: cell.grade > other.grade,
      start, end, samples: sample(cell,'a') + sample(other,'b')});
  }
  return `<g ${pair} transform="${transform}"><defs>${sample(cell,'a')}${sample(other,'b')}
    <mask id="blend${index}" maskUnits="userSpaceOnUse" x="0" y="-32" width="${length}" height="64">
      <rect x="${start}" y="-32" width="${end-start}" height="64" fill="url(#wetMix)"/></mask></defs>
    <path d="${narrowSpan}" fill="url(#wash${index}a)"/>
    <path d="${narrowSpan}" fill="url(#wash${index}b)" mask="url(#blend${index})"/>
    <path d="${top} ${bottom}" fill="none" stroke="#3b3628" stroke-width="1.2" stroke-opacity=".23"/></g>`;
}

function boardPanel(variant, cells, faith) {
  const edges = boardEdges(cells);
  const pairs = edges.filter(e => e.other && e.cell.god === e.other.god);
  const active = new Set(pairs.flatMap(e => [e.cell.id, e.other.id]));
  const contours = edges.map(e => e.path).join(' ');
  const meltMask = connection === 'B' ? `<mask id="melt" x="0" y="0" width="1000" height="630" maskUnits="userSpaceOnUse">
    <rect width="1000" height="630" fill="white"/>
    ${pairs.map(e => `<path data-melt d="${e.path}" stroke="black" fill="none" stroke-width="5.6" stroke-linecap="butt"/>`).join('')}
    <path d="${edges.filter(e => !pairs.includes(e)).map(e => e.path).join(' ')}"
      stroke="white" fill="none" stroke-width="2.65" stroke-linecap="round"/></mask>` : '';
  const marks = connection === 'B' ? '' : pairs.map(linkArt).join('');
  const shrine = shrineLayers(edges, faith.restored);
  return `<div class="atlas" data-layout="board"><img class="atlasPaper" src="${resource(faithRow(activeRegion).BoardImageResource)}" alt=""><img class="atlasInner" src="art/parchment-flat.webp" alt="">
    <svg class="hexboard" viewBox="0 0 1000 630" xmlns="http://www.w3.org/2000/svg" data-variant="${variant}">
      <defs>${materialPatterns()}${meltMask}<linearGradient id="wetMix"><stop offset=".22" stop-color="black"/><stop offset=".78" stop-color="white"/></linearGradient>
        <linearGradient id="paperBreak"><stop stop-color="#e1c698" stop-opacity="0"/><stop offset=".38" stop-color="#e1c698" stop-opacity=".9"/><stop offset=".62" stop-color="#e1c698" stop-opacity=".9"/><stop offset="1" stop-color="#e1c698" stop-opacity="0"/></linearGradient>
        <filter id="pencilEdge" x="-3%" y="-3%" width="106%" height="106%">
        <feTurbulence type="fractalNoise" baseFrequency=".12" numOctaves="2" seed="13" result="noise"/>
        <feDisplacementMap in="SourceGraphic" in2="noise" scale="${contourInk.grain}" xChannelSelector="R" yChannelSelector="G"/>
      </filter>${shrine.defs}</defs>
      ${shrine.ground}${shrine.rim}
      <g fill="none" stroke="${contourInk.color}" stroke-width="${contourInk.width}" opacity="${contourInk.opacity}"
         stroke-linejoin="round" stroke-linecap="round" filter="url(#pencilEdge)"><path ${meltMask ? 'mask="url(#melt)"' : ''} data-shared d="${contours}"/></g>
      ${marks}
      ${cells.map(c => badge(c, active.has(c.id))).join('')}
    </svg><img class="centerFlame" src="art/성화.svg" alt="성화"></div>`;
}
