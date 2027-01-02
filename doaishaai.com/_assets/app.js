const one = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const menu = one('#menu');
const toggle = one('#toggle');
function showMenu(open) {
  menu.hidden = !open;
  toggle.setAttribute('aria-expanded', String(open));
}
document.addEventListener('click', event => showMenu(toggle.contains(event.target) && menu.hidden));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !menu.hidden) {
    showMenu(false);
    toggle.focus();
  }
});
const query = one('[type=search]');
one('#search').onclick = () => {
  if (query) query.focus();
  else location.href = 'explore.html?buscar';
};
if (query) {
  const params = new URLSearchParams(location.search);
  const topic = one('select');
  const clean = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
  query.value = params.get('q') || '';
  topic.value = params.get('tema') || '';
  if (!topic.value) topic.selectedIndex = 0;
  const items = all('article').map(el => [el, clean(el.dataset.topic+' '+el.querySelector('a').textContent+' '+el.querySelector('template').content.textContent)]);
  function filter() {
    let count = 0;
    for (const [el,text] of items) {
      el.hidden = Boolean((topic.value && topic.value !== el.dataset.topic) || !text.includes(clean(query.value)));
      if (!el.hidden) count++;
    }
    one('[role=status]').textContent = count ? count + (count===1?' guía':' guías') : 'Sin resultados. Prueba otra palabra o elige todos los temas.';
  }
  query.oninput = topic.onchange = filter;
  if (params.get('buscar') !== null) query.focus();
  filter();
}
const dialog = one('dialog');
function readStory() {
  const article = all('article').find(el => '#'+el.id === location.hash);
  if (!article) {
    if (dialog.open) dialog.close();
    return;
  }
  const content = article.querySelector('a').cloneNode(true);
  content.querySelector('h2').id = 'reader';
  one('#reading').replaceChildren(...content.children, article.querySelector('template').content.cloneNode(true));
  dialog.showModal();
  dialog.scrollTop = 0;
}
all('.story').forEach(link => link.onclick = event => {
  if (event.ctrlKey || event.metaKey || event.shiftKey) return;
  event.preventDefault();
  history.pushState(null,'',link.hash);
  readStory();
});
window.addEventListener('popstate',readStory);
one('.close').onclick = () => dialog.close();
dialog.onclick = e => { if (e.target === dialog) dialog.close(); };
dialog.onclose = () => {
  if (location.hash.startsWith('#guia-')) history.replaceState(null,'',location.pathname+location.search);
};
readStory();
if (one('#planes')) {
  const tabs = all('[role=tab]');
  const fields = all('.fields input');
  const plans = [
    [one('#plan h2').textContent,one('#plan p').textContent,18000,8000],
    ['Una cena a cuatro manos','Una persona prepara la masa y otra elige los ingredientes. Hagan dos pizzas para compartir y dejen que cada invitado invente su mitad.',12000,15000],
    ['Un día junto al agua','Busca un sendero cerca del lago y organiza el transporte en grupo. Reparte las provisiones del picnic entre las mochilas.',24000,80000]
  ];
  const money = n => '$'+Math.round(n).toLocaleString('es-CO');
  function calculate() {
    const [n,price,shared] = fields.map(el => el.valueAsNumber);
    const total = n*price+shared;
    one('output').textContent = fields.every(el => el.value && el.validity.valid) && Number.isSafeInteger(total)
      ? 'Total '+money(total)+' · '+money(total/n)+' por persona'
      : 'Revisa las cifras. Usa pesos enteros y entre 1 y 1.000 personas.';
  }
  fields.forEach(el => el.oninput = calculate);
  calculate();
  tabs.forEach((tab,i) => {
    tab.tabIndex = i ? -1 : 0;
    tab.onclick = () => {
      tabs.forEach(t => {
        t.setAttribute('aria-selected', String(t===tab));
        t.tabIndex = t===tab ? 0 : -1;
      });
      const [heading,text,price,shared] = plans[i];
      one('#plan').setAttribute('aria-labelledby',tab.id);
      one('#plan h2').textContent = heading;
      one('#plan p').textContent = text;
      one('#plan img').src = './_assets/plan'+i+'.svg';
      fields[1].value = price;
      fields[2].value = shared;
      calculate();
    };
    tab.onkeydown = event => {
      const next = {ArrowLeft:(i+2)%3,ArrowRight:(i+1)%3,Home:0,End:2}[event.key];
      if (next !== undefined) {
        event.preventDefault();
        tabs[next].focus();
        tabs[next].click();
      }
    };
  });
}
all('details').forEach(item => item.ontoggle = () => {
  if (item.open) all('details').forEach(other => { if (item!==other) other.open=false; });
});
