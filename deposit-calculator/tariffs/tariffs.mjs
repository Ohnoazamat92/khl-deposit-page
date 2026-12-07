import {blur} from './vendor/torph-0.2.0/blur.mjs';
import {TextMorph} from './vendor/torph-0.2.0/index.mjs';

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
      const previousCurrency = currency.value;
      trigger.value = option.value;
      if (option.value === 'CNY') frequency.value = 'monthly';
      if (option.value === 'maturity') currency.value = 'RUB';
      render(previousCurrency !== currency.value, trigger);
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
const timing = {duration: 300, easing: 'cubic-bezier(0.2, 0, 0.4, 0.9)'};
const morphs = new WeakMap();
const textOptions = {
  locale: 'ru-RU',
  duration: timing.duration,
  ease: timing.easing,
  // Для чисел используем тот же Blur, что и для текста, без барабана цифр.
  plugins: [{...blur({amount: '0.12em', rise: '0.3em', stagger: 0}), claim: () => false}],
};

function updateText(cell, text) {
  let morph = morphs.get(cell);
  if (!morph) {
    const element = document.createElement('span');
    cell.append(element);
    morph = new TextMorph({element, ...textOptions});
    morphs.set(cell, morph);
  }
  cell.dataset.value = text;
  morph.update(text);
}

function updateFilteredRows(rates, atMaturity, currencyChanged) {
  const oldCount = body.rows.length;
  const animate = oldCount > 0 && !reducedMotion.matches;
  const before = viewport.getBoundingClientRect();
  const oldBody = body.getBoundingClientRect();
  // Torph сам прерывает замену символов. Останавливаем только движение строк.
  viewport.getAnimations().forEach(animation => animation.cancel());
  body.getAnimations().forEach(animation => animation.cancel());
  viewport.querySelector('.previous-rates')?.remove();

  const delta = rates.length - oldCount;
  const changeFirst = animate && !currencyChanged && delta !== 0;
  if (delta < 0) {
    const outgoing = document.createElement('table');
    outgoing.className = 'rate-table previous-rates';
    outgoing.setAttribute('aria-hidden', 'true');
    const tail = outgoing.createTBody();
    while (body.rows.length > rates.length) {
      const row = body.rows[changeFirst ? 0 : rates.length];
      for (const cell of row.cells) {
        morphs.get(cell).destroy();
        cell.textContent = cell.dataset.value;
      }
      tail.append(row);
    }
    if (animate) {
      const top = changeFirst ? oldBody.top : body.getBoundingClientRect().bottom;
      outgoing.style.top = (top - before.top) + 'px';
      viewport.append(outgoing);
      const exit = outgoing.animate({opacity: [1, 0]}, {...timing, duration: changeFirst ? 75 : 150, fill: 'forwards'});
      exit.onfinish = () => outgoing.remove();
    }
  }
  if (changeFirst && delta > 0) body.insertRow(0);
  for (const [index, [period, fixed, flexible]] of rates.entries()) {
    const row = body.rows[index] || body.insertRow();
    if (!row.cells.length) {
      const term = document.createElement('th');
      term.scope = 'row';
      row.append(term);
      row.insertCell();
      if (animate) {
        const start = changeFirst ? 0.75 : 0;
        row.animate([{opacity: 0}, {opacity: 0, offset: start}, {opacity: 1}], timing);
      }
    }
    const rate = topUp.checked ? flexible : fixed;
    const value = rate + (atMaturity ? demoMaturityBonus : 0);
    updateText(row.cells[0], period + ' мес');
    updateText(row.cells[1], (value < 10 ? '\u2007' : '') + format.format(value) + '%');
  }
  if (!animate) return;
  const height = viewport.getBoundingClientRect().height;
  if (before.height !== height) {
    viewport.animate({height: [before.height + 'px', height + 'px']}, timing);
  }
  if (changeFirst) {
    const shift = oldBody.bottom - body.getBoundingClientRect().bottom;
    body.animate({transform: [`translateY(${shift}px)`, 'translateY(0)']}, timing);
  }
}

function render(currencyChanged = false, selected = null) {
  const yuan = filters && currency.value === 'CNY';
  if (filters) {
    for (const trigger of [frequency, currency]) {
      const label = filterLabels[trigger.value];
      if (trigger === selected || !selected && !trigger.dataset.value) {
        morphs.get(trigger)?.destroy();
        morphs.delete(trigger);
        trigger.replaceChildren();
      }
      if (trigger.dataset.value !== label) updateText(trigger, label);
      trigger.setAttribute('aria-label', label);
      for (const option of trigger.parentElement.querySelectorAll('[role="option"]')) {
        option.setAttribute('aria-selected', String(option.value === trigger.value));
      }
    }
    document.querySelector('#frequency-options small').hidden = !yuan;
    document.querySelector('#currency-options small').hidden = frequency.value !== 'maturity';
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
    document.querySelector('#fixed-term').textContent = fixedHint;
    document.querySelector('#flex-term').textContent = flexHint;
  }
  const rates = (yuan ? yuanRates : monthlyRates).filter(([, , flexible]) =>
    flexible !== null || (!atMaturity && !(filters && topUp.checked))
  );
  if (filters) {
    updateFilteredRows(rates, atMaturity, currencyChanged);
    return;
  }
  const rows = document.createDocumentFragment();
  for (const [period, fixed, flexible] of rates) {
    const row = document.createElement('tr');
    const term = document.createElement('th');
    term.scope = 'row';
    term.textContent = period;
    row.append(term);
    for (const rate of [fixed, flexible]) {
      const cell = row.insertCell();
      if (rate === null) {
        cell.textContent = '—';
        cell.setAttribute('aria-label', 'Пополняемый вклад на 1 месяц недоступен');
      } else {
        const formatted = format.format(rate + (atMaturity ? demoMaturityBonus : 0));
        if (centered) {
          const [whole, fraction] = formatted.split(',');
          const integer = document.createElement('span');
          integer.className = 'rate-integer';
          integer.textContent = whole;
          cell.append(integer, fraction ? ',' + fraction + '%' : '%');
        } else {
          cell.textContent = formatted + '%';
        }
      }
    }
    rows.append(row);
  }
  body.replaceChildren(rows);
}
payout.addEventListener('change', () => render());
render();
