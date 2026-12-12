const assets = '<svg class="assets" aria-hidden="true"><defs>' + metal + '</defs></svg>';
const visits = new Map();
let current = null;

function regionList() {
  const cards = DB.FaithTable.map(({FaithID: id, NameStringID, CardImageResource}) => {
    const corners = ['tl','tr','bl','br'].map(c => '<i class="filigree ' + c + '"></i>').join('');
    return '<button type="button" class="regionCard" data-region="' + id + '">' +
      '<span class="painting" style="background-position:' + resource(CardImageResource).split('#')[1] + '% center"></span>' +
      '<i class="cardline"></i>' + corners + '<span class="cardName">' +
      tr(NameStringID) + '</span></button>';
  });
  return '<div class="backdrop boardBG"></div>' + header() + '<div class="cardRack">' +
    cards.join('') + '</div>' + cornerButton('left', tr('COMMON_BTN_TOTAL_EFFECT'), 'faith');
}

function effectDrawer(topics, total) {
  const side = total ? 'total' : 'applied';
  const title = tr(total ? 'COMMON_BTN_TOTAL_EFFECT' : 'FAITH_TITLE_APPLIED_EFFECT');
  const groups = topics.map(({name, earned}, index) => {
    if (!earned.length) return '';
    const rows = earned.map((line, i) =>
      '<li class="effectLine" data-step="' + (i + 1) + '">' + statLine(line) + '</li>').join('');
    return '<section class="effectSection" data-topic="' + index + '"><h3 class="effectGroup">' +
      name + '</h3><ol>' + rows + '</ol></section>';
  }).join('');
  return '<aside id="' + side + '" class="effectDrawer ' + side + '" data-ref="' +
    (total ? '3-3.2' : '3-5') + '" aria-labelledby="drawerTitle">' +
    '<h2 id="drawerTitle" class="drawerTitle">' + title + '</h2>' +
    '<div class="effectWindow" tabindex="0" role="region" aria-labelledby="drawerTitle">' + (groups ||
    '<p class="empty">' + tr('COMMON_TEXT_NO_EFFECT') + '</p>') + '</div></aside>';
}

// Deck p17: every map is judged on its own and the same stats from all maps add up.
// Groups follow FaithType order (shrine first, as the tabs do).
function totalEffects() {
  const sums = new Map();
  for (const {FaithID} of DB.FaithTable) {
    const faith = calculateFaith(boardCells('expanded', FaithID), sanctuaryOf(FaithID), FaithID);
    const earned = [['Sanctuary', faith.shrineEarned], ...faith.scores.map(s => [s.type, s.earned])];
    for (const [type, steps] of earned) for (const s of steps) {
      const group = sums.get(type) || sums.set(type, new Map()).get(type);
      group.set(s.StatType, (group.get(s.StatType) || 0) + s.StatValue);
    }
  }
  return ['Sanctuary', ...godTypes].map(type => ({name: enumName('FaithType', type),
    earned: [...(sums.get(type) || [])].map(([StatType, StatValue]) => ({StatType, StatValue}))}));
}

function markOverflow(view) {
  const update = () => view.classList.toggle('moreBelow',
    view.scrollHeight - view.clientHeight - view.scrollTop > 1);
  view.addEventListener('scroll', update, {passive: true});
  update();
}

function toggleEffects(open) {
  const total = activeRegion === 0;
  const button = screen.querySelector(total ? '.cornerButton.left' : '.cornerButton.right');
  const panel = screen.querySelector('.effectDrawer');
  if (open && !panel) {
    screen.insertAdjacentHTML('beforeend', effectDrawer(total ? totalEffects() : current.topics, total));
    const view = screen.querySelector('.effectWindow');
    enableDragScroll(view);
    markOverflow(view);
  } else if (panel && !open) {
    panel.remove();
  }
  if (total) {
    screen.querySelector('.titlegroup').inert = open;
  } else {
    screen.querySelector('.stagePanel').inert = open;
    screen.querySelector('.headerRight').inert = open;
  }
  button.classList.toggle('raised', open);
  button.setAttribute('aria-expanded', String(open));
}

