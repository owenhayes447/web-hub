'use strict';
const $ = s => document.querySelector(s);
const read = k => { try { return localStorage.getItem('betry.' + k); } catch { return null; } };
function save(k,v) { try { localStorage.setItem('betry.' + k,v); } catch {} }
function theme(on) {
  document.body.classList.toggle('dark',on);
  $('#theme').setAttribute('aria-pressed',on);
}
theme(read('theme')==='dark');
$('#theme').onclick = () => {
  const dark = !document.body.classList.contains('dark');
  theme(dark);
  save('theme',dark?'dark':'light');
  let notice=$('#theme-notice');
  if(!notice){
    notice=document.createElement('div');
    notice.id='theme-notice';
    notice.setAttribute('role','status');
    $('header').append(notice);
  }
  notice.textContent=dark?'Включена тёмная тема':'Включена светлая тема';
  clearTimeout(theme.timer);
  theme.timer=setTimeout(()=>notice.remove(),2400);
};
function menu(open) {
  $('nav').classList.toggle('open',open);
  $('#menu').setAttribute('aria-expanded',open);
}
menu(false);
$('#menu').onclick = () => menu(!$('nav').classList.contains('open'));
$('nav').onclick = () => menu(false);
document.addEventListener('keydown',e => {
  if(e.key==='Escape'){ menu(false); $('.machine')?.classList.remove('expand'); }
});

