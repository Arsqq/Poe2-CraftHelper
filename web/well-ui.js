'use strict'
const WellUI=(()=>{
  let state={n:1,mix:.5,bone:'',direction:'auto',echoes:'auto',faction:''}
  let chosen='',lastKey='',report
  const label=k=>({
    standard:L('Standard craft','Обычный крафт'),block:L('Block → Slam','Блок → сфера'),
    well:L('Well of Souls','Колодец душ'),echoes:L('Well + Echoes','Колодец + Эхо')
  })[k]
  function settings(){
    if(lastKey!==item.key||state.bone&&!Well.bones(item).includes(state.bone)){
      state.bone='';state.faction='';lastKey=item.key;chosen=''
    }
    return state
  }
  const glyph=n=>artName(n)+' '+html(nameOf(n))
  const cost=v=>Number.isFinite(v)?money(v):L('No price','Нет цены')
  const row=(name,value)=>'<div class="wellLine"><span>'+name+'</span><b>'+value+'</b></div>'
  function reason(){
    const x=item.explicit.find(m=>m.desecrated)
    if(!goals.length)return L('Select a target. Search “Abyss” to see exclusive modifiers.','Выберите цель. Введите «Бездна» для поиска особых свойств.')
    if(x&&(x.keep||x.fractured||goals.some(t=>Craft.meets(x,t))))return L('A Desecrated modifier is protected. A new bone requires removing it.','Свойство Бездны защищено. Новая кость требует его удаления.')
    if(goals.filter(t=>t.g.abyss&&!item.explicit.some(m=>Craft.meets(m,t))).length>1)return L('Only one Desecrated modifier can be added.','Можно добавить только одно свойство Бездны.')
    if(item.explicit.length===6&&!x)return L('All slots are full. A bone would remove a random modifier. Free a slot first.','Все слоты заняты. Кость удалит случайное свойство. Сначала освободите слот.')
    if(!item.rarity)return L('Reach Rare first. A Normal base needs a viable upgrade through the other targets.','Сначала улучшите до редкого. Для обычной базы нужен подходящий маршрут через другие цели.')
    if(state.n>1&&!(priceTable()[Well.light]>0&&priceTable()[Well.annul]>0))return L('Set prices for Omen of Light and Orb of Annulment in Workbench.','Задайте цены Omen of Light и Orb of Annulment в Мастерской.')
    if(goals.some(t=>t.g.abyss&&Craft.minima(t).some((v,i)=>v>t.g.range[2*i+1])))return L('Minimum exceeds the Abyss roll range.','Минимум превышает диапазон свойства Бездны.')
    return L('No eligible Well route. Check slots, modifier groups, level, Omen filters and prices in Workbench.','Нет маршрута через колодец. Проверьте слоты, группы, уровень, фильтры и цены в Мастерской.')
  }
  function step(s,i){
    let text,omens=s.omen?[s.omen]:[]
    if(s.clear)text=L('Remove the current Desecrated modifier once.','Один раз удалите текущее свойство Бездны.')
    if(s.block)text=L('Fill the last '+Craft.typeName(s.block)+' slot. Any compatible choice works.','Займите последний слот типа «'+Craft.typeName(s.block)+'». Подходит любой совместимый вариант.')
    if(s.reveal){
      const w=s.reveal
      omens=w.omens
      text=html(Craft.fill(w.goal.g[language],Craft.minima(w.goal)))+
        '<br>'+L('One cycle ','Один цикл ')+pct(w.q)+' · '+money(w.cycle)+
        (w.echoes?'<br>'+L('Reroll the three offers once on a miss.','При промахе один раз смените тройку.'):'')+
        (w.n>1?'<br>'+L('After a miss use ','При промахе используйте ')+glyph(Well.light)+' + '+glyph(Well.annul)+L(' and repeat. Stop on success or after ',' и повторите. До успеха или до ')+w.n+L(' cycles.',' циклов.'):'')
    }
    return '<div class="step"><div class="num">'+(i+1)+'</div>'+artName(s.name)+'<div class="text">'+
      omens.map(n=>'<small class="omen">'+glyph(n)+'</small>').join('')+'<div class="name">'+html(nameOf(s.name))+'</div><small>'+text+'</small></div><div class="odds">'+pct(s.p)+'<small>'+(s.reveal?.n>1?L('up to ','до '):'')+cost(s.price)+'</small></div></div>'
  }
  function table(routes){
    const headers=['',L('Success','Успех'),L('Max / base','Макс. на базе'),L('Avg. to hit','До успеха')]
    return '<div class="wellTable"><div>'+headers.map(t=>'<span>'+t+'</span>').join('')+'</div>'+
      routes.map((r,i)=>'<button data-route="'+r.kind+'" class="'+(!i?'winner':'')+'"><span>'+(!i?'◆ ':'')+label(r.kind)+'</span><b>'+pct(r.p)+'</b><span>'+cost(r.full)+'</span><span>'+cost(r.expected)+'</span></button>').join('')+'</div>'
  }
  function controls(){
    const sel=(key,title,pairs)=>'<label>'+title+'<select id="well-'+key+'" data-key="'+key+'">'+pairs.map(([v,t])=>'<option value="'+html(v)+'" '+(state[key]===v?'selected':'')+'>'+html(t)+'</option>').join('')+'</select></label>'
    const auto=L('Auto','Авто')
    const opts=[['auto',auto],['always',L('Always','Всегда')],['never',L('Never','Никогда')]]
    $('wellTitle').textContent=L('Desecration','Десекрейт')+' · '+L(item.base,item.title)
    $('wellControls').innerHTML='<label>'+L('Max cycles per base','Циклов на базе')+'<input data-key="n" id="well-n" type="number" step="1" min="1" max="1000" value="'+state.n+'"></label>'+
      sel('bone',L('Bone','Кость'),[['',auto],...Well.bones(item).map(n=>[n,nameOf(n)])])+
      sel('direction',L('Force target side','Выбор стороны'),[['auto',auto],['on',L('Force if needed','Если нужно')],['off',L('No Omen','Без предзнаменования')]])+
      sel('faction',L('Lich Omen','Предзнаменование лича'),[['',auto],['none',L('None','Без лича')],...Object.entries(Well.lich).map(([v,n])=>[v,nameOf(n)])])+
      sel('echoes',nameOf(Well.echo),opts)+
      '<label>'+L('Assumed Abyss share, %','Доля Бездны в модели, %')+'<input data-key="mix" id="well-mix" type="number" min="1" max="99" step="1" value="'+Math.round(100*state.mix)+'"></label>'
    for(const input of $('wellControls').querySelectorAll('[data-key]')){
      const update=()=>{
        if(!input.checkValidity()||!input.value&&input.tagName==='INPUT')return
        const k=input.dataset.key
        state[k]=k==='mix'?Number(input.value)/100:k==='n'?Number(input.value):input.value
        recalc()
      }
      input.oninput=update
      input.onchange=()=>{
        if(input.tagName==='INPUT'&&(!input.checkValidity()||!input.value))input.value=input.dataset.key==='n'?state.n:Math.round(state.mix*100)
        update()
      }
    }
  }
  function breakdown(r){
    const w=r.well
    let body='<h3>'+label(r.kind)+'</h3>'
    body+='<div class="wellPath">'+r.steps.map(s=>[s.omen,...s.reveal?.omens||[],s.name].filter(Boolean).map(glyph).join(' + ')).join(' → ')+'</div>'
    if(w&&!w.block){
      const headers=[L('One reveal','Одна тройка'),L('One cycle','Один цикл'),L('Up to ','До ')+w.n+L(' cycles',' циклов')]
      body+='<div class="wellStats">'+[w.single*w.side,w.q,w.p].map((p,i)=>'<div>'+headers[i]+'<strong>'+pct(p)+'</strong></div>').join('')+'</div>'+
        '<small>'+html(Craft.fill(w.goal.g[language],Craft.minima(w.goal)))+' · '+Craft.typeName(w.goal.g.side)+' '+pct(w.side)+' · '+w.groups+L(' eligible groups. Odds above start after setup.',' доступных групп. Эти шансы указаны после подготовки.')+'</small>'+
        row(L('One bone + active Omens','Кость и активные предзнаменования'),cost(w.cycle))+
        (w.n>1?row(glyph(Well.light)+' + '+glyph(Well.annul),cost(w.reset)):'')+
        row(L('Average bones / resets before stopping','В среднем костей / сбросов до остановки'),num(w.cycles)+' / '+num(w.resets))+
        (w.n>1?'<small>'+L('Reset only after a failed cycle, never after the final miss. Stop immediately on success.','Сброс только между неудачными циклами. После успеха или последнего промаха расходы прекращаются.')+'</small>':'')
    }else if(w?.block)body+='<small>'+L('Filling the last opposite slot leaves only the target side for the slam.','Последний слот противоположной стороны занят. Сфера добавит свойство только нужного типа.')+'</small>'
    if(w&&!w.block&&w.n>1){
      const samples=[...new Set([1,2,3,5,10,20,50,100,250,500,w.n])].filter(x=>x<=w.n)
      body+='<details><summary>'+L('Chance and cost by cycle limit','Шанс и расходы по числу циклов')+'</summary>'+
        '<div class="wellTable"><div><span>N</span><span>'+L('Hit','Шанс')+'</span><span>'+L('Average','Среднее')+'</span><span>'+L('Maximum','Максимум')+'</span></div>'+
        samples.map(i=>{
          const a=Well.attempts(w.single,w.side,i,w.cycle,w.reset,w.echoes)
          return '<div><span>'+i+'</span><b>'+pct(a.p)+'</b><span>'+cost(a.average)+'</span><span>'+cost(a.max)+'</span></div>'
        }).join('')+'</div><small>'+L('Well only, excluding setup.','Только колодец, без подготовки.')+'</small></details>'
    }
    return body+row(L('Expected spend on this base, including setup','Средний расход на этой базе с подготовкой'),cost(r.spend))+
      row(L('Maximum spend on this base','Максимальный расход на этой базе'),cost(r.full))+
      row(L('Average to success with restarts','До успеха с повторами в среднем'),cost(r.expected))
  }
  function details(){
    const routes=report?.routes||[]
    const r=routes.find(x=>x.kind===chosen)||routes.find(x=>x.well&&!x.well.block)||routes[0]
    const summary=routes.length?table(routes)+'<small>'+L('◆ Recommended for ','◆ Рекомендация для режима ')+(mode==='cost'?L('lowest expected cost','минимального расхода'):L('best chance on one base','максимального шанса на одной базе'))+L('. Select a row to inspect it.','. Нажмите строку для подробностей.')+'</small>':''
    const destructive=goals.length===1?Well.putrefaction(item,goals[0],priceTable(),state.mix):[]
    const putrid='<details class="putrid"><summary>'+glyph(Well.putrid)+' · '+L('Destructive','Необратимо')+'</summary>'+
      L('Replaces all modifiers, creates up to 6 hidden modifiers and corrupts the item. Excluded from recommendations and retries.','Заменяет все свойства, создаёт до 6 скрытых свойств и оскверняет предмет. Исключено из рекомендаций и повторов.')+
      (destructive.length?'<p>'+L('Hypothetical independent reveals with 1 / 2 / 3 slots on the target side. Slot counts are unknown.','Оценка для 1 / 2 / 3 независимых раскрытий нужной стороны. Число слотов неизвестно.')+'</p>'+destructive.map(x=>row(nameOf(x.bone)+' · '+cost(x.price),x.chances.map(pct).join(' / '))).join(''):L(' Requires a Rare item with one target and no protected, Fractured or Desecrated modifiers.',' Нужен редкий предмет с одной целью без защищённых, расколотых и уже добавленных свойств Бездны.'))+'</details>'
    $('wellResults').innerHTML=summary+(!routes.some(x=>x.well&&!x.well.block)?'<p class="bad">'+html(reason())+'</p>':'')+
      (r?'<article>'+breakdown(r)+'</article>':'')+
      '<small class="wellModel">'+L('Estimate, not verified game odds. One hidden side (50/50 if both are open), three choices without repeating a family. The assumed share splits ordinary and Abyss draws when both pools are available. Each uses tier weights. A Lich reserves the first choice. Echoes repeats the reveal independently on the same side.','Оценка модели. Одна сторона (50/50 при двух свободных), три варианта без повтора группы. Заданная доля делит броски между обычным пулом и Бездной, когда доступны оба. Внутри учитываются веса тиров. Лич занимает первое предложение. Эхо даёт независимую тройку той же стороны.')+'</small>'+
      '<small>'+L('After the cap a failed plan starts over on a replacement base. ','После лимита неудачный план начинается на другой базе. ')+(replacementEx==null?L('Replacement price excluded.','Стоимость замены не учтена.'):L('Base price ','Цена базы ')+money(replacementEx))+'</small>'+putrid
  }
  function open(kind=''){
    chosen=kind;controls();details()
    if(!$('wellDialog').open)$('wellDialog').showModal()
  }
  function render(comparison){
    report=comparison
    $('wellOpen').innerHTML=artName(Well.light)+' '+L('Desecration','Десекрейт')+' <span>'+(state.n===1?L('1 cycle','1 цикл'):L('Up to ','Лимит · ')+state.n)+' · '+L('Compare paths','Сравнить пути')+' ↗</span>'
    const routes=report?.routes||[]
    if($('wellCompare')&&routes.some(x=>x.well)){
      $('wellCompare').innerHTML='<small>'+L('◆ Recommended · estimated per base','◆ Рекомендация · оценка на одной базе')+'</small>'+table(routes)
      $('wellCompare').onclick=e=>{const b=e.target.closest('button');if(b)open(b.dataset.route)}
    }
    if($('wellDialog').open)details()
  }
  document.getElementById('wellOpen').onclick=()=>open()
  document.getElementById('wellResults').onclick=e=>{
    const button=e.target.closest('button[data-route]')
    if(button){chosen=button.dataset.route;details()}
  }
  return {settings,reason,step,render}
})()
