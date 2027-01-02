const stories = [
  [
    "riviera",
    "Travel",
    "A slow weekend on the Italian Riviera",
    "From the painted houses of Camogli to a quiet swim in the Ligurian Sea, a two-day escape best taken at walking pace."
  ],
  [
    "tomato",
    "Food",
    "The secret to a better tomato salad",
    "A shallow dish, a pinch of salt and ten minutes make the dressing for you."
  ],
  [
    "home",
    "Home",
    "Make a reading nook in a small space",
    "A corner of the room can change jobs with a shift in the light."
  ],
  [
    "alps",
    "Wellness",
    "Why we walk without headphones",
    "A short listening walk gives familiar streets a different shape."
  ],
  [
    "books",
    "Culture",
    "Three short books for a long train ride",
    "Pack a small library for the stretches between stations."
  ],
  [
    "city",
    "Travel",
    "Venice before the shutters open",
    "A morning on foot through Cannaregio, with time to watch the deliveries."
  ],
  [
    "lemons",
    "Food",
    "One lemon, three ways to use it",
    "Take a single lemon from breakfast toast to a late supper."
  ],
  [
    "garden",
    "Home",
    "A little Italian garden on a balcony",
    "Give pots of herbs the sunniest seat in the house."
  ],
  [
    "coffee",
    "Wellness",
    "The case for a longer coffee break",
    "Make the first cup a small interval between waking and working."
  ],
  [
    "sea",
    "Culture",
    "How to sketch a sunset in five minutes",
    "Four colors and a small page are enough to catch the last light."
  ]
];
const $ = s => document.querySelector(s);
const all = s => [...document.querySelectorAll(s)];
const matches = (story,q) => story.join(' ').toLowerCase().includes(q.trim().toLowerCase());
const dialog = $('#searchBox');
function search(){
  const results = stories.filter(s=>matches(s,$('dialog input').value));
  $('#matches').innerHTML = results.map(([id,topic,title])=>
    `<a href="explore.html#${id}"><small>${topic}</small>${title}</a>`).join('') || '<p>No matches. Try “coast” or “garden”.</p>';
}
$('#find').onclick=()=>{search();dialog.showModal();$('dialog input').focus()};
$('dialog input').oninput=search;
$('.close').onclick=()=>dialog.close();
$('#matches').onclick=()=>dialog.close();
$('#toggle').onclick=event=>{
  event.currentTarget.setAttribute('aria-expanded',$('#menu').classList.toggle('open'));
};
if($('.hero')){
  const picks=[[0,['Fresh focaccia by the harbor','A swim off Camogli beach','Aperitivo on the promenade']],
    [5,['Breakfast at the counter','Walk the canals of Cannaregio','Watch the light on the lagoon']],
    [8,['Set out a cup and saucer','Take your break outside','Lay out tomorrow’s coffee things']]];
  let index=0;
  all('.poster button').forEach(button=>button.onclick=()=>{
    index=(index+Number(button.dataset.step)+picks.length)%picks.length;
    const [n,notes]=picks[index];
    const [id,,title,desc]=stories[n];
    $('.poster img').src='./_assets/'+id+'.svg';
    $('#copy h1 a').textContent=title;
    $('#copy p').textContent=desc;
    all('.route li').forEach((li,i)=>li.lastChild.textContent=notes[i]);
    all('.hero a').forEach(a=>a.href='explore.html#'+id);
    $('.count').textContent=(index+1)+' / '+picks.length;
  });
  const deck=$('.deck');
  all('.latest button').forEach(button=>button.onclick=()=>{
    const dir=Number(button.dataset.step);
    const end=deck.scrollWidth-deck.clientWidth;
    const x=deck.scrollLeft;
    deck.scrollLeft=dir>0 && x>=end-2?0:dir<0 && x<2?end:x+dir*(deck.children[1].offsetLeft-deck.children[0].offsetLeft);
  });
  const plans=[[9,'Seaside escape',120,45],[5,'City break',145,58],[3,'Alpine retreat',100,39]];
  const tabs=all('[role=tab]');
  const fields=all('.fields input');
  let active=0;
  function estimate(){
    const [,,room,daily]=plans[active];
    const [people,nights]=fields.map(f=>f.valueAsNumber);
    $('output').textContent=fields.every(f=>f.validity.valid)?
      'Estimated total · €'+(room*nights+people*(nights+1)*daily).toLocaleString('en-US'):
      'Enter 1–6 travelers and 1–14 nights.';
  }
  function select(i){
    active=i;
    const [n,name,room,daily]=plans[i];
    tabs.forEach((t,j)=>{t.tabIndex=i===j?0:-1;t.setAttribute('aria-selected',i===j)});
    $('#plan').setAttribute('aria-labelledby',tabs[i].id);
    $('#plan img').src='./_assets/'+stories[n][0]+'.svg';
    $('#plan h3').textContent=name;
    $('#rates').textContent=`€${room} per room per night + €${daily} per person per day`;
    estimate();
  }
  tabs.forEach((tab,i)=>{
    tab.onclick=()=>select(i);
    tab.onkeydown=e=>{
      if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
      select((i+(e.key==='ArrowRight'?1:2))%3);
      tabs[active].focus();
    };
  });
  select(0);
  fields.forEach(f=>f.oninput=estimate);
  all('details').forEach(item=>item.ontoggle=()=>{
    if(item.open)all('details').forEach(other=>{if(item!==other)other.open=false});
  });
}
if($('.library')){
  const params=new URLSearchParams(location.search);
  const filters=all('.filters button');
  const input=$('.library input');
  const articles=all('article');
  let topic=params.has('saved')?'Saved':params.get('topic');
  if(!filters.some(b=>b.textContent===topic))topic='All';
  let saved=new Set();
  try{saved=new Set(JSON.parse(localStorage.getItem('goqorar-stories')||'[]'))}catch{}
  function filter(){
    let count=0;
    filters.forEach(b=>b.setAttribute('aria-pressed',topic===b.textContent));
    articles.forEach((article,i)=>{
      const marked=saved.has(article.id);
      article.hidden=!(topic==='All'||topic===article.dataset.topic||(topic==='Saved'&&marked))||!matches(stories[i],input.value);
      if(!article.hidden)count++;
      const button=article.querySelector('button');
      button.textContent=marked?'Remove from saved':'Save story';
      button.setAttribute('aria-pressed',marked);
    });
    $('#status').textContent=count?count+(count===1?' story':' stories'):topic==='Saved'&&!saved.size?'No saved stories yet. Choose All to find a story to save.':'No matches. Try another topic or keyword.';
  }
  articles.forEach(article=>article.querySelector('button').onclick=()=>{
    if(saved.has(article.id))saved.delete(article.id);else saved.add(article.id);
    filter();
    try{localStorage.setItem('goqorar-stories',JSON.stringify([...saved]))}
    catch{$('#status').textContent='Changes will last only on this page.'}
  });
  filters.forEach(b=>b.onclick=()=>{
    topic=b.textContent;
    history.replaceState(null,'',location.pathname+(topic==='Saved'?'?saved':topic==='All'?'':'?topic='+topic));
    filter();
  });
  input.oninput=filter;
  function reveal(){
    const target=articles.find(a=>'#'+a.id===location.hash);
    if(target){
      topic='All';input.value='';filter();target.scrollIntoView();
    }else filter();
  }
  window.addEventListener('hashchange',reveal);
  reveal();
}
