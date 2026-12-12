// Coordinates are in the original bridge frame. The board applies the last 1.078×.
const metalLeaf = '#d0aa65', metalFacet = '#e8ca89';

function irregularFlake(x,y,size,angle,bright=false) {
  return `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${size})">
    <path d="M-.58 -.18 L-.16 -.43 .6 -.22 .39 .2 -.3 .4 -.62 .22Z" fill="${bright ? '#f2d69a' : metalLeaf}"/>
    <path d="M-.58 -.18 L-.16 -.43 .6 -.22 .04 -.06Z" fill="${bright ? '#fae4b6' : metalFacet}"/></g>`;
}

function bridgeInterior(length, id) {
  // The safety margin keeps even the antialiased circumference of the discs intact.
  const r = badgeRadius+1.25;
  const cut = x => `M${x-r} 0a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0 ${-2*r} 0Z`;
  return `<clipPath id="${id}"><path clip-rule="evenodd" d="M-40 -40H${length+40}V40H-40Z ${cut(0)} ${cut(length)}"/></clipPath>`;
}

function wetFront(length, grade, time) {
  if(time>=380) return `<rect x="-2" y="-30" width="${length+4}" height="60"/>`;
  const oneSide=grade===1;
  const stops = [[0,0],[160,oneSide?.24:.30],[320,.97],[380,1]];
  const end = stops.findIndex(stop => stop[0]>=time);
  const [ta,pa] = stops[Math.max(0,end-1)], [tb,pb] = stops[end];
  const progress = ta===tb ? pa : pa+(pb-pa)*(time-ta)/(tb-ta);
  const front = right => {
    const pts=[];
    for(let y=-27;y<=27;y+=1.5) {
      const base=Math.sqrt(badgeRadius**2-y**2)-.8;
      const tip=2.7-4.4*Math.min(1,Math.abs(y)/15)**2;
      const grain=.82*Math.sin(y*.51+(right?.2:1.4))+.43*Math.sin(y*.89);
      const end=oneSide ? length-base+1 : length/2+1.65;
      const x=base+progress*(end-base)+Math.sin(Math.PI*progress)*(tip+grain);
      pts.push(`${right ? length-x : x} ${y}`);
    }
    const edge=right?length+2:-2;
    return `<path d="M${edge} -27 L${pts.join(' L')} L${edge} 27Z"/>`;
  };
  return front(false)+(oneSide?'':front(true));
}

function goldImpression(length,grade,time) {
  const mid=length/2;
  if(grade<3) return '';
  let ink='';
  const glint=Math.max(0,1-Math.abs(time-320)/135);
  if(glint>0) {
    ink+='<g opacity="'+glint+'">'+[[-3,-3,3.2,21],[3,-.5,2.65,-39],[-.6,3.6,1.75,53],
            [-5,1.1,1.15,-16],[.8,-5.9,1.3,12]]
      .map(([x,y,s,a])=>irregularFlake(mid+x,y,s,a,true)).join('')+'</g>';
  }
  if(grade!==4) return ink;
  // Flat mica in a wet wash. The wider impressions carry traces of dry brush
  // in the direction of travel; their length increases across the three frames.
  const advance=clamp01((time-70)/410);
  const opacity=clamp01(time/460)*clamp01((720-time)/240);
  const bristles=[[-11.2,5.3,1.5],[-8.1,8.2,2.4],[-5.2,7.7,1.7],[-2.8,9.6,2.3],
                  [1.1,8.8,3.1],[4.5,6.9,2.1],[7.2,7.8,1.6],[10.4,5.9,1.9]];
  for(const side of [0,1]) {
    const ox=side ? length : 0, sx=side ? -1:1;
    ink+=`<g transform="translate(${ox} 0) scale(${sx} 1)" opacity="${opacity}">`;
    for(const [j,[ordinate,reach,width]] of bristles.entries()) {
      const y=side ? -ordinate+.8*Math.sin(j):ordinate;
      const x=Math.sqrt((badgeRadius+.4)**2-y*y);
      const span=reach*advance, lean=.85*Math.sin(j*2.1+side);
      const point=(p,o)=>`${(x+span*p).toFixed(2)} ${(y+o+lean*p).toFixed(2)}`;
      // A soft mass and a broken sliver along its grain; no enclosing stroke.
      ink+=`<path d="M${point(0,-width)} Q${point(.63,-width*.8)} ${point(1.1,.1)}
        Q${point(.72,width*.36)} ${point(0,width)}Z" fill="${metalLeaf}" opacity=".35"/>`;
      if(j%3!==0) ink+=`<path d="M${point(.17,-width*.35)} Q${point(.54,-width*.23)} ${point(.9,.05)}
        L${point(.5,width*.33)} Z" fill="${metalFacet}" opacity=".53"/>`;
    }
    ink+='</g>';
  }
  return ink;
}

