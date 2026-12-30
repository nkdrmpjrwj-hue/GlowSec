import {duration,changeAt} from './simulation.mjs'
// In SVG coordinates so the time cursor remains correct with letterboxing.
const left=40,span=265,top=10,bottom=108
const X=t=>left+t*span/duration, Y=v=>top+(1.5-v)*(bottom-top)
const num=n=>+n.toFixed(2)
export function chartTime(svg,event){
 const p=new DOMPoint(event.clientX,event.clientY).matrixTransform(svg.getScreenCTM().inverse())
 return Math.round((p.x-left)/span*duration*100)/100
}
export function makePlot({sample,plant,compare,rescue,en}){
 const tr=(cn,eng)=>en?eng:cn
 const color=p=>p?'#00795f':'#915118'
 const guide=[.5,.75,1,1.25,1.5].map(v=>`
  <path d="M40 ${Y(v)}H305" stroke="${v===1?'#8dacac':'#dae6e3'}" stroke-dasharray="3 3"/>
  <text x="33" y="${Y(v)+3.5}" text-anchor="end">${100*v}%</text>`).join('')
 const axis=[0,4,8,12,16,18].map(t=>`<text x="${X(t)}" y="124" text-anchor="middle">${t===8&&rescue?tr('8 换液','8 Switch'):t}</text>`).join('')
 const cells=compare?[true,false]:[plant]
 const curves=cells.map(p=>Array.from({length:181},(_,i)=>`${i?'L':'M'}${num(X(i/10))} ${num(Y(sample(p,i/10)))}`))
 return t=>{
   const x=num(X(t)), end=Math.floor(t*10)+1
   return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 131" width="100%" role="img" aria-label="${tr('模拟时间与相对体积百分比','Relative volume (%) over simulation time')}" font-family="dm, sans-serif" fill="#506968" font-size="10.5">
   ${guide}<path d="M40 10V108H305" fill="none" stroke="#afc6c0"/>${axis}
   ${rescue?`<path d="M${X(changeAt)} 7V109" stroke="#b36d19" stroke-dasharray="4 3"/>`:''}
   <path d="M${x} 8V108" stroke="#879f9d" stroke-width="1.1"/>
   ${cells.map((p,i)=>{
     const y=num(Y(sample(p,t))),d=curves[i].slice(0,end).join('')+'L'+x+' '+y
     const dashed=compare&&!p
     return `${compare?'':`<path d="${d}V108H40Z" fill="${color(p)}" opacity=".075"/>`}
     <path d="${d}" data-curve="${p?'plant':'animal'}" fill="none" stroke="${color(p)}" stroke-width="${dashed?2.1:2.6}" ${dashed?'stroke-dasharray="5 5"':''} stroke-linecap="round"/>
     <circle cx="${x}" cy="${y}" r="${dashed?2.7:4.6}" fill="${color(p)}" stroke="white" stroke-width="1.2"/>`
   }).join('')}</svg>`
 }
}
