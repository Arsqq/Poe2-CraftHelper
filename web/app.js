'use strict'
const $=id=>document.getElementById(id)
const host=window.chrome?.webview
const demo='Класс предмета: Кольца\nРедкость: Волшебный\nКольцо с рубином силача\n--------\nУровень предмета: 82\n--------\n+24% к сопротивлению огню (implicit)\n--------\n+22 к силе'
const num=n=>n>1e6?n.toExponential(2):n.toLocaleString('ru-RU',{maximumFractionDigits:n<1?4:2})
const pct=p=>p===1?'100%':p<.000001?'<0,0001%':num(Math.min(99.99,p*100))+'%'
const html=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const tag=g=>'<span class="side s'+g.side+'" title="'+Craft.typeName(g.side)+'">'+Craft.typeName(g.side)[0]+'</span>'
let item, goals=[],mode='cost',quote=SNAPSHOT,plan,url,example,toastTimer,revision=0
function notify(s){
  $('toast').textContent=s;$('toast').hidden=false
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,4100)
}
function send(cmd,data=''){host?.postMessage(cmd+'|'+data)}
function openLink(link){if(host)send('open',link);else window.open(link,'_blank','noopener')}
function paste(value='',error=''){
  $('guide').close();$('raw').value=value;$('error').textContent=error
  if(!$('paste').open)$('paste').showModal()
  $('raw').focus()
}
function loadItem(raw,isDemo=false){
  let parsed
  try{parsed=Craft.parse(raw)}catch(e){paste(raw,e.message);return}
  $('guide').close();$('paste').close()
  if(isDemo)goals=[{g:parsed.pool.find(m=>m.family==='IncreasedLife'),min:80},{g:parsed.pool.find(m=>m.family==='ColdResistance'),min:30}]
  else if(example||item?.key!==parsed.key)goals=[]
  example=isDemo
  item=parsed
  $('badge').textContent=example?'ПРИМЕР':''
  $('cost').value=example?'1':''
  $('rarity').textContent=Craft.rarities[item.rarity]+'  ·  iLvl '+item.level
  $('title').textContent=item.title
  $('base').textContent=item.base
  const slots=[1,2].map(side=>(side===1?'Префиксы ':'Суффиксы ')+item.explicit.filter(m=>m.g.side===side).length+'/3')
  $('mods').innerHTML=item.explicit.map(m=>tag(m.g)+' '+html(m.text)).join('<br>')+
    (!item.explicit.length?'Нет явных свойств':'')+
    item.implicit.map(m=>'<small>'+html(m.replace(/\s*\([^)]*\)$/,''))+' · база / вставка</small>').join('')+
    '<small class="slots">'+slots.join('　')+'  ·  лимит редкой</small>'
  $('find').value='';$('menu').hidden=true
  drawGoals()
}
const aliases={IncreasedLife:'жизнь хп hp здоровье жизни',FireResistance:'рез огонь фаер резист',ColdResistance:'рез холод лед резист',LightningResistance:'рез молния резист',ChaosResistance:'рез хаос резист',MovementVelocity:'бег мувспид ms скорость',IncreasedMana:'мана',Strength:'сила',Dexterity:'ловкость',Intelligence:'интеллект'}
function menu(){
  const q=Craft.lower($('find').value),val=Number(q.match(/\d+/)?.[0])
  const words=q.replace(/[+%≥>\d]/g,'').trim().split(/\s+/)
  const list=item.pool.filter(g=>g.target&&Craft.maxAt(g,item.level)>0&&!goals.some(x=>x.g.family===g.family)&&
    words.every(w=>Craft.lower([g.ru,g.en,aliases[g.family]].join(' ')).includes(w)))
  list.sort((a,b)=>Number(!aliases[a.family])-Number(!aliases[b.family]))
  $('menu').hidden=false
  $('menu').innerHTML=list.map(g=>'<button>'+tag(g)+' '+html(g.ru.replace('#',val||'N'))+'<small>до '+Craft.maxAt(g,item.level)+'</small></button>').join('')||'<small>Нет совпадений для этой базы и уровня</small>'
  ;[...$('menu').querySelectorAll('button')].forEach((el,i)=>el.onclick=()=>{
    if(goals.length>=6)return notify('Максимум шесть целей.')
    const g=list[i]
    goals.push({g,min:val||1})
    $('find').value='';$('menu').hidden=true;drawGoals()
    const field=$('goals').querySelector('.goal:last-child input')
    field.focus();field.select()
  })
}
function goalLabel(g){
  const names={IncreasedLife:'Максимум здоровья',IncreasedMana:'Максимум маны',ColdResistance:'Сопротивление холоду',FireResistance:'Сопротивление огню',LightningResistance:'Сопротивление молнии',ChaosResistance:'Сопротивление хаосу',Strength:'Сила',Dexterity:'Ловкость',Intelligence:'Интеллект',MovementVelocity:'Скорость передвижения'}
  const name=names[g.family]||g.ru.replace(/^\+?#%?\s*/,'').replace('#','N')
  return html(name[0].toUpperCase()+name.slice(1)+(g.ru.includes('#%')?' (%)':''))
}
function drawGoals(){
  $('goals').innerHTML=goals.map(({g,min},i)=>'<div class="goal">'+tag(g)+'<label for="g'+i+'" title="'+html(g.en)+'">'+goalLabel(g)+'</label> ≥ <input id="g'+i+'" type="number" min="1" value="'+min+'" title="Максимум '+Craft.maxAt(g,item.level)+'"><button aria-label="Удалить свойство">×</button></div>').join('')||'<small>Введите мод и порог, например «здоровье 80». Можно выбрать несколько целей.</small>'
  ;[...$('goals').querySelectorAll('.goal')].forEach((el,i)=>{
    el.querySelector('input').oninput=e=>{goals[i].min=Number(e.target.value);recalc(true)}
    el.querySelector('button').onclick=()=>{goals.splice(i,1);drawGoals()}
  })
  recalc(true)
}
function step(s,i){
  let aim=html(s.goal.g.ru.replace('#',s.goal.min)),text='Минимум '+aim+'.'
  if(s.early!=null)text='Цель сразу — '+pct(s.early)+'. Свободная группа — '+pct(s.open)+'. Иначе остановитесь.'
  if(s.lo)text=(s.onlyOpen?'Если группа свободна, получите ':'Получите ')+html(s.goal.g.ru.replace('#',s.lo+'–'+s.hi))+'.'
  if(!s.lo&&s.early==null&&s.p<1)text+=' При промахе остановитесь.'
  return '<div class="step"><div class="num">'+(i+1)+'</div><div class="text"><div class="name" title="'+html(s.name)+'">'+html(s.ru)+'</div><small>'+text+'</small></div><div class="odds '+(s.p===1?'ok':'')+'">'+pct(s.p)+'<small>'+num(s.price)+' ex</small></div></div>'
}
function recalc(reset=false){
  if(reset){$('ask').value='';revision++}
  $('costMode').classList.toggle('active',mode==='cost')
  $('chanceMode').classList.toggle('active',mode==='chance')
  plan=null;url=null
  try{
    if(!quote)throw Error('Для этой лиги нет курсов. Обновите poe.ninja или выберите другую лигу.')
    const base=Number($('cost').value)
    plan=Craft.plan(item,goals,quote.prices,base,mode)
    url=Craft.market(item,goals,quote.league)
    const {p,expected,full,attempts,guarantee,steps,done}=plan
    const verdict=!steps.length?'Все цели уже есть на предмете.':p===1?'Гарантированный результат в этой модели. Даже минимальное значение подходит.':guarantee?'Есть гарантированный путь. Выберите «Выше шанс», чтобы его увидеть.':'Без гарантии. Во всех проверенных вариантах хотя бы один шаг зависит от удачи.'
    $('plan').innerHTML='<div class="metrics">'+[['Шанс прохода',pct(p)],['Все шаги',num(full)],['До успеха · ср.',num(expected)]].map(([label,v],i)=>'<div><span class="label">'+label+'</span><b>'+v+(i?' <em>ex</em>':'')+'</b></div>').join('')+'</div>'+
    '<div class="verdict '+(p===1?'ok':'')+'">'+verdict+(p<1&&!base?'<small>Замены базы посчитаны по 0 ex. Укажите цену для полной оценки.</small>':'')+'</div>'+
    (done.length?'<small>Уже выполнено целей: '+done.length+'</small>':'')+
    steps.map(step).join('')+
    '<details><summary>Как посчитано · '+num(attempts)+' попыток в среднем</summary>Фиксированный порядок. При промахе начинаем заново с равноценной вещи. Первая уже есть. Замены в среднем обойдутся в '+num((attempts-1)*base)+' ex. Цена всех шагов дана без замен. Средний расход учитывает шанс дойти до каждого шага. Это оценка без перепродажи и спасения неудач.<br>'+
    steps.map((s,i)=>'Шаг '+(i+1)+' · '+html(s.name)+' · '+(s.total?'подходящий вес '+num(s.good)+' из '+num(s.total):s.lo?'равномерный ролл '+s.lo+'–'+s.hi:'дальше идём только со свободной группой')+'.').join('<br>')+
    '<br>Веса PoE2DB от '+DB.date+'. Проверяются обычные сферы и эссенции с одним однозначным модом.</details>'
  }catch(e){$('plan').innerHTML='<div class="verdict">'+html(e.message)+'</div>'}
  $('trade').disabled=!url
  compare()
}
function compare(){
  const value=Number($('ask').value)*($('unit').value==='div'?quote?.prices['Divine Orb']:1)
  const diff=value-plan?.expected
  $('comparison').textContent=!plan?'Сначала выберите достижимые цели.':!url?'Для этих модов нет однозначных фильтров Trade. Введите цену вручную.':!(value>0)?'Укажите цену предложения в ex или div для сравнения.':Math.abs(diff)<.005?'Цены примерно равны.':(diff>0?'Крафт в среднем дешевле':'Покупка дешевле среднего крафта')+' на '+num(Math.abs(diff))+' ex.'
  if(plan&&value>0&&!url)$('comparison').textContent=(diff>0?'Крафт в среднем дешевле':'Покупка дешевле среднего крафта')+' на '+num(Math.abs(diff))+' ex.'
}
function rates(){
  $('rates').textContent=quote?'poe.ninja · '+(quote===SNAPSHOT?'снимок ':'обновлено ')+new Date(quote.at).toLocaleString('ru-RU',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})+' · 1 div ≈ '+num(quote.prices['Divine Orb'])+' ex':'Нет курсов'
}
function refresh(){
  if(!host)return openLink('https://poe.ninja/poe2/economy')
  $('rates').textContent='Загружаю курсы poe.ninja…'
  send('prices',$('league').value)
}
function leagues(list){
  const current=$('league').value||SNAPSHOT.league
  $('league').replaceChildren(...Array.from(new Set([...list,current])).map(s=>new Option(s,s,s===current,s===current)))
}
function prices(data){
  if(data.league!==$('league').value)return
  const p={}
  for(const d of data.markets){
    const rate=d.core.primary==='exalted'?1:d.core.rates.exalted
    if(!rate)throw Error('Нет курса ex')
    for(const row of d.lines){
      const name=d.items.find(x=>x.id===row.id)?.name
      if(name&&row.primaryValue>0)p[name]=row.primaryValue*rate
    }
    p['Divine Orb']=d.core.primary==='divine'?rate:rate/d.core.rates.divine
  }
  if(!(p['Divine Orb']>0&&p['Regal Orb']>0))throw Error('Недостаточно данных')
  p['Exalted Orb']=1
  quote={league:data.league,at:data.at,prices:p}
  rates();recalc()
}
$('import').onclick=()=>paste()
$('apply').onclick=()=>loadItem($('raw').value)
$('example').onclick=()=>loadItem(demo,true)
$('help').onclick=()=>$('guide').showModal()
$('find').onfocus=$('find').oninput=menu
$('browse').onclick=()=>{$('find').focus();menu()}
$('find').onkeydown=e=>{if(e.key==='Enter')$('menu').querySelector('button')?.click()}
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.finder'))$('menu').hidden=true})
document.addEventListener('paste',e=>{
  if($('paste').open)return
  const raw=e.clipboardData.getData('text')
  if(/(rarity|редкость):/i.test(raw)){e.preventDefault();loadItem(raw)}
})
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!document.querySelector('dialog[open]')){
    if(!$('menu').hidden){$('menu').hidden=true;$('find').blur()}
    else send('min')
  }
})
$('clear').onclick=()=>{goals=[];drawGoals()}
$('costMode').onclick=()=>{mode='cost';recalc()}
$('chanceMode').onclick=()=>{mode='chance';recalc()}
$('cost').oninput=()=>recalc()
$('ask').oninput=$('unit').onchange=compare
$('trade').onclick=()=>{if(url)host?send('trade',revision+'|'+url):openLink(url)}
$('sim').onclick=()=>openLink('https://poe2craft.com/simulator')
$('db').onclick=()=>openLink('https://poe2db.tw/ru/'+item.key)
$('ninja').onclick=()=>openLink('https://poe.ninja/poe2/economy')
$('refresh').onclick=refresh
$('league').onchange=()=>{quote=$('league').value===SNAPSHOT.league?SNAPSHOT:null;recalc(true);refresh()}
$('minimize').onclick=()=>send('min')
$('exit').onclick=()=>send('exit')
$('drag').onmousedown=e=>{if(e.button===0)send('drag')}
if(host)host.addEventListener('message',e=>{
  const d=e.data
  if(d.item)loadItem(d.item)
  if(d.error){rates();notify(d.error)}
  if(d.leagues)leagues(d.leagues.map(x=>x.id))
  if(d.markets)try{prices(d)}catch{rates();notify('Не удалось разобрать котировки.')}
  if(d.offer&&d.revision===revision){$('ask').value=d.offer;$('unit').value=d.unit;compare()}
})
else document.querySelectorAll('.native').forEach(el=>el.hidden=true)
leagues([]);rates();loadItem(demo,true)
if(host){send('ready');refresh()}
