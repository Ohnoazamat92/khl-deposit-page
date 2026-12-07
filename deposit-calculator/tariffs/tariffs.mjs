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
let preferred = frequency.value;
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
  controls.addEventListener('change', event => {
    if (event.target === frequency) preferred = frequency.value;
    render(event.target === currency);
  });
}

const viewport = document.querySelector('.table-viewport');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const timing = {duration: 300, easing: 'cubic-bezier(0.2, 0, 0.4, 0.9)'};
const fast = {...timing, duration: 150};

function updateRows(rows, currencyChanged) {
  if (!filters || !body.rows.length) {
    body.replaceChildren(rows);
    return;
  }
  const oldViewport = viewport.getBoundingClientRect();
  const oldBody = body.getBoundingClientRect();
  viewport.getAnimations({subtree: true}).forEach(animation => animation.cancel());
  viewport.querySelectorAll('.previous-rates, .previous-value').forEach(node => node.remove());
  if (reducedMotion.matches) {
    body.replaceChildren(rows);
    return;
  }

  const previous = new Map(Array.from(body.rows, row => [row.cells[0].textContent, row]));
  body.replaceChildren(rows);
  const newHeight = viewport.getBoundingClientRect().height;
  const shift = oldBody.bottom - body.getBoundingClientRect().bottom;
  if (oldViewport.height !== newHeight) {
    viewport.animate({height: [oldViewport.height + 'px', newHeight + 'px']}, timing);
  }

  if (currencyChanged || previous.size > body.rows.length) {
    // Старые строки видны только на время перехода и недоступны скринридеру.
    const overlay = document.createElement('table');
    overlay.className = 'rate-table previous-rates';
    overlay.setAttribute('aria-hidden', 'true');
    const overlayTop = currencyChanged ? body.getBoundingClientRect().top : oldBody.top;
    overlay.style.top = (overlayTop - oldViewport.top) + 'px';
    const outgoing = overlay.createTBody();
    if (currencyChanged) outgoing.append(...previous.values());
    else outgoing.append(previous.values().next().value);
    viewport.append(overlay);
    if (!currencyChanged) {
      overlay.animate({transform: ['translateY(0)', `translateY(${-shift}px)`]}, timing);
    }
    const exit = currencyChanged
      ? overlay.animate({opacity: [1, 0]}, timing)
      : overlay.animate([{opacity: 1}, {opacity: 0, offset: 0.25}, {opacity: 0}], timing);
    exit.onfinish = () => overlay.remove();
  }
  if (currencyChanged) {
    body.animate({opacity: [0, 1]}, timing);
    return;
  }
  if (shift) {
    body.animate({transform: [`translateY(${shift}px)`, 'translateY(0)']}, timing);
  }
  for (const row of body.rows) {
    const oldRow = previous.get(row.cells[0].textContent);
    if (!oldRow) {
      // Показываем первый месяц, когда под заголовком уже хватает места для цифр.
      row.animate([{opacity: 0}, {opacity: 0, offset: 0.75}, {opacity: 1}], timing);
      continue;
    }
    const cell = row.cells[1];
    const oldCell = oldRow.cells[1];
    if (cell.textContent === oldCell.textContent) continue;
    const oldValue = document.createElement('span');
    oldValue.setAttribute('aria-hidden', 'true');
    oldValue.className = 'previous-value';
    oldValue.append(...oldCell.childNodes);
    const value = document.createElement('span');
    value.append(...cell.childNodes);
    cell.append(oldValue, value);
    oldValue.animate({opacity: [1, 0, 0]}, {...fast, fill: 'forwards'}).onfinish = () => oldValue.remove();
    value.animate({opacity: [0, 0, 1]}, fast);
  }
}

function render(currencyChanged = false) {
  const yuan = filters && currency.value === 'CNY';
  if (filters) {
    frequency.value = yuan ? 'monthly' : preferred;
    frequency.disabled = yuan;
    document.querySelector('caption').textContent = 'Срок вклада и годовые ставки ' + (yuan ? 'в юанях' : 'в рублях');
  }
  const atMaturity = (filters ? frequency.value : payout.querySelector(':checked').value) === 'maturity';
  const days = atMaturity ? 7 : 30;
  const fixedHint = 'Можно пополнять только в первые ' + days + ' дней после открытия';
  const flexHint = 'Можно пополнять весь срок, кроме последних ' + days + ' дней до закрытия';
  if (filters) {
    document.querySelector('#topup-hint').textContent = topUp.checked ? flexHint : fixedHint;
  } else {
    document.querySelector('#fixed-term').textContent = fixedHint;
    document.querySelector('#flex-term').textContent = flexHint;
  }
  const rows = document.createDocumentFragment();
  for (const [period, fixed, flexible] of (yuan ? yuanRates : monthlyRates)) {
    const oneMonth = flexible === null;
    if (oneMonth && (atMaturity || (filters && topUp.checked))) continue;
    const row = document.createElement('tr');
    const term = document.createElement('th');
    term.scope = 'row';
    term.textContent = filters ? period + ' мес' : period;
    row.append(term);
    const values = filters ? [topUp.checked ? flexible : fixed] : [fixed, flexible];
    for (const rate of values) {
      const cell = row.insertCell();
      if (rate === null) {
        cell.textContent = '—';
        cell.setAttribute('aria-label', 'Пополняемый вклад на 1 месяц недоступен');
      } else {
        const formatted = format.format(rate + (atMaturity ? demoMaturityBonus : 0));
        if (centered || filters) {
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
  updateRows(rows, currencyChanged);
}
payout.addEventListener('change', () => render());
render();
