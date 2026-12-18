// Called once by the user on the visible Trade page. No network or account access.
(()=>{
  const node=[...document.querySelectorAll('.resultset .row .price, .results .row .price, .resultset .price, .result .price')]
    .find(el=>el.getClientRects().length>0)
  if(!node)return null
  const label=[node.innerText,...[...node.querySelectorAll('img')].map(img=>img.alt+' '+img.title+' '+img.src)].join(' ')
  const unit=/divine|божествен/i.test(label)?'div':/exalted|возвышени/i.test(label)?'ex':null
  const number=node.innerText.match(/\d+(?:[,.]\d+)?/)?.[0].replace(',','.')
  return unit&&Number(number)>0?[number,unit]:null
})()
