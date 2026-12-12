// All positions use v45 atlas coordinates. Times are milliseconds since the accepted click.
const spreadTiming = {
  full: {starts:[45,235,470], fade:175, soak:102, fill:228, join:805, end:1600},
  area: {starts:[35,115,190], fade:148, soak:80, fill:202, join:480, end:1400}
};
// Every target land draws its god and grade together from FaithProbabilityTable.
// Set only by tour.js while 진행 예시 step 5 runs, so one spread is sure to restore the shrine.
let demoDeal = null;
function spreadDeal(cells, targets) {
  const result = drawDeal(cells, targets);
  return demoDeal ? demoDeal(result, targets) : result;
}
function drawDeal(cells, targets) {
  return cells.map(c => {
    if (!targets.has(c.id)) return {...c};
    const {god, grade} = drawLand();
    return {...c, god, grade};
  });
}
function spreadRing(id) {
  const [q,r] = id.split(',').map(Number);
  return Math.max(Math.abs(q),Math.abs(r),Math.abs(q+r));
}
function eased(t) {
  t=clamp01(t);
  return t*t*(3-2*t);
}
function svgMarkup(markup) {
  const host=document.createElementNS('http://www.w3.org/2000/svg','svg');
  host.innerHTML=markup;
  return host.firstElementChild;
}
// Trace slightly uneven, broad water marks. A second contour encloses each stain.
function brushContour(phase, uneven, points=96) {
  const edge=[];
  for(let i=0;i<points;i++) {
    const a=i*2*Math.PI/points;
    const wobble=.42*Math.sin(5*a+phase)+.28*Math.sin(9*a-phase)+
      .18*Math.sin(17*a+1.4)+.12*Math.cos(29*a+phase);
    const r=1+uneven*wobble;
    edge.push([r*Math.cos(a),r*Math.sin(a)]);
  }
  return edge;
}
function contourPath(edge, radius) {
  return 'M'+edge.map(([x,y])=>(x*radius).toFixed(2)+','+(y*radius).toFixed(2)).join('L')+'Z';
}
function brushWave(make, svg, defs, ids, shapes, cells, area) {
  const clip=make('clipPath',{id:'wave-territory'},defs);
  if(area) {
    // Stop on the inside of the ink contour; its antialiased edge belongs to both cells.
    for(const {id,x,y} of cells.filter(c=>ids.has(c.id))) {
      make('path',{d:shapes.get(id),transform:'translate('+x+' '+y+') scale(.955) translate('+(-x)+' '+(-y)+')'},clip);
    }
  } else make('path',{d:[...ids].map(id=>shapes.get(id)).join(' ')},clip);
  const layer=make('g',{'clip-path':'url(#wave-territory)','pointer-events':'none'});
  svg.insertBefore(layer,svg.querySelector('[data-shared]').parentNode);
  const centre=make('g',{transform:'translate('+atlasCenter.join(' ')+')'},layer);
  const edge=brushContour(1.25,.041,144);
  // Overlapping thin washes leave a damp lip and a softer tail on the exposed paper.
  const bands=[[0,3,.040],[1,5,.063],[2,7,.064],[3,10,.053],[4,14,.043],
    [6,18,.032],[9,23,.023],[12,27,.016]].map(([off,width,opacity])=>({
    off,width,el:make('path',{'fill-rule':'evenodd',fill:contourInk.color,opacity},centre)
  }));
  return {layer,draw(t,area) {
    const span=area?475:815, p=clamp01(t/span);
    const radius=38+270*p;
    layer.setAttribute('opacity',eased(p/.10)*eased((1-p)/.18));
    for(const {off,width,el} of bands) {
      el.setAttribute('d',contourPath(edge,radius-off)+contourPath(edge,radius-off-width));
    }
  }};
}

function animateBridge(el, edge, grade, uid, make) {
  const length=Math.hypot(edge.cell.x-edge.other.x,edge.cell.y-edge.other.y);
  const defs=make('defs',{},el);
  const front=make('clipPath',{id:uid+'-front'},defs);
  const span=el.dataset.originalFill || el.querySelector('path[fill^="url(#wash"]')?.getAttribute('d');
  const baseNodes=[...el.children].filter(n=>n.localName!=='defs');
  const paint=make('g',{'clip-path':'url(#'+uid+'-front)'},el);
  paint.append(...baseNodes);
  const brushLeft=make('path',{},front);
  const brushRight=make('path',{},front);
  let gold;
  if (grade>=3 && span) {
    const spanClip=make('clipPath',{id:uid+'-span'},defs);
    make('path',{d:span},spanClip);
    defs.append(svgMarkup(bridgeInterior(length,uid+'-neck')));
    const neck=make('g',{'clip-path':'url(#'+uid+'-span)'},paint);
    gold=make('g',{'clip-path':'url(#'+uid+'-neck)'},neck);
  }
  return {
    draw(t) {
      const time=720*clamp01(t);
      el.style.visibility=time>0?'visible':'hidden';
      if(time<=0) return;
      if(time>=380) {
        brushLeft.setAttribute('d','M-2 -34H'+(length+2)+'V34H-2Z');
        brushRight.removeAttribute('d');
      } else {
        const fronts=wetFront(length,grade,time).matchAll(/ d="([^"]+)"/g);
        const [left,right]=[...fronts];
        brushLeft.setAttribute('d',left[1]);
        if(right) brushRight.setAttribute('d',right[1]);
      }
      if(gold) gold.innerHTML=goldImpression(length,grade,time);
    },
    settle() { el.append(...baseNodes); paint.remove(); defs.remove(); el.style.visibility=''; }
  };
}

