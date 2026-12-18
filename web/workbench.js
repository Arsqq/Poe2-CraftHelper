'use strict'
globalThis.Bench=(()=>{
  const L=(a,b)=>globalThis.language==='ru'?b:a
  const sideOf=omen=>/Sinistral/.test(omen)?1:/Dextral/.test(omen)?2:0
  const bone=/ (Jawbone|Collarbone|Rib|Cranium|Vertebrae)$/
  function omens(name){
    let group
    if(/Exalted Orb$/.test(name))group=/Exaltation$/
    else if(/Regal Orb$/.test(name))group=/Coronation$/
    else if(/Chaos Orb$/.test(name))group=/Erasure$|Whittling$/
    else if(name==='Orb of Annulment')group=/Annulment$|Light$/
    else if(name==='Orb of Alchemy')group=/Alchemy$/
    else if(bone.test(name))group=/Abyssal Echoes|Necromancy|Sovereign|Liege|Blackblooded|Putrefaction/
    else if(name==='Vaal Orb')group=/of Corruption$/
    else if(name==='Divine Orb')group=/the Blessed|Sanctification/
    else if(name==='Orb of Chance')group=/of Chance$|the Ancients/
    else if(/^Perfect Essence|Alloy$|^Essence of (Horror|Delirium|Insanity|Hysteria|the Breach|the Abyss)/.test(name))group=/Crystallisation/
    return group?Object.keys(GAME.items).filter(k=>k.startsWith('Omen of ')&&group.test(k)):[]
  }
  // Evaluate an unordered draw by merging states with the same occupied families.
  function multiple(item,start,rolls,side=0,floor=0){
    const choices=Craft.distribution(item,start,3,floor).rows
    const baseP=start.filter(g=>g.side===1).length
    const baseS=start.length-baseP
    const chances=new Float64Array(choices.length)
    let states=[{drawn:[],p:1,prefixes:baseP,suffixes:baseS}]
    for(let i=0;i<rolls;i++){
      const next=new Map()
      for(const {drawn,p,prefixes,suffixes} of states){
        const required=side===1&&prefixes<3?1:side===2&&suffixes<3?2:0
        const options=[],busy=new Set(drawn.map(j=>choices[j].g.family))
        let total=0
        for(const [j,{g,weight}] of choices.entries()){
          if(busy.has(g.family)||required&&required!==g.side||(g.side===1?prefixes:suffixes)>=3)continue
          options.push(j);total+=weight
        }
        if(!total)return []
        for(const j of options){
          const {g,weight}=choices[j],part=p*weight/total
          chances[j]+=part
          if(i+1===rolls)continue
          const list=[...drawn,j].sort((a,b)=>a-b),key=list.join(',')
          const node=next.get(key)||{drawn:list,p:0,prefixes:prefixes+Number(g.side===1),suffixes:suffixes+Number(g.side===2)}
          node.p+=part;next.set(key,node)
        }
      }
      states=next.values()
    }
    return choices.map((x,j)=>({...x,p:Math.min(1,chances[j])})).filter(x=>x.p>0)
  }
  function estimate(item,name,omen='',replace=0){
    const {level,key,explicit,rarity}=item,used=explicit.map(x=>x.g),extra=GAME.pools[key]
    const group=GAME.items[name],side=sideOf(omen)
    const floor=Number(group.effect.match(/Minimum Modifier Level: (\d+)/)?.[1]||0)
    const armour=/^(Boots|Gloves|Helmets|Body_Armours|Tower_Shields|Crest_Shields|Targes|Bucklers|Foci)/.test(key)
    const jewels=['Amulets','Rings','Belts'].includes(key)
    const blocked=(en,ru)=>({warning:L(en,ru),rows:[]})
    const wrong=()=>blocked('This item does not meet the requirements.','Предмет не соответствует требованиям.')
    const unavailable=()=>blocked('No eligible modifier or free slot.','Нет доступного свойства или свободного места.')
    const note=(en,ru)=>({note:L(en,ru),rows:[]})
    const unknown=()=>note('See the item text for conditions. No verified outcome distribution.','Условия указаны на предмете. Нет проверенного распределения исходов.')
    const standard=(gs=used,cap=3,min=floor,which=side)=>Craft.distribution(item,gs,cap,min,which).rows
    const single=rows=>rows.length?{rows,note:L('One roll · tier weights within the eligible pool','Один бросок · веса тиров доступных модов')}:unavailable()
    if(floor>level||(/^Gnawed /.test(name)&&level>64))return wrong()
    if(omen&&!omens(name).includes(omen))return wrong()
    if(/Orb of Transmutation$/.test(name))return rarity===0?single(standard(used,1)):wrong()
    if(/Orb of Augmentation$/.test(name))return rarity===1&&used.length===1?single(standard(used,1)):wrong()
    if(/Regal Orb$|Exalted Orb$/.test(name)){
      if(rarity!==(/Regal Orb$/.test(name)?1:2))return wrong()
      if(/Catalysing|Homogenising/.test(omen))return unknown()
      const rows=standard()
      if(omen==='Omen of Greater Exaltation'){
        if(used.length>4)return unavailable()
        return {rows:multiple(item,used,2,0,floor),note:L('Chance to appear in either of two rolls.','Шанс появления хотя бы в одном из двух бросков.')}
      }
      return single(rows)
    }
    let removed=explicit.filter(x=>!x.fractured&&(!side||x.g.side===side))
    if(omen==='Omen of Light')removed=removed.filter(x=>x.desecrated)
    if(omen==='Omen of Whittling'){
      const levels=removed.map(x=>x.g.tiers.filter(([lv,w,a,b])=>lv<=level&&x.value>=a&&x.value<=b))
      if(levels.some(list=>list.length!==1))return unknown()
      const min=Math.min(...levels.map(list=>list[0][0]))
      removed=removed.filter((x,i)=>levels[i][0][0]===min)
    }
    const removals=removed.map(x=>({label:x.text,p:Math.min(1,(omen==='Omen of Greater Annulment'?2:1)/removed.length)}))
    if(name==='Orb of Annulment'||/Chaos Orb$/.test(name)){
      if(!removed.length||!rarity||(/Chaos Orb$/.test(name)&&rarity!==2))return wrong()
      if(name==='Orb of Annulment'){
        if(omen==='Omen of Greater Annulment'&&removed.length<2)return wrong()
        return {rows:removals,note:L('Chance to remove each modifier','Шанс удаления каждого свойства')}
      }
      const odds=new Map()
      for(const remove of removed){
        for(const r of standard(used.filter(g=>g!==remove.g),3,floor,0))
          odds.set(r.g,(odds.get(r.g)||0)+r.p/removed.length)
      }
      return {removals,rows:[...odds].map(([g,p])=>({g,p})),note:L('New roll after removal. The model allows the removed family to roll again.','Новый мод после удаления. Модель допускает повторное выпадение удалённой группы.')}
    }
    const special=(kind,filter=()=>true)=> (extra[kind]||[]).filter(x=>x[2]<=level&&filter(x))
    const row=x=>({label:L(x[0],x[1]||x[0]),weight:x[7],side:x[3]})
    function conditional(list,en,ru){
      if(!list.length)return unavailable()
      const rows=list.map(row)
      const total=rows.reduce((s,x)=>s+x.weight,0)
      if(total>0&&rows.every(x=>x.weight>0))rows.forEach(x=>x.p=x.weight/total)
      return {note:L(en,ru),rows}
    }
    if(bone.test(name)){
      const type=jewels?'Collarbone':armour?'Rib':'Jawbone'
      if(rarity!==2||!name.endsWith(type)||explicit.some(x=>x.desecrated))return wrong()
      if(/Putrefaction/.test(omen))return unknown()
      const faction=/Sovereign/.test(omen)?'ulaman_mod':/Liege/.test(omen)?'amanamu_mod':/Blackblooded/.test(omen)?'kurgal_mod':''
      if(faction&&(armour||key==='Quivers'))return wrong()
      const breach=name==='Altered Collarbone'
      if(breach&&faction)return unknown()
      const eligible=x=>(!side||x[3]===side)&&(!faction||x[5].includes(faction))&&!used.some(g=>g.family===x[4])&&used.filter(g=>g.side===x[3]).length<3
      const list=special(breach?'breach_otherworldly':'desecrated',eligible)
      if(omen==='Omen of Abyssal Echoes'){
        const res=conditional(list,'Model for an exclusive slot with one independent reroll, conditional on both draws using this pool.','Условная модель для одного особого слота с одним независимым перебросом в том же пуле.')
        for(const row of res.rows)if(row.p!=null)row.p=1-(1-row.p)**2
        return res
      }
      return conditional(list,'Conditional share of one '+(breach?'otherworldly':'exclusive Abyss')+' roll. The Well offers three choices. The probability of entering this pool is not included.','Доля одного броска в особом пуле '+(breach?'Breach':'Abyss')+'. В колодце три варианта. Шанс попадания в этот пул не учтён.')
    }
    if(name==='Vaal Orb'){
      return conditional(special('corrupted'),'Conditional on rolling a corruption implicit. Other outcomes can permanently change the item.','Только при выпадении собственного свойства осквернения. Другие исходы могут необратимо изменить предмет.')
    }
    if(/^Bloodvial of /.test(name)){
      const tag={Komaki:'karui',Eldra:'ezomyte',Rithva:'maraketh',Sevira:'vampire'}[name.split(' ').at(-1)]
      if(!used.some(g=>g.side===2)||explicit.some(x=>x.fractured))return wrong()
      return conditional(special('bloodmark',x=>x[5].includes('conquerors_'+tag+'_mod')),'Select a suffix. Reforge the Bloodmark at the Reforging Bench.','Выберите суффикс и раскройте кровавую метку на верстаке.')
    }
    if(group.effect.includes('Forgemark')){
      const type=key==='Belts'||armour?'Armour or Belt':jewels?'Amulet or Ring':'Weapon or Quiver'
      if(!group.effect.includes(type)||explicit.some(x=>x.fractured)||!explicit[replace])return wrong()
      const m=explicit[replace]
      if(group.effect.includes('Upgrading')){
        if(level>35||!m.g.target)return wrong()
        const i=m.g.tiers.findIndex(([lv,w,a,b])=>lv<=level&&m.value>=a&&m.value<=b)
        const tier=i>=0&&m.g.tiers[i+1]
        if(!tier)return unavailable()
        return {rows:[{label:m.g[L('en','ru')].replace('#',tier[2]+'–'+tier[3]),p:1}],note:L('Upgrade one tier at the Reforging Bench.','Поднимите тир на одну ступень на верстаке.')}
      }
      const min=group.effect.includes('Perfect')?50:group.effect.includes('Greater')?35:0
      return single(standard(used.filter(g=>g!==m.g),3,min,m.g.side))
    }
    if(name.includes('Essence')||name.endsWith('Alloy')){
      if(group.effect.startsWith('Upgrades')){
        if(rarity!==1)return wrong()
        const rows=item.pool.flatMap(g=>g.ess.filter(t=>t[0]===name&&!used.some(u=>u.family===g.family)&&t[1]<=level).map(t=>({label:g[L('en','ru')].replace('#',t[2]+'–'+t[3]),p:1})))
        if(rows.length)return {rows,note:L('Guaranteed modifier range','Гарантированный диапазон свойства')}
        return unknown()
      }
      if(rarity!==2||!removed.length)return wrong()
      const list=special('perfect_essence',x=>x[6]===name)
      if(!list.length)return unknown()
      const valid=removed.filter(m=>list.some(x=>!explicit.some(t=>t!==m&&t.g.family===x[4])&&explicit.filter(t=>t!==m&&t.g.side===x[3]).length<3))
      if(!valid.length)return unavailable()
      return {rows:list.map(x=>({...row(x),p:list.length===1?1:null})),removals:valid.map(x=>({label:x.text,p:1/valid.length})),note:L('Guaranteed group after a legal removal. Check the range.','Группа после допустимого удаления. Проверьте диапазон.')}
    }
    if(/Catalyst$/.test(name)){
      if(!['Amulets','Rings'].includes(key)||name.startsWith('Refined'))return wrong()
      return note('Quality replaces other Catalyst quality. No new explicit modifier is rolled.','Качество заменяет другое качество от катализаторов. Новое явное свойство не добавляется.')
    }
    if(name==='Fracturing Orb'){
      const eligible=explicit.filter(x=>!x.desecrated&&!x.fractured)
      if(rarity!==2||eligible.length<4||explicit.some(x=>x.fractured))return wrong()
      return {rows:eligible.map(x=>({label:x.text,p:1/eligible.length})),note:L('Chance to fracture each modifier','Шанс расколоть каждое свойство')}
    }
    if(name==='Orb of Chance'&&omen==='Omen of the Ancients')return rarity===0?{rows:[{label:L('Unique · same Item Class','Уникальный предмет того же класса'),p:1}]}:wrong()
    if(name==='Orb of Alchemy')return rarity===2?wrong():{rows:multiple(item,used,4-used.length,side),note:L('Chance of seeing each new modifier by the fourth slot. Existing Magic modifiers are retained in this model.','Шанс появления каждого нового свойства к четвёртому слоту. Модель сохраняет уже имеющиеся свойства.')}
    if(name==='Divine Orb'&&!omen){
      const rows=explicit.flatMap(({g,value,fractured})=>{
        if(fractured||!g.target)return []
        const t=g.tiers.find(([lv,w,a,b])=>lv<=level&&value>=a&&value<=b)
        if(!t)return []
        return [{label:g[L('en','ru')].replace('#',t[2]+'–'+t[3]),side:g.side,p:1/(1+t[3]-t[2])}]
      })
      return rows.length?{rows,note:L('Chance of a maximum roll within the current tier, per modifier.','Шанс получить максимум в текущем тире для каждого свойства.')}:unknown()
    }
    if(name.startsWith('Omen of '))return note('Activate in inventory. Select a compatible currency to calculate the roll.','Активируйте в инвентаре. Для расчёта выберите совместимую валюту.')
    return unknown()
  }
  // A direct replacement can finish one outstanding target even on a full item.
  // Never count a roll that destroys another requested modifier as a success.
  function plan(item,goals,prices,base,mode){
    let best,error
    try{best=Craft.plan(item,goals,prices,base,mode)}catch(e){error=e}
    const {explicit,level}=item
    const met=x=>explicit.some(m=>m.g===x.g&&m.value>=x.min)
    const done=goals.filter(met),left=goals.filter(x=>!met(x))
    if(item.rarity===2&&left.length===1&&base>=0&&goals.every(x=>Number.isInteger(x.min)&&x.min>0)){
      const goal=left[0],{g,min}=goal
      const consider=(name,omen,replace,p,description)=>{
        const price=prices[name]+(omen?prices[omen]:0)
        if(!(p>0&&price>0))return
        const expected=(price+(1-p)*base)/p
        const guarantee=best?.guarantee||p===1
        if(best&&(mode==='cost'?expected>=best.expected:p<best.p||p===best.p&&expected>=best.expected)){
          best.guarantee=guarantee
          return
        }
        best={p,attempts:1/p,expected,full:price,guarantee,done,steps:[{name,omen,goal,p,price,replace,description}]}
      }
      const relevant=explicit.filter(x=>!x.fractured)
      for(const name of ['Chaos Orb','Greater Chaos Orb','Perfect Chaos Orb']){
        if(!prices[name])continue
        const floor=Number(GAME.items[name].effect.match(/Minimum Modifier Level: (\d+)/)?.[1]||0)
        for(const omen of ['',...omens(name)]){
          if(omen&&!prices[omen])continue
          const res=estimate(item,name,omen)
          if(!res.removals?.length)continue
          let p=0
          for(const removal of res.removals){
            const removed=relevant.find(x=>x.text===removal.label)
            if(!removed||done.some(x=>x.g===removed.g))continue
            const used=explicit.filter(x=>x!==removed).map(x=>x.g)
            const {rows,total}=Craft.distribution(item,used,3,floor)
            const hit=rows.find(x=>x.g===g)
            if(hit)p+=removal.p*hit.eligible.reduce((n,[,w,a,b])=>n+w*Craft.hit(a,b,min),0)/total
          }
          consider(name,omen,null,p,L('Random removal and weighted replacement. Other target modifiers must survive.','Случайное удаление и новый бросок. Остальные цели должны сохраниться.'))
        }
      }
      for(const [name,v] of Object.entries(GAME.items)){
        if(!prices[name]||!v.effect.includes('Forgemark'))continue
        explicit.forEach((m,index)=>{
          if(m.g.side!==g.side||done.some(x=>x.g===m.g))return
          const result=estimate(item,name,'',index)
          const match=result.rows.find(x=>x.g===g)
          let p=0
          if(match)p=match.eligible.reduce((n,[,w,a,b])=>n+w*Craft.hit(a,b,min),0)*match.p/match.weight
          else if(result.rows.length&&v.effect.includes('Upgrading')&&m.g===g){
            const i=g.tiers.findIndex(([lv,w,a,b])=>lv<=level&&m.value>=a&&m.value<=b)
            const next=g.tiers[i+1]
            if(i>=0&&next)p=Craft.hit(next[2],next[3],min)
          }
          consider(name,'',m.text,p,L('Reforge at the Reforging Bench. The result is Fractured.','Перекуйте на верстаке. Полученное свойство будет расколото.'))
        })
      }
    }
    if(!best)throw error
    return best
  }
  return {omens,estimate,plan}
})()
