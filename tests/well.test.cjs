const test=require('node:test')
const assert=require('node:assert/strict')
for(const x of ['DB','GAME','SNAPSHOT','engine','workbench','well'])require('../web/'+x)
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' vs '+b)
const prices=SNAPSHOT.prices
const sword=(rare=false,extra='')=>Craft.parse('Rarity: '+(rare?'Rare':'Magic')+'\nGreatsword\n--------\nItem Level: 79\n--------\n164% increased Physical Damage\nLeeches 7.06% of Physical Damage as Life'+extra)
const item=sword()
const phys={g:item.pool.find(g=>g.family==='PhysicalDamage'),min:34,more:[58],tier:1}
const target={g:Well.targets(item.key).find(g=>g.family==='SpiritReservationEfficiency'),min:5}
const row=(base,hit)=>({base,baseHit:hit,special:0,specialHit:0,lich:{}})
test('three distinct offers, partial rolls and unequal sequential weights',()=>{
  const pool=Array.from({length:20},(_,i)=>row(1,Number(i===0)))
  near(Well.offer(pool,.5),.15)
  pool[0].baseHit=.5
  near(Well.offer(pool,.5),.075)
  near(Well.offer([row(4,4),row(1,0),row(1,0),row(1,0)],.5),1-3/7*2/6*1/5)
  near(Well.offer([row(2,1)],.5),.5)
  assert.equal(Well.offer([],.5),0)
})
test('Lich occupies one offer, side is fixed across Echoes, reroll never doubles item slots',()=>{
  const rows=[{...row(0,0),special:1,specialHit:1,lich:{Kurgal:{weight:1,good:1}}},row(1,0),row(1,0),row(1,0)]
  near(Well.offer(rows,.5,'Kurgal'),1)
  near(Well.offer(rows,.5,'Ulaman'),0)
  near(Well.offer(rows,.5),.875)
  const a=Well.attempts(.15,.5,1,7,9,true)
  near(a.p,.5*(1-.85**2))
  near(a.max,7);near(a.resets,0)
})
test('N cycles charge only failed resets, with no reset after the final attempt',()=>{
  for(const echoes of [true,false]){
    const a=Well.attempts(.15,1,5,3,9,echoes)
    near(a.p,1-.85**(echoes?10:5))
    near(a.max,51)
    let avg=0
    for(let i=1;i<=5;i++)avg+=(1-a.q)**(i-1)*(i===5?1:a.q)*(3*i+9*(i-1))
    near(avg,a.average)
    near(a.resets,a.cycles-1)
  }
  near(Well.attempts(1,1,8,2,9).max,2)
  near(Well.attempts(.0000001,1,1000,3,9).p,1-(1-.0000001)**1000)
  assert.equal(Well.attempts(.1,1,0,1,1),null)
  assert.equal(Well.attempts(.1,1,1.5,1,1),null)
  assert.equal(Well.attempts(.1,1,3,1,NaN),null)
})
test('all Abyss rows match source data and keep their original faction',()=>{
  let count=0
  for(const [key,p] of Object.entries(DB.pools)){
    const goals=Well.targets(key)
    assert.equal(goals.length,p.sources.desecrated?.rows.length||0)
    count+=goals.length
    for(const g of goals){
      assert.ok(g.faction in Well.lich)
      assert.ok([1,2].includes(g.side))
      assert.equal(Craft.limits(g,g.level-1).length,0)
      assert.ok(Craft.limits(g,g.level).every(v=>v>0))
      assert.ok(!Craft.ranked(g).length)
    }
  }
  assert.equal(count,726)
})
test('Magic Greatsword uses one upgrade and the protected last slot can force a prefix slam',()=>{
  const routes=Well.options(item,[phys],prices,4,'chance',{n:5})
  const block=routes.find(r=>r.kind==='block')
  assert.equal(block.steps[1].omen,'Omen of Dextral Necromancy')
  near(block.p,1/23)
  assert.equal(block.steps.at(-1).name,'Perfect Exalted Orb')
  const x=routes.find(r=>r.kind==='echoes'),w=x.well
  near(x.full,x.steps[0].price+5*w.cycle+4*(prices[Well.light]+prices[Well.annul]))
  near(x.spend,x.steps[0].price+w.average)
  near(x.expected,(x.spend+(1-x.p)*4)/x.p)
  assert.equal(x.steps.length,2)
})
test('direct comparison can favor ordinary crafting, Echoes, or no Echoes',()=>{
  const a=Well.compare(item,[phys],prices,0,'cost',{n:5})
  assert.equal(a.best.kind,'standard')
  assert.equal(Well.compare(item,[phys],prices,0,'chance',{n:5}).best.kind,'echoes')
  const b=Well.compare(item,[target],{...prices,[Well.echo]:1e9},0,'cost',{n:5})
  assert.equal(b.best.kind,'well')
  assert.ok(b.best.well.omens.includes('Omen of the Liege'))
  const c=Well.compare(item,[target],prices,0,'chance',{n:5,direction:'on',faction:'Amanamu',echoes:'always'})
  assert.equal(c.best.kind,'echoes')
  assert.deepEqual(c.best.well.omens,[Well.directions[2],Well.lich.Amanamu,Well.echo])
  assert.equal(c.best.well.side,1)
  assert.ok(c.best.p<1)
  assert.ok(Well.compare(item,[{...target,min:10}],prices,0,'chance',{n:5}).best.p<c.best.p)
  assert.ok(Well.compare(sword(true),[target],prices,0,'chance',{n:1}).best.steps.length===1)
})
test('Light clears an existing Desecrated affix once, and Keep prevents its loss',()=>{
  const rare=sword(true,'\n+2 to Buried Blade Limit (desecrated)')
  assert.equal(rare.explicit.at(-1).desecrated,true)
  const route=Well.compare(rare,[target],prices,0,'chance',{n:3}).best
  assert.ok(route.steps[0].clear)
  near(route.steps[0].price,prices[Well.light]+prices[Well.annul])
  rare.explicit.at(-1).keep=true
  assert.deepEqual(Well.options(rare,[target],prices),[])
  const met=Well.compare(rare,[{g:rare.explicit.at(-1).g,min:2}],prices,0,'cost')
  assert.equal(met.best.expected,0)
})
test('missing quotes, locked goals, multiple Abyss goals and existing protected groups fail closed',()=>{
  const rare=sword(true)
  assert.deepEqual(Well.options(rare,[target],{...prices,[Well.light]:0},0,'cost',{n:2}),[])
  assert.deepEqual(Well.options({...rare,level:64},[target],prices),[])
  assert.deepEqual(Well.options(rare,[target,{g:Well.targets(item.key)[0],min:86}],prices),[])
  assert.deepEqual(Well.options(rare,[target],prices,0,'cost',{bone:'Gnawed Jawbone'}),[])
  assert.deepEqual(Well.options(rare,[target],prices,0,'cost',{bone:'Preserved Rib'}),[])
  assert.deepEqual(Well.options(rare,[target],prices,0,'cost',{n:1001}),[])
  assert.equal(Well.bones({...rare,level:30}).includes('Ancient Jawbone'),false)
})
test('Putrefaction displays scenarios separately and cannot enter automatic plans',()=>{
  const rare=sword(true),scenarios=Well.putrefaction(rare,target,prices)
  assert.ok(scenarios.length>0)
  for(const x of scenarios){
    near(x.price,prices[Well.putrid]+prices[x.bone])
    near(x.chances[2],1-(1-x.chances[0])**3)
  }
  assert.ok(Well.options(rare,[target],prices).every(r=>!r.well.omens.includes(Well.putrid)))
  rare.explicit[0].keep=true
  assert.deepEqual(Well.putrefaction(rare,target,prices),[])
})
test('Workbench and planner agree on a directed three-choice reveal',()=>{
  const rare=sword(true)
  const a=Bench.estimate(rare,'Preserved Jawbone',Well.directions[2])
  near(a.rows.reduce((s,x)=>s+x.p,0),3)
  const b=Well.compare(rare,[target],prices,0,'chance',{direction:'on',faction:'none',echoes:'never',bone:'Preserved Jawbone'})
  near(a.rows.find(x=>x.g===target.g).p,b.best.p)
})
