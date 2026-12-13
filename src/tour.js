// 진행 예시: the deck's 플레이 순서 (deck p7, steps 1-4) and two more steps (data/runtime/deck_ui.js), played on the live screen.
// The right panel says what to do, what to look for and what to press now; a gold ring marks that one place. Nothing is blocked.
// Every task is judged by the game's state, so any way of getting there (button, land, back) keeps it in step.
//   no:    deck step.  say: what to press.  at: the ring's place.
//   until: done when the game reaches this state.  act: done when this is pressed and its spread has finished.
//   back:  the game fell back out of this task (area cancelled, a land let go): the task to return to.
//   list / drawer: the task lives on the region list / with an effect window open. Otherwise the ring leads back.
const $ = selector => screen.querySelector(selector);
const spreading = () => $('[data-spreading]');
const pressedHits = () => [...screen.querySelectorAll('[data-hit][aria-pressed="true"]')];
const drawerOpen = () => Boolean($('.effectDrawer'));
const shrineGods = only => new Set([...shrineCells].filter(only || (() => true)).map(id => landsOf(activeRegion)[id][0]));
const isFixed = id => $(`[data-hit="${id}"]`)?.dataset.fixed === 'true';

// The next of the six guided lands (the shrine and two neighbours), or the whole map when the area went its own way.
const nextLand = () => caseArea.map(id => $(`[data-hit="${id}"]`))
  .find(hit => hit?.getAttribute('aria-pressed') !== 'true' && hit?.getAttribute('aria-disabled') !== 'true') || $('.atlas');
const landTask = {say: () => `칸 고르기 ${pressedHits().length} / ${areaLimit}`, at: nextLand};
const spreadTask = {say: '전파 누르기', at: () => $('.primary')};
const tabTask = {say: '잊힌 성소 탭 누르기', at: () => $('.tab:not(.godTab)')};

// Step 5 needs an area that holds the whole shrine, with the shrine's fixed lands already on one god.
function restoreTask() {
  if (!selecting) return {say: '영역 선택 누르기', at: () => $('.secondary')};
  if (pressedHits().length < areaLimit) return landTask;
  const fits = [...shrineCells].every(id => $(`[data-hit="${id}"]`)?.getAttribute('aria-pressed') === 'true')
    && shrineGods(isFixed).size <= 1;
  return fits ? spreadTask : {say: '취소 누르고 성소 칸으로 다시 고르기', at: () => $('.secondary')};
}
// Task numbers below: 2 = 영역 선택 누르기, 3 = 칸 고르기.
const areaBack = () => !selecting ? 2 : pressedHits().length < areaLimit ? 3 : null;
const topGodTab = () => {
  const points = tab => Number(tab.querySelector('.current').textContent.replace(/\D/g, ''));
  return [...screen.querySelectorAll('.godTab')].reduce((best, tab) => points(tab) > points(best) ? tab : best);
};

const tasks = [
  {no: 1, list: true, say: '지역 카드 누르기', at: () => $('.regionCard'), until: () => activeRegion},
  {no: 2, ...spreadTask, act: '.primary', until: () => selecting},
  {no: 3, say: '영역 선택 누르기', at: () => $('.secondary'), until: () => selecting},
  {no: 3, ...landTask, until: () => pressedHits().length >= areaLimit, back: () => selecting ? null : 2},
  {no: 3, say: '고른 칸 하나를 길게 눌러 고정하기', hold: true, at: () => pressedHits()[0],
    until: () => $('[data-pin]:not([display="none"])'), back: areaBack},
  {no: 3, ...spreadTask, act: '.primary', back: areaBack},
  {no: 4, say: '포인트가 가장 높은 신 탭 누르기', at: topGodTab, act: '.godTab'},
  {no: 4, drawer: true, say: '적용 효과 누르기', at: () => $('.cornerButton.right'), until: drawerOpen},
  {no: 4, drawer: true, say: '적용 효과를 다시 눌러 닫기', at: () => $('.cornerButton.right'), until: () => !drawerOpen()},
  {no: 5, pick: restoreTask, restore: true, until: () => shrineGods().size === 1},
  {no: 5, ...tabTask, act: '.tab:not(.godTab)'},
  {no: 6, list: true, any: true, say: '지역 목록으로 나가기', at: () => $('.cornerButton.left'), until: () => !activeRegion},
  {no: 6, list: true, drawer: true, say: '전체 효과 누르기', at: () => $('.cornerButton.left'), until: drawerOpen},
];
const deckDemo = deckUI.demo;

