const recipes = [
  [
    11,
    "Tallarines cremosos con champiñones, tomate y albahaca",
    25,
    2,
    "200 g de tallarines|160 g de champiñones|120 ml de nata|100 g de tomates cherry|6 hojas de albahaca",
    "Dora los champiñones laminados en una sartén con aceite sin moverlos durante los primeros dos minutos. Añade los tomates partidos y deja que se ablanden. Cuece la pasta al dente y reserva una taza del agua. Incorpora la nata y los tallarines a la sartén. Remueve con un chorrito del agua hasta que la salsa se adhiera a la pasta y termina con albahaca."
  ],
  [
    8,
    "Ensalada de garbanzos con aguacate y rábanos",
    15,
    0,
    "200 g de garbanzos cocidos|1 aguacate|4 rábanos|100 g de tomates|2 cucharadas de zumo de limón",
    "Enjuaga y escurre los garbanzos. Corta los rábanos en láminas finas y los tomates en cuartos. Mezcla con aceite, sal y limón. Añade el aguacate en abanico justo antes de servir."
  ],
  [
    7,
    "Arroz dorado al limón con verduras y perejil",
    30,
    1,
    "160 g de arroz|400 ml de caldo de verduras|1 pimiento|1 limón|2 cucharadas de perejil",
    "Sofríe el pimiento picado en aceite durante cinco minutos. Incorpora el arroz y una pizca de cúrcuma. Vierte el caldo caliente y cuece a fuego suave unos 18 minutos. Deja reposar tapado cinco minutos y añade el perejil y el limón en gajos."
  ],
  [
    12,
    "Tarta de frambuesas con crema de yogur",
    20,
    3,
    "150 g de bizcocho|100 g de frambuesas|100 g de yogur griego|80 g de mascarpone",
    "Bate el mascarpone con el yogur. Machaca la mitad de las frambuesas y extiéndelas sobre una capa de bizcocho. Alterna capas de crema y bizcocho, y corona con las frambuesas enteras."
  ],
  [
    9,
    "Pizza de tomate, mozzarella y romero fresco",
    25,
    2,
    "250 g de masa de pizza|80 g de tomate triturado|125 g de mozzarella|1 ramita de romero",
    "Calienta el horno a 240 °C con la bandeja dentro. Estira la masa sobre papel apto para esa temperatura. Reparte el tomate, la mozzarella escurrida y las hojas de romero. Hornea unos 12 minutos hasta dorar los bordes."
  ],
  [
    13,
    "Ramen rápido con huevo y cebolleta",
    20,
    2,
    "160 g de fideos ramen|700 ml de caldo|2 huevos|1 cebolleta|2 cucharadas de salsa de soja",
    "Cuece los huevos diez minutos, enfría y pela. Calienta el caldo con soja. Cuece los fideos según el paquete, escúrrelos y reparte en cuencos. Vierte el caldo y añade los huevos cortados y la cebolleta."
  ],
  [
    3,
    "Tostadas francesas con plátano y arándanos",
    15,
    3,
    "4 rebanadas de pan|1 huevo|100 ml de leche|1 plátano|60 g de arándanos",
    "Bate el huevo con la leche y una pizca de canela. Pasa el pan por la mezcla y cocina en mantequilla a fuego medio hasta que el centro esté cuajado. Sirve con rodajas de plátano y arándanos."
  ],
  [
    6,
    "Espinacas con fresas, granada y vinagreta",
    10,
    0,
    "100 g de espinacas|120 g de fresas|60 g de granada|1 cucharada de vinagre balsámico",
    "Lava y seca las hojas. Machaca una fresa con el vinagre, sal y aceite de oliva. Corta el resto en láminas y mezcla con las espinacas y la granada. Aliña al final."
  ],
  [
    0,
    "Lacitos al pesto de albahaca y tomates cherry",
    20,
    1,
    "180 g de lacitos|30 g de albahaca|20 g de piñones|40 g de parmesano|100 g de tomates cherry",
    "Tritura la albahaca con los piñones, el parmesano y aceite de oliva. Cuece los lacitos al dente. Aligera el pesto con agua de cocción y mezcla fuera del fuego con los tomates partidos."
  ],
  [
    15,
    "Macarrones con tomate y guindilla",
    25,
    2,
    "200 g de macarrones|300 g de tomate triturado|1 guindilla|2 dientes de ajo",
    "Perfuma el aceite con el ajo laminado y la guindilla. Añade el tomate y reduce durante 15 minutos. Cuece los macarrones y saltéalos en la salsa un minuto."
  ],
  [
    2,
    "Tosta de aguacate y huevo sobre pan rústico",
    15,
    0,
    "2 rebanadas de pan|1 aguacate|2 huevos|1 cucharada de zumo de limón",
    "Cuece los huevos diez minutos y pélalos. Tuesta el pan y aplasta el aguacate con limón y sal. Unta las tostadas, reparte los huevos en rodajas y termina con pimienta."
  ],
  [
    14,
    "Pastel de chocolate negro con ganache",
    45,
    3,
    "60 g de harina|1 huevo|40 g de azúcar|100 g de chocolate|50 ml de nata|40 g de mantequilla",
    "Funde la mitad del chocolate con la mantequilla. Bate el huevo con el azúcar y mezcla con la harina y el chocolate fundido. Hornea en moldes individuales a 180 °C unos 20 minutos hasta que el centro esté cocido. Vierte la nata caliente sobre el chocolate restante, remueve y cubre los pasteles fríos."
  ]
];
const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const modal = $('dialog');
const detail = $('#detail');
const search = $('form input');
const results = $('#results');
const query = $('#query');
const tabs = all('[role=tab]');
const normalize = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const matches = (i,q) => {
  const r = recipes[i];
  const text = normalize(r[1]+' '+r[4]+([0,8,9].includes(i)?' pasta':''));
  return normalize(q.trim()).split(/\s+/).every(word => text.includes(word));
};
let saved = new Set();
try {
  saved = new Set(JSON.parse(localStorage.getItem('aikoly') || '[]').filter(i => Number.isInteger(i) && recipes[i]));
} catch {}
function refresh(){
  all('[data-save]').forEach(button => button.setAttribute('aria-pressed',saved.has(+button.dataset.save)));
  const menu = $('#saveMenu');
  if(menu) menu.lastChild.textContent = [1,2,3].every(i => saved.has(i))?'Ver menú guardado':'Guardar el menú del día';
}
function persist(){
  try {localStorage.setItem('aikoly',JSON.stringify([...saved]));}
  catch {window.alert('El recetario solo estará disponible mientras esta página siga abierta.');}
  refresh();
}
refresh();
function show(title,content){
  detail.innerHTML = '<h2 id="modalTitle">'+title+'</h2>'+content;
  if(!modal.open) modal.showModal();
  modal.scrollTop=0;
  $('.close').focus();
}
const row = i => '<button data-open="'+i+'">'+recipes[i][1]+' · '+recipes[i][2]+' min</button>';
function library(){
  show('Mi recetario',saved.size?[...saved].map(row).join(''):'<p>Aún no has guardado ninguna receta. Pulsa el marcador sobre una foto para añadirla aquí.</p><a class="cta" href="recipes.html">Explorar recetas</a>');
}
function ingredients(i,n){
  return '<ul>'+recipes[i][4].split('|').map(item=>{
    const amount=parseInt(item)*n/2;
    let line=item.replace(/^\d+/,amount.toLocaleString('es-ES'));
    const units=['aguacate','rábano','cucharada','pimiento','limón','ramita','huevo','cebolleta','rebanada','plátano','guindilla','diente','hoja'];
    for(const unit of units){
      const plural=unit==='limón'?'limones':unit+'s';
      const word=line.split(' ')[1];
      if(word===unit||word===plural) line=line.replace(' '+word,' '+(amount<=1?unit:plural));
    }
    return '<li>'+line+'</li>';
  }).join('')+'</ul>';
}
function openRecipe(i){
  const [photo,title,time,,,steps]=recipes[i];
  show(title,'<b>'+time+' min · Para 2 personas</b>'+ingredients(i,2)+'<p>'+steps+'</p><a class="cta" href="recipes.html?dish='+i+'#raciones">Ajustar raciones</a><button data-toggle="'+i+'">'+(saved.has(i)?'Quitar de mi recetario':'Guardar en mi recetario')+'</button>');
}
$('.close').onclick=()=>modal.close();
function panel(active){
  for(const [button,target] of [['#toggle','nav'],['#find','form']]){
    $(target).classList.toggle('show',active===target);
    $(button).setAttribute('aria-expanded',active===target);
  }
  if(active==='form') search.focus();
  else results.hidden=true;
}
$('#toggle').onclick=()=>panel($('nav.show')?null:'nav');
$('#find').onclick=()=>panel($('form.show')?null:'form');
document.addEventListener('keydown',e=>{if(e.key==='Escape') panel(null);});
document.addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(!e.target.closest('header')||e.target.closest('nav a')) panel(null);
  if(!e.target.closest('form')) results.hidden=true;
  if(!b) return;
  const d=b.dataset;
  if('library' in d) library();
  if('open' in d){panel(null);openRecipe(+d.open);}
  if('toggle' in d||'save' in d){
    const i=+(d.toggle??d.save);
    if(saved.has(i)) saved.delete(i); else saved.add(i);
    persist();
    if('toggle' in d) openRecipe(i);
  }
});
function suggest(){
  const found=recipes.map((_,i)=>i).filter(i=>matches(i,search.value));
  results.innerHTML=found.map(row).join('')||'<p>Sin resultados. Prueba con tomate o arroz.</p>';
  results.hidden=!search.value.trim();
}
search.oninput=suggest;
search.onfocus=suggest;
$('form').onsubmit=e=>{
  e.preventDefault();
  location.href='recipes.html?q='+encodeURIComponent(search.value.trim());
};
const categories=['Todas','Entrantes','Platos','Postres'];
$('#filter').onclick=()=>{
  results.hidden=false;
  results.innerHTML=categories.map((c,i)=>'<a href="recipes.html?cat='+i+'&amp;q='+encodeURIComponent(search.value)+'">'+c+'</a>').join('');
};
if($('.hero')){
  const dots=all('.dots button');
  const cover=$('.hero [data-open]');
  function slide(n){
    const i=(n+dots.length)%dots.length;
    cover.dataset.open=i;
    $('.hero img').src='./_assets/dish'+recipes[i][0]+'.svg';
    $('.hero strong').textContent=recipes[i][1];
    dots.forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
  }
  dots.forEach((b,i)=>b.onclick=()=>slide(i));
  $('.next').onclick=()=>slide(+cover.dataset.open+1);
  $('.prev').onclick=()=>slide(+cover.dataset.open-1);
  $('#saveMenu').onclick=()=>{
    [1,2,3].forEach(i=>saved.add(i));
    persist();
    library();
  };
}
if(tabs.length){
  const params=new URLSearchParams(location.search);
  let current=0;
  const cards=all('.grid article');
  function filter(index){
    current=index;
    tabs.forEach((tab,i)=>{
      tab.setAttribute('aria-selected',i===index);
      tab.tabIndex=i===index?0:-1;
    });
    let count=0;
    cards.forEach((card,i)=>{
      const category=+card.dataset.category;
      const group=category===3?3:category===0?1:2;
      card.hidden=(index!==0&&group!==index)||!matches(i,query?.value||'');
      if(!card.hidden) count++;
    });
    if(query) $('#total').textContent=count?count+(count===1?' receta':' recetas'):'Sin resultados. Prueba otra categoría o ingrediente.';
  }
  tabs.forEach((tab,i)=>{
    tab.onclick=()=>filter(i);
    tab.onkeydown=e=>{
      if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
      e.preventDefault();
      const n=e.key==='Home'?0:e.key==='End'?3:(i+(e.key==='ArrowRight'?1:3))%4;
      filter(n);
      tabs[n].focus();
    };
  });
  if(query){
    query.value=params.get('q')||'';
    query.oninput=()=>filter(current);
  }
  filter(query&&tabs[+params.get('cat')]?+params.get('cat'):0);
  const dish=$('#dish'), count=$('#count');
  const id=Number(params.get('dish'));
  if(Number.isInteger(id)&&recipes[id]) dish.value=id;
  function update(){
    $('#amount').innerHTML=count.value&&count.validity.valid?'<b>Ingredientes para '+count.value+'</b>'+ingredients(+dish.value,+count.value):'Elige un número entero entre 1 y 12.';
  }
  all('.step button').forEach((b,i)=>b.onclick=()=>{
    count.value=Math.min(12,Math.max(1,Math.round(+count.value)+(i?1:-1)));
    update();
  });
  count.oninput=dish.onchange=update;
  update();
}
all('details').forEach(item=>item.ontoggle=()=>{
  if(item.open) all('details').forEach(other=>{if(other!==item) other.open=false;});
});
