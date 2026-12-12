const pinTime={hold:600,drop:160,ripple:320,lift:200};
const clamp01=x=>Math.max(0,Math.min(1,x));
// All distances are in pixels on the original 1920 × 1080 board.
const style={head:18, shaft:11, x:9.5, y:-10, outline:1.45, drop:8, lift:9, spread:8};

function pinInteraction({svg,hits,make,px,tiles,selected,toggle}) {
  const ink='#282826', paper='#E8D6B5';
  const layer=make('g',{'data-fix-layer':'','pointer-events':'none'});
  svg.insertBefore(layer,hits);
  const fixed=new Set(), transitions=new Map(), marks=new Map();
  let gesture=null;
  const canHold=id=>selected.has(id) && (fixed.has(id) ||
    (selected.size===areaLimit && fixed.size<pinLimit));
  function badgePosition(tile,amount) {
    const {c,badge}=tile;
    const y=c.y+px(2*amount);
    badge.setAttribute('transform',amount?'translate('+c.x+' '+y+') scale('+(1-.04*amount)+')':
      'translate('+c.x+' '+c.y+')');
  }
  for(const [id,tile] of tiles) {
    // Work in design pixels; board and overlays share the same SVG transform.
    const group=make('g',{transform:'translate('+tile.c.x+' '+tile.c.y+') scale('+px(1)+')'},layer);
    const radius=badgeRadius/px(1)+2.6;
    const ripple=make('circle',{fill:'none',stroke:ink,'stroke-width':2.2,display:'none'},group);
    const gauge=make('g',{display:'none'},group);
    const arcs=[{stroke:paper,width:4.6},{stroke:ink,width:2.6}].map(({stroke,width})=>
      make('circle',{r:radius,fill:'none',stroke,'stroke-width':width,
        transform:'rotate(-90)',pathLength:1,'stroke-dasharray':'0 1','stroke-linecap':'butt'},gauge));
    const pin=make('g',{'data-pin':id,display:'none',fill:ink,stroke:paper,
      'stroke-linejoin':'round'},group);
    const anchor=make('g',{},pin);
    const silhouette=make('g',{},anchor);
    const body=make('path',{},silhouette);
    make('path',{d:'M-2.35 -1.25 Q-1.8 -2.9 .1 -2.95',fill:'none',stroke:paper,
      'stroke-width':.85,'stroke-linecap':'round',opacity:.62},silhouette);
    marks.set(id,{pin,gauge,arcs,ripple,radius,anchor,silhouette,body});
    tile.hit.style.touchAction='none';
    tile.hit.style.webkitTapHighlightColor='transparent';
    tile.hit.style.userSelect='none';
    tile.hit.setAttribute('data-fixed','false');
  }
  function applyStyle() {
    const scale=style.head/9.8, shaft=style.shaft/scale;
    const orient='rotate(-50) scale('+scale+')';
    const shape='M-1.25 4.65 A4.9 4.9 0 1 1 1.25 4.65 L.85 '+(4.65+.70*shaft)+
      ' L-.45 '+(4.65+shaft)+' L-1.2 '+(4.65+.66*shaft)+' Z';
    for(const {anchor,silhouette,body} of marks.values()) {
      anchor.setAttribute('transform','translate('+style.x+' '+style.y+')');
      silhouette.setAttribute('transform',orient);
      body.setAttribute('d',shape);
      body.setAttribute('stroke-width',style.outline/scale);
    }
  }
  applyStyle();
  function showGauge(id,t) {
    const {gauge,arcs}=marks.get(id);
    if(fixed.has(id)) gauge.setAttribute('transform','translate(0 2) scale(.96)');
    else gauge.removeAttribute('transform');
    gauge.removeAttribute('display');
    gauge.setAttribute('opacity',1);
    for(const arc of arcs) arc.setAttribute('stroke-dasharray',t+' '+(1-t));
  }
  function startFix(id,at) {
    const on=!fixed.has(id);
    showGauge(id,1);
    if(on) fixed.add(id); else fixed.delete(id);
    updateControls(selected.size,fixed.size);
    const tile=tiles.get(id);
    tile.hit.dataset.fixed=String(on);
    tile.hit.setAttribute('aria-label',gods[tile.c.god]+' '+id+(on?' 고정됨':''));
    marks.get(id).pin.removeAttribute('display');
    transitions.set(id,{on,at});
  }
  function draw(at) {
    if(gesture && !gesture.consumed && canHold(gesture.id)) {
      const elapsed=at-gesture.at;
      if(elapsed>=pinTime.hold) {
        gesture.consumed=true;
        startFix(gesture.id,gesture.at+pinTime.hold);
      } else showGauge(gesture.id,clamp01(elapsed/pinTime.hold));
    }
    for(const [id,event] of transitions) {
      const {pin,gauge,ripple,radius}=marks.get(id), tile=tiles.get(id);
      const age=Math.max(0,at-event.at);
      if(!gesture || gesture.id!==id || gesture.consumed) {
        if(age<100) gauge.setAttribute('opacity',1-age/100);
        else gauge.setAttribute('display','none');
      }
      const fall=clamp01(age/pinTime.drop), lift=clamp01(age/pinTime.lift);
      const travel=event.on ? style.drop*(1-fall*fall) : style.lift*lift*lift;
      pin.setAttribute('transform','translate(0 '+(-travel)+')');
      pin.setAttribute('opacity',event.on ? Math.min(1,.22+fall*2.2) : 1-lift);
      const settle=clamp01((age-pinTime.drop)/70);
      badgePosition(tile,event.on?settle:1-lift);
      if(event.on && age>=pinTime.drop && age<pinTime.drop+pinTime.ripple) {
        const f=(age-pinTime.drop)/pinTime.ripple;
        ripple.removeAttribute('display');
        ripple.setAttribute('cy',2);
        ripple.setAttribute('r',radius-3+style.spread*(1-(1-f)**2));
        ripple.setAttribute('opacity',.76*(1-f)**1.25);
        ripple.setAttribute('stroke-width',2.3-1.1*f);
      } else ripple.setAttribute('display','none');
      if(age>=(event.on?pinTime.drop+pinTime.ripple:pinTime.lift)) {
        if(!event.on) pin.setAttribute('display','none');
        transitions.delete(id);
      }
    }
  }
  function remove(id) {
    fixed.delete(id); transitions.delete(id);
    const mark=marks.get(id),tile=tiles.get(id);
    for(const node of [mark.gauge,mark.pin,mark.ripple]) node.setAttribute('display','none');
    tile.hit.dataset.fixed='false';
    tile.hit.setAttribute('aria-label',gods[tile.c.god]+' '+id);
  }
  function cancel() {
    if(!gesture) return;
    const old=gesture; gesture=null;
    const gauge=marks.get(old.id).gauge;
    if(!old.consumed && gauge.getAttribute('display')!=='none') gauge.setAttribute('display','none');
    if(old.hit.hasPointerCapture(old.key)) old.hit.releasePointerCapture(old.key);
  }
  function begin(id,key,hit,x,y) {
    if(gesture) return;
    gesture={id,key,hit,x,y,at:performance.now(),consumed:false};
    if(canHold(id)) showGauge(id,0);
  }
  function release(key) {
    if(!gesture || gesture.key!==key) return;
    const {id,at}=gesture, now=performance.now();
    draw(now); // A release can land between the threshold and the next RAF.
    const tap=!gesture.consumed && now-at<pinTime.hold;
    cancel();
    if(tap) toggle(id,now);
  }
  for(const [id,{hit}] of tiles) {
    hit.addEventListener('pointerdown',e=>{
      if(e.button!==0 || !e.isPrimary || gesture) return;
      e.preventDefault(); begin(id,e.pointerId,hit,e.clientX,e.clientY);
      hit.setPointerCapture(e.pointerId);
    });
    const moved=e=>gesture && gesture.key===e.pointerId &&
      Math.hypot(e.clientX-gesture.x,e.clientY-gesture.y)>9/(window.visualViewport?.scale || 1);
    hit.addEventListener('pointermove',e=>{if(moved(e)) cancel();});
    hit.addEventListener('pointerup',e=>{if(moved(e)) cancel(); else release(e.pointerId);});
    for(const type of ['pointercancel','lostpointercapture']) {
      hit.addEventListener(type,e=>{if(gesture?.key===e.pointerId) cancel();});
    }
    hit.addEventListener('contextmenu',e=>e.preventDefault());
    hit.addEventListener('keydown',e=>{
      if(e.key===' ' || e.key==='Enter') {
        e.preventDefault();
        if(!e.repeat) begin(id,-1,hit,0,0);
      }
    });
    hit.addEventListener('keyup',e=>{
      if(e.key===' ' || e.key==='Enter') { e.preventDefault(); if(gesture?.id===id) release(-1); }
    });
    hit.addEventListener('blur',()=>{if(gesture?.key===-1) cancel();});
  }
  window.addEventListener('blur',cancel);
  document.addEventListener('visibilitychange',()=>{if(document.hidden) cancel();});
  const pin=id=>{ if(canHold(id) && !fixed.has(id)) startFix(id,performance.now()); };
  return {draw,remove,canHold,cancel,pin,get count(){return fixed.size;}};
}

