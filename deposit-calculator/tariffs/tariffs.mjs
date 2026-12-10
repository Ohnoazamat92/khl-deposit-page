// ТПД 3.0 от 26.11.2026. Ставки ежемесячной выплаты в рублях, % годовых.
// Интервал, непополняемый вклад, пополняемый вклад. На 1 месяц доступен только непополняемый вклад.
const monthlyRates = [
  ['1', 12, null],
  ['2–3', 12.3, 9],
  ['4', 14, 9],
  ['5–6', 12, 9],
  ['7–12', 11.5, 8],
  ['13–24', 11.5, 7],
];
const yuanRates = [
  ['1', 0.1, null], ['2', 1, 1], ['3–4', 4, 2], ['5', 5, 3],
  ['6–9', 5.5, 4], ['10–12', 6.5, 4], ['13–24', 6, 4],
];
const demoMaturityBonus = 0.3;
const format = new Intl.NumberFormat('ru-RU', {maximumFractionDigits: 1});
const payout = document.querySelector('.payout');
const body = document.querySelector('.rate-table tbody');

const layout = 'filters';
const centered = layout === 'centered';
const filters = layout === 'filters';
const controls = document.querySelector('.rate-filters');
const frequency = document.querySelector('#payout-filter');
const currency = document.querySelector('#currency-filter');
const topUp = document.querySelector('#topup-filter');
const filterLabels = {
  maturity: 'Выплата в конце срока', monthly: 'Выплата каждый месяц',
  RUB: 'В рублях', CNY: 'В юанях',
};

