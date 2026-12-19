'use strict'
// Explicit assumptions for the Well of Souls. All monetary values are in ex.
globalThis.Well=(()=>{
  const light='Omen of Light',annul='Orb of Annulment',echo='Omen of Abyssal Echoes',putrid='Omen of Putrefaction'
  const directions=['','Omen of Sinistral Necromancy','Omen of Dextral Necromancy']
  const lich={Amanamu:'Omen of the Liege',Kurgal:'Omen of the Blackblooded',Ulaman:'Omen of the Sovereign'}
  const catalog=new Map()
  function targets(key){
    if(catalog.has(key))return catalog.get(key)
    const result=(DB.pools[key].sources.desecrated?.rows||[]).map(([side,level,en,ru,weight,name],i)=>{
      const x=GAME.pools[key].desecrated[i]
      const family=x[4],faction=name.match(/Kurgal|Amanamu|Ulaman/)?.[0]
      const range=[],positions=[]
      let pos=0
      const parse=(s,save)=>s.replace(/\((\d+(?:\.\d+)?)—(\d+(?:\.\d+)?)\)|\d+(?:\.\d+)?/g,(text,a,b)=>{
        const index=pos++
        if(a===undefined)return text
        if(save){range.push(Math.min(+a,+b),Math.max(+a,+b));positions.push(index)}
        return '#'
      })
      const title=parse(en,true),translated=parse(ru||en,false)
      return {abyss:true,index:i,side,family,faction,level,weight,en:title,ru:translated,positions,
        range:range.length?range:[1,1],fixed:!range.length,scale:range.some(n=>!Number.isInteger(n))?10:1,
        target:true,tiers:[],ess:[]}
    })
    catalog.set(key,result)
    return result
  }
  const boneType=k=>['Amulets','Rings','Belts'].includes(k)?'Collarbone':/^(Boots|Gloves|Helmets|Body_Armours|Tower_Shields|Crest_Shields|Targes|Bucklers|Foci)/.test(k)?'Rib':'Jawbone'
  function bones(item){
    return ['Gnawed','Preserved','Ancient'].filter((_,i)=>i===0?item.level<=64:i===1||item.level>=40).map(t=>t+' '+boneType(item.key))
  }
  const sum=(prices,names)=>names.filter(Boolean).reduce((s,n)=>s+(prices[n]>0?prices[n]:NaN),0)
  function groups(item,used,goal,floor){
    const map=new Map()
    const add=(g,weight,good,abyss)=>{
      if(!(weight>0))return
      if(!map.has(g.family))map.set(g.family,{base:0,special:0,baseHit:0,specialHit:0,lich:{}})
      const row=map.get(g.family)
      if(!abyss){row.base+=weight;row.baseHit+=good;return}
      row.special+=weight;row.specialHit+=good
      const sub=row.lich[g.faction]??={weight:0,good:0}
      sub.weight+=weight;sub.good+=good
    }
    for(const {g,weight,eligible} of Craft.distribution(item,used,3,floor,goal.g.side).rows){
      const good=g===goal.g?eligible.reduce((s,t)=>s+t[1]*Craft.chance(t.slice(2),goal),0):0
      add(g,weight,good,false)
    }
    for(const g of targets(item.key)){
      if(g.side!==goal.g.side||g.level>item.level||used.some(m=>Craft.conflicts(m,g)))continue
      const wanted=g===goal.g||(!goal.baseOnly&&!goal.g.abyss&&!goal.tier&&g.en===goal.g.en&&g.family===goal.g.family&&!g.fixed)
      add(g,g.weight,wanted?g.weight*Craft.chance(g.range,goal):0,true)
    }
    return [...map.values()]
  }
  // Weighted sampling without replacement by family. A low roll also
  // occupies its family. Only one family can fulfil a single target.
  function offer(rows,mix,faction='',slots=3){
    const target=rows.find(x=>x.baseHit||x.specialHit)
    if(!target)return 0
    const base=rows.reduce((n,x)=>n+x.base,0),special=rows.reduce((n,x)=>n+x.special,0)
    const forced=faction?rows.reduce((n,x)=>n+(x.lich[faction]?.weight||0),0):0
    if(faction&&!forced)return 0
    function draw(count,b,a,previous,first){
      if(!count||(!b&&!a))return 0
      const directed=first&&faction
      const share=b&&a?mix:a?1:0
      const wb=b?(1-share)/b:0,wa=a?share/a:0
      let p=directed?(target.lich[faction]?.good||0)/forced:target.baseHit*wb+target.specialHit*wa
      if(count>1)for(const r of rows){
        if(r===target||r===previous)continue
        const part=directed?(r.lich[faction]?.weight||0)/forced:r.base*wb+r.special*wa
        if(part)p+=part*draw(count-1,b-r.base,a-r.special,r,false)
      }
      return Math.max(0,Math.min(1,p))
    }
    return draw(Math.min(3,slots),base,special,null,true)
  }
  // Both reveals belong to the same hidden side. A new bone rerolls the side.
  function attempts(single,side,n,cycle,reset,echoes=false){
    if(!Number.isInteger(n)||n<1||n>1000||!(single>0&&single<=1&&side>0&&side<=1))return null
    const q=single===1&&side===1?1:Math.min(1-Number.EPSILON,side*(echoes?single*(2-single):single))
    if(q===1)n=1
    if(!Number.isFinite(cycle)||n>1&&!Number.isFinite(reset))return null
    const p=q===1?1:Math.min(1-Number.EPSILON,-Math.expm1(n*Math.log1p(-q)))
    const cycles=n===1?1:p/q,resets=Math.max(0,cycles-1)
    return {n,q,p,cycles,resets,cycle,reset:n>1?reset:0,
      average:cycles*cycle+(n>1?resets*reset:0),max:n*cycle+(n>1?(n-1)*reset:0)}
  }
  function stage(steps,mods){
    let p=1,spend=0,full=0
    for(const step of steps){spend+=p*step.price;full+=step.price;p*=step.p}
    return {steps,mods,p,spend,full}
  }
  function preparations(item,goals,goal,prices,base,mode){
    let explicit=item.explicit,first=[]
    const old=explicit.filter(m=>m.desecrated)
    if(old.length){
      if(old.length!==1||old[0].fractured||old[0].keep||goals.some(x=>Craft.meets(old[0],x)))return []
      const price=sum(prices,[light,annul])
      if(!Number.isFinite(price))return []
      first=[{name:annul,omen:light,goal,p:1,price,clear:true}]
      explicit=explicit.filter(m=>!m.desecrated)
    }
    const earlier=goals.filter(x=>x!==goal&&!explicit.some(m=>Craft.meets(m,x)))
    if(earlier.some(x=>x.g.abyss)||explicit.some(m=>Craft.conflicts(m.g,goal.g)))return []
    const starts=[]
    if(item.rarity===2)starts.push({explicit,steps:first})
    if(item.rarity===1){
      // Keep the cheapest guaranteed filler per family. For another target
      // retain each distinct price/roll combination.
      for(const g of item.pool){
        if(Craft.conflicts(goal.g,g)||explicit.some(m=>Craft.conflicts(m.g,g)))continue
        const wanted=earlier.find(x=>Craft.conflicts(x.g,g))
        if(wanted&&wanted.g!==g)continue
        const ups=g.ess.filter(t=>t[1]<=item.level&&prices[t[0]]>0).sort((a,b)=>prices[a[0]]-prices[b[0]])
        for(const t of wanted?ups:ups.slice(0,1)){
          const range=Craft.essenceRange(t),p=wanted?Craft.chance(range,wanted):1
          if(!p)continue
          const values=wanted?Craft.minima(wanted):range.filter((_,i)=>i%2===0)
          const step={name:t[0],price:prices[t[0]],p,range,goal:wanted||{g,min:values[0]},upgrade:true,lo:range[0]}
          starts.push({explicit:[...explicit,{g,values,value:values[0]}],steps:[...first,step]})
        }
      }
    }
    // A normal base can reach Rare through other requested modifiers.
    if(!item.rarity&&earlier.length>1)starts.push({explicit:[],steps:[]})
    if(!item.rarity&&earlier.length<=1){
      // A conservative Normal opener. Stop on other transmutation families.
      // Keep the most likely available filler on each side, or a requested roll.
      const trans='Orb of Transmutation'
      if(!(prices[trans]>0))return []
      const choices=Craft.distribution(item,[],1).rows.filter(r=>!Craft.conflicts(r.g,goal.g))
      for(const side of [1,2]){
        const rows=choices.filter(r=>r.g.side===side).sort((a,b)=>b.p-a.p)
        const r=rows.find(x=>earlier.some(t=>t.g===x.g))||rows[0]
        if(!r)continue
        const g=r.g,selected=earlier.find(t=>t.g===g)
        const values=selected?Craft.minima(selected):Craft.limits(g,item.level,false)
        const target=selected||{g,min:values[0],more:values.slice(1)}
        const p=r.p*r.eligible.reduce((n,t)=>n+t[1]*Craft.chance(t.slice(2),target),0)/r.weight
        if(!p)continue
        const step={name:trans,price:prices[trans],goal:target,p}
        const magic={...item,rarity:1,explicit:[{g,value:values[0],values}]}
        for(const next of preparations(magic,goals,goal,prices,base,mode)){
          starts.push({prepared:stage([step,...next.steps],next.mods)})
        }
      }
    }
    const result=[]
    for(const start of starts){
      if(start.prepared){result.push(start.prepared);continue}
      const rest=earlier.filter(x=>!start.explicit.some(m=>Craft.meets(m,x)))
      let steps=start.steps
      if(rest.length){
        try{
          const state={...item,explicit:start.explicit,rarity:item.rarity?2:0}
          const prefix=Craft.plan(state,rest,prices,base+stage(steps,[]).full,mode)
          if(!item.rarity&&!prefix.steps.some(s=>/Regal Orb|Essence/.test(s.name)))continue
          steps=steps.concat(prefix.steps)
        }catch{continue}
      }
      const mods=start.explicit.map(m=>m.g).concat(rest.map(x=>x.g))
      if(mods.length>=6||mods.filter(m=>m.side===goal.g.side).length>=3)continue
      result.push(stage(steps,mods))
    }
    return result
  }
  // Chance that a specific family variant appears somewhere in a reveal.
  function preview(item,bone,omen,mix=.5){
    const used=item.explicit.map(m=>m.g)
    const floor=bone.startsWith('Ancient')?40:0
    const faction=Object.keys(lich).find(k=>lich[k]===omen)
    const side=directions.indexOf(omen)
    const all=[...item.pool.filter(g=>Craft.tiers(g,item.level,floor).length),...targets(item.key).filter(g=>g.level<=item.level)]
      .filter(g=>(side<1||g.side===side)&&!used.some(m=>Craft.conflicts(m,g))&&used.filter(x=>x.side===g.side).length<3)
    const sides=new Set(all.filter(g=>!faction||g.faction===faction).map(g=>g.side))
    return all.filter(g=>sides.has(g.side)).map(g=>{
      const goal={g,min:0,baseOnly:true}
      const p=offer(groups(item,used,goal,floor),mix,faction)
      const rate=(omen===echo?p*(2-p):p)/sides.size
      return {g,side:g.side,p:rate,source:g.abyss?g.faction:''}
    }).filter(row=>row.p>0)
  }
  function rank(a,b,mode){
    return mode==='chance'?b.p-a.p||a.expected-b.expected:a.expected-b.expected||b.p-a.p
  }
  function options(item,goals,prices,base=0,mode='cost',settings={}){
    const n=settings.n??1,mix=settings.mix??.5
    if(!Number.isInteger(n)||n<1||n>1000||!(mix>=0&&mix<=1)||!Number.isFinite(base)||base<0)return []
    if(!goals.length||goals.some((goal,i)=>!Craft.validGoal(goal)||goals.slice(0,i).some(x=>Craft.conflicts(x.g,goal.g))))return []
    const done=goals.filter(x=>item.explicit.some(m=>Craft.meets(m,x)))
    const remaining=goals.filter(x=>!done.includes(x))
    const result=new Map()
    const resets=sum(prices,[light,annul])
    const accept=(key,r)=>{
      if(!(r.p>0&&Number.isFinite(r.expected)))return
      r.attempts=1/r.p;r.done=done;r.guarantee=r.p===1
      if(!result.has(key)||rank(r,result.get(key),mode)<0)result.set(key,r)
    }
    const available=bones(item).filter(x=>prices[x]>0&&(!settings.bone||settings.bone===x))
    const families=boneType(item.key)!=='Rib'&&item.key!=='Quivers'
    for(const goal of remaining){
      const g=goal.g
      if(!g.abyss&&!g.tiers.length||g.abyss&&g.level>item.level)continue
      if(remaining.some(x=>x.g.abyss&&x!==goal))continue
      const candidates=preparations(item,goals,goal,prices,base,mode)
      for(const start of candidates){
        const {mods}=start
        const both=mods.filter(m=>m.side!==g.side).length<3
        function finish(kind,details,steps,p,avg,max){
          const probability=start.p*p
          const spend=start.spend+start.p*avg
          accept(kind,{kind,well:details,p:probability,expected:(spend+(1-probability)*base)/probability,
            full:start.full+max,spend,steps:[...start.steps,...steps]})
        }
        // Filling the last opposite slot does not require any particular Well roll.
        if(!g.abyss&&mods.filter(x=>x.side!==g.side).length===2&&(!settings.faction||settings.faction==='none')&&settings.echoes!=='always'&&settings.direction!=='off'){
          const bone=available.slice().sort((a,b)=>prices[a]-prices[b])[0],omen=directions[3-g.side]
          const price=bone?sum(prices,[bone,omen]):NaN
          if(Number.isFinite(price))for(const [i,name] of ['Exalted Orb','Greater Exalted Orb','Perfect Exalted Orb'].entries()){
            if(!prices[name])continue
            const floor=[0,35,50][i]
            const {rows,total}=Craft.distribution(item,mods,3,floor,g.side)
            const hit=rows.find(x=>x.g===g)
            if(!hit)continue
            const good=hit.eligible.reduce((a,t)=>a+t[1]*Craft.chance(t.slice(2),goal),0)
            if(!good)continue
            const steps=[{name:bone,omen,p:1,goal,price,block:3-g.side},{name,goal,price:prices[name],p:good/total,good,total}]
            finish('block',{goal,bone,omen,block:true},steps,good/total,price+prices[name],price+prices[name])
          }
        }
        const cached=new Map()
        for(const bone of available){
          const floor=bone.startsWith('Ancient')?40:0
          if(!cached.has(floor))cached.set(floor,groups(item,mods,goal,floor))
          const rows=cached.get(floor)
          if(!rows.length)continue
          const factions=settings.faction==='none'||!families?['']:settings.faction?[settings.faction]:['',...Object.keys(lich)]
          if(!families&&settings.faction&&settings.faction!=='none')continue
          for(const faction of factions){
            if(faction&&!lich[faction])continue
            const single=offer(rows,mix,faction)
            if(!single)continue
            const otherLich=faction&&targets(item.key).some(x=>x.level<=item.level&&x.faction===faction&&x.side!==g.side&&!mods.some(m=>Craft.conflicts(m,x)))
            const two=both&&(!faction||otherLich)
            const sides=!two||settings.direction==='off'?['']:settings.direction==='on'?[directions[g.side]]:['',directions[g.side]]
            for(const omen of sides){
              const sideChance=two&&!omen ? 0.5 : 1
              for(const echoes of settings.echoes==='always'?[true]:settings.echoes==='never'?[false]:[false,true]){
                const omens=[omen,lich[faction],echoes?echo:''].filter(Boolean)
                const cycle=sum(prices,[bone,...omens])
                const a=attempts(single,sideChance,n,cycle,resets,echoes)
                if(!a)continue
                const w={...a,single,side:sideChance,goal,bone,omens,faction,echoes,mix,groups:rows.length}
                const step={name:bone,goal,price:a.max,p:a.p,reveal:w}
                finish(echoes?'echoes':'well',w,[step],a.p,a.average,a.max)
              }
            }
          }
        }
      }
    }
    return [...result.values()].sort((a,b)=>rank(a,b,mode))
  }
  function compare(item,goals,prices,base,mode,settings={}){
    const routes=[]
    let error
    try{
      const normal=Bench.plan(item,goals,prices,base,mode)
      routes.push({...normal,kind:'standard',spend:normal.expected*normal.p-(1-normal.p)*base})
    }catch(e){error=e}
    routes.push(...options(item,goals,prices,base,mode,settings))
    if(!routes.length){
      if(goals.some(x=>x.g.abyss)||!error)return {routes,error:null}
      return {routes,error}
    }
    routes.sort((a,b)=>rank(a,b,mode))
    const best={...routes[0],guarantee:routes.some(r=>r.guarantee)}
    return {routes,best}
  }
  // Putrefaction destroys existing affixes and corrupts the item. Unknown slot
  // count means only conditional scenarios are meaningful, never a safe retry.
  function putrefaction(item,goal,prices,mix=.5){
    if(item.rarity!==2||item.explicit.some(x=>x.keep||x.fractured||x.desecrated)||!goal||!Craft.validGoal(goal))return []
    return bones(item).map(bone=>{
      const single=offer(groups(item,[],goal,bone.startsWith('Ancient')?40:0),mix)
      return {bone,price:sum(prices,[bone,putrid]),chances:[1,2,3].map(n=>1-(1-single)**n)}
    }).filter(x=>x.chances[0]>0)
  }
  return {targets,bones,groups,offer,attempts,preview,options,compare,putrefaction,lich,echo,light,annul,putrid,directions}
})()
