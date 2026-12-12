// Faith points (deck p16), all values from the tables:
// ① GradeValue per land ② LinkBonusValue per touching same-god pair ③ BonusGradeValue per touching same-grade pair.
// Shrine lands count once more (the best cluster per god only); SanctuaryBonusValue goes to the god that fills the shrine.
function calculateFaith(cells, shrineSet = shrineCells, faithId = activeRegion) {
  const links = boardEdges(cells).filter(e => e.other && e.cell.god === e.other.god);
  function sumGroup(group) {
    const ids = new Set(group.map(c => c.id));
    const inside = links.filter(e => ids.has(e.cell.id) && ids.has(e.other.id));
    const land = group.reduce((sum, c) => sum + gradeRows[c.grade].GradeValue, 0);
    const link = inside.length * config.LinkBonusValue;
    const grade = inside.reduce((sum, e) => sum + (e.cell.grade === e.other.grade
      ? gradeRows[e.cell.grade].BonusGradeValue : 0), 0);
    return {land, link, grade, total: land + link + grade};
  }

  // A shrine component must contain a pair joined entirely inside the shrine.
  const shrine = cells.filter(c => shrineSet.has(c.id));
  const seen = new Set();
  const best = gods.map(() => 0);
  let longest = 0;
  for (const cell of shrine) {
    if (seen.has(cell.id)) continue;
    const group = [cell];
    seen.add(cell.id);
    for (const current of group) {
      for (const edge of links) {
        const other = edge.cell === current ? edge.other : edge.other === current ? edge.cell : null;
        if (other && shrineSet.has(other.id) && !seen.has(other.id)) {
          seen.add(other.id);
          group.push(other);
        }
      }
    }
    longest = Math.max(longest, group.length);
    if (group.length > 1) best[cell.god] = Math.max(best[cell.god], sumGroup(group).total);
  }
  const restored = shrine.length > 0 && longest === shrine.length;
  const gradePoints = shrine.reduce((sum, c) => sum + gradeRows[c.grade].GradeValue, 0);
  const shrineSteps = stepsOf(faithId, 'Sanctuary');
  const scores = godTypes.map((type, i) => {
    const lands = cells.filter(c => c.god === i);
    const board = sumGroup(lands);
    const rebuild = restored && shrine[0].god === i ? config.SanctuaryBonusValue : 0;
    const points = board.total + best[i] + rebuild;
    const steps = stepsOf(faithId, type);
    return {name: gods[i], type, lands, board, shrine: best[i], rebuild, points, steps,
      earned: steps.filter(s => s.StepValue <= points), target: steps.find(s => s.StepValue > points)?.StepValue};
  });
  return {scores, longest, shrineCount: shrine.length, restored, gradePoints, shrineSteps,
    shrineEarned: restored ? shrineSteps.filter(s => s.StepValue <= gradePoints) : []};
}

function enableDragScroll(viewport) {
  let start = null, dragged = false;
  viewport.addEventListener('pointerdown', event => {
    dragged = false;
    if (event.button !== 0 || event.pointerType !== 'mouse') return;
    start = {id: event.pointerId, y: event.clientY, scroll: viewport.scrollTop};
  });
  viewport.addEventListener('pointermove', event => {
    if (!start || event.pointerId !== start.id || !(event.buttons & 1)) return;
    const dy = (event.clientY - start.y) * viewport.offsetHeight / viewport.getBoundingClientRect().height;
    if (!dragged && Math.abs(dy) <= 5) return;
    if (!dragged) viewport.setPointerCapture(event.pointerId);
    dragged = true;
    viewport.scrollTop = start.scroll - dy;
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    viewport.addEventListener(type, () => { start = null; });
  }
  viewport.addEventListener('click', event => {
    if (dragged && event.detail) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);
}

function mountFaithTabs(faith) {
  const tabs = screen.querySelector('.tabWindow');
  const previousTopic = Number(tabs.querySelector('.chosen')?.dataset.topic || 0);
  const panel = screen.querySelector('.stagePanel');
  const stageWindow = panel.querySelector('.stageWindow');
  const {scores, restored, gradePoints, longest, shrineCount, shrineSteps, shrineEarned} = faith;
  const topics = [{
    name: tr('FAITH_LABEL_SANCTUARY'), steps: shrineSteps, earned: shrineEarned,
    summary: restored ? tr('FAITH_FORMAT_GRADE_POINT', gradePoints) : tr('FAITH_FORMAT_LINKED', longest, shrineCount),
    mark: icon('shrine', 33)
  }, ...scores.map(({name, type, points, target, steps, earned}) => ({
    name, points, target, steps, earned, summary: tr('FAITH_FORMAT_FAITH_POINT', points),
    mark: `<img width="33" height="33" draggable="false" alt="" src="${resource('rune_' + type)}">`
  }))];

  tabs.innerHTML = topics.map(({name, mark, points, target, steps, earned}, index) => {
    let label = name, contents = `${mark}<span>${name}</span>`;
    if (index > 0) {
      // After the last step the gauge stays full and shows the last threshold.
      const previous = earned.at(-1)?.StepValue ?? 0, goal = target ?? steps.at(-1).StepValue;
      const percent = target ? 100 * (points - previous) / (target - previous) : 100;
      label = `${name} ${tr('FAITH_FORMAT_GAUGE', points, goal)}`;
      contents = `${mark}<span class="pointTrack" aria-hidden="true"><i style="width:${percent}%"></i></span>
        <span class="pointValue num">${tr('FAITH_FORMAT_GAUGE', `<span class="current">${points}</span>`, `<span class="goal">${goal}</span>`)}</span>`;
    }
    return `<button type="button" class="tab${index ? ' godTab' : ''}" data-topic="${index}"
      aria-label="${label}" aria-controls="faith-progress" aria-pressed="false">${contents}</button>`;
  }).join('');

  const buttons = [...tabs.querySelectorAll('.tab')];
  function select(index) {
    const {name, summary, steps, earned, mark} = topics[index];
    for (const button of buttons) {
      const selected = button === buttons[index];
      button.classList.toggle('chosen', selected);
      button.setAttribute('aria-pressed', String(selected));
    }
    panel.querySelector('.stageHead').innerHTML =
      `<span class="stageEmblem" aria-hidden="true">${mark}</span><div><h2 id="stageName">${name}</h2>
        <span class="stageSummary">${summary.replace(/\d+/g, value => number(value))}</span></div>`;
    const rows = steps.map(step => `<li class="stageRow${step.StepLevel <= earned.length ? ' earned' : ''}" data-step="${step.StepLevel}">
        <span class="rank num">${step.StepLevel}</span>
        <div class="stageBody"><span class="stageThreshold">${tr('FAITH_FORMAT_STEP_POINT', number(comma(step.StepValue)))}</span>
          <div class="stageStat">${statLine(step)}</div>
        </div></li>`);
    panel.querySelector('ol').innerHTML = rows.reverse().join('');
    stageWindow.scrollTop = 0;
  }

  if (!tabs.dataset.dragReady) {
    enableDragScroll(tabs);
    enableDragScroll(stageWindow);
    tabs.dataset.dragReady = 'true';
  }
  for (const button of buttons) button.addEventListener('click', () => {
    if (!button.classList.contains('chosen')) select(Number(button.dataset.topic));
  });
  select(previousTopic);
  return topics;
}
