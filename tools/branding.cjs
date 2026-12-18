const {chromium}=require('playwright')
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
    const source=fs.readFileSync('tools/forge-hammer.png').toString('base64')
    await page.setContent('<style>body{margin:0}img{display:block;width:100vw;height:100vh;object-fit:contain}</style><img src="data:image/png;base64,'+source+'">')
    await page.evaluate(()=>document.images[0].decode())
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
    fs.writeFileSync('web/logo.png',frames.at(-1))
    fs.writeFileSync('app.ico',Buffer.concat([header,...frames]))
  }finally{await browser.close()}
}
render()
