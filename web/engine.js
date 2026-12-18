'use strict'
globalThis.Craft=(()=>{
  const lower=s=>s.toLowerCase().replace(/ё/g,'е').replace(/\s+/g,' ').trim()
  const bases=Object.entries(DB.pools).flatMap(([key,p])=>p.bases.map(names=>({key,names})))
  const rarities=['Обычный','Волшебный','Редкий']
  const rarityNames=[['normal','обычн'],['magic','магическ','волшебн'],['rare','редк']]
  const fail=msg=>{throw Error(msg)}
  const typeName=side=>side===1?'Префикс':'Суффикс'
  function parse(raw){
    if(raw.length>16000)fail('Слишком длинный текст предмета.')
    const parts=raw.trim().replace(/\r/g,'').split(/^-{5,}\s*$/m).map(s=>s.trim())
    const header=parts[0].split('\n').map(s=>s.trim())
    const i=header.findIndex(s=>/^(rarity|редкость):/i.test(s))
    if(i<0) fail('Скопируйте описание предмета из игры через Ctrl+C. Нужна строка «Редкость».')
    if(/^(corrupted|mirrored|unidentified|осквернено?|отражено?|неопознано?|расколото|split locked|sanctified|освящено?)\s*$/im.test(raw))fail('Для этого состояния предмета обычный крафт не рассчитан.')
    const rarity=rarityNames.findIndex(list=>list.some(k=>lower(header[i].split(':')[1]).startsWith(k)))
    if(rarity<0) fail('Поддерживаются обычные, магические и редкие предметы.')
    const base=header.at(-1), name=lower(base)
    let possible=bases.filter(b=>b.names.some(n=>lower(n)===name))
    if(!possible.length && rarity===1){
      possible=bases.filter(b=>b.names[0]!=='Ring'&&b.names.some(n=>name.includes(lower(n))&&n.length>=5))
      possible.sort((a,b)=>Math.max(...b.names.filter(n=>name.includes(lower(n))).map(n=>n.length))-Math.max(...a.names.filter(n=>name.includes(lower(n))).map(n=>n.length)))
      if(possible.length)possible=possible.filter(b=>b.names[0]===possible[0].names[0])
    }
    if(!possible.length||new Set(possible.map(b=>b.key)).size>1)fail('Не удалось однозначно определить базу «'+base+'». Выберите другую вещь.')
    const {key,names}=possible[0], pool=DB.pools[key].mods
    const levelLine=/^(?:Item Level|Уровень предмета):\s*(\d+)/im
    const level=Number(raw.match(levelLine)?.[1])
    if(!(level>=1&&level<=100)) fail('Нужен уровень предмета от 1 до 100 (Item Level).')
    const explicit=[], implicit=[]
    let side=0
    const template=s=>lower(s).replace(/[+\-]?(?:\d+[.,]?\d*)/g,'#').replace(/\+#/g,'#')
    for(let text of parts.slice(parts.findIndex(s=>levelLine.test(s))+1).join('\n').split('\n')){
      text=text.trim()
      if(!text || /^(note|примечание|цена|требуется|sockets|гнезда|гнёзда):/i.test(text))continue
      if(/^\{/.test(text)){
        side=/prefix|префикс/i.test(text)?1:/suffix|суффикс/i.test(text)?2:0
        continue
      }
      if(/\((implicit|rune|enchant|implicit modifier|собственн[^)]*|неявн[^)]*|руна|зачарован[^)]*)\)/i.test(text)){implicit.push(text);continue}
      const pretty=text.replace(/\s*\((?:fractured|расколот[а-яё]*|\d+(?:[.,]\d+)?[-–—]\d+(?:[.,]\d+)?)\)/gi,'')
      const matches=pool.filter(g=>(!side||g.side===side)&&[g.en,g.ru].some(n=>template(n)===template(pretty)))
      if(matches.length!==1)fail('Не могу определить свойство «'+text+'». Для неоднозначных модов попробуйте Ctrl+Alt+C в игре.')
      const g=matches[0]
      if(explicit.some(m=>m.g.family===g.family))fail('Повтор группы свойств. Нужен подробный текст предмета.')
      explicit.push({g,text:pretty,value:Number(pretty.match(/\d+/)?.[0])})
      side=0
    }
    const cap=[0,1,3][rarity]
    if([1,2].some(s=>explicit.filter(m=>m.g.side===s).length>cap)||(!explicit.length&&rarity!==0))fail('Количество свойств не совпадает с редкостью. Проверьте полный текст и отметки implicit.')
    return {key,base:names[0],title:names[1],level,rarity,explicit,implicit,pool}
  }
  const hit=(lo,hi,min)=>Math.max(0,hi-Math.max(lo,min)+1)/(hi-lo+1)
  const maxAt=(g,lvl)=>Math.max(0,...g.tiers.filter(t=>t[0]<=lvl&&t[1]>0).map(t=>t[3]))
  function plan(item,goals,prices,baseCost=0,mode='cost'){
    const {level,pool,explicit}=item
    const done=[],todo=[]
    if(!goals.length)fail('Выберите хотя бы одно свойство.')
    if(!Number.isFinite(baseCost)||baseCost<0)fail('Укажите цену базы от 0 ex.')
    if(new Set(goals.map(x=>x.g.family)).size!==goals.length)fail('Две цели занимают одну группу свойств.')
    for(const goal of goals){
      const {g,min}=goal
      if(!pool.includes(g)||!g.target||!Number.isInteger(min)||min<1)fail('Минимум должен быть целым числом от 1.')
      const old=explicit.find(x=>x.g.family===g.family)
      if(old){
        if(old.g!==g||old.value<min)fail('Группа уже занята более слабым или другим модом. Добавлением свойств это не исправить.')
        done.push(goal)
      }else{
        const max=maxAt(g,level)
        if(min>max)fail('Для «'+g.ru+'» на уровне '+level+' максимум '+max+'. Проверьте базу и порог.')
        todo.push(goal)
      }
    }
    for(const s of [1,2])if([...explicit,...todo].filter(x=>x.g.side===s).length>3)fail(typeName(s)+': нет свободного места. На редкой вещи максимум три свойства этого типа.')
    let best=null, guarantee=false,missing=false
    const cache=new Map()
    function roll(used,sideLimit,g,min){
      const id=sideLimit+'|'+used.map(x=>x.family).sort().join(',')+'|'+g.family
      if(cache.has(id))return cache.get(id)
      const open=[1,2].filter(s=>used.filter(u=>u.side===s).length<sideLimit)
      let total=0, good=0, family=0
      for(const m of pool){
        if(!open.includes(m.side)||used.some(u=>u.family===m.family))continue
        for(const [lvl,w,lo,hi] of m.tiers){
          if(lvl>level)continue
          total+=w
          if(m.family===g.family)family+=w
          if(m===g)good+=w*hit(lo,hi,min)
        }
      }
      const result={p:total?good/total:0,good,total,family}
      cache.set(id,result)
      return result
    }
    function visit(rarity,used,left,steps,p,cost,full){
      if(!left.length){
        if(p===1)guarantee=true
        const expected=(cost+(1-p)*baseCost)/p
        if(!Number.isFinite(expected)){missing=true;return}
        const rank=mode==='chance'?[-p,expected]:[expected,-p]
        if(!best||rank[0]<best.rank[0]||rank[0]===best.rank[0]&&rank[1]<best.rank[1])
          best={p,expected,full,steps,done,rank}
        return
      }
      for(const goal of left){
        const {g,min}=goal
        const next=left.filter(x=>x!==goal)
        function add(name,r,target,info,ru){
          if(!(info.p>0))return
          const price=prices[name]>0?prices[name]:NaN
          visit(r,[...used,g],next,[...steps,{name,ru,price,goal:target,...info}],p*info.p,cost+p*price,full+price)
        }
        if(rarity===0)add('Orb of Transmutation',1,goal,roll(used,1,g,min),'Сфера превращения')
        if(rarity===1){
          add('Orb of Augmentation',1,goal,roll(used,1,g,min),'Сфера усиления')
          add('Regal Orb',2,goal,roll(used,3,g,min),'Сфера царей')
        }
        if(rarity===2)add('Exalted Orb',2,goal,roll(used,3,g,min),'Сфера возвышения')
        if(rarity===1||rarity===0&&left.length===1){
          for(const [name,lvl,lo,hi,ru] of g.ess){
            const chance=hit(lo,hi,min)
            if(level<lvl||!chance)continue
            if(rarity===1)add(name,2,goal,{p:chance,lo,hi},ru)
            else {
              // A white base may already hit the target or leave its family open.
              const r=roll([],1,g,min),open=1-r.family/r.total
              if(!open)continue
              const t='Orb of Transmutation',first=prices[t]||NaN,second=prices[name]||NaN
              visit(2,[g],[],[{name:t,ru:'Сфера превращения',price:first,p:open+r.p,early:r.p,open,goal},
                {name,ru,price:second,p:chance,lo,hi,goal,onlyOpen:true}],r.p+open*chance,first+open*second,first+second)
            }
          }
        }
      }
    }
    visit(item.rarity,explicit.map(x=>x.g),todo,[],1,0,0)
    if(!best)fail(missing?'Нет котировок нужной валюты. Обновите курсы.':'Для доступных операций маршрут не найден.')
    return {...best,guarantee,attempts:1/best.p}
  }
  function market(item,goals,league){
    if(!goals.length||goals.some(x=>!x.g.trade)||new Set(goals.map(x=>x.g.trade)).size!==goals.length)return null
    const filters=[],stats=[]
    for(const {g,min} of goals){
      const filter=id=>({id,value:{min},disabled:false})
      if(Array.isArray(g.trade))stats.push({type:'count',value:{min:1},filters:g.trade.map(filter)})
      else filters.push(filter(g.trade))
    }
    if(filters.length)stats.unshift({type:'and',filters})
    const query={status:{option:'online'},type:item.base,stats,
      filters:{type_filters:{filters:{rarity:{option:'nonunique'}}},misc_filters:{filters:{corrupted:{option:'false'}}}}}
    return 'https://www.pathofexile.com/trade2/search/poe2/'+encodeURIComponent(league)+'?q='+encodeURIComponent(JSON.stringify({query,sort:{price:'asc'}}))
  }
  return {parse,plan,maxAt,market,typeName,rarities,lower}
})()
