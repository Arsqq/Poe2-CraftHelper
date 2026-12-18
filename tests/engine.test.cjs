const test=require('node:test')
const assert=require('node:assert/strict')
require('../web/DB')
require('../web/SNAPSHOT')
require('../web/engine')
const {parse,plan,market}=Craft
const magic=parse('Item Class: Rings\r\nRarity: Magic\r\nRuby Ring of the Brute\r\n--------\r\nItem Level: 82\r\n--------\r\n+24% to Fire Resistance (implicit)\r\n--------\r\n+7 to Strength')
const goal=(family,min)=>({g:magic.pool.find(m=>m.family===family),min})
const life=goal('IncreasedLife',80),cold=goal('ColdResistance',30)
const prices=SNAPSHOT.prices
const normal=parse('Редкость: Обычный\nКольцо с рубином\n--------\nУровень предмета: 82')
const rare=lines=>parse('Rarity: Rare\nMiracle\nRuby Ring\n--------\nItem Level: 82\n--------\n'+lines)
function close(a,b){assert.ok(Math.abs(a-b)<1e-8,a+' vs '+b)}
test('RU/EN and implicit',()=>{
  assert.equal(magic.explicit.length,1)
  assert.equal(magic.implicit.length,1)
  assert.equal(magic.base,normal.base)
  assert.equal(parse('Редкость: Волшебный\nКольцо с рубином силача\n--------\nУровень предмета: 82\n--------\n+24 к силе').rarity,1)
})
test('unidentified, corrupted, unsupported mods and missing ilvl fail closed',()=>{
  for(const s of ['Unidentified','Corrupted','Осквернено','+99 to Unknown'])assert.throws(()=>rare(s))
  assert.throws(()=>parse('Rarity: Normal\nRuby Ring'))
})
test('advanced copy recognises an explicit suffix and strips ranges',()=>{
  const item=rare('{ Suffix Modifier "of the Brute" }\n+7(5-8) to Strength')
  assert.equal(item.explicit[0].value,7)
})
test('essence determinism and partial rolls',()=>{
  assert.equal(plan(magic,[cold],prices,0,'chance').p,1)
  const r=plan(magic,[goal('ColdResistance',34)],prices,0,'chance')
  close(r.p,2/5)
  assert.equal(r.guarantee,false)
})
test('prefix only Augmentation, prices paid only if step reached',()=>{
  const r=plan(magic,[life,cold],prices,1,'cost',false)
  const p=3000/69500
  close(r.p,p)
  assert.equal(r.steps[0].name,'Orb of Augmentation')
  close(r.expected,(prices['Orb of Augmentation']+p*prices['Greater Essence of Thawing']+1-p)/p)
  close(r.full,r.steps[0].price+r.steps[1].price)
})
test('normal opening includes early success and blocked family',()=>{
  const r=plan(normal,[cold],prices,2,'chance')
  const s=r.steps[0]
  assert.ok(s.early>0&&s.open>0&&s.early+s.open<1)
  close(r.p,s.early+s.open)
  close(r.expected,(s.price+s.open*r.steps[1].price+(1-r.p)*2)/r.p)
})
test('already done, weaker occupied, exhausted slots',()=>{
  assert.equal(plan(magic,[goal('Strength',5)],prices).expected,0)
  assert.throws(()=>plan(magic,[goal('Strength',15)],prices),/occupied/)
  assert.throws(()=>plan(rare('+7 to Strength\n+6 to Dexterity\n+10 to Intelligence'),[cold],prices),/slots full/)
})
test('partial tier contributes fractional weight and filled suffixes are removed',()=>{
  const r=plan(rare('+7 to Strength\n+6 to Dexterity\n+10 to Intelligence'),[goal('IncreasedLife',130)],prices)
  close(r.p,500/69500)
})
test('impossible targets and missing prices',()=>{
  assert.throws(()=>plan(magic,[goal('IncreasedLife',140)],prices),/Maximum/)
  assert.throws(()=>plan(magic,[cold],{}),/Missing currency/)
  assert.throws(()=>plan(magic,[cold,cold],prices))
  const boots=parse('Rarity: Normal\nRawhide Boots\n--------\nItem Level: 81')
  assert.throws(()=>plan(boots,[{g:boots.pool.find(g=>g.family==='MovementVelocity'),min:35}],prices))
})
test('trade serializes exact filters and never drops a stat',()=>{
  const link=new URL(market(magic,[life,cold],'League & test'))
  const {query}=JSON.parse(link.searchParams.get('q'))
  assert.equal(query.type,'Ruby Ring')
  assert.equal(query.stats[0].filters[1].value.min,30)
  assert.equal(query.stats[0].filters[0].id,'explicit.stat_3299347043')
  const alt=new URL(market(magic,[goal('IncreasedAccuracy',40)],'Standard'))
  const group=JSON.parse(alt.searchParams.get('q')).query.stats[0]
  assert.equal(group.type,'count')
  assert.equal(group.filters.length,2)
  assert.ok(group.filters.every(x=>x.value.min===40))
  assert.equal(market(magic,[life,{g:{}}],'Standard'),null)
})
test('entire dataset has valid tiers and a reachable first goal per pool',()=>{
  for(const pool of Object.values(DB.pools)){
    for(const g of pool.mods)for(const [l,w] of g.tiers)assert.ok(l>=1&&w>=0)
    const g=pool.mods.find(x=>x.target&&Craft.maxAt(x,82))
    const result=plan({pool:pool.mods,level:82,rarity:0,explicit:[]},[{g,min:1}],prices)
    assert.ok(result.p>0&&result.p<=1&&result.expected>0)
  }
})
test('six goals respect slot limits, compound odds and stopping costs',()=>{
  const targets=['FireResistance','ColdResistance','LightningResistance','IncreasedLife','IncreasedMana','IncreasedAccuracy'].map(f=>goal(f,10))
  const r=plan(normal,targets,prices,3)
  let chance=1,cost=0
  assert.equal(r.steps.length,6)
  for(const s of r.steps){cost+=chance*s.price;chance*=s.p}
  close(r.p,chance)
  close(r.expected,(cost+3*(1-chance))/chance)
})
