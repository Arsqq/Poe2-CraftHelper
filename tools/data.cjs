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
  const intrinsic={}
  for(const block of html.split('<div class="col">').slice(1)){
    const id=block.match(/<a class="whiteitem [^>]+href="([^"]+)"/)?.[1]
    if(!bases[id])continue
    const lines=[...block.matchAll(/<div class="implicitMod">([\s\S]*?)<\/div>/g)].flatMap(m=>clean(m[1]).split(' | ')).filter(Boolean)
    if(lines.length)intrinsic[bases[id]]=lines.map(s=>number(s).template)
  }
  return {...JSON.parse(json[1]),bases,intrinsic}
}
// Preserve every component, including the two endpoints of added damage.
// [level, weight, low1, high1, low2, high2, ...] is also used for essence rolls.
function number(s){
  const range=[]
  const template=s.replace(/\((\d+(?:\.\d+)?)—(\d+(?:\.\d+)?)\)|(\d+(?:\.\d+)?)/g,(_,a,b,c)=>{
    const x=Number(a??c),y=Number(b??c)
    range.push(Math.min(x,y),Math.max(x,y))
    return '#'
  })
  return {template,range:range.length?range:[1,1]}
}
const pools={}
for(const file of fs.readdirSync(dir).filter(x=>/^p2us.*\.html$/.test(x))){
  const k=file.slice(4,-5)
  if(!read(file).includes('new ModsView('))continue
  const en=source('us',k),ru=source('ru',k), groups={}
  const bases=Object.entries(en.bases).filter(([id])=>ru.bases[id]).map(([id,name])=>[name,ru.bases[id]])
  if(!bases.length||!en.normal.length) throw Error(k)
  for(const kind of ['normal','essence','perfect_essence']){
    const rows=en[kind]||[]
    for(const [i,x] of rows.entries()){
      const family=x.ModFamilyList[0], side=+x.ModGenerationTypeID
      const y=kind==='normal'?ru.normal[i]:ru[kind]?.find(z=>z.Code===x.Code&&z.ModFamilyList[0]===family&&z.Level===x.Level)
      if(![1,2].includes(side)||!family||kind==='normal'&&(!y||y.ModFamilyList[0]!==family||y.Level!==x.Level))throw Error(k+' '+i)
      const a=number(clean(x.str)),b=number(clean(y?.str||x.str))
      const id=side+':'+family+':'+a.template
      // An essence with mutually exclusive outcomes is not a guaranteed roll.
      // Repeated identical rows (e.g. Greater Essence of Battle) are one result.
      if(kind!=='normal'&&rows.some(z=>z.Name===x.Name&&(z.ModFamilyList.join()!==x.ModFamilyList.join()||z.ModGenerationTypeID!==x.ModGenerationTypeID||clean(z.str)!==clean(x.str))))continue
      const g=groups[id]??={family,side,en:a.template,ru:b.range.length===a.range.length?b.template:a.template,tiers:[],ess:[],trade:a.range.length===2?stats.get(norm(a.template)):undefined}
      if(x.ModFamilyList.length>1)g.families=x.ModFamilyList
      if(a.range.some(n=>!Number.isInteger(n)))g.scale=/leech/i.test(family)?100:Math.max(g.scale||1,...a.range.map(n=>10**(String(n).split('.')[1]?.length||0)))
      if(kind==='normal'){
        g.tiers.push([+x.Level,+x.DropChance,...a.range])
      }else{
        const list=kind==='essence'?g.ess:(g.perfect??=[])
        if(!list.some(t=>t[0]===clean(x.Name)))list.push([clean(x.Name),+x.Level,...a.range.slice(0,2),clean(y?.Name||x.Name),...a.range.slice(2)])
      }
    }
  }
  const mods=Object.values(groups)
  for(const g of mods){
    g.target=true
    if(!g.en.includes('#'))g.fixed=true
  }
  // Keep the entire ModsView, including outcomes that cannot be planned.
  // Reference-only rows must never dilute the ordinary orb denominator.
  const sources={}
  for(const [kind,rows] of Object.entries(en)){
    if(!Array.isArray(rows)||!rows.length)continue
    sources[kind]={title:clean(en.config[kind].title),rows:rows.map((x,i)=>{
      const y=ru[kind]?.[i]
      const text=clean(x.str)
      const same=y&&y.Level===x.Level&&y.ModFamilyList.join()===x.ModFamilyList.join()&&y.Code===x.Code
      const g=groups[x.ModGenerationTypeID+':'+x.ModFamilyList[0]+':'+number(text).template]
      const name=clean(x.Name||'')
      const index=kind==='normal'||kind==='essence'&&g?.ess.some(t=>t[0]===name)||kind==='perfect_essence'&&g?.perfect?.some(t=>t[0]===name)?mods.indexOf(g):-1
      return [+x.ModGenerationTypeID,+x.Level||0,text,same?clean(y.str):null,+x.DropChance||0,name,index]
    })}
  }
  pools[k]={bases,mods,sources,intrinsic:{...en.intrinsic,...ru.intrinsic}}
}
if(Object.keys(pools).length!==52)throw Error('Incomplete equipment snapshot')
console.log('Pools',Object.keys(pools).length)
console.log('Sword targets',pools.Two_Hand_Swords.mods.length)
write('DB',{date:new Date().toISOString().slice(0,10),pools})