// Start at any step: the state each one needs. Step 1 also puts every map back to its first lands.
const stepStart = [null,
  () => { for (const {FaithID} of DB.FaithTable) resetRegion(FaithID); openMap(0); },
  () => openMap(1), () => openMap(2), () => openMap(2), () => openArea(2, 0), () => openMap(3)];

let taskIndex = -1, tourPressed = false, shownSay = '';
const tourRing = Object.assign(document.createElement('div'), {className: 'tourRing', hidden: true});
// Long-press cue: a finger (Tabler icon "hand-finger", MIT) comes down on one land and stays there.
// Drawn twice, dark under light, so it reads on parchment and on dark lands. Fingertip sits at (25, 8).
const handPaths = ['M8 13v-8.5a1.5 1.5 0 0 1 3 0v7.5', 'M11 11.5v-2a1.5 1.5 0 1 1 3 0v2.5', 'M14 10.5a1.5 1.5 0 0 1 3 0v1.5',
  'M17 11.5a1.5 1.5 0 0 1 3 0v4.5a6 6 0 0 1 -6 6h-2h.208a6 6 0 0 1 -5.012 -2.7a69.74 69.74 0 0 1 -.196 -.3c-.312 -.479 -1.407 -2.388 -3.286 -5.728a1.5 1.5 0 0 1 .536 -2.022a1.867 1.867 0 0 1 2.28 .28l1.47 1.47'];
const handLayer = (stroke, width) => `<g fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${
  handPaths.map(d => `<path d="${d}"/>`).join('')}</g>`;
const tourHand = Object.assign(document.createElement('div'), {className: 'tourHand', hidden: true,
  innerHTML: `<svg viewBox="0 0 24 24" width="64" height="64">${handLayer('#1a1612', 4.2)}${handLayer('#fff', 2)}</svg>`});
// The hold gauge fills while the finger stays down, like the game's own pin gauge, so the press reads as "keep holding".
const tourGauge = Object.assign(document.createElement('div'), {className: 'tourGauge', hidden: true,
  innerHTML: '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="45" pathLength="100"/><circle cx="50" cy="50" r="45" pathLength="100"/></svg>'});
document.body.append(tourRing, tourGauge, tourHand);

// --- right panel
const demoPanel = document.querySelector('.demo');
demoPanel.innerHTML = `<h2>플레이 순서</h2><p class="demoLead">금빛 테두리를 누르면 6단계까지 이어집니다.</p><ol>${
  deckDemo.map(({no, text}) => `<li data-step="${no}"><button type="button" data-demo="${no}" aria-label="${no}단계부터 보기"><b>${no}</b><span>${
    text.split('\n').map(line => `<span>${line}</span>`).join('')}</span></button>${
    no === 5 ? '<p class="demoNote">시연용: 성소가 재건되는 결과로 정해 둠</p>' : ''}<p class="demoDo" aria-live="polite" hidden></p></li>`).join('')}</ol><h3>더 보면 좋은 것</h3><div class="demoMore">${
  deckUI.more.map(([name, look]) => `<button type="button" data-more="${name}"><b>${name}</b><span>${look}</span></button>`).join('')}</div>`;
const openMore = {'설명': () => setMode('explain'), '데이터': () => openData(), '확률 정보': () => openProbability()};
demoPanel.addEventListener('click', e => {
  const button = e.target.closest('[data-demo]');
  if (button) startStep(Number(button.dataset.demo));
  openMore[e.target.closest('[data-more]')?.dataset.more]?.();
});
document.querySelector('.cases').addEventListener('click', e => { if (e.target.closest('[data-case]')) goTask(-1); });