function action(element, callback) {
  element.setAttribute('role', 'button');
  element.setAttribute('tabindex', '0');
  element.classList.add('previewAction');
  element.addEventListener('click', callback);
  element.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (!e.repeat) callback();
    }
  });
}

function exitFaith() {
  // The mockup has no game menu behind it, so leaving returns to the map list.
  showRegion(0);
}

function attachActions(region) {
  const back = screen.querySelector('.titlegroup > .icon');
  const close = screen.querySelector('.headerRight > .icon');
  for (const [element, key] of [[back,'COMMON_BTN_BACK'], [close,'COMMON_BTN_CLOSE']]) {
    element.removeAttribute('aria-hidden');
    element.setAttribute('aria-label', tr(key));
  }
  action(back, () => region ? showRegion(0) : exitFaith());
  action(close, exitFaith);
  action(screen.querySelector('.prob'), openProbability);
  const button = screen.querySelector(region ? '.cornerButton.right' : '.cornerButton.left');
  button.setAttribute('aria-controls', region ? 'applied' : 'total');
  button.setAttribute('aria-expanded', 'false');
  action(button, () => toggleEffects(!screen.querySelector('.effectDrawer')));
  if (!region) {
    for (const card of screen.querySelectorAll('.regionCard'))
      card.addEventListener('click', () => showRegion(Number(card.dataset.region)));
    return;
  }
  action(screen.querySelector('.cornerButton.left'), () => showRegion(0));
}

// Drop a map's saved screen and lands so it opens again from BoardSeedTable.
function resetRegion(region) {
  if (current && activeRegion === region) { current.selection.pause(); current = null; }
  visits.delete(region);
  resetLands(region);
}

function showRegion(region) {
  if (current && activeRegion === region) return;
  if (current && activeRegion) {
    if (screen.querySelector('.effectDrawer')) toggleEffects(false);
    current.selection.pause();
    current.selecting = selecting;
    current.fragment.append(...screen.childNodes);
  }
  activeRegion = region;
  if (region) shrineCells = sanctuaryOf(region);
  screen.dataset.case = region ? 'S2_판화면_영역고르는중' : 'S1_지역목록_기본';
  screen.dataset.region = region;
  if (!region) {
    current = null;
    screen.innerHTML = assets + regionList();
    attachActions(0);
  } else if (visits.has(region)) {
    current = visits.get(region);
    selecting = current.selecting;
    screen.replaceChildren(current.fragment);
    screen.querySelector('.tabWindow').scrollTop = 0;
    screen.querySelector('.tab').click();
    screen.querySelector('.stageWindow').scrollTop = 0;
    current.selection.resume();
  } else {
    selecting = false;
    const cells = boardCells('expanded');
    const faith = calculateFaith(cells);
    screen.innerHTML = assets + boardScreen(cells, faith);
    const topics = mountFaithTabs(faith);
    updateControls(0, 0);
    screen.querySelector('.check').addEventListener('change', () => {
      if (!selecting) updateControls(0, 0);
    });
    // Build geometry at the same reference scale as v40, even on a small viewport.
    screen.style.transform = '';
    screen.style.left = '0';
    placePigments();
    placeShrine();
    placeOpeningPaper();
    current = {topics, selection: placeSelection(cells), fragment: document.createDocumentFragment()};
    visits.set(region, current);
    attachActions(region);
  }
  markReferences();
  fitScreen();
}

document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (screen.querySelector('.effectDrawer')) {
    toggleEffects(false);
    screen.querySelector('[aria-expanded]').focus({preventScroll: true});
  } else if (activeRegion) showRegion(0);
  else exitFaith();
});
showRegion(0);
