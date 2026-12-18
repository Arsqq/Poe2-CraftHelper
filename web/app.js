'use strict'
const $=id=>document.getElementById(id)
const host=window.chrome?.webview
const demo='Item Class: Rings\nRarity: Magic\nRuby Ring of the Gorilla\n--------\nItem Level: 82\n--------\n+24% to Fire Resistance (implicit)\n--------\n+22 to Strength'
const overrides={}
function priceTable(){return {...quote?.prices,...overrides[$('league').value]}}
const num=n=>n>1e6?n.toExponential(2):n.toLocaleString(L('en-US','ru-RU'),{maximumFractionDigits:n<1?4:2})
const pct=p=>p===1?'100%':p<.000001?L('<0.0001%','<0,0001%'):num(Math.min(99.99,p*100))+'%'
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
  $('cost').value=example?'1':''
  showItem()
}
function showItem(){
  $('badge').textContent=example?L('EXAMPLE','ПРИМЕР'):''
  $('baseArt').src=artFor(GAME.baseArt[item.key+'|'+item.base])
  $('rarity').textContent=L(Craft.rarities[item.rarity],['Обычный','Волшебный','Редкий'][item.rarity])+L('','  ·  iLvl '+item.level)
  $('title').textContent=L(item.base,item.title)
  $('base').textContent=L('Item Level: '+item.level,item.base)
  const slots=[1,2].map(side=>(side===1?L('Prefixes ','Префиксы '):L('Suffixes ','Суффиксы '))+item.explicit.filter(m=>m.g.side===side).length+'/3')
  $('mods').innerHTML=item.explicit.map(m=>tag(m.g)+' '+html(m.g.target?m.g[language].replace('#',m.value):m.text)).join('<br>')+
    (!item.explicit.length?L('No explicit modifiers','Нет явных свойств'):'')+
    item.implicit.map(m=>'<small>'+html(m.replace(/\s*\([^)]*\)$/,''))+L(' · implicit / socketed',' · база / вставка')+'</small>').join('')+
    '<small class="slots">'+slots.join('　')+L('  ·  Rare limit','  ·  лимит редкой')+'</small>'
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
  $('menu').innerHTML=list.map(g=>'<button>'+tag(g)+' '+html(g[language].replace('#',val||'#'))+'<small>'+L('max ','до ')+Craft.maxAt(g,item.level)+'</small></button>').join('')||L('<small>No modifiers for this base and level</small>','<small>Нет совпадений для этой базы и уровня</small>')
  ;[...$('menu').querySelectorAll('button')].forEach((el,i)=>el.onclick=()=>{
    if(goals.length>=6)return notify(L('Up to six modifiers.','Максимум шесть целей.'))
    const g=list[i]
    goals.push({g,min:val||1})
    $('find').value='';$('menu').hidden=true;drawGoals()
    const field=$('goals').querySelector('.goal:last-child input')
    field.focus();field.select()
  })
}
function goalLabel(g){return html(g[language])}
function drawGoals(){
  $('goals').innerHTML=goals.map(({g,min},i)=>'<div class="goal">'+tag(g)+'<label for="g'+i+'" title="'+html(g.en)+'">'+goalLabel(g)+'</label> ≥ <input id="g'+i+'" type="number" min="1" value="'+min+'" title="'+L('Maximum ','Максимум ')+Craft.maxAt(g,item.level)+'"><button aria-label="'+L('Remove modifier','Удалить свойство')+'">×</button></div>').join('')||L('<small>Type a modifier and its minimum, e.g. “Life 80”.</small>','<small>Введите мод и порог, например «здоровье 80». Можно выбрать несколько целей.</small>')
  ;[...$('goals').querySelectorAll('.goal')].forEach((el,i)=>{
    el.querySelector('input').oninput=e=>{goals[i].min=Number(e.target.value);recalc(true)}
    el.querySelector('button').onclick=()=>{goals.splice(i,1);drawGoals()}
  })
  recalc(true)
}
function step(s,i){
  let text=L('Minimum ','Минимум ')+html(s.goal.g[language].replace('#',s.goal.min))+'.'
  if(s.description)text=(s.replace?L('Replace ','Замените ')+html(s.replace)+'. ':'')+html(s.description)+' '+text
  if(s.early!=null)text=L('Immediate hit ','Цель сразу ')+pct(s.early)+L('. Group still open ','. Группа свободна ')+pct(s.open)+'.'
  if(s.lo)text=(s.onlyOpen?L('If still open, ','Если группа свободна, '):'')+html(s.goal.g[language].replace('#',s.lo+'–'+s.hi))+'.'
  if(!s.lo&&s.early==null&&s.p<1)text+=L(' Stop on a miss.',' При промахе остановитесь.')
  const omen=s.omen?'<small class="omen">'+artName(s.omen)+' '+html(nameOf(s.omen))+'</small>':''
  return '<div class="step"><div class="num">'+(i+1)+'</div>'+artName(s.name)+'<div class="text">'+omen+'<div class="name">'+html(nameOf(s.name))+'</div><small>'+text+'</small></div><div class="odds '+(s.p===1?'ok':'')+'">'+pct(s.p)+'<small>'+num(s.price)+' ex</small></div></div>'
}
function recalc(reset=false){
  if(reset){$('ask').value='';revision++}
  $('costMode').classList.toggle('active',mode==='cost')
  $('chanceMode').classList.toggle('active',mode==='chance')
  plan=null;url=null
  try{
    if(!quote)throw Error(L('Refresh prices or select a different league.','Обновите курсы или выберите другую лигу.'))
    const base=Number($('cost').value)
    plan=Bench.plan(item,goals,priceTable(),base,mode)
    url=Craft.market(item,goals,quote.league)
    const {p,expected,full,attempts,guarantee,steps,done}=plan
    const verdict=!steps.length?L('All targets are already present.','Все цели уже есть на предмете.'):p===1?L('Guaranteed in this model. Even the lowest roll meets your target.','Гарантировано в этой модели. Даже минимальное значение подходит.'):guarantee?L('A guaranteed path exists. Select Best odds.','Есть гарантированный путь. Выберите «Выше шанс».'):L('No guaranteed route among the methods checked.','Среди проверенных вариантов нет гарантированного.')
    const metrics=[[L('Success','Шанс прохода'),pct(p)],[L('All steps','Все шаги'),num(full)],[L('Avg. to success','До успеха · ср.'),num(expected)]]
    $('plan').innerHTML='<div class="metrics">'+metrics.map(([label,v],i)=>'<div><span class="label">'+label+'</span><b>'+v+(i?' <em>ex</em>':'')+'</b></div>').join('')+'</div>'+
    '<div class="verdict '+(p===1?'ok':'')+'">'+verdict+(p<1&&!base?'<small>'+L('Replacement bases are priced at 0 ex.','Замены базы посчитаны по 0 ex.')+'</small>':'')+'</div>'+
    (done.length?'<small>'+L('Already met: ','Уже выполнено целей: ')+done.length+'</small>':'')+
    steps.map(step).join('')+
    '<details><summary>'+L('Calculation · ','Расчёт · ')+num(attempts)+L(' attempts on average',' попыток в среднем')+'</summary>'+
    L('Restart with an equivalent item after a miss. Expected replacement spend is ','При промахе начинаем заново с равноценной вещи. Средняя стоимость замен ')+num((attempts-1)*base)+' ex. '+
    L('The initial base is owned. Costs are weighted by the chance of reaching each step. No resale.','Первая вещь уже есть. Расход взвешен по шансам дойти до каждого шага. Без перепродажи.')+'<br>'+
    steps.map((s,i)=>L('Step ','Шаг ')+(i+1)+' · '+html(nameOf(s.name))+' · '+(s.description?html(s.description):s.total?L('eligible weight ','подходящий вес ')+num(s.good)+' / '+num(s.total):s.lo?L('uniform roll ','равномерный ролл ')+s.lo+'–'+s.hi:L('branch on first roll','ветвление после первого броска'))+'.').join('<br>')+
    '<br>PoE2DB · '+DB.date+' · '+L('Additive orbs, directional Omens and single-mod Essences. One remaining Rare target also checks Chaos Orbs and priced Forgemarks.','Сферы добавления, направленные предзнаменования и однозначные сущности.')+'</details>'
  }catch(e){$('plan').innerHTML='<div class="verdict">'+html(e.message)+'</div>'}
  $('trade').disabled=!url
  compare()
}
function compare(){
  const value=Number($('ask').value)*($('unit').value==='div'?quote?.prices['Divine Orb']:1)
  const diff=value-plan?.expected
  $('comparison').textContent=!plan?L('Choose reachable targets first.','Сначала выберите достижимые цели.'):!(value>0)?(!url?L('Missing Trade filters. Enter a manual price.','Нет фильтров Trade. Введите цену вручную.'):L('Enter a listing price in ex or div to compare.','Укажите цену предложения в ex или div для сравнения.')):Math.abs(diff)<.005?L('About the same cost.','Цены примерно равны.'):(diff>0?L('Crafting saves an average of ','Крафт в среднем дешевле на '):L('Buying saves an average of ','Покупка дешевле в среднем на '))+num(Math.abs(diff))+' ex.'
}
function rates(){
  $('rates').textContent=quote?'poe.ninja · '+(quote===SNAPSHOT?L('snapshot ','снимок '):L('updated ','обновлено '))+new Date(quote.at).toLocaleString(L('en-US','ru-RU'),{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})+' · 1 div ≈ '+num(quote.prices['Divine Orb'])+' ex':L('No prices','Нет курсов')
}
function refresh(){
  if(!host)return openLink('https://poe.ninja/poe2/economy')
  $('rates').textContent=L('Loading poe.ninja prices…','Загружаю курсы poe.ninja…')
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
    if(!rate)continue
    for(const row of d.lines){
      const name=d.items.find(x=>x.id===row.id)?.name
      if(name&&row.primaryValue>0)p[name]=row.primaryValue*rate
    }
    p['Divine Orb']=d.core.primary==='divine'?rate:rate/d.core.rates.divine
  }
  if(!(p['Divine Orb']>0&&p['Regal Orb']>0))throw Error('Недостаточно данных')
  p['Exalted Orb']=1
  quote={league:data.league,at:data.at,prices:p}
  rates();recalc();if($('bench').open)renderLibrary()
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
  if(document.querySelector('dialog[open]'))return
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
$('db').onclick=()=>openLink('https://poe2db.tw/'+L('us','ru')+'/'+item.key)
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
  if(d.markets)try{prices(d)}catch{rates();notify(L('Could not read prices.','Не удалось разобрать котировки.'))}
  if(d.offer&&d.revision===revision){$('ask').value=d.offer;$('unit').value=d.unit;compare()}
})
else document.querySelectorAll('.native').forEach(el=>el.hidden=true)
$('language').onclick=()=>{
  const listing=$('ask').value
  globalThis.language=L('ru','en')
  localStorage.setItem('language',language)
  translate();rates();showItem();$('ask').value=listing;compare()
}
leagues([]);rates();loadItem(demo,true)
if(host){send('ready');refresh()}
