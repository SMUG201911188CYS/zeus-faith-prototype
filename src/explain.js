// 설명 모드: the deck's UI description tables (data/runtime/deck_ui.js, copied verbatim) drawn over the live screen.
// Only the mapping from a deck number to screen elements lives here.
const deckUI = globalThis.FAITH_DECK_UI;
const first = sel => () => [screen.querySelector(sel)];
const every = sel => () => [...screen.querySelectorAll(sel)];
const nth = (sel, i) => () => [screen.querySelectorAll(sel)[i]];
const hitsWhere = test => () => [...screen.querySelectorAll('[data-hit]')].filter(test);
const explainTargets = {
  22: {1: first('.titlegroup > .icon'), 2: first('.titlegroup strong'), 3: first('.balances'), 4: first('.prob'),
    5: first('.headerRight > .icon'), 6: first('.cardRack'), 7: first('.regionCard .cardName'),
    8: first('.regionCard .painting'), 9: first('.cornerButton.left')},
  23: {1: first('.mapRegionName'), 2: first('.tabcol'), 3: first('.atlas'), 4: first('.stagePanel'),
    5: first('.cornerButton.left'), 6: first('.cornerButton.right'), 7: first('.godTab img'),
    8: first('.godTab .pointTrack'), 9: first('.godTab .pointValue')},
  24: {1: first('[data-land="1,0"]'), 2: hitsWhere(h => shrineCells.has(h.dataset.hit)),
    3: hitsWhere(h => h.getAttribute('aria-pressed') === 'true'), 4: every('[data-pin]:not([display="none"])')},
  25: {1: first('.stageEmblem'), 2: first('#stageName'), 3: first('.stageSummary'), 4: first('.stageThreshold'),
    5: first('.stageRow .rank'), 6: first('.stageStat > span'), 7: first('.stageStat .num')},
  26: {1: first('.guide'), 2: nth('.checkline', 0), 3: nth('.checkline', 1)},
  27: {1: first('[data-currency="seed"]'), 2: first('[data-currency="gem"]:not([hidden])'), 3: first('.secondary'), 4: first('.primary')},
  28: {1: first('.effectDrawer.applied'), 2: first('.cornerButton.right'), 3: first('.drawerTitle'), 4: first('.effectGroup'),
    5: first('.effectLine > span'), 6: first('.effectLine .num'), 7: first('.effectDrawer .empty')},
};
// Which deck pages describe the screen that is showing now.
function explainPages() {
  if (!activeRegion) return [22];
  return screen.querySelector('.effectDrawer.applied') ? [23, 24, 25, 26, 27, 28] : [23, 24, 25, 26, 27];
}

let explainPage = 22, explainFocus = null, explainFrame = 0;
const explainLayer = Object.assign(document.createElement('div'), {className: 'explainLayer'});
document.body.append(explainLayer);

function rectOf(elements) {
  const rects = elements.filter(Boolean).map(e => e.getBoundingClientRect()).filter(r => r.width || r.height);
  if (!rects.length) return null;
  const left = Math.min(...rects.map(r => r.left)), top = Math.min(...rects.map(r => r.top));
  return {left, top, width: Math.max(...rects.map(r => r.right)) - left, height: Math.max(...rects.map(r => r.bottom)) - top};
}
const descLines = text => text.replace(/\s*‣/g, '\n‣').split('\n').map(s => s.trim()).filter(Boolean)
  .map(s => `<span class="${s.startsWith('‣') ? 'ref' : ''}">${s}</span>`).join('');

function drawExplain() {
  explainFrame = 0;
  const on = document.body.dataset.mode === 'explain';
  explainLayer.hidden = !on;
  const panel = document.querySelector('.explainPanel');
  if (!on) return;
  const pages = explainPages();
  if (!pages.includes(explainPage)) explainPage = pages[0];
  const page = deckUI.pages.find(p => p.page === explainPage);
  const found = new Map(page.rows.map(r => [r.no, rectOf(explainTargets[explainPage][r.no]())]));
  // A label goes above its box, else to its left, else below: the first spot clear of the top bar,
  // other boxes and labels already placed.
  const placed = [], all = [...found.values()].filter(Boolean);
  const hits = (x, y, r) => x < r.left + r.width && x + 26 > r.left && y < r.top + r.height && y + 26 > r.top;
  const boxes = page.rows.filter(r => found.get(r.no)).map(r => {
    const b = found.get(r.no), focus = explainFocus === r.no ? ' focus' : '';
    const spots = [[b.left - 5, b.top - 29], [b.left - 31, b.top + b.height / 2 - 12], [b.left - 5, b.top + b.height + 5]];
    const [x, y] = spots.find(([x, y]) => y >= shellBar && x >= 0 && !all.some(o => o !== b && hits(x, y, o))
      && !placed.some(([px, py]) => Math.abs(px - x) < 28 && Math.abs(py - y) < 26)) || spots[0];
    placed.push([x, y]);
    return `<div class="explainBox${focus}" style="left:${b.left - 3}px;top:${b.top - 3}px;width:${b.width + 6}px;height:${b.height + 6}px"></div>
      <b class="explainNo${focus}" style="left:${x}px;top:${y}px">${r.no}</b>`;
  }).join('');
  if (explainLayer.dataset.html !== boxes) { explainLayer.innerHTML = boxes; explainLayer.dataset.html = boxes; }
  const chips = pages.map(n => `<button type="button" data-page="${n}"${n === explainPage ? ' aria-current="true"' : ''}>${n}쪽</button>`).join('');
  const rows = page.rows.map(r => `<li data-no="${r.no}" class="${found.get(r.no) ? '' : 'absent'}${explainFocus === r.no ? ' focus' : ''}">
    <b>${r.no}</b><div><strong>${r.name}</strong><p>${descLines(r.desc)}</p></div></li>`).join('');
  const html = `<div class="explainPages">${chips}</div><h3>${page.title}</h3><ol>${rows}</ol>`;
  if (panel.dataset.html !== html) { panel.innerHTML = html; panel.dataset.html = html; }
}
const queueExplain = () => { if (!explainFrame) explainFrame = requestAnimationFrame(drawExplain); };

function setMode(mode) {
  document.body.dataset.mode = mode;
  for (const b of document.querySelectorAll('[data-mode-button]')) b.setAttribute('aria-pressed', String(b.dataset.modeButton === mode));
  document.querySelector('.cases').open = mode === 'explain';
  fitScreen();
  queueExplain();
}

new MutationObserver(queueExplain).observe(screen, {childList: true, subtree: true, attributes: true,
  attributeFilter: ['hidden', 'aria-pressed', 'display', 'class']});
addEventListener('resize', queueExplain);
addEventListener('scroll', queueExplain, true);

document.querySelector('.explainPanel').addEventListener('click', e => {
  const chip = e.target.closest('[data-page]');
  if (chip) { explainPage = Number(chip.dataset.page); explainFocus = null; queueExplain(); }
});
for (const type of ['mouseover', 'mouseout']) document.querySelector('.explainPanel').addEventListener(type, e => {
  const row = e.target.closest('li[data-no]');
  explainFocus = type === 'mouseover' && row ? Number(row.dataset.no) : null;
  queueExplain();
});
