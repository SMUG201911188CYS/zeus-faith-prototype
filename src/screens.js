let selecting = true;
const areaLimit = config.MaxBundleCount, pinLimit = config.MaxFixCount;
const tr=(id,...values)=>values.reduce((text,v,i)=>text.replaceAll('{'+i+'}',v),KOR[id]??id);
const comma=n=>Number(n).toLocaleString('ko-KR');
const number=s=>`<span class="num">${s}</span>`;
const statLine=({StatType,StatValue})=>`<span>${enumName('StatType',StatType)}</span>${number(comma(StatValue))}`;
const moneyIcon=(kind,size)=>icon(kind,size);
const screen=document.querySelector('#screen');
function header(){return `<header class="head" data-layout="head"><div class="titlegroup">${icon('back',43)}<strong>${tr('FAITH_TITLE_MAIN')}</strong><span class="info">i</span></div><div class="balances">${[gemCurrency,goldCurrency,seedCurrency].map(id=>`<span data-wallet="${id}">${moneyIcon(currencyIcon(id),27)}${number(comma(wallet.get(id)))}</span>`).join('')}</div><div class="headerRight"><span class="prob"><b>%</b>${tr('COMMON_BTN_PROBABILITY')}</span>${icon('close',40)}</div></header>`;}
function cornerButton(side,name,graphic,extra=''){return `<div class="cornerButton ${side} ${extra}">${graphic==='faith'?'<img class="icon faithIcon" width="57" height="57" src="art/신앙.svg" alt="">':icon(graphic,51)}<span>${name}</span></div>`;}
const currencyIcon=id=>DB.CurrencyTable.find(r=>r.CurrencyID===id).ImageResource;
function refreshWallet(){for(const el of screen.querySelectorAll('[data-wallet]')) el.querySelector('.num').textContent=comma(wallet.get(Number(el.dataset.wallet)));}
function toast(message){const el=screen.querySelector('#toast')||screen.appendChild(Object.assign(document.createElement('div'),{id:'toast'}));el.textContent=message;el.classList.remove('show');void el.offsetWidth;el.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove('show'),2000);}
function price(k, value){return `<span class="price" data-currency="${k}">${moneyIcon(k,28)}${number(value)}</span>`;}
function updateControls(count, fixed) {
  const full = count === areaLimit;
  let guide = 'IDLE';
  if (selecting) {
    if (!full) guide = 'SELECTING';
    else if (fixed === pinLimit) guide = 'FIX_MAX';
    else guide = fixed ? 'UNFIX' : 'FIX';
  }
  screen.querySelector('.guide').textContent = tr('FAITH_TEXT_GUIDE_' + guide, areaLimit);
  const gem = screen.querySelector('[data-currency="gem"]'), seed = screen.querySelector('[data-currency="seed"]');
  const quote = spreadQuote(selecting, fixed), lack = short(quote);
  gem.hidden = fixed === 0;
  seed.querySelector('.num').textContent = comma(quote.seed);
  gem.querySelector('.num').textContent = comma(quote.gem);
  seed.classList.toggle('short', lack.seed);
  gem.classList.toggle('short', lack.gem && fixed > 0);
  screen.querySelector('.primary').disabled = selecting ? !full : screen.querySelector('.check').checked;
  screen.querySelector('.secondary').textContent = tr(selecting ? 'COMMON_BTN_CANCEL' : 'FAITH_BTN_SELECT_AREA');
}
function boardScreen(cells, faith){
return `<div class="backdrop boardBG"></div>${header()}${boardPanel('expanded', cells, faith)}
<h2 class="cardName mapRegionName">${tr(faithRow(activeRegion).NameStringID)}</h2>
<section class="tabcol" data-layout="tabs"><div class="tabWindow"></div></section>
<section class="stagePanel" id="faith-progress" aria-labelledby="stageName">
  <div class="stageHead"></div><div class="stageWindow" tabindex="0" aria-labelledby="stageName" role="region"><ol class="stageList"></ol></div>
</section>
<div class="control" data-layout="controls"><div class="guide" aria-live="polite"></div>
<div class="checks">${['FAITH_CHECK_LOCK_ALL','FAITH_CHECK_SKIP_ANIM'].map(key =>
  `<label class="checkline"><input type="checkbox" class="check">${tr(key)}</label>`).join('')}</div>
<div class="costs">${price('seed',0)}${price('gem',0)}</div>
<div class="actionrow"><button class="secondary">${tr(selecting ? 'COMMON_BTN_CANCEL' : 'FAITH_BTN_SELECT_AREA')}</button><button class="primary" ${selecting ? 'disabled' : ''}>${tr('FAITH_BTN_SPREAD')}</button></div></div>
${cornerButton('left',tr('FAITH_BTN_VIEW_ALL'),'return')}${cornerButton('right',tr('COMMON_BTN_APPLIED_EFFECT'),'faith')}`;}
// Keep the planning document's callout numbers in the source artwork.
const refs={
 '3-2.1':'.titlegroup > .icon','3-2.2':'.titlegroup strong','3-2.3':'.info',
 '3-2.4':'.balances','3-2.5':'.prob','3-2.6':'.headerRight > .icon',
 '3-3.1':'.regionCard','3-3.2':'[data-case^="S1"] .cornerButton.left',
 '3-4.1':'.tabcol h2','3-4.2':'.tab','3-4.3':'.stagePanel','3-4.4':'.cornerButton.right',
 '3-4.5':'.atlas','3-4.6':'.checkline','3-4.7':'.guide','3-4.9':'.costs',
 '3-4.10':'.secondary','3-4.11':'.primary','3-4.12':'[data-case^="S2"] .cornerButton.left,[data-case^="P1"] .cornerButton.left',
 '3-5':'.effectDrawer.applied','3-6':'.hexboard'};
function markReferences() {
  for (const [ref, selector] of Object.entries(refs)) {
    for (const element of screen.querySelectorAll(selector)) element.dataset.ref = ref;
  }
}
