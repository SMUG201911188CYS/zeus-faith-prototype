const selectionIds = new Set(cellOrder);
const lamp = {main:'#F4F8FF',shade:'#49525E',core:'#FFFFFF',middle:'#EBEFF6',
  rim:6.2,line:2,blur:4.4,bloom:.77,wash:.70,brightness:1.43,saturation:1.14};
const pressKeys = [[0,1,0,0],[65,.91,3,0],[155,1.06,-3,1],[300,.99,.4,1],[450,1,0,1]];
function pressAt(age) {
  const i=pressKeys.findIndex(k=>k[0]>=age);
  if(i<0) return pressKeys.at(-1);
  if(!i) return pressKeys[0];
  const a=pressKeys[i-1], b=pressKeys[i], t=(age-a[0])/(b[0]-a[0]);
  return a.map((v,j)=>v+(b[j]-v)*t);
}

function placeSelection(cells) {
  const svg=document.querySelector('.hexboard'), edges=boardEdges(cells);
  const k=svg.getScreenCTM().a, px=v=>v/k;
  const {main,shade,core,middle}=lamp;
  const make=(tag,attrs,parent)=>{
    const el=document.createElementNS('http://www.w3.org/2000/svg',tag);
    for(const [name,value] of Object.entries(attrs)) el.setAttribute(name,value);
    parent?.append(el); return el;
  };
  const stroke=(parent,color,width,opacity=1)=>make('path',{fill:'none',stroke:color,
    'stroke-width':px(width),'stroke-linecap':'round','stroke-linejoin':'round',opacity},parent);
  const defs=svg.querySelector('defs');
  const paper=make('linearGradient',{id:'lit-paper',x1:'0%',y1:'0%',x2:'35%',y2:'100%'},defs);
  for(const [offset,color] of [[0,core],[.44,middle],[1,main]]) make('stop',{offset,'stop-color':color},paper);
  const blur=make('filter',{id:'rim-bloom',filterUnits:'userSpaceOnUse',x:200,y:8,width:430,height:332,
    'color-interpolation-filters':'sRGB'},defs);
  make('feGaussianBlur',{stdDeviation:px(lamp.blur)},blur);
  const touch=make('radialGradient',{id:'touch-light'},defs);
  for(const [offset,a] of [[0,.95],[.62,.75],[1,.05]]) make('stop',{offset,'stop-color':core,'stop-opacity':a},touch);

  const wash=make('g',{'data-selection-wash':'lamp'});
  svg.insertBefore(wash,svg.querySelector('[data-shrine="ground"]') || svg.querySelector('[data-shared]').parentNode);
  const rim=make('g',{'data-selection':'lamp'});
  svg.insertBefore(rim,svg.querySelector('[data-pair]') || svg.querySelector('[data-land]'));
  const bloom=stroke(rim,main,lamp.rim+5,lamp.bloom);
  bloom.setAttribute('filter','url(#rim-bloom)');
  const rimPaths=[bloom,stroke(rim,shade,lamp.rim+3,.9),stroke(rim,main,lamp.rim),stroke(rim,core,lamp.line)];
  const dimmer=make('path',{'data-dimming':'unselected',fill:'#12191C',opacity:0},svg);
  const hits=make('g',{},svg), tiles=new Map(), selected=new Set(), presses=new Map();
  const shapes=new Map(cells.map(c=>[c.id,buildPerimeter(edges,new Set([c.id])).d]));
  const adjacent=new Map([...selectionIds].map(id=>[id,[]]));
  for(const e of edges) if(adjacent.has(e.cell.id) && adjacent.has(e.other?.id)) {
    adjacent.get(e.cell.id).push(e.other.id); adjacent.get(e.other.id).push(e.cell.id);
  }
  function connected(ids) {
    if(!ids.size) return true;
    const reached=new Set([ids.values().next().value]);
    for(const id of reached) for(const next of adjacent.get(id)) if(ids.has(next)) reached.add(next);
    return reached.size===ids.size;
  }

  for(const c of cells.filter(c=>selectionIds.has(c.id))) {
    const d=shapes.get(c.id), group=make('g',{display:'none'},wash);
    make('path',{d,fill:'url(#lit-paper)',opacity:lamp.wash},group);
    const flash=make('path',{d,fill:'url(#touch-light)',opacity:0},group);
    const badge=svg.querySelector('[data-land="'+c.id+'"]');
    const shadeTile=make('path',{d,fill:'#12191C',opacity:0},svg);
    const hit=make('path',{d,fill:'transparent','data-hit':c.id,role:'button',tabindex:0,
      'aria-label':gods[c.god]+' '+c.id,'aria-pressed':'false'},hits);
    const base=badge.dataset.active==='true' ? '' : 'saturate(.68) brightness(.73) ';
    tiles.set(c.id,{c,group,flash,badge,shadeTile,hit,base,circle:badge.querySelector('circle'),rune:badge.querySelector('image')});
  }
  svg.append(hits);

  // A separate transparent surface lets the map and its paper filters stay
  // rasterized while the light moves. Coordinates are identical to the map.
  const overlay=make('svg',{'aria-hidden':'true','data-traveller':'',viewBox:svg.getAttribute('viewBox')},screen);
  const mapRect=svg.getBoundingClientRect(), stageRect=screen.getBoundingClientRect();
  Object.assign(overlay.style,{position:'absolute',pointerEvents:'none',overflow:'visible',display:'none',
    left:(mapRect.left-stageRect.left)+'px',top:(mapRect.top-stageRect.top)+'px',width:mapRect.width+'px',height:mapRect.height+'px'});
  const comet=cometLayers(overlay,make,px);
  const orbit=movingPerimeter(comet.paint,ring=>{
    comet.set(ring);
    overlay.style.display=ring?'block':'none';
    for(const path of rimPaths) if(ring) path.setAttribute('d',ring.d); else path.removeAttribute('d');
  });

  function updateTile(tile,age,dim) {
    const {group,flash,c,badge,rune,circle,base,shadeTile}=tile;
    const [,scale,dy,fill]=pressAt(age);
    const flare=Math.max(0,1-Math.abs(age-155)/90)*.29;
    group.setAttribute('opacity',fill);
    flash.setAttribute('opacity',Math.max(0,1-Math.abs(age-155)/105)*.95);
    if(age>=450) {
      group.removeAttribute('transform');
      badge.setAttribute('transform','translate('+c.x+' '+c.y+')');
    } else {
      const position='translate('+c.x+' '+(c.y+px(dy))+') scale('+scale+')';
      group.setAttribute('transform',position+' translate('+(-c.x)+' '+(-c.y)+')');
      badge.setAttribute('transform',position);
    }
    circle.style.filter=base+'brightness('+((1+(lamp.brightness-1)*fill)*(1+flare))+') saturate('+(1+(lamp.saturation-1)*fill)+')';
    rune.style.filter=fill?'drop-shadow(0 0 '+px(2.1*fill)+'px '+main+') drop-shadow(0 0 '+px(4.7*fill)+'px '+main+'7D)':'';
    shadeTile.setAttribute('opacity',dim*(1-fill));
  }

  const fix=pinInteraction({svg,hits,make,px,tiles,selected,toggle});
  let firstAt=0, frame=0, orbitOffset=0, lastOrbitAt=0, heldOrbitAt=null;
  function render(at) {
    if(!selected.size) return;
    const exposure=Math.min(1,Math.max(0,(at-firstAt-65)/90)), dim=.29*exposure;
    if(dimmer.getAttribute('opacity')!==String(dim)) dimmer.setAttribute('opacity',dim);
    for(const [id,start] of presses) {
      const age=at-start;
      updateTile(tiles.get(id),age,dim);
      if(age>=450) presses.delete(id);
    }
    fix.draw(at);
    if(heldOrbitAt===null) {
      lastOrbitAt=at;
      orbit.draw(at-orbitOffset,Math.max(.10,Math.min(1,(at-firstAt)/155)));
    }
  }
  function tick(at) { render(at); frame=selected.size?requestAnimationFrame(tick):0; }
  function toggle(id,at=performance.now()) {
    const next=new Set(selected);
    if(next.has(id)) next.delete(id); else next.add(id);
    // Deck p20: a full area, a non-neighbour or a land whose removal splits the area does nothing.
    if(next.size>areaLimit || !connected(next)) return;
    selecting=true;
    const tile=tiles.get(id);
    render(at);
    if(next.has(id)) {
      if(!selected.size) firstAt=at;
      selected.add(id); presses.set(id,at); tile.group.removeAttribute('display');
    } else {
      firstAt=Math.min(firstAt,at-155);
      fix.remove(id);
      selected.delete(id); presses.delete(id); tile.group.setAttribute('display','none');
      tile.badge.setAttribute('transform','translate('+tile.c.x+' '+tile.c.y+')');
      tile.circle.style.filter=''; tile.rune.style.filter=''; tile.shadeTile.setAttribute('opacity',0);
    }
    updateControls(selected.size,fix.count);
    for(const [other,t] of tiles) {
      const possible=new Set(selected);
      if(possible.has(other)) possible.delete(other); else possible.add(other);
      const allowed=possible.size<=areaLimit && connected(possible);
      t.hit.setAttribute('aria-pressed',selected.has(other));
      const actionable=allowed || fix.canHold(other);
      t.hit.setAttribute('aria-disabled',!actionable);
      t.hit.style.cursor=actionable?'pointer':'default';
    }
    for(const el of svg.querySelectorAll('[data-pair]')) {
      el.style.filter=el.dataset.pair.split('|').every(i=>selected.has(i))?'brightness('+lamp.brightness+') saturate('+lamp.saturation+')':'';
    }
    if(selected.size) {
      dimmer.setAttribute('d',cells.filter(c=>!selected.has(c.id)).map(c=>shapes.get(c.id)).join(''));
      orbit.change(buildPerimeter(edges,selected),at-orbitOffset);
      render(at);
      if(!frame) frame=requestAnimationFrame(tick);
    } else {
      cancelAnimationFrame(frame); frame=0; orbit.clear();
      dimmer.setAttribute('opacity',0); dimmer.removeAttribute('d');
    }
  }
  for(const {hit} of tiles.values()) hit.style.cursor='pointer';
  screen.querySelector('.secondary').addEventListener('click',()=>{
    fix.cancel();
    if(selecting) {
      while(selected.size) {
        const leaf=[...selected].find(id=>connected(new Set([...selected].filter(other=>other!==id))));
        toggle(leaf);
      }
      selecting=false;
    } else selecting=true;
    updateControls(0,0);
  });
  function settleTouches() {
    fix.cancel();
    for(const id of presses.keys()) updateTile(tiles.get(id),450,.29);
    presses.clear();
    fix.draw(performance.now()+pinTime.drop+pinTime.ripple);
  }
  function holdRim(hold) {
    if(!selected.size) return;
    if(hold) heldOrbitAt=lastOrbitAt;
    else if(heldOrbitAt!==null) {
      orbitOffset+=performance.now()-heldOrbitAt;
      heldOrbitAt=null;
    }
  }
  const spread = attachSpread({svg,cells,tiles,selected,shapes,make,fix,settleTouches,holdRim});
  return {
    select(ids) { for(const id of ids) toggle(id); },
    pin(ids) { for(const id of ids) fix.pin(id); },
    pause() { spread.finish(); fix.cancel(); cancelAnimationFrame(frame); frame = 0; },
    resume() { if (selected.size && !frame) frame = requestAnimationFrame(tick); }
  };
}
