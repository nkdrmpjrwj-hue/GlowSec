// Derive a new, bounded scene from the question. Measured changes and
// counterfactual visual estimates deliberately have separate data paths.
;(()=>{
'use strict'
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n))
const fmt=n=>String(Number(n.toFixed(4)))
const pc=n=>(n>0?'+':'')+fmt(n)+'%'
const valid=Number.isFinite
const concentration=(g,v=g.value)=>valid(v)?fmt(v)+(g.unit==='%'?'':' ')+(g.unit||''):''
const measured=g=>valid(g.before)&&g.before>0&&valid(g.after)
const variation=g=>measured(g)?(g.after-g.before)/g.before*100:valid(g.changePercent)?g.changePercent:null
const html=t=>String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const direction=(scene,en)=>({
 weak:en?'Net water entry':'水净流入',strong:en?'Net water loss':'水净流出',
 equal:en?'No net change':'无净变化',unknown:en?'Undetermined':'方向未定'
})[scene]
const display=g=>[g.label,concentration(g)].filter(Boolean).join(' · ')
function describe(spec,en){
 const {groups:g,cell}=spec,tr=(a,b)=>en?b:a
 const d=g.map(variation)
 const rows=g.map((item,i)=>{
   const {before,after,measureUnit:u,scene}=item
   const value=measured(item)?fmt(before)+' → '+fmt(after)+' '+u+'  ('+pc(d[i])+')':valid(d[i])?pc(d[i]):''
   return {title:display(item),body:value?[value,direction(scene,en)].join(' · '):direction(scene,en)}
 })
 const all=d.every(valid),known=g.every(x=>x.scene!=='unknown')
 const mass=g.every(h=>h.measureUnit==='g')
 const equal=g.filter(h=>h.scene==='equal').map(h=>h.label)
 const increasing=g.filter(h=>h.scene==='weak').map(h=>h.label)
 const decreasing=g.filter(h=>h.scene==='strong').map(h=>h.label)
 const quantities=mass?tr('质量','mass'):tr('读数','reading')
 const netNotes=[]
 if(increasing.length)netNotes.push(increasing.join(', ')+tr(' 组外液起始水势较高，水净流入。',' had a higher initial water potential outside, so water entered overall.'))
 if(decreasing.length)netNotes.push(decreasing.join(', ')+tr(' 组外液起始水势较低，水净流出。',' had a lower initial water potential outside, so water left overall.'))
 if(equal.length)netNotes.push(equal.join(', ')+tr(' 组符合内外水势接近相等的情况。水仍双向移动。',' is consistent with near-equal water potentials. Water still moves both ways.'))
 const order=g.every(x=>valid(x.value))?[...g].sort((a,b)=>a.value-b.value):[]
 const last=order[order.length-1]
 const insufficient=tr('仅凭外液浓度不能确定每组水的净移动方向，还需要细胞的初始水势或前后测量结果。','The concentrations alone do not establish net water movement in each group. We need the initial water potential inside or observations before and after.')
 if(!known)netNotes.push(insufficient)
 const steps=[]
 let title=all?tr('各组的'+quantities+'怎样变化？','How did each '+quantities+' change?'):tr('水往哪里移动？','Which way does water move?')
 if(all){
   const high=d.indexOf(Math.max(...d)),low=d.indexOf(Math.min(...d))
   if(d[high]>0&&d[low]<0&&d.filter(x=>x===d[high]).length===1&&d.filter(x=>x===d[low]).length===1){
     title=tr(g[high].label+' 上升 '+fmt(d[high])+'%，'+g[low].label+' 下降 '+fmt(-d[low])+'%',g[high].label+' rose by '+fmt(d[high])+'%, '+g[low].label+' fell by '+fmt(-d[low])+'%')
   }
   const a=g.find(x=>measured(x)&&variation(x)!==0)||g.find(measured)
   if(a)steps.push({title:tr('用初始值计算变化率','Divide by the initial value'),body:a.label+'　('+fmt(a.after)+' − '+fmt(a.before)+') ÷ '+fmt(a.before)+' × 100% = '+pc(variation(a))+tr('。负号表示下降。','. A negative value indicates a decrease.')})
 }
 if(order.length&&last.value>order[0].value){
   const sequence=order.map((h,i)=>(i?(h.value===order[i-1].value?' = ':' > '):'')+h.label).join('')
   steps.push({title:tr('比较各组外液的水势','Compare the solutions'),body:tr('同种溶质、同温同压时，外液浓度越高，水势越低。外液水势从高到低为 ','For the same solute, temperature and pressure, higher concentration lowers water potential. External water potential ranks ')+sequence+'.'})
 }
 if(valid(spec.reference))steps.push({title:tr('参照题中给出的等效浓度','Use the given reference'),body:tr('与细胞内等效的外液浓度为 ','The equivalent external concentration is ')+fmt(spec.reference)+(spec.unit||'')+tr('。将各组浓度分别与它比较。','. Compare each solution with that value.')})
 steps.push({title:tr('从水势差解释渗透','Explain the net change'),body:netNotes.join(en?' ':'')})
 const membrane=tr('水通过部分透性的细胞膜，从水势较高处净移向水势较低处。','Water moves by osmosis through partially permeable cell membranes from higher to lower water potential.')
 const detail=cell==='tissue'?tr('比较组织前后读数时，假设处理时间等条件相同，称量前去掉表面水分。','For comparable tissue measurements, keep time and other conditions constant and blot before weighing.'):cell==='animal'?tr('动物细胞没有细胞壁。过量吸水可能使它破裂。','Animal cells lack a cell wall and may burst with excess water uptake.'):tr('植物细胞壁限制膨胀，显著失水时细胞膜才可能脱离细胞壁。','The wall limits expansion. Sufficient water loss can pull the membrane away from the wall.')
 steps.push({title:tr('联系实验对象','Relate this to the specimen'),body:membrane+' '+detail})
 const answer=g.map((x,i)=>x.label+': '+(valid(d[i])?pc(d[i])+', ':'')+direction(x.scene,true).toLowerCase()+'.').join(' ')+
 ' Water moves by osmosis from higher to lower water potential through a partially permeable membrane.'+
 (equal.length?' In '+equal.join(', ')+', equal rates in both directions could account for no net change.':'')+
 (!known?' The exact direction needs evidence about the cells or the measured changes.':'')
 return {title,steps,rows,answer,note:tr('下方以原题数据为准。动画中的大小与速度只作示意。','The figures come from the question. Sizes and movement are illustrative.'),hint:tr('先把时间拖回起点，再看','Return to the start and compare ')+g.map(h=>h.label).join(' / ')+tr('。先找不变的一组。没有这样的数据时，不能把中间浓度当成等渗。','. Look for an unchanged reading. Never assume the middle solution is isotonic.') }
}
function questions(spec,en){
 const g=spec.groups,tr=(a,b)=>en?b:a
 const a=g.find(x=>measured(x)&&variation(x)!==0)||g.find(x=>x.scene!=='unknown')||g[0]
 const b=g.find(x=>x.scene==='equal')||g.find(x=>x!==a&&x.scene!=='unknown')||g[1]
 const list=[]
 const add=(prompt,options,answer,why,hint)=>list.push({prompt,options,answer,why,hint})
 if(measured(a)&&Math.abs(variation(a))>=.01){
   const d=variation(a)
   add('A fresh sample in '+a.label+' changes from '+a.before+' '+a.measureUnit+' to '+a.after+' '+a.measureUnit+'. What is the percentage change?',
    [pc(-d),pc(d),'0%'],1,'('+a.after+' − '+a.before+') ÷ '+a.before+' × 100% = '+pc(d)+'.',tr('分母用原始读数。','Use the initial reading as the denominator.'))
 }else{
   const numeric=g.filter(x=>valid(x.value)).sort((a,b)=>a.value-b.value)
   const low=numeric[0],high=numeric.at(-1)
   if(low&&high&&low.value<high.value)add('Compare '+display(low)+' and '+display(high)+' of the same solute at the same pressure and temperature. Which has lower water potential?',
     [low.label,high.label,'Both are equal'],1,tr('溶质浓度更高时水势更低。','Higher solute concentration lowers water potential.'),tr('先比较两个数。','Compare the concentrations.'))
   else add('Which part regulates water exchange by osmosis in the specimens?',['A rigid support','A partially permeable membrane','The beaker wall'],1,tr('细胞膜具有部分透性。','The cell membrane is partially permeable.'),tr('哪一层允许水通过？','Which layer lets water through?'))
 }
 if(b.scene==='unknown')add('What would help determine net water movement in '+b.label+' if only the external concentration were known?',
 ['The colour of the label','The width of the container','The initial water potential inside'],2,tr('需要比较膜两侧的水势。','Both sides of the membrane matter.'),tr('只知道外液还缺什么？','What do we need to compare with the solution?'))
 else add('A new cell starts '+({weak:'at a lower water potential than ',strong:'at a higher water potential than ',equal:'at the same water potential as '})[b.scene]+'solution '+b.label+'. What happens initially?',
  ['Net water entry','Net water loss','Equal exchange in both directions'],{weak:0,strong:1,equal:2}[b.scene],
  tr('水从高水势处净移向低水势处，水势相同则无净移动。','Water moves overall towards lower water potential. When potentials match, the net movement is zero.'),tr('比较细胞与外液的水势。','Compare the cell with the surrounding solution.'))
 if(spec.cell==='tissue')add('Before weighing the strips from '+g.map(h=>h.label).join(', ')+', why blot each one in the same way?',
   ['To remove liquid clinging to the surface','To remove the cell walls','To force osmosis to stop'],0,tr('表面液体会影响天平的读数。','Surface liquid would add to the measured mass.'),tr('天平还会称到什么？','What else would the balance weigh?'))
 else add('To compare the effect of concentration across these groups, which variable should be kept constant?',
  ['Exposure time','External solute concentration','Final cell size'],0,tr('控制时间，改变浓度，记录结果。','Keep time constant, vary concentration and observe the outcome.'),tr('区分自变量和控制变量。','Separate the variable you change from one you control.'))
 return list
}

