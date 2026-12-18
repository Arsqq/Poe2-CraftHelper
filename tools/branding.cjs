const {chromium}=require('playwright')
const {resolve}=require('node:path')
const {pathToFileURL}=require('node:url')
const fs=require('node:fs')

async function render(){
  const browser=await chromium.launch({channel:'msedge'})
  try{
    const page=await browser.newPage()
    const sizes=[16,24,32,48,64,128,256]
    const header=Buffer.alloc(6+16*sizes.length)
    header.writeUInt16LE(1,2)
    header.writeUInt16LE(sizes.length,4)
    let offset=header.length
    const frames=[]
    await page.goto(pathToFileURL(resolve('web/art/Currency/CurrencyAddModToRare.webp')).href)
    await page.evaluate(()=>{document.body.style='margin:0;background:transparent';document.querySelector('img').style='width:100%;height:100%;object-fit:contain;display:block'})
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
