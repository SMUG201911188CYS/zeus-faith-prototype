// Bridge coordinates are in atlas units. x follows the pair and y crosses the neck.
const styles = ['crest', 'splash', 'push', 'teeth'];
const requestedStyle = new URLSearchParams(location.search).get('paint');
const pigmentStyle = styles.includes(requestedStyle) ? requestedStyle : 'teeth';

// Preserve the original quadratic wherever the raised paint has settled back into the neck.
function crestEdges({length, joinX, joinY, controlY}) {
  const mid = length / 2, span = length - 2 * joinX;
  const half = x => {
    const t = (x - joinX) / span;
    return joinY + 2 * t * (1 - t) * (controlY - joinY);
  };
  const slope = x => 2 * (1 - 2 * (x - joinX) / span) * (controlY - joinY) / span;
  function edge(sign, profile, reverse=false) {
    const left = mid - 12, right = mid + 12, end = length - joinX;
    const point = (u, rise) => `${mid + u} ${sign * (half(mid + u) + rise)}`;
    const segment = (a,b) => `Q${(a+b)/2} ${sign*(half(a) + (b-a)*slope(a)/2)} ${b} ${sign*half(b)}`;
    const anchors = [[-12,0], ...profile.map(([, , last]) => last)];
    const curves = reverse
      ? profile.map(([a,b],i) => [b,a,anchors[i]]).reverse()
      : profile;
    const start = reverse ? end : joinX;
    return `M${start} ${sign*joinY}` + segment(start,reverse ? right : left)
      + curves.map(points => 'C' + points.map(p=>point(...p)).join(' ')).join('')
      + segment(reverse ? left : right,reverse ? joinX : end);
  }
  const upper = edge(-1, [
    [[-8.2,0],[-7.9,3.7],[-6.6,7.5]],
    [[-5.2,11.3],[-2.2,13.0],[-.7,10.9]],
    [[.1,9.7],[-1.2,8.1],[.1,7.8]],
    [[1.8,7.3],[2.6,11.2],[4.8,10.2]],
    [[6.4,9.4],[6.8,8.3],[6.7,6.8]],
    [[6.6,3.4],[8.6,.2],[12,0]]
  ]);
  const lower = edge(1, [
    [[-8.5,0],[-7.0,2.3],[-5.2,4.3]],
    [[-2.7,7.5],[-.4,5.6],[1.1,4.9]],
    [[2.9,3.9],[4.2,4.6],[6.1,3.5]],
    [[8.3,2.3],[9.4,.1],[12,0]]
  ],true);
  return {body:upper+lower.replace('M','L')+'Z', outline:upper+' '+lower};
}

// Each spatter has its own pigment and a teardrop silhouette, with its narrow tail
// towards the contact point. Coordinates refer to the centre of the neck.
const splashes = [
  ['a', -6.0,-21.7, 2.45,3.7,-30],
  ['b',  6.8,-19.8, 1.95,2.8, 39],
  ['a',-11.5,-26.3, 1.25,1.60,-39],
  ['a', -7.5, 21.0, 1.80,2.45,216],
  ['b',  5.1, 23.4, 2.35,3.55,154]
];

function splashPath(mid, x,y,rx,ry,angle) {
  const rot = angle*Math.PI/180, c = Math.cos(rot), s = Math.sin(rot);
  function p(u,v) {
    return `${(mid+x+c*u*rx-s*v*ry).toFixed(3)} ${(y+s*u*rx+c*v*ry).toFixed(3)}`;
  }
  return 'M'+p(0,1.24)+'C'+p(-.52,.65)+' '+p(-1.06,.12)+' '+p(-1,-.35)
    +'C'+p(-.9,-1.24)+' '+p(.72,-1.28)+' '+p(.97,-.4)
    +'C'+p(1.12,.12)+' '+p(.52,.75)+' '+p(0,1.24)+'Z';
}

const toothNodes = [[-22,-1.7],[-13.2,-1.7],[-8.2,7.4],[-3.8,-7.2],
  [2.4,8.3],[8.0,-6.8],[13,1.5],[22,1.5]];

function toothEdge(y) {
  for(let i=1; i<toothNodes.length; i++) {
    const [y1,x1] = toothNodes[i-1], [y2,x2] = toothNodes[i];
    if(y<=y2) return x1+(x2-x1)*Math.max(0,(y-y1)/(y2-y1));
  }
  return toothNodes[toothNodes.length-1][1];
}

