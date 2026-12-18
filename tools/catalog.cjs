/* Read the game's item text and Art/2DItems paths from PoE2DB's bilingual tables. */
const fs=require('node:fs'),path=require('node:path')
require('../web/DB')
const dir=process.argv[2]||'.cache'
const read=f=>fs.readFileSync(f,'utf8')
const write=(k,obj)=>fs.writeFileSync('web/'+k+'.js','globalThis.'+k+'='+JSON.stringify(obj)+';\n')
const clean=s=>s.replace(/<br\s*\/?>/gi,' ').replace(/<[^>]+>/g,'').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&#39;/g,"'").replace(/&quot;/g,'"').replace(/\s+/g,' ').trim()
const art=s=>s.match(/src="https:\/\/cdn.poe2db.tw\/image\/Art\/2DItems\/([^"]+)\.webp"/)?.[1]
const items={},baseArt={},pools={}
const classes=['Stackable_Currency','Omens','Augment','Incubators']
function group(name,img,source){
  if(name.includes('Essence'))return 'Essences'
  if(name.startsWith('Omen of '))return 'Omens'
  if(/Catalyst$|Breach|Altered Collarbone/.test(name))return 'Breach'
  if(source==='Augment'){
    if(img.includes('AbyssalEye'))return 'Abyss'
    if(img.includes('SoulCores'))return 'Soul Cores'
    if(/Idol|^Carved /.test(name))return 'Idols'
    if(name.startsWith('Legacy of '))return 'Legacy'
    if(name.includes('Rune')||img.includes('Runes'))return 'Runes'
    return 'Augment'
  }
  if(/Jawbone|Collarbone|Rib$|Cranium|Vertebrae/.test(name))return 'Abyss'
  if(/Liquid |Simulacrum/.test(name)&&!name.includes('Verisium'))return 'Delirium'
  if(/Vaal|Corruption|Infuser|Destabiliser|Orb of Sacrifice|Architect/.test(name))return 'Corruption'
  if(/Resin|Sanguar|Blood|Crimson Iron|Sanguine Iron|Sovereign Iron|Scarlet Hide|Incurable Hide|Undying Hide|Vermilion Gold|Auric Gold|Eternal Gold|Mark of Silas/.test(name))return 'Conquerors of Wraeclast'
  if(/Verisium|Alloy|Starlit Ore/.test(name))return 'Verisium'
  if(/Expedition/.test(img)||/Flux|Saga/.test(name))return 'Expedition'
  return 'Currency'
}
function extract(source,lang){
  const filename=lang==='us'&&classes.indexOf(source)<2?source:lang+source
  const rows=read('.cache/'+filename+'.html').split('<div class="col">').slice(1)
  const map=new Map()
  for(let block of rows){
    block=block.split('</div></div></div></div></div>')[0]+'</div>'
    const matches=[...block.matchAll(/<a class="(?:item_currency StackableCurrency|whiteitem (?:Omen|SoulCore|IncubatorStackable))" [^>]+href="([^"]+)">([\s\S]*?)<\/a>/g)]
    if(matches.length<2||matches[0].index>100)continue
    const id=matches[1][1],name=clean(matches[1][2]),img=art(block)
    if(!name||!img||map.has(id))continue
    const lines=[...block.matchAll(/<div class="(property|requirements|explicitMod|implicitMod|bondedMod)">([\s\S]*?)<\/div>/g)]
      .filter(m=>m[1]!=='property'||!m[2].includes('1 / '))
      .map(m=>clean(m[2])).filter(Boolean)
    map.set(id,{name,img,effect:lines.join('\n')})
  }
  return map
}
for(const source of classes){
  const en=extract(source,'us'),ru=extract(source,'ru')
  for(const [id,{name,img,effect}] of en){
    if(Object.hasOwn(items,name))continue
    const r=ru.get(id),category=group(name,img,source)
    items[name]={id,img,category,effect,ru:r?.name,desc:r?.effect}
  }
}
const kinds=['desecrated','bloodmark','corrupted','corruption_upgrade','breach_otherworldly','breach_minion','breach_caster','perfect_essence','rotmother','socketable','bonded']
for(const [key,pool] of Object.entries(DB.pools)){
  const get=lang=>read(path.join(dir,'p2'+lang+key+'.html'))
  const h=get('us')
  for(const row of h.split('<div class="col">').slice(1)){
    const name=clean(row.match(/<a class="whiteitem [^>]+>([^<]+)<\/a>/)?.[1]||'')
    if(name&&pool.bases.some(b=>b[0]===name)&&art(row))baseArt[key+'|'+name]=art(row)
  }
  const parse=s=>JSON.parse(s.match(/new ModsView\((.*)\)/)[1])
  const en=parse(h),ru=parse(get('ru'))
  pools[key]={}
  for(const kind of kinds){
    if(!en[kind]?.length)continue
    pools[key][kind]=en[kind].map((x,i)=>{
      const y=ru[kind]?.[i]
      const text=y&&y.ModFamilyList.join()===x.ModFamilyList.join()&&y.Level===x.Level?clean(y.str):null
      return [clean(x.str),text,+x.Level,+x.ModGenerationTypeID,x.ModFamilyList[0],x.fossil_no.filter(tag=>/_mod$/.test(tag)).join(' '),kind==='perfect_essence'?clean(x.Name):'',Number(x.DropChance)||0]
    })
  }
}
const types=['Currency','Essences','Ritual','Abyss','Breach','Delirium','Expedition','Verisium','Runes','SoulCores','Idols']
const prices={}
for(const type of types){
  const d=JSON.parse(read('.cache/'+type+'.json'))
  const rate=d.core.primary==='exalted'?1:d.core.rates.exalted
  if(!rate)continue
  for(const row of d.items){
    const value=d.lines.find(x=>x.id===row.id)?.primaryValue
    if(value>0&&items[row.name])prices[row.name]=value*rate
  }
  if(type==='Currency')prices['Divine Orb']=d.core.primary==='divine'?rate:rate/d.core.rates.divine
}
prices['Exalted Orb']=1
const league=JSON.parse(read(path.join(dir,'ninjaleagues.json')))[0].id
if(!items['Exalted Orb']||!items['Vaal Siphoner']||Object.keys(items).length<600)throw Error('Incomplete game tables')
write('SNAPSHOT',{league,prices,at:Date.now()})
write('GAME',{items,baseArt,pools,types})
console.log('catalog',Object.keys(items).length,'art',new Set(Object.values(items).map(x=>x.img)).size,'bases',Object.keys(baseArt).length,'priced',Object.keys(prices).length)
console.log(Object.values(items).reduce((a,r)=>{a[r.category]=(a[r.category]||0)+1;return a},{}))
console.log('No description',Object.keys(items).filter(n=>!items[n].effect).slice(0,20))
