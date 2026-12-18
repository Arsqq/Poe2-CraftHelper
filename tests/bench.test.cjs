const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
for(const name of ['DB','GAME','SNAPSHOT','engine','workbench'])require('../web/'+name)
function ring(rarity='Rare',level=82){
  return Craft.parse('Rarity: '+rarity+'\nRuby Ring\n--------\nItem Level: '+level+(rarity==='Normal'?'':'\n--------\n+22 to Strength')+(rarity==='Rare'?'\n+86 to maximum Life':''))
}
const rare=ring(),magic=ring('Magic')
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-8,x+' != '+y)
const sum=rows=>rows.reduce((n,x)=>n+x.p,0)
const life={g:magic.pool.find(g=>g.family==='IncreasedLife'),min:80}
const cold={g:magic.pool.find(g=>g.family==='ColdResistance'),min:30}
test('base and currency Art/2DItems images are present as WebP files',()=>{
  const keys=Object.keys(GAME.items)
  assert.equal(keys.filter(k=>k.startsWith('Omen of ')).length,45)
  assert.equal(keys.length,645)
  for(const [k,p] of Object.entries(DB.pools))for(const [n] of p.bases)assert.ok(GAME.baseArt[k+'|'+n])
  for(const img of new Set([...Object.values(GAME.baseArt),...Object.values(GAME.items).map(x=>x.img)])){
    assert.match(img,/^[\w/.-]+$/)
    const file=fs.readFileSync('web/art/'+img+'.webp')
    assert.equal(file.subarray(8,12).toString(),'WEBP')
  }
})
test('optimizer compares Greater and Perfect orbs and the cost of failure',()=>{
  const result=Craft.plan(magic,[life,cold],SNAPSHOT.prices,1)
  assert.equal(result.steps[0].name,'Greater Orb of Augmentation')
  near(result.p,2000/30500)
  near(result.expected,(1+result.steps[0].price)/result.p+result.steps[1].price-1)
  assert.ok(Bench.estimate(ring('Magic',69),'Perfect Orb of Augmentation').warning)
})
test('directional omens affect both budget and eligibility',()=>{
  const n='Omen of Dextral Exaltation'
  const r=Craft.plan(rare,[cold],{'Exalted Orb':1,[n]:3},0,'chance')
  assert.equal(r.steps[0].omen,n);near(r.expected,4/r.p)
  const rows=Bench.estimate(rare,'Exalted Orb',n).rows
  assert.ok(rows.every(x=>x.g.side===2));near(sum(rows),1)
})
test('Chaos, double Exaltation and Alchemy integrate every branch',()=>{
  const a=Bench.estimate(rare,'Chaos Orb','Omen of Sinistral Erasure')
  near(sum(a.rows),1);near(a.removals[0].p,1);assert.equal(a.removals.length,1)
  near(sum(Bench.estimate(rare,'Exalted Orb','Omen of Greater Exaltation').rows),2)
  near(sum(Bench.estimate(ring('Normal'),'Orb of Alchemy').rows),4)
  near(sum(Bench.estimate(magic,'Orb of Alchemy').rows),3)
})
test('Abyss, Breach, Vaal and Bloodmarks respect their own pools',()=>{
  assert.ok(Bench.estimate(rare,'Gnawed Collarbone').warning)
  assert.ok(Bench.estimate(rare,'Preserved Jawbone').warning)
  assert.ok(Bench.estimate(rare,'Bloodvial of Eldra').warning)
  for(const n of ['Preserved Collarbone','Altered Collarbone','Vaal Orb','Bloodvial of Rithva','Eternal Gold']){
    const result=Bench.estimate(rare,n)
    assert.ok(result.rows.length,n);near(sum(result.rows),1)
  }
  assert.ok(Bench.estimate(rare,'Preserved Collarbone','Omen of Sinistral Necromancy').rows.every(x=>x.side===1))
  assert.ok(Bench.estimate(rare,'Vaal Orb').note.includes('Conditional'))
  assert.ok(Bench.estimate(rare,'Refined Flesh Catalyst').warning)
  assert.ok(!Bench.estimate(rare,'Flesh Catalyst').warning)
})
test('Divine Orb maximum and Orb of Annulment use individual modifiers',()=>{
  const d=Bench.estimate(rare,'Divine Orb')
  near(d.rows[0].p,1/4);near(d.rows[1].p,1/20)
  near(sum(Bench.estimate(rare,'Orb of Annulment').rows),1)
})
test('catalog handles all rows and selectable omens without invalid probabilities',()=>{
  for(const name of Object.keys(GAME.items)){
    for(const omen of ['',...Bench.omens(name)]){
      const res=Bench.estimate(rare,name,omen)
      for(const row of res.rows)assert.ok(row.p==null||row.p>=0&&row.p<=1,name)
    }
  }
})
test('one target can be finished by replacing an occupied family',()=>{
  const target={g:life.g,min:100}
  const a=Bench.plan(rare,[target],{'Chaos Orb':1},1,'chance')
  assert.equal(a.steps[0].name,'Chaos Orb')
  near(a.p,0.5*2000/Craft.distribution(rare,[rare.explicit[0].g]).total)
  const b=Bench.plan(rare,[target],{'Chaos Orb':1,'Eternal Gold':1},1,'chance')
  assert.equal(b.steps[0].name,'Eternal Gold')
  assert.ok(b.p>a.p)
})
test('Omen of Whittling and Omen of Light filter removal candidates',()=>{
  const x=Bench.estimate(rare,'Chaos Orb','Omen of Whittling')
  near(x.removals[0].p,1);assert.equal(x.removals[0].label,'+86 to maximum Life')
  const s=Craft.parse('Rarity: Rare\nRuby Ring\n--------\nItem Level: 82\n--------\n+22 to Strength\n+86 to maximum Life (desecrated)')
  const y=Bench.estimate(s,'Orb of Annulment','Omen of Light')
  assert.equal(y.rows.length,1);near(y.rows[0].p,1)
})
require('../web/money')
test('budget conversion uses the market primary currency and correct cross rates',()=>{
  const items=[{id:'regal',name:'Regal Orb'}],lines=[{id:'regal',primaryValue:0.02}]
  const p=Money.exchange([{items,lines,core:{primary:'divine',rates:{exalted:200,chaos:25}}}])
  near(p['Regal Orb'],4)
  near(Money.convert(2,'div','chaos',p),50)
  near(Money.convert(8,'ex','chaos',p),1)
  near(Money.convert(1,'chaos','ex',p),8)
  const c=Money.exchange([{items,lines,core:{primary:'chaos',rates:{exalted:8,divine:0.04}}}])
  near(c['Divine Orb'],200)
  near(c['Chaos Orb'],8)
  assert.ok(Number.isNaN(Money.convert(1,'div','ex',{'Divine Orb':0})))
  assert.notEqual(Money.format(0.00000001,'en-US'),'0')
})
test('only explicit positive listing prices are recognized',()=>{
  assert.deepEqual(Money.listing('2,5 Divine Orb'),{amount:2.5,unit:'div'})
  assert.deepEqual(Money.listing('12 chaos'),{amount:12,unit:'chaos'})
  assert.deepEqual(Money.listing('3 Сферы возвышения'),{amount:3,unit:'ex'})
  for(const s of ['0 div','-3 chaos','999','1 mirror','8 ex 2 div','price 1 div'])assert.equal(Money.listing(s),null)
})
test('Trade is a browser link without page extraction',()=>{
  assert.match(Craft.market(magic,[life,cold],'Standard'),/^https:\/\/www\.pathofexile\.com\/trade2\/search\/poe2\/Standard\?q=/)
  assert.doesNotMatch(fs.readFileSync('Overlay.cs','utf8'),/read-offer|core\.Navigate\(url\)|Clipboard\.GetText\([\s\S]*Clipboard\.GetText\(/)
  assert.ok(!fs.existsSync('read-offer.js'))
})
