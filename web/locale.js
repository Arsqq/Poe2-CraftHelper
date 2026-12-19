'use strict'
globalThis.language=localStorage.getItem('language')==='ru'?'ru':'en'
const L=(en,ru)=>language==='en'?en:ru
const nameOf=name=>L(name,GAME.items[name]?.ru||name)
const artFor=path=>'art/'+path+'.webp'
const artName=(name,cls='orb')=>GAME.items[name]?'<img class="'+cls+'" alt="" src="'+artFor(GAME.items[name].img)+'">':''
const translations={
'↑ Обновить':'↑ Update',
'Копировать':'Copy item','Один Ctrl+C заменит содержимое буфера. Оверлей один раз прочитает новое описание.':'One Ctrl+C replaces the clipboard. CraftHelper reads the new description once.','Лига':'League','Обновить курсы poe.ninja':'Refresh poe.ninja prices','Как пользоваться':'How to use','Свернуть':'Minimize','Закрыть':'Close',
'Предмет':'Item','Вставить текст':'Paste item','ПРИМЕР':'EXAMPLE','Желаемые свойства':'Target Modifiers','Очистить':'Clear','Здоровье, огонь, speed…':'Maximum Life, Cold Resistance…','Поиск модов':'Search modifiers','Все моды':'All mods','Все свойства':'All modifiers','Цена замены базы':'Replacement cost','за такую же вещь при неудаче':'per equivalent base after a miss',
'План крафта':'Crafting Plan','Дешевле':'Lowest cost','Выше шанс':'Best odds','Крафт или покупка?':'Craft or buy?','Сравнить на Trade ↗':'Compare on Trade ↗','Цена готовой вещи':'Listing price','Валюта':'Currency',
'Импорт предмета':'Import item','Наведите курсор на вещь в игре и нажмите':'Hover an item in the game and press','. Вставьте текст на русском или английском.':'. Paste the English or Russian item description below.','Редкость: …':'Rarity: …','Загрузить пример':'Load example','Разобрать предмет':'Import item'
}
const guides=[
'Hover an item in Path of Exile 2 and press Ctrl+Q. One Ctrl+C replaces the clipboard. CraftHelper reads the new description once. Press Esc to minimize or paste item text manually.',
'Choose a tier and refine the minimum within its range. T1 is the strongest known tier. Keep marks a modifier you need to retain. Rare items can have three Prefixes and three Suffixes. Implicit modifiers do not count toward explicit targets.',
'Lowest cost minimizes expected spending. Best odds prioritizes success in one pass. Stop on a miss and import the new result. The estimate assumes a fresh equivalent item after each miss.',
'Compare orbs, Essences and Omens. Desecration shows the slam chance after the indicated Well choice. The chance to see that choice is unknown. Open Workbench for replacement, league mechanics and conditional outcomes. Manual materials have a separate budget. Tier values are assumed uniform.',
'Trade opens in your browser. CraftHelper cannot read the page. Check the league, base and filters. The initial item is already owned. Replacement cost defaults to zero. Select div, chaos or ex above the plan or in Workbench. Type or paste listing prices in the seller’s currency. Click Update to check GitHub for a new build.'
]
const bindings=[]
for(const el of document.querySelectorAll('body *:not(script)')){
  for(const node of el.childNodes){
    if(node.nodeType!==3||!translations[node.data.trim()])continue
    const ru=node.data
    bindings.push(()=>node.data=L(ru.replace(ru.trim(),translations[ru.trim()]),ru))
  }
  for(const attr of ['title','placeholder','aria-label']){
    const ru=el.getAttribute(attr)
    if(translations[ru])bindings.push(()=>el.setAttribute(attr,L(translations[ru],ru)))
  }
}
document.querySelectorAll('#guide p').forEach((el,i)=>{
  const ru=el.innerHTML
  bindings.push(()=>el.innerHTML=L(guides[i],ru))
})
function translate(){
  document.documentElement.lang=language
  for(const fn of bindings)fn()
  document.getElementById('language').textContent=language.toUpperCase()
  document.getElementById('library').textContent=L('Workbench','Мастерская')
  window.chrome?.webview?.postMessage('language|'+language)
}
translate()