function setupPicker(trigger) {
  const picker = trigger.parentElement;
  const menu = picker.querySelector('[role="listbox"]');
  const options = [...menu.querySelectorAll('[role="option"]')];

  function setMenuOpen(open) {
    menu.hidden = !open;
    trigger.setAttribute('aria-expanded', String(open));
    if (open) menu.querySelector('[aria-selected="true"]').focus({preventScroll: true});
  }

  trigger.addEventListener('click', () => setMenuOpen(menu.hidden));
  picker.addEventListener('keydown', event => {
    if (!menu.hidden && (event.key === 'Escape' || (event.key === 'Tab' && event.shiftKey))) {
      event.preventDefault();
      setMenuOpen(false);
      trigger.focus({preventScroll: true});
      return;
    }
    if (!['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    if (menu.hidden) return setMenuOpen(true);
    const next = event.key === 'Home' ? options[0] : event.key === 'End'
      ? options.at(-1) : options.find(option => option !== document.activeElement);
    next?.focus();
  });
  for (const option of options) {
    option.addEventListener('click', () => {
      setMenuOpen(false);
      trigger.focus({preventScroll: true});
      if (trigger.value === option.value) return;
      trigger.value = option.value;
      if (option.value === 'CNY') frequency.value = 'monthly';
      if (option.value === 'maturity') currency.value = 'RUB';
      render();
    });
  }
  function closeOutside(event) {
    if (!menu.hidden && !picker.contains(event.target)) setMenuOpen(false);
  }
  document.addEventListener('pointerdown', closeOutside);
  document.addEventListener('focusin', closeOutside);
}

if (centered) {
  document.querySelector('.rate-panel').classList.add('centered');
  document.querySelector('.payout-prefix').hidden = false;
  payout.querySelector('[value="maturity"] + span').textContent = 'В конце срока';
}

if (filters) {
  controls.hidden = false;
  document.querySelector('.rate-panel').classList.add('filtered');
  document.querySelector('.rate-panel').setAttribute('aria-label', 'Ставки по вкладу');
  document.querySelector('.payout-row').hidden = true;
  const header = document.querySelector('thead tr');
  header.deleteCell(2);
  header.cells[0].textContent = 'Срок вклада';
  header.cells[1].textContent = 'Ставка';
  topUp.addEventListener('change', () => render());
  setupPicker(frequency);
  setupPicker(currency);
}

const viewport = document.querySelector('.table-viewport');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const fade = {duration: 300, easing: 'cubic-bezier(0.2, 0, 0.4, 0.9)'};
const expand = fade;
const collapse = {duration: 150, easing: 'cubic-bezier(0.2, 0, 1, 1)'};

function updateText(cell, text, enterDelay = fade.duration) {
  if (cell.dataset.value === text) return;
  const layers = Array.from(cell.firstElementChild?.children || []);
  // При повторном выборе продолжаем с текста, который сейчас виден.
  const visible = layers.map(layer => ({layer, opacity: Number(getComputedStyle(layer).opacity)}))
    .sort((a, b) => b.opacity - a.opacity)[0];
  for (const layer of layers) {
    for (const animation of layer.getAnimations()) {
      animation.onfinish = null;
      animation.cancel();
    }
  }
  const wrapper = document.createElement('span');
  wrapper.className = 'text-swap';
  const current = document.createElement('span');
  if (centered && cell.tagName === 'TD' && text.endsWith('%')) {
    const [whole, fraction] = text.slice(0, -1).split(',');
    const integer = document.createElement('span');
    integer.className = 'rate-integer';
    integer.textContent = whole;
    current.append(integer, fraction ? ',' + fraction + '%' : '%');
  } else {
    current.textContent = text;
  }
  cell.dataset.value = text;
  wrapper.append(current);
  cell.replaceChildren(wrapper);
  if (!visible || reducedMotion.matches) return;
  const previous = visible.layer;
  previous.setAttribute('aria-hidden', 'true');
  wrapper.append(previous);
  previous.animate({opacity: [visible.opacity, 0]}, {...fade, fill: 'forwards'}).onfinish = () => previous.remove();
  current.animate({opacity: [0, 1]}, {...fade, delay: enterDelay, fill: 'backwards'});
}

function updateRows(rates, atMaturity) {
  const count = body.rows.length;
  const animate = count > 0 && !reducedMotion.matches;
  const before = viewport.getBoundingClientRect().height;
  viewport.getAnimations().forEach(animation => animation.cancel());
  viewport.querySelector('.previous-rates')?.remove();
  const naturalHeight = viewport.getBoundingClientRect().height;
  let resize;
  if (rates.length > count || (rates.length === count && naturalHeight > before)) resize = expand;
  if (rates.length < count || (rates.length === count && naturalHeight < before)) resize = collapse;
  const enterDelay = fade.duration + (resize?.duration || 0);
  if (count > rates.length) {
    const outgoing = document.createElement('table');
    outgoing.className = 'rate-table previous-rates';
    outgoing.setAttribute('aria-hidden', 'true');
    const tail = outgoing.createTBody();
    while (body.rows.length > rates.length) tail.append(body.rows[rates.length]);
    if (animate) {
      outgoing.style.top = viewport.getBoundingClientRect().height + 'px';
      viewport.append(outgoing);
      outgoing.animate({opacity: [1, 0]}, fade).onfinish = () => outgoing.remove();
    }
  }
  for (const [index, [period, fixed, flexible]] of rates.entries()) {
    const row = body.rows[index] || body.insertRow();
    const values = filters ? [topUp.checked ? flexible : fixed] : [fixed, flexible];
    if (!row.cells.length) {
      const term = document.createElement('th');
      term.scope = 'row';
      row.append(term);
      for (const value of values) row.insertCell();
      if (animate) row.animate({opacity: [0, 1]}, {...fade, delay: enterDelay, fill: 'backwards'});
    }
    updateText(row.cells[0], filters ? period + ' мес' : period, enterDelay);
    values.forEach((rate, i) => {
      const cell = row.cells[i + 1];
      if (rate === null) {
        cell.setAttribute('aria-label', 'Пополняемый вклад на 1 месяц недоступен');
        updateText(cell, '—', enterDelay);
      } else {
        cell.removeAttribute('aria-label');
        const value = rate + (atMaturity ? demoMaturityBonus : 0);
        updateText(cell, (filters && value < 10 ? '\u2007' : '') + format.format(value) + '%', enterDelay);
      }
    });
  }
  const height = viewport.getBoundingClientRect().height;
  if (animate && before !== height) {
    viewport.animate({height: [before + 'px', height + 'px']}, {
      ...(height > before ? expand : collapse), delay: fade.duration, fill: 'backwards',
    });
  }
}

function render() {
  const yuan = filters && currency.value === 'CNY';
  if (filters) {
    for (const trigger of [frequency, currency]) {
      const label = filterLabels[trigger.value];
      updateText(trigger, label);
      trigger.setAttribute('aria-label', label);
      for (const option of trigger.parentElement.querySelectorAll('[role="option"]')) {
        option.setAttribute('aria-selected', String(option.value === trigger.value));
      }
    }
    document.querySelector('caption').textContent = 'Срок вклада и годовые ставки ' + (yuan ? 'в юанях' : 'в рублях');
  }
  const atMaturity = (filters ? frequency.value : payout.querySelector(':checked').value) === 'maturity';
  const days = atMaturity ? 7 : 30;
  const fixedHint = 'Можно пополнять только в первые ' + days + ' дней после открытия';
  const flexHint = 'Можно пополнять весь срок, кроме последних ' + days + ' дней до закрытия';
  if (filters) {
    const hint = document.querySelector('#topup-hint');
    if (!atMaturity && !topUp.checked) {
      hint.innerText = 'Вклад на 1 месяц можно пополнить только в день открытия.\nВклады от 2 месяцев — в первые 30 дней после открытия';
    } else {
      hint.textContent = topUp.checked ? flexHint : fixedHint;
    }
  } else {
    updateText(document.querySelector('#fixed-term'), fixedHint);
    updateText(document.querySelector('#flex-term'), flexHint);
  }
  const rates = (yuan ? yuanRates : monthlyRates).filter(([, , flexible]) =>
    flexible !== null || (!atMaturity && !(filters && topUp.checked))
  );
  updateRows(rates, atMaturity);
}
payout.addEventListener('change', () => render());
render();
