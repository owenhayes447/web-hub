'use strict';
const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
function sticky(){ $('header').classList.toggle('scrolled',scrollY>15); }
addEventListener('scroll',sticky,{passive:true});
sticky();
all('[data-open]').forEach(button=>button.onclick=()=>$('#'+button.dataset.open).showModal());
all('.close').forEach(button=>button.onclick=()=>button.closest('dialog').close());
$('#contrast').onchange=e=>document.body.classList.toggle('dark',e.target.checked);
if($('.hero')) setup();

function random(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}
function landscape(canvas,index,points,mini=false){
  const w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(devicePixelRatio||1,2);
  if(!w||!h)return;
  canvas.width=w*d; canvas.height=h*d;
  const c=canvas.getContext('2d'),rand=random(201+index);
  c.scale(d,d);
  if(mini){ c.translate(0,-h*.46); c.scale(1,1.58); }
  const sea=c.createLinearGradient(0,0,0,h*.48);
  sea.addColorStop(0,'#e9ede5');sea.addColorStop(.33,'#dfe7e2');
  sea.addColorStop(1,['#bad0d2','#b1ced7','#c1d9cf'][index]);
  c.fillStyle=sea;c.fillRect(0,0,w,h);
  c.strokeStyle='#799fa340';c.lineWidth=1.3;
  for(let i=0;i<w/14;i++){
    const x=rand()*w,y=(.36+rand()*.31)*h;
    c.beginPath();c.moveTo(x,y);c.bezierCurveTo(x+10,y-5,x+14,y+5,x+26,y);c.stroke();
  }
  const stops=points.map(([x,y])=>[w*x/100,h*y/100]);
  const coast=new Path2D();
  coast.moveTo(-15,h*.76);
  const shore=[[-15,h*.76],...stops,[w+20,h*.54]];
  for(let i=1;i<shore.length;i++){
    const [x,y]=shore[i-1],[u,v]=shore[i],n=mini?8:16;
    for(let j=1;j<=n;j++){
      const t=j/n,bend=Math.sin(t*Math.PI);
      coast.lineTo(x+(u-x)*t+(rand()-.5)*bend*w*.043,y+(v-y)*t+h*(bend*(.034+rand()*.095)-.012));
    }
  }
  coast.lineTo(w+20,h+30);coast.lineTo(-15,h+30);coast.closePath();
  c.save();c.shadowBlur=mini?12:38;c.shadowColor='#ffffe7';c.lineWidth=10;c.strokeStyle='#eff3e6';c.stroke(coast);c.stroke(coast);c.restore();
  c.save();c.clip(coast);
  const fields=[['#b9cc91','#a8be80','#c9d69f','#afc68a','#d7d29e','#9fb77a'],['#93b897','#a9c5a1','#bad3ae','#91af89','#c8cf9f'],['#d8be85','#d9cd96','#c1c283','#b9be85','#a5b784']][index];
  let prev=[],step=mini?18:Math.min(49,w*.066);
  for(let y=h*.28;y<h+100;y+=step*(.28+y/h*.69)){
    const row=[];
    for(let j=-5;j<w/step+6;j++){
      const x=j*step;
      row.push([x+(rand()-.5)*step*.53+Math.sin(y/93+x/140)*step*1.6,y+(rand()-.5)*step*.39+Math.sin(x/90+y/66)*step*.55]);
      const k=row.length-1;
      if(k&&prev.length){
        c.beginPath();
        for(const p of [prev[k-1],prev[k],row[k],row[k-1]])c.lineTo(...p);
        c.closePath();c.fillStyle=fields[Math.floor(rand()*fields.length)];c.fill();
        c.strokeStyle='#677d4899';c.lineWidth=mini?.7:1.55;c.stroke();
      }
    }
    prev=row;
  }
  c.lineCap='round';c.lineJoin='round';
  const river=new Path2D();
  river.moveTo(w*.68,h*.49);river.bezierCurveTo(w*.68,h*.75,w*.9,h*.68,w*.93,h);
  c.strokeStyle='#87b5b8';c.lineWidth=mini?3:6;c.stroke(river);
  const road=new Path2D();
  road.moveTo(-10,h*.94);
  for(const [x,y] of stops){
    road.bezierCurveTo(x-w*.16,h*1.06,x+w*.12,y+h*.13,x,y);
    road.bezierCurveTo(x-w*.08,y+h*.13,x+w*.09,y+h*.19,x+w*.09,h*.89);
  }
  road.quadraticCurveTo(w*.96,h*.97,w+10,h*.73);
  c.strokeStyle='#939965';c.lineWidth=mini?5:16;c.stroke(road);
  c.strokeStyle='#f0e5c4';c.lineWidth=mini?3:10;c.stroke(road);
  c.restore();c.lineWidth=mini?1:3;c.strokeStyle='#79885fbd';c.stroke(coast);
  if(mini)for(const [x,y] of stops){
    c.beginPath();c.arc(x,y,5,0,Math.PI*2);c.fillStyle='#ffbc16';c.fill();c.strokeStyle='#17231d';c.stroke();
  }
}
function setup(){
  const routes=[
    ['The Causeway Coast','Portrush','Dunluce','Bushmills','Ballintoy'],
    ['The Western Isles','Skye','Harris','Lewis','Barra'],
    ['The Amber Shore','West Pier','Sandbank','East Bay','Beacon']
  ];
  const pins=routes[0].slice(1).map((_,i)=>{
    const b=document.createElement('button');
    b.className='pin';b.innerHTML='<span></span><i></i>';b.onclick=()=>choose(i);
    $('.markers').append(b);return b;
  });
  const cards=routes.map(([name],i)=>{
    const b=document.createElement('button');
    b.innerHTML='<canvas aria-hidden="true"></canvas><em>Route 0'+(i+1)+'</em><strong>'+name+'</strong>';
    b.onclick=()=>{route=i;reset();$('.hero').scrollIntoView();$('#start').focus({preventScroll:true});};
    $('.cards').append(b);return b;
  });
  const start=$('#start'),initial=start.textContent,status=$('#status'),canvas=$('.hero canvas');
  const date=new Date(),day=date.getFullYear()*10000+date.getMonth()*100+date.getDate();
  let route=0,level=1,round,score,phase,chain,pos,timer,active;
  let background,previous;
  function paint(){
    const small=canvas.clientWidth<=760;
    const points=small?[[17,55],[42,41],[58,59],[82,45]]:[[19,60],[41,49],[60,61],[80,51]];
    points.forEach(([x,y],i)=>{
      pins[i].style.left=x+'%';pins[i].style.top=y+'%';
    });
    const key=[route,canvas.clientWidth,canvas.clientHeight,devicePixelRatio].join('-');
    if(previous!==key){
      previous=key;
      landscape(canvas,route,points);
      background=document.createElement('canvas');
      background.width=canvas.width; background.height=canvas.height;
      background.getContext('2d').drawImage(canvas,0,0);
    }else{
      canvas.getContext('2d').drawImage(background,0,0,canvas.clientWidth,canvas.clientHeight);
    }
    if(active>=0){
      const ctx=canvas.getContext('2d'),[x,y]=points[active];
      ctx.beginPath();ctx.arc(canvas.clientWidth*x/100,canvas.clientHeight*y/100,20,0,Math.PI*2);
      ctx.strokeStyle='#fffcde';ctx.lineWidth=3;ctx.stroke();
    }

  }
  function gallery(){
    cards.forEach((card,i)=>landscape(card.firstChild,i,[[19,60],[41,49],[60,61],[80,51]],true));
  }
  function light(i){
    active=i;
    pins.forEach((b,j)=>b.classList.toggle('lit',i===j));
    paint();
  }
  function counter(){ $('#counter').textContent='Round '+round+'/5 · '+score+' pts'; }
  function reset(){
    clearTimeout(timer);round=1;score=0;phase='ready';pos=0;
    const rand=random(day+route*21937+level*8123);
    chain=Array.from({length:8},()=>Math.floor(rand()*4));
    start.hidden=false;start.textContent=initial;status.textContent='';$('#reset').hidden=true;
    $('#route').textContent=(route?'Route':'Today')+' · '+routes[route][0];
    pins.forEach((b,i)=>b.firstChild.textContent=(i+1)+' · '+routes[route][i+1]);
    cards.forEach((b,i)=>b.setAttribute('aria-pressed',i===route));
    all('[data-level]').forEach((b,i)=>b.setAttribute('aria-pressed',i===level));
    counter();light(1);
  }
  function show(){
    phase='watch';pos=0;start.hidden=true;$('#reset').hidden=false;counter();light(-1);
    const pace=[950,720,480][level]+($('#slow').checked?550:0);
    status.textContent='Watch the lights · '+(round+level+1)+' stops';
    let index=0;
    function flash(){
      if($('dialog[open]')||document.hidden){timer=setTimeout(flash,250);return;}
      if(index===round+level+1){
        phase='repeat';status.textContent='Your turn · Tap the signs or press 1–4';return;
      }
      const n=chain[index++];
      light(n);status.textContent='Watch · '+(n+1)+' · '+routes[route][n+1];
      timer=setTimeout(()=>{light(-1);timer=setTimeout(flash,240);},pace);
    }
    timer=setTimeout(flash,550);
  }
  function finish(win){
    phase='done';start.hidden=false;start.textContent='Play again';
    status.textContent=win?'Journey complete! '+score+' points':'Wrong turn · Route '+chain.slice(0,round+level+1).map(n=>n+1).join(' → ');
  }
  function choose(n){
    if(phase==='ready'){light(n);status.textContent=routes[route][n+1]+' · Start to see the sequence';return;}
    if(phase!=='repeat')return;
    clearTimeout(timer);light(n);
    if(chain[pos]!==n){finish(false);return;}
    pos++;score+=10;counter();
    const length=round+level+1;
    status.textContent='Your turn · '+pos+' of '+length+' stops';
    if(pos<length){timer=setTimeout(()=>light(-1),260);return;}
    if(round===5){finish(true);return;}
    phase='pause';status.textContent='Round '+round+' complete · Watch for the next stop';
    timer=setTimeout(()=>{round++;show();},1300);
  }
  start.onclick=()=>{if(phase==='done')reset();show();};
  $('#reset').onclick=reset;
  all('[data-level]').forEach((b,i)=>b.onclick=()=>{if(level!==i){level=i;reset();status.textContent=b.textContent+' · Start with '+(level+2)+' lights';}});
  addEventListener('keydown',e=>{
    if(!e.repeat&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!$('dialog[open]')&&/^[1-4]$/.test(e.key))choose(Number(e.key)-1);
  });
  addEventListener('resize',()=>{paint();gallery();});
  gallery();
  reset();
}