function attachSpread({svg,cells,tiles,selected,shapes,make,fix,settleTouches,holdRim}) {
  const primary=screen.querySelector('.primary'), secondary=screen.querySelector('.secondary');
  const [lock,skip]=screen.querySelectorAll('.check');
  const hits=svg.querySelector('[data-hit]').parentNode;
  const turns={full:0,area:0};
  let flight=null, handle=0;
  function finish() {
    if(!flight) return;
    cancelAnimationFrame(handle);
    flight.commit();
    holdRim(false);
    flight=null;
    hits.removeAttribute('inert');
    secondary.inert=false;
    delete svg.dataset.spreading;
  }
  function begin() {
    if(flight || primary.disabled || (selecting ? selected.size!==areaLimit : lock.checked)) return;
    const area=selecting, mode=area?'area':'full', timing=spreadTiming[mode];
    // Deck p19-20: check and spend the currencies first. A shortage only shows the toast.
    if(!pay(spreadQuote(area,fix.count))) { toast(tr('COMMON_TOAST_NOT_ENOUGH')); return; }
    refreshWallet();
    settleTouches();
    const targets=new Set(cells.filter(c=>!area || (selected.has(c.id) &&
      tiles.get(c.id).hit.dataset.fixed!=='true')).map(c=>c.id));
    const roll=turns[mode]++;
    const result=spreadDeal(cells,targets);
    const newEdges=boardEdges(result).filter(e=>e.other && e.cell.god===e.other.god);
    const active=new Set(newEdges.flatMap(e=>[e.cell.id,e.other.id]));
    const oldPairs=new Map([...svg.querySelectorAll('[data-pair]')].map(el=>[el.dataset.pair,el]));
    const firstBadge=svg.querySelector('[data-land]');
    const defs=make('defs',{'data-spread-temp':''},svg);
    const byStart=id=>timing.starts[spreadRing(id)-1];
    const oldBridges=[],newBridges=[];
    const useGeometry=fn=>{
      const transform=screen.style.transform, left=screen.style.left;
      screen.style.transform=''; screen.style.left='0';
      try { fn(); } finally {screen.style.transform=transform; screen.style.left=left;}
    };
    for(const [key,el] of oldPairs) {
      const ids=key.split('|').filter(id=>targets.has(id));
      if(ids.length) oldBridges.push({el,start:Math.min(...ids.map(byStart))});
    }
    for(const [i,edge] of newEdges.entries()) {
      const {cell,other}=edge, ids=[cell.id,other.id], key=ids.join('|');
      if(!ids.some(id=>targets.has(id))) continue;
      const uid='spread-'+mode+roll+'-'+i;
      const el=svgMarkup(linkArt(edge,uid));
      svg.insertBefore(el,firstBadge);
      if(ids.every(id=>selected.has(id))) el.style.filter='brightness('+lamp.brightness+') saturate('+lamp.saturation+')';
      const grade=!oldPairs.has(key) && cell.grade===other.grade ? cell.grade : 0;
      newBridges.push({el,edge,grade,uid});
    }
    useGeometry(()=>placePigments(newBridges.map(b=>b.el).filter(el=>el.hasAttribute('data-pigment-length'))));
    const faith=calculateFaith(result);
    const ground=svg.querySelector('[data-shrine="ground"]');
    const rim=svg.querySelector('[data-shrine="rim"]');
    let revisedGround, revisedRim;
    if((ground || rim) && faith.restored!==calculateFaith(cells).restored) {
      const pieces=shrineLayers(boardEdges(result),faith.restored);
      if(ground) { revisedGround=svgMarkup(pieces.ground); ground.after(revisedGround); }
      if(rim) { revisedRim=svgMarkup(pieces.rim); rim.after(revisedRim); }
    }
    const badges=[];
    for(const [i,c] of result.entries()) {
      const old=svg.querySelector('[data-land="'+c.id+'"]');
      const tile=tiles.get(c.id);
      const base=active.has(c.id)?'':'saturate(.68) brightness(.73) ';
      if(!targets.has(c.id) && old.dataset.active===String(active.has(c.id))) continue;
      const el=svgMarkup(badge(c,active.has(c.id)));
      const circle=el.querySelector('circle'), rune=el.querySelector('image');
      el.setAttribute('transform',old.getAttribute('transform'));
      if(selected.has(c.id)) {
        circle.style.filter=base+'brightness('+lamp.brightness+') saturate('+lamp.saturation+')';
        rune.style.filter=tile.rune.style.filter;
      }
      old.after(el);
      const start=byStart(c.id);
      const mask=make('mask',{id:'soak-'+i,maskUnits:'userSpaceOnUse',x:-42,y:-42,width:84,height:84},defs);
      const bloom=make('g',{},mask);
      const outline=contourPath(brushContour(i*.71,.072,96),1);
      for(const [scale,opacity] of [[1.045,.26],[1.018,.48],[.99,1]]) {
        make('path',{d:outline,transform:'scale('+scale+')',fill:'white',opacity},bloom);
      }
      // Grow only the wet edge. The original pigment and paper grain keep their native scale.
      el.setAttribute('mask','url(#soak-'+i+')');
      badges.push({old,el,bloom,c,circle,rune,tile,base,start,redraw:targets.has(c.id)});
    }
    // A backing belongs to its original mark. Fade it with the very same
    // ring as that land or bridge, retaining all untouched and pinned marks.
    const backings=[];
    const openingPaper=svg.querySelector('[data-opening-paper]');
    for(const el of openingPaper?.children || []) {
      const ids=el.dataset.paperFor.split('|').filter(id=>targets.has(id));
      if(ids.length) backings.push({el,start:Math.min(...ids.map(byStart))});
    }
    const wave=brushWave(make,svg,defs,targets,shapes,cells,area);
    const moments=newBridges.map(b=>animateBridge(b.el,b.edge,b.grade,b.uid,make));
    function draw(t) {
      wave.draw(t,area);
      for(const {el,start} of backings) el.style.opacity=1-eased((t-start)/timing.fade);
      for(const {old,el,bloom,rune,start,redraw} of badges) {
        const age=t-start, p=eased((age-timing.soak)/timing.fill);
        if(!redraw) { el.style.opacity=eased((t-timing.join)/220); el.removeAttribute('mask'); continue; }
        old.style.opacity=1-eased(age/timing.fade);
        el.style.opacity=clamp01(p/.23);
        bloom.setAttribute('transform','scale('+(36.5*p)+')');
        rune.setAttribute('opacity',eased((p-.34)/.66));
        if(p>=1) el.removeAttribute('mask');
      }
      for(const {el,start} of oldBridges) el.style.opacity=1-eased((t-start)/timing.fade);
      for(const moment of moments) moment.draw((t-timing.join)/(area?600:720));
      if(revisedGround || revisedRim) {
        const f=eased((t-timing.join+140)/320);
        if(revisedGround) { ground.style.opacity=1-f; revisedGround.style.opacity=f; }
        if(revisedRim) { rim.style.opacity=1-f; revisedRim.style.opacity=f; }
      }
    }
    function commit() {
      for(const moment of moments) moment.settle();
      for(const {el} of oldBridges) el.remove();
      for(const b of badges) {
        const {old,el,tile,base,circle,rune,c}=b;
        el.removeAttribute('mask'); el.style.opacity=''; rune.removeAttribute('opacity');
        old.remove();
        if(tile) {
          Object.assign(tile,{badge:el,circle,rune,base});
          tile.hit.setAttribute('aria-label',gods[c.god]+' '+c.id+(tile.hit.dataset.fixed==='true'?' 고정됨':''));
        }
      }
      if(revisedGround) { ground.replaceWith(revisedGround); revisedGround.style.opacity=''; }
      if(revisedRim) { rim.replaceWith(revisedRim); revisedRim.style.opacity=''; }
      for(const {el} of backings) el.remove();
      if(openingPaper && !openingPaper.childElementCount) {
        openingPaper.remove();
        svg.querySelector('[data-opening-defs]').remove();
      }
      wave.layer.remove(); defs.remove();
      result.forEach((c,i)=>Object.assign(cells[i],{god:c.god,grade:c.grade}));
      const lands=landsOf(activeRegion);
      for(const c of result) lands[c.id]=[c.god,c.grade];
      current.topics=mountFaithTabs(faith);
      updateControls(selected.size,fix.count);
    }
    flight={commit};
    if(skip.checked) { finish(); return; }
    holdRim(true);
    svg.dataset.spreading=mode;
    hits.setAttribute('inert',''); secondary.inert=true;
    const start=performance.now();
    draw(0);
    function tick(now) {
      const elapsed=now-start;
      if(elapsed>=timing.end) finish();
      else { draw(elapsed); handle=requestAnimationFrame(tick); }
    }
    handle=requestAnimationFrame(tick);
  }
  // SVG does not implement HTMLElement.inert consistently for keyboard and pointer events.
  for(const type of ['pointerdown','keydown']) hits.addEventListener(type,e=>{
    if(flight) { e.preventDefault(); e.stopImmediatePropagation(); }
  },true);
  primary.addEventListener('click',begin);
  return {finish};
}

