'use strict'
const $=id=>document.getElementById(id)
const host=window.chrome?.webview
const demo='Item Class: Rings\nRarity: Magic\nRuby Ring of the Gorilla\n--------\nItem Level: 82\n--------\n+24% to Fire Resistance (implicit)\n--------\n+22 to Strength'
const overrides={}
let preferred=localStorage.getItem('budgetUnit')||'div'
if(!Object.hasOwn(Money.orbs,preferred))preferred='div'
let currency=preferred,replacementEx=null
const fromEx=n=>Money.convert(n,'ex',currency,quote?.prices)
const toEx=(n,unit=currency)=>Money.convert(n,unit,'ex',quote?.prices)
const amount=n=>Money.format(fromEx(n),L('en-US','ru-RU'))
const money=n=>amount(n)+' '+currency
const inputAmount=n=>n==null?'':String(Number(fromEx(n).toPrecision(6)))
function priceTable(){return {...quote?.prices,...overrides[$('league').value]}}
function syncCurrency(){
  currency=Money.rate(quote?.prices,preferred)?preferred:'ex'
  const label=L('Budget currency','Валюта расчёта')
  $('budgetLabel').textContent=label
  $('costUnit').textContent=currency
  $('cost').value=inputAmount(replacementEx)
  if(!$('ask').value)$('unit').value=currency
  for(const id of ['budgetCurrency','benchCurrency']){
    const el=$(id)
    el.setAttribute('aria-label',label)
    el.innerHTML=Object.entries(Money.orbs).map(([key,name])=>{
      const available=!!Money.rate(quote?.prices,key)
      const title=nameOf(name)+(available?'':L(' · rate unavailable',' · нет курса'))
      return '<button type="button" data-unit="'+key+'" title="'+html(title)+'" aria-label="'+html(title)+'" aria-pressed="'+(key===currency)+'" '+(available?'':'disabled')+'>'+artName(name)+' '+key+'</button>'
    }).join('')
    el.onclick=e=>{
      const button=e.target.closest('button[data-unit]')
      if(!button||button.disabled)return
      preferred=button.dataset.unit
      localStorage.setItem('budgetUnit',preferred)
      const focusId=el.id
      syncCurrency();rates();recalc()
      if($('bench').open)renderLibrary()
      $(focusId).querySelector('[aria-pressed=true]').focus({preventScroll:true})
    }
  }
}
const num=n=>n>1e6?n.toExponential(2):n.toLocaleString(L('en-US','ru-RU'),{maximumFractionDigits:n<1?4:2})
const pct=p=>p===1?'100%':p===0?'0%':p<.000001?L('<0.0001%','<0,0001%'):num(Math.min(99.99,p*100))+'%'
const html=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const tag=g=>'<span class="side s'+g.side+'" title="'+Craft.typeName(g.side)+'">'+Craft.typeName(g.side)[0]+'</span>'
let item, goals=[],mode='cost',quote=SNAPSHOT,plan,url,example,toastTimer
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
  if(isDemo)goals=[{g:parsed.pool.find(m=>m.family==='IncreasedLife'),min:80,tier:3,more:[]},{g:parsed.pool.find(m=>m.family==='ColdResistance'),min:30,tier:4,more:[]}]
  else if(example||item?.key!==parsed.key)goals=[]
  else for(const goal of goals)if(goal.tier&&Craft.ranked(goal.g)[goal.tier-1][0]>parsed.level)goal.tier=0
  example=isDemo
  $('catalog').close();$('bench').close();$('wellDialog').close()
  item=parsed
  for(const m of item.explicit)m.keep=!isDemo&&(item.rarity===1||m.desecrated)
  replacementEx=example?1:null
  $('cost').value=inputAmount(replacementEx)
  showItem()
}
function showItem(){
  $('badge').textContent=example?L('EXAMPLE','ПРИМЕР'):''
  $('baseArt').src=artFor(GAME.baseArt[item.key+'|'+item.base])
  $('rarity').textContent=L(Craft.rarities[item.rarity],['Обычный','Волшебный','Редкий'][item.rarity])+L('','  ·  iLvl '+item.level)
  $('title').textContent=L(item.base,item.title)
  $('base').textContent=L('Item Level: '+item.level,item.base)
  $('find').placeholder=item.pool.some(g=>g.family==='LocalPhysicalDamagePercent')?L('T1 phys, attack speed, skills…','Т1 физ, скорость, умения…'):L('T2 life, fire resistance…','Т2 жизнь, сопротивление…')
  const slots=[1,2].map(side=>(side===1?L('Prefixes ','Префиксы '):L('Suffixes ','Суффиксы '))+item.explicit.filter(m=>m.g.side===side).length+'/3')
  $('mods').innerHTML=item.explicit.map((m,i)=>'<label class="preserve">'+tag(m.g)+'<span>'+html(m.g.target?Craft.fill(m.g[language],m.values):m.text)+'</span><span><input type="checkbox" data-keep="'+i+'" '+(m.keep?'checked':'')+'> '+L('Keep','Сохранить')+'</span></label>').join('')+
    (!item.explicit.length?L('No explicit modifiers','Нет явных свойств'):'')+
    item.implicit.map(m=>'<small>'+html(m.replace(/\s*\([^)]*\)$/,''))+L(' · implicit / socketed',' · база / вставка')+'</small>').join('')+
    '<small class="slots">'+slots.join('　')+L('  ·  Rare limit','  ·  лимит редкой')+'</small>'
  $('mods').onchange=e=>{item.explicit[e.target.dataset.keep].keep=e.target.checked;recalc(true)}
  $('find').value='';$('menu').hidden=true
  drawGoals()
}
const aliases={IncreasedLife:'жизнь хп hp здоровье жизни',FireResistance:'рез огонь фаер резист',ColdResistance:'рез холод лед резист',LightningResistance:'рез молния резист',ChaosResistance:'рез хаос резист',MovementVelocity:'бег мувспид ms скорость',IncreasedMana:'мана',Strength:'сила',Dexterity:'ловкость',Intelligence:'интеллект'}
const extraTerms={IncreaseSocketedGemLevel:'skills skill level умения умениям умений камни скилл скиллы',PhysicalDamage:'flat phys физа физ плоский',LocalPhysicalDamagePercent:'phys физа физ',IncreasedAttackSpeed:'as speed скорость атаки',LifeLeech:'leech лич похищение',ManaLeech:'leech лич похищение'}
const sourceNames={desecrated:'Abyss',bloodmark:'Bloodmarks',breach_otherworldly:'Breach · Otherworldly',breach_minion:'Breach · Minion',breach_caster:'Breach · Caster'}
const sourceTitle=(k,v)=>sourceNames[k]||v.title
function terms(q){
  return Craft.lower(q).replace(/[+%≥>#|]/g,' ').split(/\s+/).filter(Boolean)
}
function matchesWords(words,...parts){
  const text=Craft.lower(parts.join(' '))
  return words.every(w=>text.includes(w))
}
function selected(g){return goals.some(x=>Craft.conflicts(x.g,g))}
function choose(g,values=[],index=-1,tier=0){
  if(index<0&&goals.length>=6)return notify(L('Up to six modifiers.','Максимум шесть целей.'))
  const minima=Craft.limits(g,item.level,false).map((v,i)=>values[i]||v)
  const goal={g,min:minima[0],more:minima.slice(1)}
  if(tier)setTier(goal,tier)
  if(index<0)goals.push(goal)
  else goals[index]=goal
  $('catalog').close()
  $('find').value='';$('menu').hidden=true;drawGoals()
  const field=$('g'+goals.indexOf(goal))
  if(field&&field.type!=='hidden'){field.focus();field.select()}
}
function menu(){
  const tier=Number($('find').value.match(/(?:^|\s)[tт](\d+)/i)?.[1]||0)
  const q=$('find').value.replace(/(?:^|\s)[tт]\d+/i,'').replace(/хп/i,'hp')
  const values=(q.match(/\d+(?:[.,]\d+)?/g)||[]).map(x=>Number(x.replace(',','.')))
  const words=terms(q.replace(/\d+(?:[.,]\d+)?/g,' '))
  const list=[...item.pool,...Well.targets(item.key)].filter(g=>(!tier||Craft.ranked(g)[tier-1]?.[0]<=item.level)&&g.target&&Craft.maxAt(g,item.level)>0&&!selected(g)&&
    matchesWords(words,g.en,g.ru,g.abyss?'Abyss Desecration Бездна '+g.faction:'',aliases[g.family],extraTerms[g.family],Craft.typeName(g.side),...[...g.ess,...g.perfect||[]].flatMap(t=>[t[0],t[4]])))
  list.sort((a,b)=>a.side-b.side||Number(!!a.abyss)-Number(!!b.abyss)||Number(!a.tiers.length)-Number(!b.tiers.length)||Number(!aliases[a.family])-Number(!aliases[b.family]))
  $('menu').hidden=false
  $('menu').innerHTML=list.map((g,i)=>{
    const source=g.perfect?.find(t=>t[1]<=item.level)||(!g.tiers.length&&g.ess[0])
    const full=Craft.limits(g,item.level)
    const min=Craft.limits(g,item.level,false)
    const isFixed=full.every((x,j)=>x===min[j])
    const title=tier?Craft.formatRange(g[language],Craft.ranked(g)[tier-1].slice(2)):Craft.fill(g[language],isFixed?full:values)
    const group=i&&list[i-1].side===g.side?'':'<div class="group">'+(g.side===1?L('Prefixes','Префиксы'):L('Suffixes','Суффиксы'))+' · '+list.filter(x=>x.side===g.side).length+'</div>'
    return group+'<button>'+tag(g)+'<span>'+html(title)+(g.abyss?'<small>Abyss · '+g.faction+'</small>':source?'<small>'+artName(source[0])+' '+html(nameOf(source[0]))+'</small>':'')+'</span><small>'+(isFixed?'':L('max ','до ')+full.join(' / '))+'</small></button>'
  }).join('')||L('<small>No matching targets. Open All mods for other sources.</small>','<small>Нет совпадений. Откройте «Все моды», чтобы проверить другие источники.</small>')
  $('menu').scrollTop=0
  const available=$('find').closest('section').getBoundingClientRect().bottom-$('find').getBoundingClientRect().bottom
  $('menu').classList.toggle('above',available<205)
  ;[...$('menu').querySelectorAll('button')].forEach((el,i)=>el.onclick=()=>choose(list[i],values,-1,tier))
}
function openCatalog(){
  $('menu').hidden=true
  $('catalogTitle').textContent=L(item.base,item.title)+' · iLvl '+item.level
  $('modQuery').placeholder=L('Search all tiers, affixes and sources…','Поиск по тирам, свойствам и источникам…')
  $('modQuery').value=$('find').value
  $('modSource').innerHTML='<option value="">'+L('All sources','Все источники')+'</option>'+Object.entries(DB.pools[item.key].sources).map(([k,v])=>'<option value="'+k+'">'+html(sourceTitle(k,v))+' · '+v.rows.length+'</option>').join('')
  $('modSide').value=''
  $('modSide').options[0].text=L('All types','Все типы')
  $('modSide').options[1].text=L('Prefixes','Префиксы')
  $('modSide').options[2].text=L('Suffixes','Суффиксы')
  $('catalog').showModal()
  catalogRows()
  $('modQuery').focus()
}
function catalogRows(){
  const words=terms($('modQuery').value),side=Number($('modSide').value),source=$('modSource').value
  let count=0,locked=0
  const sections=[]
  const sources=DB.pools[item.key].sources
  for(const [k,v] of Object.entries(sources)){
    if(source&&source!==k)continue
    const title=sourceTitle(k,v)
    const rows=v.rows.map((r,j)=>k==='desecrated'?[...r.slice(0,6),-2-j]:r).filter(([s,l,en,ru,w,name,i])=>(!side||s===side)&&matchesWords(words,title,en,ru,name,l,extraTerms[item.pool[i]?.family]))
    if(!rows.length)continue
    count+=rows.length
    const content=rows.sort((a,b)=>a[0]-b[0]).map(([s,l,en,ru,w,name,i])=>{
      const g=i<=-2?Well.targets(item.key)[-i-2]:item.pool[i],high=l>item.level,linked=!!g&&!!Craft.maxAt(g,item.level)
      if(high)locked++
      const disabled=high||!linked||selected(g)
      const action=high?'iLvl '+l:!linked?L('Reference','Справка'):selected(g)?L('In group','В целях'):L('+ Target','+ Цель')
      const origin=GAME.items[name]?artName(name)+' '+html(nameOf(name)):html(name)
      const tier=k==='normal'&&g?Craft.ranked(g).findIndex(t=>t[0]===l)+1:0
      const info=[tier?'T'+tier:'',origin,l?'iLvl '+l:'',w?L('weight ','вес ')+w:''].filter(Boolean).join(' · ')
      return '<button data-index="'+i+'" data-tier="'+tier+'" '+(disabled?'disabled':'')+' class="'+(high?'locked':'')+'">'+([1,2].includes(s)?tag({side:s}):'<span></span>')+'<span>'+html(L(en,ru||en))+'<small>'+info+'</small></span><b>'+action+'</b></button>'
    }).join('')
    sections.push('<h3>'+html(title)+' · '+rows.length+'</h3>'+content)
  }
  $('catalogCount').textContent=count+L(' tier rows · ',' строк тиров · ')+locked+L(' above item level. Reference rows are outside the planner.',' выше уровня предмета. Справочные свойства не участвуют в планировании.')
  $('modRows').innerHTML=sections.join('')
  $('modRows').scrollTop=0
}
$('modSource').onchange=$('modSide').onchange=$('modQuery').oninput=catalogRows
$('modRows').onclick=e=>{
  const b=e.target.closest('button:not(:disabled)')
  if(!b)return
  const g=b.dataset.index<=-2?Well.targets(item.key)[-b.dataset.index-2]:item.pool[b.dataset.index]
  if(g.abyss)return choose(g)
  const line=b.querySelector('span:nth-child(2)').firstChild.data
  const values=(line.match(/\(\d+(?:\.\d+)?—\d+(?:\.\d+)?\)|\d+(?:\.\d+)?/g)||[]).map(x=>Number(x.match(/\d+(?:\.\d+)?/)[0]))
  choose(g,values,-1,Number(b.dataset.tier))
}
function tierLabel(t,i){
  const values=t.slice(2)
  const ranges=values.filter((_,k)=>k%2===0).map((lo,k)=>lo===values[2*k+1]?lo:lo+'–'+values[2*k+1])
  return 'T'+(i+1)+' · '+ranges.join(' / ')+(t[0]>item.level?' · iLvl '+t[0]:'')
}
function setTier(goal,n){
  goal.tier=n
  if(n){
    const t=Craft.ranked(goal.g)[n-1]
    goal.min=t[2];goal.more=t.slice(4).filter((_,i)=>!(i%2))
  }
}
function tierControl(goal){
  if(goal.g.abyss)return '<small class="wellTag">Abyss · '+goal.g.faction+'</small>'
  const rows=Craft.ranked(goal.g)
  if(!rows.length||goal.g.fixed)return ''
  return '<select class="tier" aria-label="Tier"><option value="0">'+L('Any tier','Любой тир')+'</option>'+rows.map((t,i)=>'<option value="'+(i+1)+'" '+(t[0]>item.level?'disabled':'')+' '+(goal.tier===i+1?'selected':'')+'>'+tierLabel(t,i)+'</option>').join('')+'</select>'
}
function shortcuts(){
  const choices=[
    ['PhysicalDamage','Flat phys','Физ. урон'],['LocalPhysicalDamagePercent','% Phys','% физ.'],
    ['IncreasedLife','Life','Жизнь'],['IncreaseSocketedGemLevel','Skills','Умения'],
    ['IncreasedAttackSpeed','Speed','Скорость'],['MovementVelocity','Speed','Скорость'],
    ['FireResistance','Fire res','Огонь'],['LightningResistance','Lightning res','Молния'],
    ['ColdResistance','Cold res','Холод'],['IncreasedMana','Mana','Мана'],['Strength','Str','Сила']
  ]
  $('shortcuts').replaceChildren()
  for(const [family,en,ru] of choices){
    const g=item.pool.find(x=>x.family===family&&x.tiers.length)
    if(!g||selected(g)||item.explicit.some(x=>Craft.conflicts(x.g,g)))continue
    const tier=Craft.ranked(g).findIndex(t=>t[0]<=item.level)+1
    if(!tier)continue
    const button=document.createElement('button')
    button.textContent='+ '+L(en,ru)+' T'+tier
    button.title=Craft.formatRange(g[language],Craft.ranked(g)[tier-1].slice(2))
    button.onclick=()=>choose(g,[],-1,tier)
    $('shortcuts').append(button)
    if($('shortcuts').children.length===3)break
  }
}
function drawGoals(){
  shortcuts()
  $('goals').innerHTML=goals.map((goal,i)=>{
    const g=goal.g,max=Craft.limits(g,item.level)
    const tier=goal.tier?Craft.ranked(g)[goal.tier-1]:null
    const inputs=Craft.minima(goal).map((v,j)=>'<input id="g'+i+(j?'_'+j:'')+'" type="'+(g.fixed?'hidden':'number')+'" step="'+(1/(g.scale||1))+'" min="'+(tier?tier[2+j*2]:0)+'" max="'+(tier?tier[3+j*2]:max[j])+'" value="'+v+'" aria-label="'+html(g[language])+' '+(j+1)+'" title="'+L('Maximum ','Максимум ')+max[j]+'">').join(' / ')
    return '<div class="goal">'+tag(g)+'<label for="g'+i+'">'+html(g[language])+'</label><div class="goalControls">'+tierControl(goal)+'<span class="thresholds">'+(g.fixed?'':'≥ ')+inputs+'</span></div><button aria-label="'+L('Remove modifier','Удалить свойство')+'">×</button></div>'
  }).join('')||L('<small>Search for a modifier or browse all tiers and sources.</small>','<small>Введите свойство или откройте все тиры и источники.</small>')
  ;[...$('goals').querySelectorAll('.goal')].forEach((el,i)=>{
    const tier=el.querySelector('.tier')
    if(tier)tier.onchange=e=>{setTier(goals[i],Number(e.target.value));drawGoals()}
    el.querySelectorAll('input').forEach((field,j)=>field.oninput=e=>{
      if(j)goals[i].more[j-1]=Number(e.target.value)
      else goals[i].min=Number(e.target.value)
      recalc(true)
    })
    el.querySelector('button').onclick=()=>{goals.splice(i,1);drawGoals()}
  })
  recalc(true)
}
function step(s,i){
  if(s.reveal||s.block||s.clear)return WellUI.step(s,i)
  let text=L('Minimum ','Минимум ')+html(Craft.fill(s.goal.g[language],Craft.minima(s.goal)))+'.'
  if(s.description)text=(s.replace?L('Replace ','Замените ')+html(s.replace)+'. ':'')+html(s.description)+' '+text
  if(s.early!=null)text=L('Immediate hit ','Цель сразу ')+pct(s.early)+L('. Group still open ','. Группа свободна ')+pct(s.open)+'.'
  if(s.range)text=(s.upgrade?L('Magic → Rare. ','Волшебный → редкий. '):s.onlyOpen?L('If still open, ','Если группа свободна, '):'')+html(Craft.formatRange(s.goal.g[language],s.range))+'.'
  if(s.removal){
    text+='<br>'+L('Hit ','Свойство ')+pct(s.roll)+L(' · Keep selected mods ',' · Сохранение отмеченных свойств ')+pct(s.survival)
    text+='<div class="risk">'+L('Removes one modifier','Удаляется одно свойство')+s.removal.map(x=>'<div class="'+(x.keep?'loss':'')+'">'+pct(x.p)+' · '+html(x.text)+'</div>').join('')+'</div>'
  }
  if(!s.lo&&s.early==null&&s.p<1)text+=L(' Stop on a miss.',' При промахе остановитесь.')
  const omen=s.omen?'<small class="omen">'+artName(s.omen)+' '+html(nameOf(s.omen))+'</small>':''
  return '<div class="step"><div class="num">'+(i+1)+'</div>'+artName(s.name)+'<div class="text">'+omen+'<div class="name">'+html(nameOf(s.name))+'</div><small>'+text+'</small></div><div class="odds '+(s.p===1?'ok':'')+'">'+pct(s.p)+'<small>'+money(s.price)+'</small></div></div>'
}
function compareSlams(orb='Exalted Orb',choice=0){
  const container=$('slamCompare')
  if(!container)return
  const routes=Bench.slams(item,goals,priceTable(),orb)
  const row=routes[choice]
  if(!row){container.innerHTML='';return}
  const {direct,after,upgrade,bone,omen,cost,total}=row
  const price=n=>Number.isFinite(n)?money(n):L('price missing','нет цены')
  const roll=r=>'<strong>'+pct(r.p)+'</strong><small>'+num(r.good)+' / '+num(r.total)+'</small>'
  const name=n=>artName(n)+' '+html(nameOf(n))
  const options=['Exalted Orb','Greater Exalted Orb','Perfect Exalted Orb'].filter((n,i)=>item.level>=[0,35,50][i])
  container.innerHTML='<div class="row"><b>'+L('Desecration → Slam','Осквернение Бездны → Сфера возвышения')+'</b><select id="slamOrb">'+options.map(n=>option(n,nameOf(n),orb)).join('')+'</select></div>'+
    (upgrade?'<small>'+L('First upgrade to Rare with ','Сначала улучшите до редкого через ')+name(upgrade)+'</small>':'')+
    '<div class="slamGrid"><div>'+L('Direct slam','Сразу')+roll(direct)+price(cost)+'</div><div>'+L('After Well choice','После выбора в колодце')+roll(after)+price(total)+'</div></div>'+
    '<div class="boneCost">'+name(bone)+(omen?' + '+name(omen):'')+'</div>'+
    '<small>'+L('If offered, pick this modifier at the Well of Souls','Если появится в Колодце душ, выберите это свойство')+'</small>'+
    '<select id="wellPick">'+routes.map((r,i)=>option(i,(r.upgrade?nameOf(r.upgrade)+' · ':'')+Craft.typeName(r.block.side)+' · '+r.block[language],choice)).join('')+'</select>'+
    '<small>'+L('Conditional slam odds and one-pass prices. The chance of seeing this choice is unknown. Recheck after the reveal.','Шанс сферы после выбора и цены за один проход. Шанс появления самого варианта неизвестен. Пересчитайте после раскрытия.')+'</small>'
  $('slamOrb').onchange=e=>compareSlams(e.target.value)
  $('wellPick').onchange=e=>compareSlams(orb,Number(e.target.value))
}
function budgetDetail(p,attempts,full,expected,base){
  const replacements=(attempts-1)*base
  const tries=p===1?1:Math.ceil(Math.log(.1)/Math.log1p(-p))
  const reserve=tries*full+Math.max(0,tries-1)*base
  return '<div class="budgetDetail">'+
    '<div>'+L('Avg. materials','Расходники · ср.')+' <b>'+money(Math.max(0,expected-replacements))+'</b></div>'+
    '<div>'+L('Avg. bases','Замены · ср.')+' <b>'+(p<1&&replacementEx==null?L('Excluded','Не учтены'):money(replacements))+'</b></div>'+
    '<div title="'+L('Full cost of every attempt, including replacement bases. Actual spend can be lower.','Полная цена всех попыток и замен. Фактический расход может быть ниже.')+'">'+L('90% reserve','Запас на 90%')+' · '+num(tries)+'× <b>'+money(reserve)+'</b></div></div>'
}
function recalc(reset=false){
  if(reset){$('ask').value='';$('unit').value=currency}
  $('costMode').classList.toggle('active',mode==='cost')
  $('chanceMode').classList.toggle('active',mode==='chance')
  plan=null;url=null
  let comparison
  try{
    if(!quote)throw Error(L('Refresh prices or select a different league.','Обновите курсы или выберите другую лигу.'))
    for(const goal of goals)if(goal.tier){
      const t=Craft.ranked(goal.g)[goal.tier-1]
      if(Craft.minima(goal).some((v,i)=>v<t[2+i*2]||v>t[3+i*2]))throw Error(L('Stay within the selected range or choose Any tier. ','Укажите значение в пределах тира или выберите «Любой тир». ')+tierLabel(t,goal.tier-1))
    }
    const base=replacementEx??0
    comparison=Well.compare(item,goals,priceTable(),base,mode,WellUI.settings())
    plan=comparison.best
    if(!plan)throw comparison.error||Error(WellUI.reason())
    const kept=item.explicit.filter(m=>m.keep&&!goals.some(x=>x.g===m.g))
    url=Craft.market(item,[...goals,...kept.map(m=>({g:m.g,min:m.value,more:m.values.slice(1)}))],quote.league)
    const {p,expected,full,attempts,guarantee,steps,done}=plan
    const verdict=plan.well&&!plan.well.block?L('Well estimate · three offers per reveal. Check the assumptions in Desecration.','Оценка колодца · три варианта за раскрытие. Условия в разделе «Десекрейт».'):!steps.length?L('All targets are already present.','Все цели уже есть на предмете.'):p===1?L('Guaranteed in this model. Even the lowest roll meets your target.','Гарантировано в этой модели. Даже минимальное значение подходит.'):guarantee?L('A guaranteed path exists. Select Best odds.','Есть гарантированный путь. Выберите «Выше шанс».'):L('No guaranteed route among the methods checked.','Среди проверенных вариантов нет гарантированного.')
    const metrics=[[plan.well&&!plan.well.block?L('Est. success','Шанс · оценка'):L('Success','Шанс прохода'),pct(p)],[L('Full attempt','Весь проход'),amount(full)],[L('Avg. to success','До успеха · ср.'),amount(expected)]]
    $('plan').innerHTML='<div class="metrics">'+metrics.map(([label,v],i)=>'<div><span class="label">'+label+'</span><b class="'+(i&&v.length+currency.length>10?'long':'')+'">'+v+(i?' <em>'+currency+'</em>':'')+'</b></div>').join('')+'</div>'+
    budgetDetail(p,attempts,full,expected,base)+
    '<div class="verdict '+(p===1?'ok':'')+'">'+verdict+(p<1&&!base?'<small>'+L('Add a replacement price to include failed bases.','Задайте цену замены, чтобы учесть потерю базы.')+'</small>':'')+'</div>'+
    (done.length?'<small>'+L('Already met: ','Уже выполнено целей: ')+done.length+'</small>':'')+
    steps.map(step).join('')+'<div id="wellCompare"></div><div id="slamCompare"></div>'+
    '<details><summary>'+L('Calculation · ','Расчёт · ')+num(attempts)+L(' attempts on average',' попыток в среднем')+'</summary>'+
    L('Restart with an equivalent item after a miss. Expected replacement spend is ','При промахе начинаем заново с равноценной вещи. Средняя стоимость замен ')+money((attempts-1)*base)+'. '+
    L('The initial base is owned. Costs are weighted by the chance of reaching each step. No resale.','Первая вещь уже есть. Расход взвешен по шансам дойти до каждого шага. Без перепродажи.')+'<br>'+
    steps.map((s,i)=>L('Step ','Шаг ')+(i+1)+' · '+html(nameOf(s.name))+' · '+(s.reveal?L('Well cycles · ','Циклы колодца · ')+s.reveal.n+' × '+pct(s.reveal.q):s.block?L('Fill opposite side','Занять противоположную сторону'):s.clear?L('Remove Desecrated modifier','Удалить свойство Бездны'):s.description?html(s.description):s.total?L('eligible weight ','подходящий вес ')+num(s.good)+' / '+num(s.total):s.range?html(Craft.formatRange(s.goal.g[language],s.range)):L('branch on first roll','ветвление после первого броска'))+'.').join('<br>')+
    '<br>PoE2DB · '+DB.date+' · '+L('90% reserve covers full attempts plus replacements. Rolls use the selected minimum or better.','Запас на 90% покрывает полные попытки и замены. Подходят выбранные минимумы и выше.')+'</details>'
  }catch(e){$('plan').innerHTML='<div class="verdict">'+html(e.message)+'</div>'}
  WellUI.render(comparison)
  if(plan)compareSlams()
  if((plan?.steps.some(s=>s.total)||$('slamOrb'))&&item.pool.every(g=>g.tiers.every(t=>t[1]===1))){
    $('plan').insertAdjacentHTML('beforeend','<small class="caution">'+L('Estimate only. PoE2DB lists weight 1 for every base tier in this class. Actual roll odds may differ.','Оценка. У всех обычных тиров класса в PoE2DB вес 1. Реальные шансы могут отличаться.')+'</small>')
  }
  for(const [i,goal] of goals.entries()){
    if(goal.g.family!=='IncreaseSocketedGemLevel')continue
    for(const g of item.pool.filter(m=>m!==goal.g&&m.family===goal.g.family&&m.perfect&&Craft.maxAt(m,item.level))){
      const n=g.perfect[0][0],button=document.createElement('button')
      button.className='alternate'
      button.innerHTML=artName(n)+'<span>'+L('Alternative · ','Другой мод · ')+html(nameOf(n))+'<small>'+html(Craft.formatRange(g[language],Craft.essenceRange(g.perfect[0])))+'</small></span><b>'+L('Switch','Выбрать')+'</b>'
      button.onclick=()=>choose(g,[],i)
      $('plan').append(button)
    }
  }
  $('trade').disabled=!url
  compare()
}
function compare(){
  const value=toEx(Number($('ask').value),$('unit').value)
  if(plan&&$('ask').value&&!Number.isFinite(value)){
    $('comparison').textContent=L('This listing currency has no exchange rate.','Нет курса валюты предложения.')
    return
  }
  if(plan?.p<1&&replacementEx==null&&value>plan.expected){
    $('comparison').textContent=L('Materials alone cost less. Add the price of a replacement base to compare total costs.','Расходники дешевле. Укажите цену замены базы для сравнения итогов.')
    return
  }
  const diff=value-plan?.expected
  $('comparison').textContent=!plan?L('Choose reachable targets first.','Сначала выберите достижимые цели.'):!(value>0)?(!url?L('Missing Trade filters. Enter a manual price.','Нет фильтров Trade. Введите цену вручную.'):L('Type or paste a listing price, e.g. 2.5 chaos.','Введите или вставьте цену лота, например 2,5 chaos.')):Math.abs(diff)<1e-10?L('About the same cost.','Цены примерно равны.'):(diff>0?L('Crafting saves an average of ','Крафт в среднем дешевле на '):L('Buying saves an average of ','Покупка дешевле в среднем на '))+money(Math.abs(diff))+'.'
}
function rates(){
  const divisor=quote?.prices['Divine Orb']
  const cross=divisor&&quote?.prices['Chaos Orb']?' · 1 div ≈ '+num(divisor/quote.prices['Chaos Orb'])+' chaos ≈ '+num(divisor)+' ex':''
  $('rates').textContent=quote?'poe.ninja · '+(quote===SNAPSHOT?L('snapshot ','снимок '):L('updated ','обновлено '))+new Date(quote.at).toLocaleString(L('en-US','ru-RU'),{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})+cross:L('No prices','Нет курсов')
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
  const p=Money.exchange(data.markets)
  if(!(p['Regal Orb']>0))throw Error('Missing currency market')
  quote={league:data.league,at:data.at,prices:p}
  syncCurrency();rates();recalc();if($('bench').open)renderLibrary()
  if(currency!==preferred)notify(L('Exchange rate unavailable. Showing ex.','Курс недоступен. Расчёт в ex.'))
}
$('import').onclick=()=>paste()
$('apply').onclick=()=>loadItem($('raw').value)
$('example').onclick=()=>loadItem(demo,true)
$('help').onclick=()=>$('guide').showModal()
$('find').onfocus=$('find').oninput=menu
$('browse').onclick=openCatalog
$('find').onkeydown=e=>{if(e.key==='Enter')$('menu').querySelector('button')?.click()}
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.finder'))$('menu').hidden=true})
document.addEventListener('paste',e=>{
  if(document.querySelector('dialog[open]'))return
  const raw=e.clipboardData.getData('text')
  if(e.target===$('ask')){
    const offer=Money.listing(raw)
    if(offer){
      e.preventDefault()
      $('ask').value=offer.amount
      $('unit').value=offer.unit
      compare()
      return
    }
  }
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
$('cost').oninput=e=>{replacementEx=e.target.value===''?null:toEx(Number(e.target.value));recalc()}
$('ask').oninput=$('unit').onchange=compare
$('trade').onclick=()=>{if(url)openLink(url)}
$('sim').onclick=()=>openLink('https://poe2craft.com/simulator')
$('db').onclick=()=>openLink('https://poe2db.tw/'+L('us','ru')+'/'+item.key)
$('ninja').onclick=()=>openLink('https://poe.ninja/poe2/economy')
$('update').onclick=()=>{$('update').disabled=true;notify(L('Checking GitHub Releases…','Проверяю релизы GitHub…'));send('update')}
$('refresh').onclick=refresh
$('league').onchange=()=>{quote=$('league').value===SNAPSHOT.league?SNAPSHOT:null;replacementEx=example?1:null;syncCurrency();recalc(true);refresh()}
$('minimize').onclick=()=>send('min')
$('exit').onclick=()=>send('exit')
$('drag').onmousedown=e=>{if(e.button===0)send('drag')}
if(host)host.addEventListener('message',e=>{
  const d=e.data
  if(d.updateDone)$('update').disabled=false
  if(d.item)loadItem(d.item)
  if(d.error){rates();notify(d.error)}
  if(d.leagues)leagues(d.leagues.map(x=>x.id))
  if(d.markets)try{prices(d)}catch{rates();notify(L('Could not read prices.','Не удалось разобрать котировки.'))}
})
else document.querySelectorAll('.native').forEach(el=>el.hidden=true)
$('language').onclick=()=>{
  const listing=$('ask').value,unit=$('unit').value
  globalThis.language=L('ru','en')
  localStorage.setItem('language',language)
  translate();syncCurrency();rates();showItem();$('ask').value=listing;$('unit').value=unit;compare()
}
leagues([]);syncCurrency();rates();loadItem(demo,true)
if(host){send('ready');refresh()}
