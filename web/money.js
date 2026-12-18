'use strict'
// Planner costs are stored in Exalted Orbs. Only convert at input/output boundaries.
globalThis.Money=(()=>{
  const orbs={div:'Divine Orb',chaos:'Chaos Orb',ex:'Exalted Orb'}
  const valid=n=>Number.isFinite(n)&&n>0
  function rate(prices,unit){
    const value=unit==='ex'?1:prices?.[orbs[unit]]
    return valid(value)?value:NaN
  }
  function convert(amount,from,to,prices){
    if(from===to&&Object.hasOwn(orbs,from))return amount
    return amount*rate(prices,from)/rate(prices,to)
  }
  function exchange(markets){
    const prices={}
    for(const d of markets){
      const base=d.core.primary
      const factor=base==='exalted'?1:d.core.rates.exalted
      if(!valid(factor))continue
      const items=new Map(d.items.map(x=>[x.id,x.name]))
      for(const row of d.lines){
        const name=items.get(row.id)
        if(name&&valid(row.primaryValue))prices[name]=row.primaryValue*factor
      }
      // Only the currency market defines the cross rates. Other categories
      // may have different update times, or may not quote Chaos at all.
      if(items.has('exalted')||items.has('regal')){
        for(const [id,unit] of [['divine','div'],['chaos','chaos']]){
          if(base===id)prices[orbs[unit]]=factor
          else if(!valid(prices[orbs[unit]])&&valid(d.core.rates[id]))prices[orbs[unit]]=factor/d.core.rates[id]
        }
      }
    }
    prices['Exalted Orb']=1
    return prices
  }
  function format(n,locale){
    if(!Number.isFinite(n))return '—'
    if(n===0)return '0'
    if(Math.abs(n)<0.000001||Math.abs(n)>=1000000)return n.toExponential(2)
    const decimals=Math.max(2,Math.min(7,2-Math.floor(Math.log10(Math.abs(n)))))
    return n.toLocaleString(locale,{maximumFractionDigits:decimals})
  }
  // Parse only a price that the user pastes into the listing field.
  function listing(text){
    const match=/^(\d+(?:[.,]\d+)?)\s*(div(?:ine(?: orbs?)?)?|chaos(?: orbs?)?|ex(?:alted(?: orbs?)?)?|божественн(?:ая сфера|ые сферы|ых сфер)|сфер(?:а|ы)? хаоса|сфер(?:а|ы)? возвышения)$/iu.exec(text.trim())
    if(!match)return null
    const amount=Number(match[1].replace(',','.'))
    const unit=/^(div|бож)/iu.test(match[2])?'div':/chaos|хаоса/iu.test(match[2])?'chaos':'ex'
    return valid(amount)?{amount,unit}:null
  }
  return {orbs,rate,convert,exchange,format,listing}
})()
