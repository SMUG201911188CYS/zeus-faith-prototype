// The frame around the game screen: case buttons, the data window and the probability window.
// It only calls the game's own functions (showRegion, resetRegion, toggleEffects, selection).
const shellBar = 52;
// Shrine's four lands and two neighbours; each step keeps the area connected.
const caseArea = ['0,-1', '0,-2', '-1,-1', '-1,-2', '1,-2', '1,-3'];
const casePins = ['0,-2', '-1,-1', '1,-2'];

function openMap(id, walletSet = 'Default') {
  loadWallet(walletSet);
  if (screen.querySelector('.effectDrawer')) toggleEffects(false);
  if (id) resetRegion(id);
  showRegion(id);
  refreshWallet();
}
function openArea(id, pins, walletSet) {
  openMap(id, walletSet);
  current.selection.select(caseArea);
  current.selection.pin(casePins.slice(0, pins));
}
const caseGroups = [
  ['지도', [
    ['처음 지도', () => openMap(1)],
    ['재건 전', () => openMap(2)],
    ['재건 후', () => openMap(3)],
    ['전체 효과', () => { openMap(0); toggleEffects(true); }]]],
  ['보드', [
    ['신 탭', () => { openMap(3); screen.querySelectorAll('.tab')[1].click(); }],
    ['6칸 + 고정 2', () => openArea(2, 2)],
    ['고정 상한', () => openArea(2, pinLimit)],
    ['전체 전파 잠금', () => {
      openMap(3);
      const lock = screen.querySelector('.check');
      lock.checked = true;
      lock.dispatchEvent(new Event('change'));
    }]]],
  ['예외', [
    ['재화 부족', () => openArea(2, 1, 'Short')],
    ['효과 없음', () => { openMap(1); toggleEffects(true); }]]],
];

function buildShell() {
  const bar = document.createElement('header');
  bar.className = 'shellBar';
  bar.innerHTML = `<h1>신앙 인터랙티브 목업 <span>v0.5</span></h1>
    <div class="shellModes" role="group" aria-label="모드"><button type="button" data-mode-button="play" aria-pressed="true">동작</button><button type="button" data-mode-button="explain" aria-pressed="false">설명</button></div>
    <div class="shellTools"><button type="button" data-tool="data">데이터</button>
    <button type="button" data-tool="reload">처음부터</button></div>`;
  const side = document.createElement('nav');
  side.className = 'shellSide';
  side.setAttribute('aria-label', '진행 예시');
  side.innerHTML = '<section class="demo"></section><details class="cases"><summary>상태별 화면</summary>' + caseGroups.map(([group, items], g) => `<section><h2>${group}</h2>${
    items.map(([name], i) => `<button type="button" data-case="${g}-${i}">${name}</button>`).join('')}</section>`).join('') +
    '</details><section class="explainPanel" aria-live="polite"></section>';
  document.body.prepend(bar, side);
  bar.querySelector('[data-tool="data"]').addEventListener('click', () => openData());
  for (const b of bar.querySelectorAll('[data-mode-button]')) b.addEventListener('click', () => setMode(b.dataset.modeButton));
  bar.querySelector('[data-tool="reload"]').addEventListener('click', () => location.reload());
  side.addEventListener('click', e => {
    const button = e.target.closest('[data-case]');
    if (!button) return;
    const [g, i] = button.dataset.case.split('-').map(Number);
    for (const other of side.querySelectorAll('[aria-current]')) other.removeAttribute('aria-current');
    button.setAttribute('aria-current', 'true');
    caseGroups[g][1][i][1]();
  });
}

function fitScreen() {
  const w = innerWidth - document.querySelector('.shellSide').offsetWidth, h = innerHeight - shellBar;
  const scale = Math.min(w / 1920, h / 1080, 1);
  screen.style.transform = scale === 1 ? '' : 'scale(' + scale + ')';
  screen.style.left = Math.max(0, (w - 1920 * scale) / 2) + 'px';
  screen.style.top = shellBar + Math.max(0, (h - 1080 * scale) / 2) + 'px';
}

// --- windows over the whole page
function openWindow(title, body, wide) {
  closeWindow();
  const layer = document.createElement('div');
  layer.className = 'shellLayer';
  layer.innerHTML = `<div class="shellWindow${wide ? ' wide' : ''}" role="dialog" aria-modal="true" aria-labelledby="shellTitle">
    <div class="shellHead"><h2 id="shellTitle">${title}</h2><button type="button" class="shellClose">${tr('COMMON_BTN_CLOSE')}</button></div>
    <div class="shellBody">${body}</div></div>`;
  layer.addEventListener('click', e => { if (e.target === layer || e.target.closest('.shellClose')) closeWindow(); });
  document.body.append(layer);
  layer.querySelector('.shellClose').focus();
  return layer;
}
function closeWindow() { document.querySelector('.shellLayer')?.remove(); }
addEventListener('keydown', e => {
  if (e.key === 'Escape' && document.querySelector('.shellLayer')) { e.stopImmediatePropagation(); closeWindow(); }
}, true);

const cellText = v => v === null || v === undefined ? '' : typeof v === 'number' ? comma(v) : String(v);
function tableHTML(rows) {
  if (!rows.length) return '';
  const cols = Object.keys(rows[0]);
  return `<table><thead><tr>${cols.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${
    rows.map(r => `<tr>${cols.map(c => `<td${typeof r[c] === 'number' ? ' class="n"' : ''}>${cellText(r[c])}</td>`).join('')}</tr>`).join('')
  }</tbody></table>`;
}
function openData(name = FAITH_CATALOG.tables[0].name) {
  const list = FAITH_CATALOG.groups.map(g => `<section><h3>${g.label}</h3>${
    FAITH_CATALOG.tables.filter(t => t.group === g.id).map(t =>
      `<button type="button" data-table="${t.name}"${t.name === name ? ' aria-current="true"' : ''}>${t.name}<span>${DB[t.name].length}</span></button>`).join('')
  }</section>`).join('');
  const t = FAITH_CATALOG.tables.find(t => t.name === name);
  const meta = [['덱', t.pages], ['역할', t.role], ['시연용 값', t.demo]].filter(([, v]) => v)
    .map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
  const layer = openWindow('데이터', `<div class="dataView"><div class="dataList">${list}</div>
    <div class="dataTable"><h3>${t.name}</h3><dl>${meta}</dl><div class="tableWrap">${tableHTML(DB[name])}</div></div></div>`, true);
  layer.querySelector('.dataList').addEventListener('click', e => {
    const button = e.target.closest('[data-table]');
    if (button) openData(button.dataset.table);
  });
}
// Deck p12: parts per million, shown to four decimal places.
function openProbability() {
  const percent = n => (n / 1e4).toFixed(4) + '%';
  const p = (god, grade) => DB.FaithProbabilityTable.find(r => r.GodType === god && r.Grade === grade).Probability;
  const head = `<tr><th></th>${gradeTypes.map(g => `<th>${enumName('Rarity', g)}</th>`).join('')}</tr>`;
  const rows = godTypes.map(god => `<tr><th>${enumName('GodType', god)}</th>${
    gradeTypes.map(g => `<td class="n">${percent(p(god, g))}</td>`).join('')}</tr>`).join('');
  const sum = `<tr class="sum"><th></th>${gradeTypes.map(g => `<td class="n">${
    percent(godTypes.reduce((s, god) => s + p(god, g), 0))}</td>`).join('')}</tr>`;
  openWindow(tr('COMMON_BTN_PROBABILITY'), `<div class="tableWrap"><table class="prob">${head}${rows}${sum}</table></div>`);
}

buildShell();
