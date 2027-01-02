const one = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const money = value => '$' + Math.round(value).toLocaleString('en-US');
const menu = one('.menu');
function navigation(open) {
  one('nav').classList.toggle('open', open);
  menu.setAttribute('aria-expanded', open);
  menu.textContent = open ? '×' : '☰';
}
menu.onclick = () => navigation(menu.getAttribute('aria-expanded') !== 'true');
one('nav').onclick = () => navigation(false);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') navigation(false);
});
const dialog = one('dialog');
all('[data-demo]').forEach(button => button.onclick = () => {
  navigation(false);
  dialog.showModal();
});
one('.close').onclick = () => dialog.close();
one('form').onsubmit = event => {
  event.preventDefault();
  const [name, email, office] = all('form input').map(field => field.value.trim());
  const message = 'Please contact me to schedule a Dental Pro Spark demo.\n\n' + [name, office, email].join('\n');
  one('[role=status]').textContent = 'Send the draft to complete your request. If your email app did not open, email hello@dentalprosparkai.com directly.';
  location.href = 'mailto:hello@dentalprosparkai.com?subject=Practice%20demo&body=' + encodeURIComponent(message);
};

function toggle(selector, callback) {
  const buttons = all(selector + ' button');
  buttons.forEach((button, index) => button.onclick = () => {
    buttons.forEach(item => item.setAttribute('aria-pressed', item === button));
    callback(index);
  });
}
if (one('#explorer')) {
  const sources = [
    {visits:[12,15,13,16,19,21], cost:125, revenue:725, ltv:2460},
    {visits:[8,10,7,9,12,10], cost:140, revenue:490, ltv:1980},
    {visits:[8,9,11,8,12,16], cost:80, revenue:580, ltv:2250},
    {visits:[3,6,4,7,5,7], cost:50, revenue:670, ltv:2620}
  ];
  let channel = 0, bars = 0;
  function render() {
    const data = channel ? [sources[channel-1]] : sources;
    const long = one('select').selectedIndex;
    const periods = Array.from({length:6}, (_, i) => {
      let patients=0, spend=0, revenue=0, value=0;
      for (const source of data) {
        const n = source.visits[i] + (long ? source.visits[(i+2)%6] + source.visits[(i+3)%6] : 0);
        patients += n;
        spend += n * (source.cost + (long ? 8 : 0));
        revenue += n * source.revenue;
        value += n * source.ltv;
      }
      return {patients, spend, revenue, value};
    });
    const sum = key => periods.reduce((total,row) => total + row[key],0);
    const metrics = [sum('patients'),(sum('revenue') / sum('spend')).toFixed(1)+'×',money(sum('spend')/sum('patients')),money(sum('value')/sum('patients'))];
    all('.metrics strong').forEach((item,i) => item.textContent = metrics[i]);
    const days = long ? 15 : 5;
    const label = i => (i*days+1)+'–'+(i+1)*days;
    one('tbody').innerHTML = [0,2,4].map(i => {
      const pair = key => periods[i][key]+periods[i+1][key];
      return '<tr><td>Days '+(i*days+1)+'–'+(i+2)*days+'</td><td>'+pair('patients')+'</td><td>'+money(pair('spend'))+'</td><td>'+money(pair('revenue'))+'</td></tr>';
    }).join('');
    const width = Math.max(310,one('#plot').clientWidth);
    const step = (width-48)/6;
    const top = Math.ceil(Math.max(...periods.map(row=>row.revenue))/4000)*4000;
    const points = periods.map((row,i)=>[48+(i+.5)*step,200-180*row.revenue/top]);
    let svg = '<svg role="img" aria-label="Revenue in dollars by day range" viewBox="0 0 '+width+' 230" font-size="12" fill="#50666e">';
    for(let i=0;i<=4;i++) {
      const y=200-i*45;
      svg+='<text x="0" y="'+(y+4)+'">$'+i*top/4000+'k</text><path d="M43 '+y+'H'+width+'" stroke="#d7e5e6"/>';
    }
    if (!bars) svg+='<polyline points="'+points.join(' ')+'" fill="none" stroke="#007680" stroke-width="3"/>';
    points.forEach(([x,y],i)=>{
      svg+='<g fill="#007680"><title>'+money(periods[i].revenue)+'</title>';
      svg+=bars ? '<rect rx="5" x="'+(x-step*.28)+'" y="'+y+'" width="'+step*.56+'" height="'+(200-y)+'"/>' : '<circle cx="'+x+'" cy="'+y+'" r="5"/>';
      svg+='</g><text text-anchor="middle" x="'+x+'" y="222">'+label(i)+'</text>';
    });
    one('#plot').innerHTML = svg+'</svg>';
  }
  toggle('.tabs', i => { channel=i; render(); });
  toggle('.chart', i => { bars=i; render(); });
  one('select').onchange = render;
  window.addEventListener('resize',render);
  render();
  all('[data-jump]').forEach(button => button.onclick = () => {
    one('select').selectedIndex=0;
    all('.tabs button')[button.dataset.jump].click();
    one('#explorer').scrollIntoView();
  });
  const inputs = all('[type=range]');
  function calculate() {
    const [budget,cost] = inputs.map(item=>Number(item.value));
    all('output').forEach((item,i)=>item.value=money(inputs[i].value));
    const visits=Math.floor(budget/cost);
    const revenue=visits*400;
    one('#projection').innerHTML = [['New patients',visits],['Collections',money(revenue)],['Marketing ROI',Math.round((revenue-budget)*100/budget)+'%']].map(([key,value])=>'<div class="row">'+key+'<strong>'+value+'</strong></div>').join('');
  }
  inputs.forEach(item=>item.oninput=calculate);
  calculate();
  toggle('.price', annual => all('[data-price]').forEach(item=>{
    const amount=Number(item.dataset.price);
    item.textContent=money(amount*(annual ? .8 : 1));
    item.nextElementSibling.textContent=annual ? money(amount*12*.8)+' billed annually' : 'Billed monthly';
  }));
  one('.price button').click();
}