// Each pair of turns shares a column. Rows are numbered from the top.
const maps = [
  ['Первая орбита',4,[[3,1],[7,3]]],
  ['Ледяной спутник',1,[[2,4],[6,2],[9,4]]],
  ['Туманность',3,[[1,1],[4,4],[8,2]]],
  ['Солнечный ветер',4,[[2,2],[5,0],[8,4],[10,2]]],
  ['Пояс астероидов',2,[[1,4],[3,1],[6,3],[9,1]]],
  ['Дальний космос',1,[[1,3],[3,0],[5,4],[7,2],[10,4]]]
];
function puzzle(level,difficulty) {
  const [,start,turns]=maps[level], mirrors=[], path=new Set(), blocks=[];
  let x=0,y=start;
  for(const [col,row] of turns){
    while(x<col) path.add(y*12+x++);
    const slash=row<y;
    mirrors.push({x,y,slash,goal:slash});
    while(y!==row){ path.add(y*12+x); y+=slash?-1:1; }
    mirrors.push({x,y,slash,goal:slash});
  }
  while(x<12) path.add(y*12+x++);
  mirrors.forEach((m,i)=>{
    if(difficulty===2 || i===mirrors.length-1 || (difficulty===1 && i%2===0) || (difficulty===0 && i>=3 && i%3===0)) m.slash=!m.slash;
  });
  const free = (x,y)=>!path.has(y*12+x);
  for(const [a,b] of [[1,2],[9,4],[5,5],[6,0],[2,5],[10,1]].slice(0,2+difficulty*2)){
    if(free(a,b)) mirrors.push({x:a,y:b,slash:a%2===1});
  }
  for(const [a,b] of [[5,3],[2,0],[10,2],[6,5],[4,2],[8,0],[2,3],[8,5],[6,2]]){
    if(free(a,b)&&!mirrors.some(m=>m.x===a&&m.y===b)&&blocks.length<4+difficulty) blocks.push({x:a,y:b});
  }
  return {mirrors,blocks,start,end:y};
}
function trace(board){
  let x=0,y=board.start,dx=1,dy=0;
  const points=[[x,y]];
  for(let n=0;n<288;n++){
    x+=dx;y+=dy;
    if(x===11 && y===board.end){points.push([x,y]);return {points,won:true};}
    if(x<0||y<0||x>=12||y>=6||board.blocks.some(b=>b.x===x&&b.y===y)){
      points.push([x-dx*.35,y-dy*.35]);break;
    }
    const m=board.mirrors.find(m=>m.x===x&&m.y===y);
    if(m){
      points.push([x,y]);
      [dx,dy]=m.slash?[-dy,-dx]:[dy,dx];
    }
  }
  return {points,won:false};
}
if($('canvas')) run();
function run(){
  const canvas=$('canvas'), c=canvas.getContext('2d'), machine=$('.machine');
  const pad=n=>String(n).padStart(2,'0');
  let level=0,difficulty=0,mode=0,offset=0,board,history,selected,hinted,started,finished,seconds;
  const rotate=document.createElement('button');
  rotate.id='rotate';
  rotate.textContent='Повернуть';
  rotate.title='Повернуть выделенное зеркало';
  $('#sound').before(rotate);
  rotate.onclick=()=>turn(selected);
  let sound=read('sound')!=='off',audio;
  $('#sound').setAttribute('aria-pressed',sound);
  function tone(hz){
    if(!sound||!window.AudioContext)return;
    audio ||= new AudioContext();
    const osc=audio.createOscillator(),gain=audio.createGain();
    osc.frequency.value=hz;
    gain.gain.value=.065;
    gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.17);
    osc.connect(gain).connect(audio.destination);osc.start();osc.stop(audio.currentTime+.18);
  }
  $('#sound').onclick=()=>{
    sound=!sound;save('sound',sound?'on':'off');$('#sound').setAttribute('aria-pressed',sound);
    $('#tip').textContent=sound?'Звук включён':'Звук выключен';
    tone(580);
  };
  $('#full').onclick=async()=>{
    if(document.fullscreenElement){await document.exitFullscreen();return;}
    if(machine.classList.contains('expand')){machine.classList.remove('expand');return;}
    try {await machine.requestFullscreen();}catch {machine.classList.add('expand');}
  };
  function rect(x,y,w,h,r,fill,stroke,width=2){
    c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill();
    if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke();}
  }
  function disk(r,fill,stroke,width=2){
    c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fillStyle=fill;c.fill();
    if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke();}
  }
  function cell(x,y,paint){
    c.save();c.translate(x*80+40,y*80+40);paint();c.restore();
  }
  function draw(){
    c.setTransform(2,0,0,2,0,0);
    c.clearRect(0,0,960,480);
    for(let x=0;x<12;x++)for(let y=0;y<6;y++){
      rect(x*80,y*80,80,80,0,'#070d2026','#e4ecff18',1);
      rect(x*80-1.6,y*80-1.6,3.2,3.2,1,'#e3efff66');
    }
    for(const b of board.blocks)cell(b.x,b.y,()=>{
      rect(-26,-23,52,55,7,'#0c1021');
      rect(-26,-26,52,52,7,'#343c55','#737d99');
      rect(-20,-20,40,40,5,'#272d43','#141a2e');
      for(let j=-1;j<=1;j++){c.save();c.rotate(.785);rect(-2,j*9-2,4,5,1,'#77819b');c.restore();}
    });
    const {points,won}=trace(board);
    c.save();c.lineJoin='round';c.lineCap='round';c.beginPath();
    for(const [x,y] of points)c.lineTo(x*80+40,y*80+40);
    c.shadowColor='#ff2116';
    for(const [w,color,blur] of [[15,'#ff292960',23],[8,'#ff3226',12],[3,'#fff6dd',6]]){
      c.shadowBlur=blur*2;c.strokeStyle=color;c.lineWidth=w;c.stroke();
    }
    c.restore();
    board.mirrors.forEach((m,i)=>cell(m.x,m.y,()=>{
      if(i===selected)rect(-36,-36,72,72,10,'#ffe36422',i===hinted?'#ffe253':'white',3);
      c.rotate(m.slash?-.785:.785);
      c.shadowColor='#35e3ff';c.shadowBlur=22;
      rect(-34,-9,68,18,5,'#0b4874','#69eaff');
      c.shadowBlur=0;
      rect(-32,-7,64,10,3,'#63dcff');
      rect(-30,-6,60,4,2,'#efffff');
      for(const x of [-36,28])rect(x,-11,8,22,3,'#99b3ce','#182d51');
    }));
    cell(0,board.start,()=>{
      rect(-28,-26,44,52,9,'#522737','#ff8374',3);
      rect(-21,-19,30,38,5,'#ed4d41');
      rect(9,-14,19,28,4,'#792434','#ff8170');
      c.shadowBlur=28;c.shadowColor='red';rect(23,-11,6,22,2,'#fff');
      c.fillStyle='white';c.beginPath();c.moveTo(-12,-10);c.lineTo(1,0);c.lineTo(-12,10);c.fill();
    });
    cell(11,board.end,()=>{
      c.shadowColor='#22ffae';c.shadowBlur=30;
      disk(29,'#093d42','#67ffbc',4);disk(19,'#105750','#42efa3',3);disk(9,won?'white':'#74ffc4');
    });
    $('#moves').textContent=history.length;
    rotate.disabled=finished;
    $('#undo').disabled=!history.length||finished;
    return won;
  }
  const key=i=>'best.'+[i,difficulty,mode].join('.');
  function gallery(){
    $('.cards').replaceChildren();
    for(let j=0;j<maps.length;j++){
      const i=(j+offset)%maps.length,btn=document.createElement('button'),best=read(key(i));
      btn.className='card';btn.setAttribute('aria-current',i===level);
      btn.innerHTML='<img alt="" src="./_assets/orbit'+i+'.svg"><small>Уровень '+pad(i+1)+'</small><b>'+maps[i][0]+'</b><span></span>';
      btn.querySelector('span').textContent=best?'Рекорд по ходам · '+best:i===level?'Текущий уровень':'Играть →';
      btn.onclick=()=>{level=i;reset();machine.scrollIntoView({block:'center'});canvas.focus({preventScroll:true});};
      $('.cards').append(btn);
    }
  }
  if($('#left'))for(const [id,d] of [['left',-1],['right',1]])$('#'+id).onclick=()=>{offset=(offset+d+6)%6;gallery();};
  function finish(win){
    finished=true;
    if(win&&history.length<Number(read(key(level))||Infinity))save(key(level),history.length);
    $('.result strong').textContent=win?'Уровень пройден!':'Время вышло';
    $('.result p').textContent=maps[level][0]+' · Ходы: '+history.length;
    $('#next').textContent=win?(level===5?'На первую орбиту':'Следующий уровень'):'Ещё раз';
    $('#next').onclick=()=>{if(win)level=(level+1)%6;reset();canvas.focus({preventScroll:true});};
    $('.result').hidden=false;$('#next').focus({preventScroll:true});
    rotate.disabled=$('#undo').disabled=$('#hint').disabled=true;gallery();tone(win?880:160);
  }
  function clock(){
    if(finished)return;
    const elapsed=started===null?0:Math.floor((performance.now()-started)/1000);
    seconds=mode?Math.max(0,60-15*difficulty-elapsed):elapsed;
    $('#time').textContent=pad(Math.floor(seconds/60))+':'+pad(seconds%60);
    if(mode&&!seconds)finish(false);
  }
  function reset(){
    board=puzzle(level,difficulty);history=[];selected=0;hinted=-1;started=null;finished=false;
    $('.stage').style.backgroundImage='url("./_assets/orbit'+level+'.svg")';
    $('#name').textContent=maps[level][0];
    $('#number').textContent='Уровень '+pad(level+1)+' / 06';
    $('.track').innerHTML=maps.map((_,i)=>'<i class="'+(i<=level?'lit':'')+'"></i>').join('');
    $('.result').hidden=true;$('#hint').disabled=false;
    $('#tip').textContent=mode?'Первый поворот запустит таймер':'Нажмите на зеркало, чтобы повернуть его';
    if($('#left'))offset=level;
    gallery();clock();draw();
  }
  for(const id of ['difficulty','mode']){
    const buttons=[...$('#'+id).children];
    buttons.forEach((b,i)=>{
      b.setAttribute('aria-pressed',i===0);
      b.onclick=()=>{
        const description=id==='mode'?(i?'На время · '+(60-15*difficulty)+' сек.':'Классика · без ограничения времени'):['Легко · часть зеркал уже на месте','Средне · больше неверных поворотов','Сложно · все зеркала пути развёрнуты'][i];
        if(b.getAttribute('aria-pressed')==='true'){
          $('#tip').textContent=description;
          return;
        }
        if(id==='mode')mode=i;else difficulty=i;
        buttons.forEach(a=>a.setAttribute('aria-pressed',a===b));reset();
        $('#tip').textContent=description;
      };
    });
  }
  function turn(i){
    clock();if(finished||i<0)return;
    started??=performance.now();selected=i;history.push(i);
    const m=board.mirrors[i];m.slash=!m.slash;hinted=-1;
    $('#tip').textContent='Направьте луч в зелёное кольцо';
    if(draw())finish(true);else tone(460);
  }
  function hit(e){
    const r=canvas.getBoundingClientRect();
    return board.mirrors.findIndex(m=>m.x===Math.floor((e.clientX-r.left)*12/r.width)&&m.y===Math.floor((e.clientY-r.top)*6/r.height));
  }
  canvas.onpointermove=e=>canvas.style.cursor=hit(e)<0?'default':'pointer';
  canvas.onclick=e=>turn(hit(e));
  canvas.onkeydown=e=>{
    if(finished)return;
    if(['Enter',' '].includes(e.key)){e.preventDefault();turn(Math.max(0,selected));return;}
    if(!e.key.startsWith('Arrow'))return;
    e.preventDefault();
    const count=board.mirrors.length;
    selected=selected<0?0:(selected+count+(['ArrowRight','ArrowDown'].includes(e.key)?1:-1))%count;
    draw();
  };
  $('#hint').onclick=()=>{
    selected=hinted=board.mirrors.findIndex(m=>m.goal!==undefined&&m.slash!==m.goal);
    $('#tip').textContent='Поверните зеркало в жёлтой рамке';draw();
  };
  $('#undo').onclick=()=>{
    if(!history.length||finished)return;
    selected=history.pop();
    const m=board.mirrors[selected];m.slash=!m.slash;hinted=-1;
    $('#tip').textContent='Последний поворот отменён';draw();
  };
  $('#reset').onclick=()=>{reset();$('#tip').textContent='Уровень начат заново';};
  reset();setInterval(clock,200);
}
