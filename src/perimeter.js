// Each shared quadratic is the actual boundary drawn by board.js. Keep its
// directed endpoints so that a shape change can transfer the light in place.
function buildPerimeter(edges, selected) {
  const remaining = edges.filter(e => selected.has(e.cell.id) !== selected.has(e.other?.id));
  const top = remaining.flatMap(e => [e.a,e.b]).sort((a,b) => a[1]-b[1] || a[0]-b[0])[0];
  let from = xy(top), length = 0, d = 'M'+from;
  const sides = [];
  while (remaining.length) {
    const options = remaining.filter(e => xy(e.a)===from || xy(e.b)===from);
    options.sort((a,b) => (b.a[0]+b.b[0])-(a.a[0]+a.b[0]));
    const edge = options[0];
    const end = xy(edge.a)===from ? xy(edge.b) : xy(edge.a);
    const command = 'Q'+xy(edge.control)+' '+end;
    const path = document.createElementNS('http://www.w3.org/2000/svg','path');
    path.setAttribute('d','M'+from+command);
    const size = path.getTotalLength();
    sides.push({from,end,path,size,offset:length});
    length += size;
    d += command;
    from = end;
    remaining.splice(remaining.indexOf(edge),1);
  }
  const wrap = distance => ((distance%length)+length)%length;
  function sideAt(distance) {
    return sides.find(s => distance < s.offset+s.size) || sides[0];
  }
  function pointAt(distance) {
    distance = wrap(distance);
    const s = sideAt(distance);
    return s.path.getPointAtLength(distance-s.offset);
  }
  return {d:d+'Z', length, sides, wrap, sideAt, pointAt, period:2600+460*(selected.size-1)};
}

// Distances are arc lengths along the clockwise quadratic outline.
function nearestOffset(next, old, head) {
  const point=old.pointAt(head), current=old.sideAt(head);
  const shared=next.sides.find(s=>s.from===current.from && s.end===current.end);
  if(shared) return shared.offset+head-current.offset;
  const forward=old.pointAt(head+.1);
  const dx=forward.x-point.x, dy=forward.y-point.y;
  let best=Infinity, alignment=-Infinity, offset=0;
  for(const side of next.sides) {
    // Each side is a nearly straight, shallow quadratic. The minimum of
    // squared distance on it is either an endpoint or an interior projection.
    const distance=s=>{
      const p=side.path.getPointAtLength(s);
      return (p.x-point.x)**2+(p.y-point.y)**2;
    };
    let lo=0, hi=side.size;
    for(let i=0;i<27;i++) {
      const a=(2*lo+hi)/3,b=(lo+2*hi)/3;
      if(distance(a)<distance(b)) hi=b; else lo=a;
    }
    for(const s of [0,(lo+hi)/2,side.size]) {
      const d=distance(s), at=next.wrap(side.offset+s);
      const a=next.pointAt(at), b=next.pointAt(at+.1);
      const dot=(dx*(b.x-a.x)+dy*(b.y-a.y))/(Math.hypot(b.x-a.x,b.y-a.y)||1);
      if(d<best-.00001 || (Math.abs(d-best)<=.00001 &&
          (dot>alignment+.000001 || (Math.abs(dot-alignment)<=.000001 && at<offset)))) {
        best=d; alignment=dot; offset=at;
      }
    }
  }
  return offset;
}

function movingPerimeter(paint,setRim) {
  let ring, start=0, origin=0;
  const head=at=>ring.wrap(origin+Math.max(0,at-start)*ring.length/ring.period);
  return {
    change(next,at) {
      origin=ring?nearestOffset(next,ring,head(at)):0;
      ring=next; start=at; setRim(ring);
    },
    draw(at,opacity) { if(ring) paint(ring,head(at),opacity); },
    clear() { ring=null; setRim(null); }
  };
}

// Nested intervals use distance along the path, including around corners.
// Each layer brings the accumulated opacity up to its target, with a
// short feather at the leading edge to avoid a bright cap.
function cometLayers(overlay,make,px) {
  const defs=make('defs',{},overlay);
  const blur=make('filter',{id:'comet-blur',filterUnits:'userSpaceOnUse',
    x:210,y:16,width:419,height:300,'color-interpolation-filters':'sRGB'},defs);
  make('feGaussianBlur',{stdDeviation:px(3.2)},blur);
  const groups=[
    {el:make('g',{filter:'url(#comet-blur)'},overlay),width:14.5,peak:.60},
    {el:make('g',{},overlay),width:9.8,peak:.90}
  ];
  const layers=[];
  const count=22;
  for(const {el,width,peak} of groups) {
    let previous=0;
    for(let i=1;i<=count;i++) {
      const t=(i-.5)/count, end=t**(1/1.6);
      const cumulative=peak*i/count;
      const node=make('path',{fill:'none',stroke:'#F4F8FF','stroke-linejoin':'round',
        'stroke-linecap':'butt','stroke-width':px(6.2+(width-6.2)*end),
        'stroke-opacity':(cumulative-previous)/(1-previous),pathLength:1000},el);
      previous=cumulative;
      // The leading 6% of the trail has a soft nose, never a separate head.
      const back=380*(1-.94*end), front=380*.06*t;
      node.setAttribute('stroke-dasharray',(back-front)+' '+(1000-back+front));
      layers.push({node,back});
    }
  }
  return {
    set(ring) { if(ring) for(const {node} of layers) node.setAttribute('d',ring.d); },
    paint(ring,head,opacity) {
      const phase=1000*head/ring.length;
      for(const {node,back} of layers) node.setAttribute('stroke-dashoffset',back-phase);
      overlay.style.opacity=opacity;
    }
  };
}
