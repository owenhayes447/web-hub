const menu = document.querySelector('#menu');
function closeMenu() {
  menu.setAttribute('aria-expanded', 'false');
}
menu.onclick = () => menu.setAttribute('aria-expanded', menu.getAttribute('aria-expanded') !== 'true');
document.querySelector('#links').onclick = closeMenu;
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeMenu();
});

// Each route runs from emitter to ring. The final array identifies turned mirrors.
const levels = [
  [[[44,250],[155,250],[155,80],[365,80],[365,200],[545,200]], [4]],
  [[[44,90],[210,90],[210,260],[440,260],[440,80],[545,80]], [2,3]],
  [[[44,255],[125,255],[125,70],[285,70],[285,220],[440,220],[440,115],[545,115]], [3,5]],
  [[[44,180],[115,180],[115,65],[455,65],[455,265],[270,265],[270,155],[545,155]], [2,4,6]],
  [[[44,265],[145,265],[145,80],[455,80],[455,175],[265,175],[265,270],[535,270],[535,70]], [3,4,6,7]],
  [[[44,80],[120,80],[120,265],[460,265],[460,65],[235,65],[235,165],[365,165],[365,100],[545,100]], [2,4,5,7,8]]
];

function createMirrors([route, flips]) {
  return route.slice(1,-1).map(([x,y], i) => ({
    x, y, slope: Math.sign((route[i+2][0]-route[i][0])*(route[i+2][1]-route[i][1])) * (flips.includes(i+1) ? -1 : 1)
  }));
}

function trace(route, mirrors) {
  let [x,y] = route[0], dx = 1, dy = 0;
  const [tx,ty] = route[route.length-1];
  const target = {x:tx,y:ty};
  const points = [[x,y]];
  for (let step=0; step<=mirrors.length*4; step++) {
    let hit, distance = dx ? (dx>0 ? 600-x : x) : (dy>0 ? 340-y : y);
    for (const item of [...mirrors,target]) {
      const along = (item.x-x)*dx + (item.y-y)*dy;
      if ((item.x-x)*dy === (item.y-y)*dx && along>0 && along<distance) {
        hit = item;
        distance = along;
      }
    }
    x += distance*dx;
    y += distance*dy;
    points.push([x,y]);
    if (!hit || hit === target) return {points, solved:hit === target};
    [dx,dy] = [dy*hit.slope,dx*hit.slope];
  }
  return {points,solved:false};
}

const canvas = document.querySelector('canvas');
if (canvas) startStudio();

