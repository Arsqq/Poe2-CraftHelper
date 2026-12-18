const {chromium}=require('playwright')
const {resolve}=require('node:path')
const {pathToFileURL}=require('node:url')
const fs=require('node:fs')

async function render(){
  const browser=await chromium.launch({channel:'msedge'})
  try{
    const page=await browser.newPage()
    for(const [name,width,height] of [['banner',1200,260],['download',365,58]]){
      await page.setViewportSize({width,height})
      await page.goto(pathToFileURL(resolve('docs/'+name+'.svg')).href)
      if(!await page.locator('svg').count())throw Error('Invalid SVG '+name)
      await page.screenshot({path:'.deps/'+name+'.png',omitBackground:true})
    }
    const sizes=[16,24,32,48,64,128,256]
    const header=Buffer.alloc(6+16*sizes.length)
    header.writeUInt16LE(1,2)
    header.writeUInt16LE(sizes.length,4)
    let offset=header.length
    const frames=[]
    await page.goto(pathToFileURL(resolve('web/sigil.svg')).href)
    for(const [i,size] of sizes.entries()){
      await page.setViewportSize({width:size,height:size})
      const png=await page.screenshot({omitBackground:true})
      const pos=6+16*i
      header[pos]=header[pos+1]=size%256
      header.writeUInt16LE(1,pos+4)
      header.writeUInt16LE(32,pos+6)
      header.writeUInt32LE(png.length,pos+8)
      header.writeUInt32LE(offset,pos+12)
      offset+=png.length
      frames.push(png)
    }
    fs.writeFileSync('app.ico',Buffer.concat([header,...frames]))
  }finally{await browser.close()}
}
render()