function startStep(no) {
  stepStart[no]();
  for (const b of document.querySelectorAll('[data-case][aria-current]')) b.removeAttribute('aria-current');
  goTask(tasks.findIndex(t => t.no === no));
}
function goTask(index) {
  taskIndex = index; tourPressed = false; shownSay = '';
  const task = tasks[index], now = task?.no ?? (index < 0 ? 0 : Infinity);
  demoDeal = task?.restore ? restoreShrine : null;
  for (const li of demoPanel.querySelectorAll('li')) {
    const no = Number(li.dataset.step);
    li.classList.toggle('done', no < now);
    if (no === now) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
    li.querySelector('.demoDo').hidden = no !== now;
  }
  const here = demoPanel.querySelector('[aria-current]');
  if (here) here.scrollIntoView({block: 'nearest'});
}
function showSay(text) {
  if (text === shownSay) return;
  shownSay = text;
  demoPanel.querySelector('[aria-current] .demoDo').textContent = text;
}

// Step 5 only: the shrine lands that are not fixed all take one god, at 희귀 or better, so the shrine's first stage opens.
function restoreShrine(result, targets) {
  const kept = result.find(c => shrineCells.has(c.id) && !targets.has(c.id));
  const god = kept ? kept.god : 0;
  return result.map(c => shrineCells.has(c.id) && targets.has(c.id) ? {...c, god, grade: Math.max(c.grade, 2)} : c);
}

// Off the task's screen, the ring first leads back to it.
function detour(task) {
  if (drawerOpen() && !task.drawer)
    return {say: '효과 창 닫기', at: () => $(activeRegion ? '.cornerButton.right' : '.cornerButton.left')};
  if (!task.list && !activeRegion) return {say: '지역 카드 누르기', at: () => $('.regionCard')};
  if (task.list && !task.any && task.no > 1 && activeRegion) return {say: '지역 목록으로 나가기', at: () => $('.cornerButton.left')};
}

// Follow the target every frame: the screen rescales, animates and rebuilds under the ring.
function tourDraw() {
  requestAnimationFrame(tourDraw);
  const task = tasks[taskIndex];
  const off = !task || spreading() || document.body.dataset.mode === 'explain' || document.querySelector('.shellLayer');
  let r = null, now = null;
  if (!off) {
    if (tourPressed) return goTask(taskIndex + 1);
    now = detour(task);
    if (!now) {
      const back = task.back?.();
      if (back != null) return goTask(back);
      if (task.until?.()) return goTask(taskIndex + 1);
      now = task.pick ? task.pick() : task;
    }
    showSay(typeof now.say === 'function' ? now.say() : now.say);
    const target = now.at();
    target?.closest('.tabWindow') && target.scrollIntoView({block: 'nearest'});
    r = rectOf([target]);
    if (r) r.round = target.matches('[data-hit]');
  }
  tourRing.hidden = !r || Boolean(now.hold);
  tourHand.hidden = tourGauge.hidden = !(r && now.hold);
  if (!r) return;
  if (now.hold) {
    // The gauge on the land's circle, the fingertip on its centre.
    const d = Math.min(r.width, r.height) * .95, cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    Object.assign(tourGauge.style, {left: cx - d / 2 + 'px', top: cy - d / 2 + 'px', width: d + 'px', height: d + 'px'});
    Object.assign(tourHand.style, {left: cx - 25 + 'px', top: cy - 8 + 'px'});
  } else Object.assign(tourRing.style, {borderRadius: r.round ? '50%' : '', left: r.left - 6 + 'px', top: r.top - 6 + 'px', width: r.width + 12 + 'px', height: r.height + 12 + 'px'});
}

// Capture phase: note the press before the game rebuilds the screen under it. tourDraw moves on once its spread is over.
document.addEventListener('click', e => {
  const task = tasks[taskIndex], hit = task?.act && e.target.closest('#screen ' + task.act);
  if (hit && !hit.disabled && !spreading() && !detour(task)) tourPressed = true;
}, true);

startStep(1);
tourDraw();