function startStudio() {
  const ctx = canvas.getContext('2d');
  ctx.scale(2,2);
  const studio = document.querySelector('#studio');
  const win = document.querySelector('#win');
  const next = document.querySelector('#next');
  const buttons = [...document.querySelectorAll('.choice button')];
  const cards = document.querySelectorAll('.card');
  const expand = document.querySelector('#expand');
  let id, route, mirrors, moves, solved, selected, hover;
  const best = [];
  levels.forEach((_,i) => {
    try { best[i] = Number(localStorage.getItem('mynovam.best.'+i)) || 0; } catch {}
  });
  function updateCards() {
    cards.forEach(card => {
      const index = Number(card.dataset.level);
      card.setAttribute('aria-current', index === id ? 'true' : 'false');
      card.querySelector('span').textContent = '0'+(index+1)+' / '+buttons[Math.floor(index/2)].textContent+
        (best[index] ? ' · Best '+best[index] : '');
    });
  }
  function load(index) {
    id = index;
    route = levels[id][0];
    mirrors = createMirrors(levels[id]);
    moves = selected = 0;
    hover = -1;
    solved = false;
    win.hidden = true;
    document.querySelector('#level').textContent = 'Level 0'+(id+1);
    buttons.forEach((button,i) => button.setAttribute('aria-pressed', String(i === Math.floor(id/2))));
    updateCards();
    render();
  }

  function line(points,color,width,blur=0) {
    ctx.beginPath();
    points.forEach(([x,y],i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.shadowColor = color;
    ctx.shadowBlur = blur*2;
    ctx.stroke();
    ctx.shadowBlur = 0;
  }
  function circle(x,y,r,color,width=0) {
    ctx.beginPath();
    ctx.arc(x,y,r,0,Math.PI*2);
    if (width) {
      ctx.lineWidth=width;
      ctx.strokeStyle=color;
      ctx.stroke();
    } else {
      ctx.fillStyle=color;
      ctx.fill();
    }
  }
  function glow(x,y,r,color) {
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);
    g.addColorStop(1,'transparent');
    circle(x,y,r,g);
  }
  function draw() {
    const {points} = trace(route,mirrors);
    const [sx,sy]=route[0], [tx,ty]=route[route.length-1];
    ctx.fillStyle='#101115';
    ctx.fillRect(0,0,600,340);
    glow(300,165,350,'#242630');
    for(let x=15;x<600;x+=30) for(let y=20;y<340;y+=30) circle(x,y,1.3,'#45464e');
    ctx.lineCap='round';
    for(const x of [18,582]) for(const y of [18,322]) {
      line([[x, y+Math.sign(170-y)*10],[x,y],[x+Math.sign(300-x)*10,y]],'#72737a',1.5);
    }
    mirrors.forEach(({x,y},i) => {
      circle(x,y,28,'#0b0c10');
      circle(x,y,27,hover===i?'white':'#51545e',1.4);
      circle(x,y,22,'#202229');
      if (canvas.matches(':focus-visible') && i===selected) circle(x,y,33,'#77caff',2);
    });
    line(points,'#ff111175',9,16);
    line(points,'#ff2525',4.5,8);
    line(points,'#ffdbca',1.6);
    mirrors.forEach(({x,y,slope}) => {
      const ends=[[x-17,y-17*slope],[x+17,y+17*slope]];
      line(ends,'#050508',11);
      line(ends,'#8e98aa',8);
      line(ends.map(([a,b])=>[a,b-1.6]),'#f8fbff',4.5);
      if(points.some(([a,b])=>a===x && b===y)) {
        glow(x,y,22,'#ff3020');
        circle(x,y,3,'#fff');
      }
    });
    glow(sx,sy,45,'#fb201b99');
    circle(sx,sy,17,'#f43a34',2);
    circle(sx,sy,11,'#ff3530');
    circle(sx,sy,6,'#ffe4df');
    glow(tx,ty,49,'#ffb40066');
    circle(tx,ty,24,'#ffbf3588',1.5);
    circle(tx,ty,16,'#ffc038',4);
    circle(tx,ty,6,'#ffd561');
  }
  function render() {
    const {points,solved:done}=trace(route,mirrors);
    document.querySelector('#moves').textContent = moves + (moves===1?' move':' moves');
    const m=mirrors[selected];
    document.querySelector('#state').textContent = 'Coordinates from top left. Source '+route[0]+
      '. Target '+route[route.length-1]+'. Mirror '+(selected+1)+' at '+m.x+', '+m.y+
      (m.slope===1?' descending':' ascending')+'. Beam path '+points.join(' to ');
    draw();
    if (!done || solved) return;
    solved=true;
    best[id]=Math.min(best[id] || Infinity,moves);
    try { localStorage.setItem('mynovam.best.'+id,String(best[id])); } catch {}
    updateCards();
    win.hidden=false;
    win.querySelector('p').textContent = document.querySelector('#moves').textContent+' · Best '+best[id];
    next.textContent = id===levels.length-1 ? 'Back to level 01' : 'Next level';
    next.focus({preventScroll:true});
  }
  function rotate(index) {
    if (solved || index<0) return;
    selected=index;
    mirrors[index].slope*=-1;
    moves++;
    render();
  }
  function locate(event) {
    const rect=canvas.getBoundingClientRect();
    const x=(event.clientX-rect.left)*600/rect.width;
    const y=(event.clientY-rect.top)*340/rect.height;
    return mirrors.findIndex(m=>Math.hypot(m.x-x,m.y-y)<36);
  }
  canvas.onclick=e=>rotate(locate(e));
  canvas.onpointermove=e=>{
    const index=locate(e);
    if(index===hover) return;
    hover=index;
    canvas.style.cursor=index<0?'default':'pointer';
    draw();
  };
  canvas.onpointerleave=()=>{hover=-1;draw();};
  canvas.onkeydown=e=>{
    if (!['ArrowLeft','ArrowUp','ArrowDown','ArrowRight','Enter',' '].includes(e.key)) return;
    e.preventDefault();
    if(e.key==='Enter'||e.key===' ') rotate(selected);
    else {
      selected=(selected+mirrors.length+(['ArrowLeft','ArrowUp'].includes(e.key)?-1:1))%mirrors.length;
      render();
    }
  };
  canvas.onfocus=canvas.onblur=draw;
  buttons.forEach((button,i)=>button.onclick=()=>load(i*2));
  document.querySelector('#reset').onclick=()=>load(id);
  next.onclick=()=>{load((id+1)%levels.length);canvas.focus({preventScroll:true});};
  cards.forEach(card=>card.onclick=()=>{
    load(Number(card.dataset.level));
    studio.scrollIntoView({block:'center'});
    canvas.focus({preventScroll:true});
  });
  function toggleView() {
    const active=studio.classList.toggle('expanded');
    expand.setAttribute('aria-label',active?'Exit full screen':'Expand puzzle');
    document.querySelectorAll('header,footer,.skip,main > section:not(:first-child),.intro,.down,.arena h1').forEach(el=>el.inert=active);
    draw();
  }
  expand.onclick=toggleView;
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape' && studio.classList.contains('expanded')) toggleView();
  });
  load(0);
}
