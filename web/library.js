'use strict'
const stock=Object.keys(GAME.items)
const categories=['Omens','Currency','Essences','Abyss','Breach','Conquerors of Wraeclast','Corruption','Delirium','Expedition','Verisium','Runes','Soul Cores','Idols','Augment','Legacy']
const groups={desecrated:'Abyss · Desecrated Modifiers',breach_otherworldly:'Breach · Otherworldly',breach_caster:'Breach · Caster',breach_minion:'Breach · Minion',bloodmark:'Bloodmarks',corrupted:'Corruption',corruption_upgrade:'Corruption · Upgraded',perfect_essence:'Perfect Essence',rotmother:"Rotmother’s Ducat",socketable:'Augment',bonded:'Bonded'}
let material='Exalted Orb',modifierOmen='',replacement=0,basket=new Map()
function option(value,text,selected){
  return '<option value="'+html(value)+'" '+(value===selected?'selected':'')+'>'+html(text)+'</option>'
}
function linePrice(n){
  const v=priceTable()[n]
  return v?money(v):'—'
}
function selectMaterial(name){
  material=name;modifierOmen='';replacement=0
  $('focusPool')?.remove()
  renderLibrary()
  document.querySelector('.focus').scrollTop=0
}
function showBench(){
  $('benchTitle').textContent=L('Workbench','Мастерская')
  $('search').placeholder=L('Search '+stock.length+' items…','Поиск · '+stock.length+' предметов…')
  $('benchBase').textContent=L(item.base,item.title)+' · '+L(Craft.rarities[item.rarity],['Обычный','Волшебный','Редкий'][item.rarity])+' · iLvl '+item.level
  $('category').innerHTML=option('',L('All items','Все предметы'),'')+categories.map(c=>option(c,c+' · '+stock.filter(n=>GAME.items[n].category===c).length)).join('')
  $('search').value=''
  $('bench').showModal()
  selectMaterial(item.rarity===0?'Orb of Transmutation':item.rarity===1?'Regal Orb':'Exalted Orb')
  $('search').focus()
}
function renderList(){
  const q=Craft.lower($('search').value).split(/\s+/)
  const category=$('category').value
  const p=priceTable()
  const matches=stock.filter(n=>{
    const v=GAME.items[n]
    return (!category||v.category===category)&&q.every(w=>Craft.lower([n,v.ru,v.category,v.effect,v.desc].join(' ')).includes(w))
  })
  matches.sort((a,b)=>Number(!Craft.lower(nameOf(a)+' '+a).includes(q.join(' ')))-Number(!Craft.lower(nameOf(b)+' '+b).includes(q.join(' ')))||nameOf(a).localeCompare(nameOf(b),language))
  $('results').innerHTML=matches.map(n=>'<button data-name="'+html(n)+'" class="'+(n===material?'selected':'')+'">'+artName(n).replace('<img','<img loading="lazy"')+'<span>'+html(nameOf(n))+'</span><small>'+(p[n]?money(p[n]):'—')+'</small></button>').join('')||'<small>'+L('No items found','Ничего не найдено')+'</small>'
}
function renderLibrary(){
  renderList()
  const v=GAME.items[material]
  $('materialIcon').src=artFor(v.img)
  $('materialName').textContent=nameOf(material)
  $('effect').textContent=L(v.effect,v.desc||v.effect)||L('See PoE2DB for this item.','Описание доступно на PoE2DB.')
  const omens=Bench.omens(material)
  const old=$('focusPool')?.value
  const unit=()=>priceTable()[material]?inputAmount(priceTable()[material]):''
  const related=material.startsWith('Omen of ')?stock.filter(k=>Bench.omens(k).includes(material)):[]
  $('controls').innerHTML=(omens.length?'<select id="omen">'+option('',L('No Omen','Без предзнаменования'),modifierOmen)+omens.map(n=>option(n,nameOf(n),modifierOmen)).join('')+'</select>':'')+
    (related.length?'<select id="related">'+option('',L('Pair with currency…','Выберите валюту…'),'')+related.map(n=>option(n,nameOf(n))).join('')+'</select>':'')+
    (v.effect.includes('Forgemark')&&item.explicit.length?'<select id="replace">'+item.explicit.map((x,i)=>option(i,x.text,replacement)).join('')+'</select>':'')+
    '<select id="focusPool">'+option('',L('Current action','Текущее действие'),old)+Object.keys(GAME.pools[item.key]).map(k=>option(k,groups[k],old)).join('')+'</select>'
  if($('omen'))$('omen').onchange=e=>{modifierOmen=e.target.value;$('focusPool').value='';renderLibrary()}
  if($('related'))$('related').onchange=e=>{if(e.target.value){modifierOmen=material;material=e.target.value;renderLibrary()}}
  if($('replace'))$('replace').onchange=e=>{replacement=+e.target.value;showOutcomes()}
  $('focusPool').onchange=showOutcomes
  $('budget').innerHTML='<label>'+L('Unit price','Цена за шт.')+' <input type="number" step="any" min="0" id="manual" placeholder="—" value="'+(unit())+'"> '+currency+'</label><span id="pair"></span><button class="gold" id="addCost">'+L('+ Budget','+ В смету')+'</button>'
  $('manual').onchange=e=>{
    const manual=overrides[$('league').value]??={}
    const n=Number(e.target.value)
    if(n>0&&Number.isFinite(n))manual[material]=toEx(n)
    else delete manual[material]
    e.target.value=unit()
    recalc();renderList();renderBasket()
  }
  $('addCost').onclick=()=>{
    for(const n of [material,modifierOmen].filter(Boolean))basket.set(n,(basket.get(n)||0)+1)
    renderBasket()
  }
  renderBasket();showOutcomes()
}
function showOutcomes(){
  const k=$('focusPool').value
  const odds=k?{rows:GAME.pools[item.key][k].map(x=>({label:L(x[0],x[1]||x[0]),side:x[3],source:x[6],level:x[2]})),note:L('Reference pool for this base. Includes locked tiers.','Справочный пул базы, включая недоступные тиры.')}:
    Bench.estimate(item,material,modifierOmen,replacement,WellUI.settings().mix)
  $('summary').innerHTML=(modifierOmen?'<div class="omen">'+artName(modifierOmen)+' '+html(nameOf(modifierOmen))+' · '+linePrice(modifierOmen)+'</div>':'')+
    '<div class="'+(odds.warning?'bad':'')+'">'+html(odds.warning||odds.note||'')+'</div>'
  const row=r=>{
    const label=r.label||r.g[language]
    const goal=goals.find(x=>x.g===r.g)
    const details=r.eligible?.map(([lv,w,...range])=>'<small>iLvl '+lv+' · '+html(Craft.formatRange(label,range))+' · '+pct(r.p*w/r.weight)+'</small>').join('')
    const chance=r.p==null?'':pct(r.p)
    const content='<span>'+([1,2].includes(r.side||r.g?.side)?tag(r.g||r):'')+' '+html(label)+(r.source?' · '+html(nameOf(r.source)):'')+'</span><b>'+chance+(r.level?' iLvl '+r.level:'')+'</b>'
    return details?'<details class="'+(goal?'target':'')+'"><summary>'+content+'</summary>'+details+'</details>':'<div class="resultLine">'+content+'</div>'
  }
  $('outcomes').innerHTML=(odds.removals?'<div class="label">'+L('Removal','Удаление')+'</div>'+odds.removals.map(row).join(''):'')+
    (odds.rows.length?'<div class="label">'+L('Modifiers','Свойства')+' · '+odds.rows.length+'</div>':'')+
    odds.rows.sort((a,b)=>Number(goals.some(x=>x.g===b.g))-Number(goals.some(x=>x.g===a.g))||(b.p||0)-(a.p||0)).map(row).join('')
}
function renderBasket(){
  const prices=priceTable()
  let cost=0,missing=0
  $('pair').textContent=modifierOmen?'+ '+linePrice(modifierOmen):''
  $('basket').innerHTML='<div class="chips">'+[...basket].map(([n,count])=>{
    if(prices[n])cost+=prices[n]*count
    else missing+=count
    return '<button data-remove="'+html(n)+'" title="'+html(nameOf(n))+'">'+artName(n)+' '+count+' ×</button>'
  }).join('')+'</div><div>'+L('Separate budget','Отдельная смета')+' · <strong>'+money(cost)+'</strong>'+(missing?' + '+missing+' '+L('unpriced','без цены'):'')+'</div><button id="empty">'+L('Clear','Очистить')+'</button>'
  $('empty').onclick=()=>{basket.clear();renderBasket()}
}
$('library').onclick=showBench
$('search').oninput=$('category').onchange=()=>{renderList();$('results').scrollTop=0}
$('results').onclick=e=>{const n=e.target.closest('button')?.dataset.name;if(n)selectMaterial(n)}
$('origin').onclick=()=>openLink('https://poe2db.tw/'+L('us','ru')+'/'+GAME.items[material].id)
$('basket').onclick=e=>{
  const n=e.target.closest('button')?.dataset.remove
  if(!n)return
  if(basket.get(n)>1)basket.set(n,basket.get(n)-1)
  else basket.delete(n)
  renderBasket()
}
