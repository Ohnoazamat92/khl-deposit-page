const filters = document.querySelectorAll('nav button');
const cards = document.querySelectorAll('article');
const notice = document.querySelector('#notice');
let timer;

for (const button of filters) {
  button.addEventListener('click', () => {
    for (const filter of filters) {
      filter.setAttribute('aria-pressed', filter === button);
    }
    const group = button.dataset.group;
    for (const card of cards) {
      card.hidden = group !== 'all' && card.dataset.group !== group;
    }
  });
}

async function copyLink(url) {
  clearTimeout(timer);
  try {
    await navigator.clipboard.writeText(url);
    notice.textContent = 'Ссылка скопирована';
    timer = setTimeout(() => { notice.textContent = ''; }, 2200);
  } catch {
    notice.textContent = '';
    window.prompt('Скопируйте ссылку', url);
  }
}

document.querySelector('#share').addEventListener('click', () => copyLink(new URL('./', location.href).href));
for (const card of cards) {
  card.querySelector('.copy').addEventListener('click', () => copyLink(card.querySelector('a').href));
}
