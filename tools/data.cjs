/* Build a local snapshot. Run from project root after tools/download.ps1. */
const fs = require('node:fs'), path=require('node:path')
const dir=process.argv[2]||'.cache'
const read=name=>fs.readFileSync(path.join(dir,name),'utf8')
const write=(k,obj)=>fs.writeFileSync('web/'+k+'.js','globalThis.'+k+'='+JSON.stringify(obj)+';\n')
const clean=s=>s.replace(/<br\s*\/?>/gi,' | ').replace(/<[^>]+>/g,'').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&#39;/g,"'").replace(/\s+/g,' ').trim()
const norm=s=>s.toLowerCase().replace(/\+?#/g,'#')
const stats=new Map()
for(const line of read('p2stats.ndjson').trim().split('\n')){
  const row=JSON.parse(line), ids=row.trade?.ids?.explicit
  if(ids?.length) stats.set(norm(row.ref),ids.length===1?ids[0]:ids)
}
function source(lang,k){
  const html=read('p2'+lang+k+'.html'), json=html.match(/new ModsView\((.*)\)/)
  if(!json) throw Error(k+' '+lang)
  const bases=Object.fromEntries([...html.matchAll(/<a class="whiteitem [^>]+href="([^"]+)">([^<]+)<\/a>/g)].map(m=>[m[1],clean(m[2])]))
  return {...JSON.parse(json[1]),bases}
}
function number(s){
  const parts=[...s.matchAll(/\((\d+(?:\.\d+)?)—(\d+(?:\.\d+)?)\)|(\d+(?:\.\d+)?)/g)]
  const m=parts[0]
  return {template:s.replace(/\(\d+(?:\.\d+)?—\d+(?:\.\d+)?\)|\d+(?:\.\d+)?/g,'#'),range:parts.length===1 && !s.includes('|') && !m[0].includes('.') ? [+ (m[1]||m[3]),+(m[2]||m[3])] : null}
}
const pools={}
for(const file of fs.readdirSync(dir).filter(x=>/^p2us.*\.html$/.test(x))){
  const k=file.slice(4,-5)
  if(!read(file).includes('new ModsView('))continue
  const en=source('us',k),ru=source('ru',k), groups={}
  const bases=Object.entries(en.bases).filter(([id])=>ru.bases[id]).map(([id,name])=>[name,ru.bases[id]])
  if(!bases.length||!en.normal.length) throw Error(k)
  for(const kind of ['normal','essence']){
    for(const [i,x] of en[kind].entries()){
      const family=x.ModFamilyList[0], side=+x.ModGenerationTypeID
      const y=kind==='normal'?ru.normal[i]:ru.essence.find(z=>z.Code===x.Code&&z.ModFamilyList[0]===family&&z.Level===x.Level)
      if(!y&&kind==='essence')continue
      if(y.ModFamilyList[0]!==family||y.Level!==x.Level||x.ModFamilyList.length!==1||![1,2].includes(side))throw Error(k+' '+i)
      const a=number(clean(x.str)),b=number(clean(y.str))
      const id=family+':'+a.template
      if(kind==='normal'){
        const g=groups[id]??={family,side,en:a.template,ru:b.template,tiers:[],ess:[],trade:stats.get(norm(a.template))}
        g.tiers.push([+x.Level,+x.DropChance,...(a.range||[])])
      } else if(groups[id] && a.range && en.essence.filter(z=>z.Name===x.Name).length===1){
        groups[id].ess.push([clean(x.Name),+x.Level,...a.range,clean(y.Name)])
      }
    }
  }
  const mods=Object.values(groups)
  for(const g of mods)g.target=g.tiers.every(t=>t.length===4 && t[2]>0 && t[3]>=t[2]) && !/[-−]#/.test(g.en)
  pools[k]={bases,mods}
}
console.log('Pools',Object.keys(pools).length)
console.log(pools.Rings.mods.filter(g=>g.target).map(x=>[x.ru,x.trade]))
write('DB',{date:new Date().toISOString().slice(0,10),pools})
const league=JSON.parse(read('ninjaleagues.json'))[0].id
const prices={}
for(const type of ['Currency','Essences']){
  const d=JSON.parse(read('p2'+type+'.json'))
  const rate=d.core.primary==='exalted'?1:d.core.rates.exalted
  if(!rate)throw Error('Missing exchange rate')
  for(const item of d.items){
    const value=d.lines.find(x=>x.id===item.id)?.primaryValue
    if(value>0)prices[item.name]=value*rate
  }
  prices['Divine Orb']=d.core.primary==='divine'?rate:rate/d.core.rates.divine
  prices['Exalted Orb']=1
}
write('SNAPSHOT',{league,prices,at:Date.now()})
