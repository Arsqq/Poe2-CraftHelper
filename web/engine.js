'use strict'
globalThis.Craft=(()=>{
  const lower=s=>s.toLowerCase().replace(/ё/g,'е').replace(/\s+/g,' ').trim()
  const bases=Object.entries(DB.pools).flatMap(([key,p])=>p.bases.map(names=>({key,names})))
  const rarities=['Normal','Magic','Rare']
  const L=(en,ru)=>globalThis.language==='ru'?ru:en
  const rarityNames=[['normal','обычн'],['magic','магическ','волшебн'],['rare','редк']]
  const fail=msg=>{throw Error(msg)}
  const typeName=side=>side===1?L('Prefix','Префикс'):L('Suffix','Суффикс')
  function parse(raw){
    if(raw.length>16000)fail(L('Item text is too long.','Слишком длинный текст предмета.'))
    const parts=raw.trim().replace(/\r/g,'').split(/^-{5,}\s*$/m).map(s=>s.trim())
    const header=parts[0].split('\n').map(s=>s.trim())
    const i=header.findIndex(s=>/^(rarity|редкость):/i.test(s))
    if(i<0) fail(L('Copy the full item with Ctrl+C, including the Rarity line.','Скопируйте описание предмета из игры через Ctrl+C. Нужна строка «Редкость».'))
    if(/^(corrupted|mirrored|unidentified|осквернено?|отражено?|неопознано?|расколото|split locked|sanctified|освящено?)\s*$/im.test(raw))fail(L('This item state does not support ordinary crafting.','Для этого состояния предмета обычный крафт не рассчитан.'))
    const rarity=rarityNames.findIndex(list=>list.some(k=>lower(header[i].split(':')[1]).startsWith(k)))
    if(rarity<0) fail(L('Only Normal, Magic and Rare items are supported.','Поддерживаются обычные, волшебные и редкие предметы.'))
    const base=header.at(-1), name=lower(base)
    let possible=bases.filter(b=>b.names.some(n=>lower(n)===name))
    if(!possible.length && rarity===1){
      possible=bases.filter(b=>b.names[0]!=='Ring'&&b.names.some(n=>name.includes(lower(n))&&n.length>=5))
      possible.sort((a,b)=>Math.max(...b.names.filter(n=>name.includes(lower(n))).map(n=>n.length))-Math.max(...a.names.filter(n=>name.includes(lower(n))).map(n=>n.length)))
      if(possible.length)possible=possible.filter(b=>b.names[0]===possible[0].names[0])
    }
    if(!possible.length||new Set(possible.map(b=>b.key)).size>1)fail(L('Cannot identify the base “'+base+'”. Try another item.','Не удалось однозначно определить базу «'+base+'». Выберите другую вещь.'))
    const {key,names}=possible[0], pool=DB.pools[key].mods
    const levelLine=/^(?:Item Level|Уровень предмета):\s*(\d+)/im
    const level=Number(raw.match(levelLine)?.[1])
    if(!(level>=1&&level<=100)) fail(L('Item Level must be between 1 and 100.','Нужен уровень предмета от 1 до 100 (Item Level).'))
    const explicit=[], implicit=[]
    let side=0,meta=''
    const template=s=>lower(s).replace(/[+\-]?(?:\d+[.,]?\d*)/g,'#').replace(/\+#/g,'#')
    for(let text of parts.slice(parts.findIndex(s=>levelLine.test(s))+1).join('\n').split('\n')){
      text=text.trim()
      if(!text || /^(note|примечание|цена|требуется|sockets|гнезда|гнёзда):/i.test(text))continue
      if(/^\{/.test(text)){
        meta=text
        side=/prefix|префикс/i.test(text)?1:/suffix|суффикс/i.test(text)?2:0
        continue
      }
      if(/\((implicit|rune|enchant|implicit modifier|собственн[^)]*|неявн[^)]*|руна|зачарован[^)]*)\)/i.test(text)){implicit.push(text);continue}
      const pretty=text.replace(/\s*\((?:fractured|desecrated|расколот[а-яё]*|очерн[а-яё]*|\d+(?:[.,]\d+)?[-–—]\d+(?:[.,]\d+)?)\)/gi,'')
      let matches=pool.filter(g=>(!side||g.side===side)&&[g.en,g.ru].some(n=>template(n)===template(pretty)))
      const flags=meta+' '+text
      const desecrated=/desecrated|очерн/i.test(flags)
      if(!matches.length&&globalThis.GAME){
        const pools=GAME.pools[key]
        const special=['desecrated','bloodmark','breach_otherworldly','perfect_essence'].flatMap(k=>pools[k]||[])
        const normalize=s=>template(s.replace(/\((-?\d+(?:\.\d+)?)—(-?\d+(?:\.\d+)?)\)/g,'$1'))
        matches=special.filter(x=>(!side||x[3]===side)&&[x[0],x[1]].some(t=>t&&normalize(t)===template(pretty)))
          .map(x=>({en:x[0],ru:x[1]||x[0],side:x[3],family:x[4],tiers:[],target:false}))
      }
      if(matches.length!==1)fail(L('Unrecognized modifier “'+text+'”. Try Ctrl+Alt+C in the game.','Не могу определить свойство «'+text+'». Для неоднозначных модов попробуйте Ctrl+Alt+C в игре.'))
      const g=matches[0]
      if(explicit.some(m=>m.g.family===g.family))fail(L('Repeated modifier group. Copy the advanced item description.','Повтор группы свойств. Нужен подробный текст предмета.'))
      explicit.push({g,text:pretty,desecrated,fractured:/fractured|расколот|bloodforged/i.test(flags),value:Number(pretty.match(/\d+/)?.[0])})
      side=0;meta=''
    }
    const cap=[0,1,3][rarity]
    if([1,2].some(s=>explicit.filter(m=>m.g.side===s).length>cap)||(!explicit.length&&rarity!==0))fail(L('Modifier count is inconsistent with rarity. Check the implicit modifiers.','Количество свойств не совпадает с редкостью. Проверьте полный текст и отметки implicit.'))
    return {key,base:names[0],title:names[1],level,rarity,explicit,implicit,pool}
  }
  const hit=(lo,hi,min)=>Math.max(0,hi-Math.max(lo,min)+1)/(hi-lo+1)
  const maxAt=(g,lvl)=>Math.max(0,...g.tiers.filter(t=>t[0]<=lvl&&t[1]>0).map(t=>t[3]))
  // A minimum level never eliminates an entire modifier type.
  function tiers(g,level,floor=0){
    if(floor>level)return []
    const legal=g.tiers.filter(t=>t[0]<=level&&t[1]>0)
    const cut=Math.min(floor,Math.max(...legal.map(t=>t[0])))
    return legal.filter(t=>t[0]>=cut)
  }
  function distribution(item,used,limit=3,floor=0,side=0){
    const open=[1,2].filter(s=>(!side||s===side)&&used.filter(m=>m.side===s).length<limit)
    const rows=[]
    for(const g of item.pool){
      if(!open.includes(g.side)||used.some(m=>m.family===g.family))continue
      const eligible=tiers(g,item.level,floor)
      if(!eligible.length)continue
      const weight=eligible.reduce((n,t)=>n+t[1],0)
      rows.push({g,weight,eligible})
    }
    const total=rows.reduce((n,r)=>n+r.weight,0)
    return {total,rows:rows.map(r=>({...r,p:r.weight/total}))}
  }
  function plan(item,goals,prices,baseCost=0,mode='cost',advanced=true){
    const {level,pool,explicit}=item
    const done=[],todo=[]
    if(!goals.length)fail(L('Choose at least one modifier.','Выберите хотя бы одно свойство.'))
    if(!Number.isFinite(baseCost)||baseCost<0)fail(L('Replacement cost must be non-negative.','Цена базы не может быть отрицательной.'))
    if(new Set(goals.map(x=>x.g.family)).size!==goals.length)fail(L('Two targets use the same modifier group.','Две цели занимают одну группу свойств.'))
    for(const goal of goals){
      const {g,min}=goal
      if(!pool.includes(g)||!g.target||!Number.isInteger(min)||min<1)fail(L('Enter a positive integer.','Минимум должен быть целым числом от 1.'))
      const old=explicit.find(x=>x.g.family===g.family)
      if(old){
        if(old.g!==g||old.value<min)fail(L('That modifier group is occupied. Inspect replacement options in the workbench.','Группа уже занята более слабым или другим модом. Добавлением свойств это не исправить.'))
        done.push(goal)
      }else{
        const max=maxAt(g,level)
        if(min>max)fail(L('Maximum for “'+g.en+'” at item level '+level+' is '+max+'.','Для «'+g.ru+'» на уровне '+level+' максимум '+max+'. Проверьте базу и порог.'))
        todo.push(goal)
      }
    }
    for(const s of [1,2])if([...explicit,...todo].filter(x=>x.g.side===s).length>3)fail(typeName(s)+L(' slots full. Use the workbench to inspect replacement options.',': нет свободного места. На редкой вещи максимум три свойства этого типа.'))
    let best=null, guarantee=false,missing=false
    const cache=new Map()
    const reached=new Map()
    function roll(used,sideLimit,g,min,floor=0,side=0){
      const id=[sideLimit,...used.map(x=>x.family).sort(),floor,side].join('|')
      if(!cache.has(id))cache.set(id,distribution(item,used,sideLimit,floor,side))
      const {total,rows}=cache.get(id)
      const found=rows.find(r=>r.g===g)
      const good=found?found.eligible.reduce((n,[,w,lo,hi])=>n+w*hit(lo,hi,min),0):0
      const family=rows.filter(r=>r.g.family===g.family).reduce((n,r)=>n+r.weight,0)
      return {p:total?good/total:0,good,total,family,floor,side}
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
      // Same remaining targets and rarity imply identical continuations.
      // Retain a separate state for guaranteed prefixes of the route.
      const state=[rarity,p===1,...left.map(x=>x.g.family)].join('|')
      const unit=(cost+baseCost)/p
      const prior=reached.get(state)
      if(prior&&(mode==='cost'?(prior.unit<unit||prior.unit===unit&&prior.p>=p):(prior.p>p||prior.p===p&&prior.unit<=unit)))return
      reached.set(state,{p,unit})
      for(const goal of left){
        const {g,min}=goal
        const next=left.filter(x=>x!==goal)
        function add(name,r,target,info,ru){
          if(!(info.p>0))return
          const price=prices[name]>0&&(!info.omen||prices[info.omen]>0)?prices[name]+(prices[info.omen]||0):NaN
          if(!Number.isFinite(price)){missing=true;return}
          visit(r,[...used,g],next,[...steps,{name,ru,price,goal:target,...info}],p*info.p,cost+p*price,full+price)
        }
        function orb(base,r,limit,omenType){
          const options=advanced?[base,'Greater '+base,'Perfect '+base]:[base]
          for(const [tier,name] of options.entries()){
            const floor=(limit===1?[0,44,70]:[0,35,50])[tier]
            if(level<floor)continue
            add(name,r,goal,roll(used,limit,g,min,floor),globalThis.GAME?.items[name]?.ru)
            if(advanced&&omenType){
              const omen='Omen of '+(g.side===1?'Sinistral':'Dextral')+' '+omenType
              if(prices[omen]>0)add(name,r,goal,{...roll(used,limit,g,min,floor,g.side),omen},globalThis.GAME?.items[name]?.ru)
            }
          }
        }
        if(rarity===0)orb('Orb of Transmutation',1,1)
        if(rarity===1){
          orb('Orb of Augmentation',1,1)
          orb('Regal Orb',2,3,'Coronation')
        }
        if(rarity===2)orb('Exalted Orb',2,3,'Exaltation')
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
    if(!best)fail(missing?L('Missing currency prices. Set a price in the workbench.','Нет котировок нужной валюты. Обновите курсы.'):L('No supported route found.','Для доступных операций маршрут не найден.'))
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
  return {parse,plan,maxAt,market,typeName,rarities,lower,distribution,tiers,hit}
})()