function mount(box,spec,en){
 const {groups:g,minutes}=spec
 const tr=(cn,eng)=>en?eng:cn
 const numbers=g.every(h=>valid(h.value))
 const values=g.map(h=>h.value)
 const maximum=numbers?Math.max(...values):1
 const units=spec.unit||g[0].unit||''
 const max=maximum>0?maximum*(units==='%'&&maximum>=80?100/maximum:1.5):1
 const originalGuess=g.filter(x=>x.scene==='equal'&&valid(x.value))
 const ref=valid(spec.reference)?spec.reference:originalGuess.length===1?originalGuess[0].value:null
 const adjustable=numbers&&max>0
 let hypothesis=null
 let selected=0,time=1,playing=false,raf=0,previous=0
 const by=id=>box.querySelector('#'+id)
 const changed=()=>values.some((v,i)=>v!==g[i].value)||hypothesis!==null
 const labTime=valid(minutes)&&minutes>0
 box.innerHTML=`<div class="vesselStage" id="vessels" data-count="${g.length}"></div>
 <div class="timerRow"><button id="movie"></button><input id="film" min="0" max="1000" type="range" value="1000" aria-label="${tr('时间轴','Experiment timeline')}"><output id="timeNow"></output><button id="homeCamera" title="${tr('视角复位','Reset view')}" aria-label="${tr('视角复位','Reset view')}">⟲</button></div>
 <div class="groupPicker" style="--columns:${g.length>3?Math.ceil(g.length/2):g.length}">
 ${g.map((h,i)=>`<button data-group="${i}" aria-pressed="${i===0}"><span>${html(h.label)}</span><b></b><small></small></button>`).join('')}</div>
 <div id="adjustments" ${adjustable?'':'hidden'}>
   <div class="between"><label for="bathValue" id="bathName"></label><output id="bathReading"></output></div>
   <input id="bathValue" type="range" min="0" max="${max}" step="any">
   <div id="hypothesisRow" ${valid(ref)?'hidden':''}><button class="link" id="tryRef">${tr('试一个细胞内浓度假设','Try a hypothetical internal concentration')}</button>
   <div id="hypothesisControls" hidden><div class="between"><label for="internal">${tr('假设的等渗浓度','Hypothetical isotonic value')}</label><output id="refValue"></output></div><input type="range" id="internal" min="0" max="${max}" step="any"></div></div>
 </div>
 <p id="simNote"></p>`
 const stage=by('vessels')
 const screen=window.createVessels(stage,{cell:spec.cell,groups:g.map(h=>({...h})),en,vessel:spec.vessel})
 const buttons=[...box.querySelectorAll('[data-group]')]
 const motion=matchMedia('(prefers-reduced-motion: reduce)').matches
 const precision=Math.min(5,Math.max(2,2-Math.floor(Math.log10(max))))
 const read=el=>Number(Number(el.value).toFixed(precision))
 function getState(item,i){
   const value=values[i],threshold=hypothesis??ref
   const modified=value!==item.value||hypothesis!==null
   const scene=!modified?item.scene:!valid(threshold)?'unknown':Math.abs(value-threshold)<1e-7?'equal':value>threshold?'strong':'weak'
   const signal=scene==='strong'?-1:scene==='weak'?1:0
   const relative=valid(threshold)&&valid(value)?Math.abs(value-threshold)/Math.max(maximum,threshold,.001):.5
   const scale=!modified&&valid(variation(item))?Math.abs(variation(item))*.014:.055+.24*relative
   const change=signal*clamp(scale,.035,.23)*(1-Math.exp(-2.2*time))/(1-Math.exp(-2.2))
   return {label:item.label,unit:item.unit,value,scene,progress:time,active:i===selected,playing,change,
      strength:valid(value)?clamp(value/Math.max(maximum,.01),0,1):({weak:.16,equal:.43,strong:.87,unknown:.4})[scene]}
 }
 function draw(full=true){
   const states=g.map(getState)
   screen.update(states)
   by('film').value=Math.round(time*1000)
   by('timeNow').textContent=labTime?fmt(Number((time*minutes).toFixed(1)))+' min':Math.round(time*100)+'%'
   by('film').setAttribute('aria-valuetext',by('timeNow').textContent)
   if(!full)return
   by('movie').textContent=playing?'Ⅱ':'▶'
   by('movie').setAttribute('aria-label',playing?tr('暂停','Pause'):tr('播放','Play'))
   buttons.forEach((btn,i)=>{
     const s=states[i]
     btn.setAttribute('aria-pressed',s.active)
     btn.dataset.flow=s.scene
     btn.querySelector('b').textContent=concentration(s)||'—'
     btn.querySelector('small').textContent=direction(s.scene,en)
   })
   const state=states[selected]
   by('bathName').textContent=state.label+' · '+tr('外液浓度','External concentration')
   by('bathValue').value=state.value??0
   by('bathReading').textContent=concentration(state)
   by('bathValue').setAttribute('aria-valuetext',concentration(state))
   by('refValue').textContent=valid(hypothesis)?fmt(hypothesis)+units:''
   by('hypothesisControls').hidden=hypothesis===null
   by('tryRef').hidden=hypothesis!==null
   by('simNote').dataset.modified=String(changed())
   const unsure=states.some(x=>x.scene==='unknown')
   by('simNote').textContent=changed()?
     tr('假设实验 · ','What if · ')+(unsure?tr('当前没有等渗参照，改变的组仅显示浓度。','No isotonic reference. Only concentrations can be shown for changed groups.'):
      tr('按等渗浓度 ','Using an isotonic reference of ')+fmt(hypothesis??ref)+units+tr(' 做定性预测，不改写原题数据。',' for direction only. Original data stay fixed.')):
     unsure?tr('题中缺少判断部分方向的依据。未定的组只显示已知条件。','Groups without enough information show known conditions only.'):
     tr('原题 · 拖时间轴看过程，点组名可单独比较。','As given · Scrub time or select a group to compare.')
 }
 function pause(){playing=false;cancelAnimationFrame(raf);previous=0;draw()}
 function loop(now){
   if(!playing)return
   if(previous)time=Math.min(1,time+Math.min(120,now-previous)/8500)
   previous=now
   if(time>=1){pause();return}
   draw(false);raf=requestAnimationFrame(loop)
 }
 function play(){
   if(playing)return pause()
   if(time>=1)time=0
   playing=true;previous=0;draw();raf=requestAnimationFrame(loop)
 }
 buttons.forEach((b,i)=>b.onclick=()=>{selected=i;draw()})
 by('movie').onclick=play
 by('film').oninput=e=>{time=Number(e.target.value)/1000;pause()}
 by('homeCamera').onclick=()=>screen.resetView()
 by('bathValue').oninput=e=>{values[selected]=read(e.target);pause()}
 by('tryRef').onclick=()=>{
   hypothesis=Number((maximum*.5).toFixed(precision));by('internal').value=hypothesis;pause()
 }
 by('internal').oninput=e=>{hypothesis=read(e.target);pause()}
 function restore(){
   playing=false;cancelAnimationFrame(raf);previous=0
   g.forEach((item,i)=>{values[i]=item.value})
   selected=0;hypothesis=null;time=1;screen.resetView();draw()
   if(!motion&&g.some(x=>x.scene==='strong'||x.scene==='weak'))play()
 }
 restore()
 return {pause,restore,destroy(){playing=false;cancelAnimationFrame(raf);screen.destroy();box.replaceChildren()}}
}
window.photoExperiment={describe,questions,mount}
})()