function pigmentAt(x,y,leftHigher) {
  if (pigmentStyle === 'push') {
    const sign = leftHigher ? 1 : -1;
    const v = (y+1)/14.4;
    const bow = -4.7 + 12.2*Math.max(0,1-v*v);
    const distance = sign*x-bow;
    const foldWidth = 2.65 * Math.max(0,1-((y+2)/11.6)**2);
    const pleat = 4.8 - .055*(y-4)**2;
    const folded = distance>0 && (distance<foldWidth ||
      (y>1.5 && y<8.5 && Math.abs(distance-pleat)<.7));
    return [x >= sign*bow, folded];
  }
  if (pigmentStyle === 'teeth') {
    const edge = toothEdge(y);
    const b = x>=edge;
    const darkTip = b ? (x < -4.0) : (x > 4.6);
    return [b, darkTip];
  }
  const divide = (pigmentStyle==='crest' ? 1.65 : 3.3)*Math.sin((y+1.6)/6.5) -.075*y;
  // The edge of a raised fold sweeps towards the impact, across the native paint grain.
  const shoulder = Math.abs(x-.4);
  const fold = (y<0 ? 15.9 : 15.1) - 4.5*Math.exp(-((shoulder-2.5)**2)/9)
    + .13*shoulder;
  const crest = pigmentStyle==='crest' && Math.abs(y)>fold && shoulder<10.4;
  return [x>=divide,crest];
}

function pigmentBridge(geometry) {
  const {pair, transform, index, length, narrowSpan, top, bottom, start, end, samples, leftHigher} = geometry;
  const {body, outline} = pigmentStyle==='crest' ? crestEdges(geometry)
    : {body:narrowSpan,outline:top+' '+bottom};
  const paintPass = (owner) => `<g clip-path="url(#owner${index}${owner})">
    <path d="${body}" fill="url(#wash${index}${owner})"/>
    <path d="${body}" fill="url(#wash${index}${owner})" mask="url(#coverage${index})"/></g>`;
  const zone = name => `<clipPath id="owner${index}${name}"><path data-zone="${name}"/></clipPath>`;
  const drops = pigmentStyle !== 'splash' ? '' : splashes.map(([owner,...args]) =>
    `<path data-drop="${owner}" d="${splashPath(length/2,...args)}" fill="url(#wash${index}${owner})"/>`).join('');
  const shade = {push:.20, crest:.16, teeth:.095, splash:0}[pigmentStyle];
  return `<g ${pair} transform="${transform}" data-pigment-length="${length}" data-left-higher="${leftHigher}"
    data-original-fill="${narrowSpan}" data-original-edge="${top} ${bottom}"><defs>${samples}
    ${zone('a')}${zone('b')}${zone('rim')}
    <mask id="coverage${index}" maskUnits="userSpaceOnUse" x="0" y="-32" width="${length}" height="64">
      <rect x="${start}" y="-32" width="${end-start}" height="64" fill="url(#wetMix)"/></mask></defs>
    ${paintPass('a')}${paintPass('b')}
    <g clip-path="url(#owner${index}rim)"><path d="${body}" fill="#000" opacity="${shade}"/></g>
    <path d="${outline}" fill="none" stroke="#3b3628" stroke-width="1.2" stroke-opacity=".23"/>${drops}</g>`;
}

function placePigments(groups = document.querySelectorAll('[data-pigment-length]')) {
  for (const group of groups) {
    const m = group.getScreenCTM(), inverse = m.inverse();
    const length = Number(group.dataset.pigmentLength);
    const leftHigher = group.dataset.leftHigher === 'true';
    const corners = [[0,-32],[length,-32],[length,32],[0,32]]
      .map(([x,y]) => new DOMPoint(x,y).matrixTransform(m));
    const x0 = Math.floor(Math.min(...corners.map(p => p.x))) - 1;
    const x1 = Math.ceil(Math.max(...corners.map(p => p.x))) + 1;
    const y0 = Math.floor(Math.min(...corners.map(p => p.y))) - 1;
    const y1 = Math.ceil(Math.max(...corners.map(p => p.y))) + 1;
    const paths = {a:[], b:[], rim:[]};
    // Classify native pixel centres. Screen-aligned runs avoid a third colour
    // from antialiasing along the internal paint boundary on diagonal bridges.
    for (let y = y0; y < y1; y++) {
      const starts = {a:null, b:null, rim:null};
      for (let x = x0; x <= x1; x++) {
        const u = inverse.a*(x+.5) + inverse.c*(y+.5) + inverse.e - length/2;
        const v = inverse.b*(x+.5) + inverse.d*(y+.5) + inverse.f;
        const [b, rim] = pigmentAt(u,v,leftHigher);
        const occupied = {a:!b, b, rim};
        for (const key of ['a','b','rim']) {
          if (x < x1 && occupied[key]) {
            if (starts[key] === null) starts[key] = x;
          } else if (starts[key] !== null) {
            paths[key].push(`M${starts[key]} ${y}H${x}v1H${starts[key]}Z`);
            starts[key] = null;
          }
        }
      }
    }
    const transform = `matrix(${[inverse.a,inverse.b,inverse.c,inverse.d,inverse.e,inverse.f].join(' ')})`;
    for (const path of group.querySelectorAll('[data-zone]')) {
      path.setAttribute('transform',transform);
      path.setAttribute('d',paths[path.dataset.zone].join(''));
    }
  }
}
