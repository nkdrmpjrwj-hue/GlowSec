import {clamp,gradient,simulate,duration} from './simulation.mjs'
import {makePlot,chartTime} from './chart.js'
import {createModel} from './model.js'
import {createDiagram,drawCell} from './diagram.js'
import {graphPractice} from './practice.js'
const $=id=>document.getElementById(id),all=sel=>Array.from(document.querySelectorAll(sel))
const params=new URLSearchParams(location.search)
const embedded=params.has('embed') && window.self!==window.top
if(embedded)document.documentElement.classList.add('embedded')
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
let en=params.has('en'),plant=params.get('cell')!=='animal',playing=!reduced,speed=1,labels=true,spin=false
let view=['diagram','compare'].includes(params.get('view'))?params.get('view'):'model'
let mode=['weak','equal','strong'].includes(params.get('scene'))?params.get('scene'):'rescue'
let concentration=1,time=embedded ? (reduced?6:0) : reduced&&params.has('scene') ? .4 : 0,focusPart=''
let run=simulate(mode,concentration),model,plot,prediction=null
const tr=(cn,eng)=>en?eng:cn
const pct=v=>(v*100).toFixed(1).replace(/\.0$/,'')+'%'
function preparePlot(){
 plot=makePlot({sample:run.sample,plant,compare:view==='compare',rescue:mode==='rescue',en})
}
function rebuild(){prediction=null;run=simulate(mode,concentration);preparePlot()}
function selected(b,on,cls='selected'){
 b.classList.toggle(cls,on)
 b.setAttribute('aria-pressed',String(on))
}
function setSpin(enabled){
 spin=enabled;selected($('spin'),spin,'active')
}
function highlight(id=''){
 focusPart=id
 model?.focus(id)
 if(id){labels=true;setSpin(false);model?.home()}
}
function changeView(next,focus=''){
 if(next==='model'&&!model)next='diagram'
 if($('stage').classList.contains('max')&&next==='diagram')$('max').click()
 view=next;playing=false
 highlight(focus)
 preparePlot();ui()
 if(focus&&model) $('focusNote').focus({preventScroll:true})
}
function compareFeedback(c,p,a){
 if(time===0){
   $('state').textContent=tr('从相同的起点出发','Start at 100%')
   $('reason').textContent=tr('两者的起始胞内浓度均为 1.00×。调节外液浓度，预测水的净移动方向，再播放实验，比较两条曲线。','Both cells start at 1.00× internally. Set a concentration, predict net water movement, then press Play to compare the curves.')
   return
 }
 const overlap=Math.abs(p-a)<.0005
 const status=c===1?tr('体积不变，水仍在交换','Stable volume, water still moves'):
   overlap?tr('为什么两条线重叠？','Why do the lines overlap?'):
   tr('细胞壁限制膨胀','The wall limits swelling')
 let body=c===1?tr('两侧水势相同，水仍双向通过部分透性膜。平均进出量相等，两个体积都保持 100%。','Equal water potentials give no net flow. Water crosses both membranes in both directions at equal average rates. Both volumes stay at 100%.'):
   c>1?tr('在这个模型里，两者起始浓度和透水参数相同。失水时植物细胞的原生质体与动物细胞按相同比例缩小，细胞壁的轮廓保持不变。','Both start with the same concentration and permeability. Their contents shrink by the same fraction in this model. Only the plant cell keeps a rigid outer wall.'):
   overlap?tr('水净流入两个细胞。两者采用相同的透水参数。在原生质体压向细胞壁之前，两条曲线重叠。','Water enters both cells. With equal model permeability, the curves overlap until pressure builds against the plant cell wall.'):
   tr('植物原生质体吸水，膨压增大，限制进一步吸水。动物细胞没有细胞壁，体积增幅更大。本模型假设膜不破裂。','Turgor builds against the plant wall, limiting further uptake. The animal cell has no wall and swells more. This model assumes neither membrane bursts.')
 $('state').textContent=status
 $('reason').textContent=body
}
function feedback(){
 const c=run.bath(time),v=run.sample(plant,time),g=gradient(v,c,plant),equil=Math.abs(g)<.001
 const intro=mode==='rescue'?((time<8?'1':'2')+' / 2  ·  '):''
 $('phase').textContent=intro+(c>1?tr('浓溶液','Concentrated'):c<1?tr('稀溶液','Dilute'):tr('等浓溶液','Isotonic'))
 if(view==='compare')return compareFeedback(c,run.sample(true,time),run.sample(false,time))
 const st=equil?tr('动态平衡','Dynamic equilibrium'):g>0?tr('水净流入','Net water entry'):tr('水净流出','Net water loss')
 let title,body
 if(c===1){
  title=tr('体积稳定','Stable volume')
  body=tr('内外水势相同，水仍通过部分透性膜双向移动。平均进出量相等，因此膜内体积不变。','Water potential is equal on both sides. Water still crosses the partially permeable membrane both ways at equal average rates, keeping volume constant.')
 }else if(c>1){
  title=plant?(v<.965?tr('质壁分离','Plasmolysis'):tr('失水','Water loss')):tr('细胞皱缩',equil?'Shrunken':'Shrinking')
  body=equil?tr('随着失水，内部溶质浓度升高，两侧水势已接近相等。水仍在双向移动。','Water loss concentrated the cell contents. Water potentials are now nearly equal and water still moves both ways.'):tr('外液水势较低，水通过部分透性膜净流出。','Water moves out by osmosis through the partially permeable membrane towards the lower water potential outside.')
  body+=(en?' ':'')+(plant?tr('液泡缩小，明显失水时细胞膜离开细胞壁。壁的轮廓基本不变。','The vacuole shrinks. Sufficient water loss pulls the membrane away from the rigid wall.'):tr('动物细胞没有细胞壁，整个细胞随之缩小。','With no wall, the entire animal cell shrinks.'))
 }else if(plant){
  if(v<.998){
   title=tr('复原中','Recovering')
   body=tr('换液后外侧水势升高，水净流向细胞内。液泡逐渐增大，细胞膜重新靠近细胞壁。','The new solution has a higher water potential. Water enters by osmosis, the vacuole expands and the membrane moves back towards the wall.')
  }else{
   title=equil?tr('细胞膨胀挺立','Turgid'):tr('膨压上升','Turgor rises')
   body=tr('吸水后，细胞内容物压向细胞壁。膨压使内部水势升高，抵消浓度差的影响。平衡后水仍双向交换。','The contents press against the wall. Turgor raises internal water potential until it balances the outside. Water still moves both ways at equilibrium.')
  }
 }else{
  title=equil?tr('新平衡','New balance'):tr('吸水膨胀','Swelling')
  body=equil?tr('细胞内溶质被稀释，内外水势已接近相等。此示例假定细胞膜完整。','Dilution of the cell contents brings the water potentials close to equality. This model assumes the cell stays intact.'):tr('外液水势较高，水经部分透性膜进入细胞。动物细胞没有细胞壁，体积增加。若吸水过多，真实细胞可能破裂。','Water enters through the partially permeable membrane from higher water potential outside. Without a wall the cell swells. Excessive uptake can burst real cells.')
 }
 $('state').textContent=(embedded?tr('当前模拟 · ','Model · '):'')+st+' · '+title
 $('reason').textContent=body

}
function ui(){
 const compare=view==='compare',paper=view==='diagram',single=view==='model'
 $('stage').dataset.scene=view
 $('diagram').hidden=!paper;$('viewport').hidden=paper
 $('pair').hidden=!compare;$('cellPicker').hidden=compare
 $('prediction').hidden=!compare
 $('predictionResult').hidden=!prediction
 if(prediction){
   const directions={in:tr('水净流入','net entry'),out:tr('水净流出','net loss'),same:tr('无净移动','no net flow')}
   $('predictionResult').textContent=tr('起始方向预测','Your prediction')+' · '+directions[prediction.guess]+
     (prediction.guess===prediction.answer?tr('。判断正确。',' · Correct'):tr('。实际为',' · Observed ')+directions[prediction.answer])
 }
 $('doubleMetric').hidden=!compare;$('singleMetric').hidden=compare
 $('particles').hidden=paper||!model;$('lineLegend').hidden=!$('particles').hidden
 $('label').hidden=!single
 $('tags').hidden=!single||!labels
 $('overlay').style.display=single&&labels?'':'none'
 selected($('label'),labels,'active')
 $('focusNote').hidden=!focusPart
 $('focusNote').textContent=tr('← 返回线图练习','← Back to diagram')
 $('viewport').querySelector('.hint').hidden=Boolean(focusPart)||!model
 for(const b of all('[data-view]'))selected(b,view===b.dataset.view)
 for(const b of all('[data-mode]'))selected(b,mode===b.dataset.mode)
 for(const b of all('[data-cell]'))selected(b,b.dataset.cell===(plant?'plant':'animal'))
 $('start').hidden=playing;$('pause').hidden=!playing
 $('play').setAttribute('aria-label',playing?tr('暂停','Pause'):tr('播放','Play'))
 $('timeline').value=time;$('timeline').style.setProperty('--at',time/duration*100+'%')
 $('clock').textContent=tr('进度 ','Time ')+Number($('timeline').value).toFixed(2)+' / 18'
 $('pivot').hidden=mode!=='rescue'
 $('metric').textContent=plant?tr('原生质体相对体积','Relative protoplast volume'):tr('细胞相对体积','Relative cell volume')
 $('pct').textContent=pct(run.sample(plant,time));$('pct').classList.toggle('animal',!plant)
 const ratio=run.bath(time)
 $('concentration').value=ratio
 $('concentration').style.setProperty('--at',((ratio-.7)/1.3*100)+'%')
 $('ratio').textContent=ratio.toFixed(2)+'×'
 $('concentration').setAttribute('aria-valuetext',$('ratio').textContent)
 $('chart').innerHTML=plot(time)
 feedback()
 if(compare){
   $('plantRead').textContent=$('plantPct').textContent=pct(run.sample(true,time))
   $('animalRead').textContent=$('animalPct').textContent=pct(run.sample(false,time))
   if(!model)all('.paperCell').forEach((el,i)=>el.innerHTML=drawCell(i===0,run.sample(i===0,time)))
 }
 if(paper)diagram.update({plant,volume:run.sample(plant,time),time,en})
 else model?.sync({plant,compare,labels,playing,spin})
}
function translate(){
 document.documentElement.lang=en?'en-SG':'zh-Hans'
 all('[data-t]').forEach(el=>el.textContent=tr(...el.dataset.t.split('|')))
 if(matchMedia('(pointer: coarse)').matches)$('viewport').querySelector('.hint span').textContent=tr('单指旋转 · 双指缩放','Drag to rotate · Pinch to zoom')
 all('[data-tt]').forEach(el=>{el.title=tr(...el.dataset.tt.split('|'));el.setAttribute('aria-label',el.title)})
 $('other').textContent=tr('English','中文')
 $('heading').innerHTML=tr('渗透作用<span>Osmosis in 3D</span>','Osmosis in 3D')
 $('chart').title=tr('点按曲线回看该时刻','Select a time on the graph to revisit it')
 $('view').setAttribute('aria-label',tr('三维渗透模型。方向键旋转，加减键缩放。','3D osmosis model. Rotate using arrow keys and zoom with plus or minus.'))
 $('views').setAttribute('aria-label',tr('切换视图','Change view'))
 model?.updateTags();preparePlot();ui()
}
function seek(t,go=false){time=clamp(t,0,duration);playing=go;ui()}
function play(){seek(time>=duration?0:time,!playing)}
$('lang').onclick=()=>{en=!en;translate()}
$('play').onclick=play
$('rate').onclick=()=>{speed=speed===1?2:speed===2?.5:1;$('rate').textContent=speed+'×'}
$('rewind').onclick=()=>seek(0,true)
$('resetRun').onclick=()=>seek(0)
$('timeline').oninput=e=>seek(+e.target.value)
$('chart').onclick=e=>seek(chartTime($('chart').firstElementChild,e))
$('homeview').onclick=()=>{setSpin(false);model?.home();ui()}
$('spin').onclick=()=>{setSpin(!spin);ui()}
$('label').onclick=()=>{labels=!labels;if(!labels)highlight();ui()}
$('focusNote').onclick=()=>{changeView('diagram');$('diagramQuiz')?.focus({preventScroll:true})}
$('max').onclick=()=>{const on=$('stage').classList.toggle('max');selected($('max'),on,'active');document.body.style.overflow=on?'hidden':''}
document.addEventListener('keydown',e=>{
 if($('dialog').open)return
 if(e.key==='Escape'&&$('stage').classList.contains('max'))$('max').click()
 if(e.code==='Space'&&!e.target.closest('input,button,a,textarea,select')){e.preventDefault();play()}
})
all('[data-view]').forEach(b=>b.onclick=()=>{if(view!==b.dataset.view)changeView(b.dataset.view)})
all('[data-cell]').forEach(b=>b.onclick=()=>{
 const next=b.dataset.cell==='plant'
 if(plant!==next){plant=next;highlight();diagram.reset();preparePlot();ui()}
})
all('[data-mode]').forEach(b=>b.onclick=()=>{mode=b.dataset.mode;rebuild();seek(0,true)})
$('concentration').oninput=e=>{
 concentration=Number(e.target.value);mode='custom';rebuild();seek(time)
}
function detail(id){
 const copy={
  wall:['细胞壁','Cell wall','细胞壁为植物细胞提供支撑。细胞失水时，壁的轮廓基本不变。重新吸水时，壁会限制细胞继续膨胀。','The rigid wall supports the cell. It keeps its outline as water leaves and limits expansion when water returns.'],
  plasma:['细胞膜','Cell membrane','渗透作用需要部分透性膜。在这个模型中，水能通过细胞膜，溶质不能。观察换液前后水的净移动方向。','The membrane is partially permeable. Here, water can cross but the model solute cannot. Track the direction of net water movement before and after the switch.'],
  vacuole:['中央液泡','Central vacuole','液泡里有含溶质的细胞液。失水时液泡缩小，吸水时液泡增大。液泡外还有一层液泡膜。','The vacuole contains cell sap. It shrinks as water leaves and expands when water enters. Its own membrane is called the tonoplast.'],
  nucleus:['细胞核','Nucleus','细胞核含有大部分遗传物质。判断渗透方向时要比较膜两侧的水势，不能看细胞核的位置。','The nucleus contains most of the genetic material. To predict osmosis, compare water potentials on the two sides of the membrane.'],
  cyto:['细胞质','Cytoplasm','细胞质中有多种溶质。水进入时，细胞内溶质通常会被稀释。','Cytoplasm contains dissolved substances. Entry of water generally dilutes the cell contents.'],
  mito:['线粒体','Mitochondrion','线粒体通过有氧呼吸帮助细胞获得 ATP。渗透是被动过程，无需细胞额外消耗 ATP。','Mitochondria supply ATP through aerobic respiration. Osmosis is passive and does not require an input of ATP from the cell.']
 }[id]
 popup('<h2>'+tr(copy[0],copy[1])+'</h2><p>'+tr(copy[2],copy[3])+'</p>','GLOWSEC  /  '+tr('结构与功能','STRUCTURE & FUNCTION'))
}
const dialog=$('dialog')
let resume=false
function popup(html,kind){
 resume=playing;playing=false;ui()
 $('kind').textContent=kind;$('body').innerHTML=html;dialog.showModal();dialog.scrollTop=0
}
dialog.onclose=()=>{playing=resume;ui()}
$('close').onclick=()=>dialog.close()
dialog.onclick=e=>{if(e.target===dialog){let r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}}
$('about').onclick=()=>popup(`<h2>${tr('如何读这个模型','Reading this model')}</h2>
<p>${tr('蓝点表示能双向过膜的水，橙点表示外液溶质。图中省略胞内溶质。只让水过膜，外液均匀且充足，温度不变。','Blue dots show water moving both ways. Orange dots show external solute. Internal solute is implicit. Only water crosses the membrane. The bath is large and uniform at constant temperature.')}</p>
<p>${tr('浓度以起始胞内浓度为 1.00×。调节滑杆会按新浓度从起点重算，并停在当前时刻。选“浓 → 稀”时在时间 8 从 1.85× 换到 0.72×，沿用换液前的体积。','The starting internal concentration is 1.00×. Moving the slider reruns the experiment from the start and pauses at the same time. Strong → dilute changes the bath from 1.85× to 0.72× at time 8 without resetting volume.')}</p>
<p>${tr('曲线来自 GlowSec 的简化渗透模拟。体积起始值为 100%，时间为相对单位。两种细胞使用相同的透水参数，植物细胞初始膨压为零，吸水超过起始体积时，膨压抵消吸水趋势。实线代表植物原生质体，比较时虚线代表动物细胞。','GlowSec calculates these illustrative curves from a simplified model. Volume starts at 100% and time is in relative units. Permeability is the same for both cells. Plant turgor starts at zero and opposes uptake above the initial volume. In Compare, the solid line tracks the protoplast and the dashed line the animal cell.')}</p>
<p>${tr('细胞壁大小近似不变，模型假设膜保持完整。真实动物细胞吸水过多可能破裂。图中尺度、粒子数量和速率不对应实测数值。','The wall stays nearly fixed and membranes stay intact. Real animal cells may burst. Scale, particle counts and rates are illustrative, not measured values.')}</p><a href="./index.html#learn/2b">K325 · 2b &nbsp; ↗</a>`,'GLOWSEC  /  MODEL')
$('check').onclick=()=>{
 const choices=en?['The cell wall shrank with the membrane.','Water moved out, then back in, through partially permeable membranes.','When mass stabilised, all water molecules stopped moving.']:['细胞壁随细胞膜一起明显缩小。','水先净流出，再通过部分透性膜净流入。','质量稳定时，所有水分子都停止了运动。']
 popup(`<h2>${tr('马铃薯条为什么变重了？','Why did the strip regain mass?')}</h2><p>${tr('马铃薯条在浓溶液中从 6.0 g 减至 5.4 g，换到稀溶液后回升至 5.9 g，随后读数稳定。每次称量前都吸去表面液体。哪项解释最合理？','A potato strip falls from 6.0 g to 5.4 g in a concentrated solution. In a dilute solution it returns to 5.9 g, then stays there. The surface is blotted dry before weighing. Which explanation fits?')}</p>
 ${choices.map((a,i)=>`<button class="option"><b>${'ABC'[i]}</b>${a}</button>`).join('')}<div id="feedback" aria-live="polite"></div>`,tr('K325 · 2b  /  原创自测','K325 · 2b  /  ORIGINAL CHECK'))
 const opts=all('.option')
 opts.forEach((b,i)=>b.onclick=()=>{
  opts.forEach(o=>o.classList.remove('right','wrong'));b.classList.add(i===1?'right':'wrong')
  const reasons=[tr('看最外层的细胞壁。失水时，原生质体缩小，细胞膜会离开细胞壁。','Watch the outer wall. As the protoplast loses water, the membrane moves away from the wall.'),tr('正确。外液水势起初低于细胞，换液后高于细胞，水的净移动方向随之反转。试着用英语说出这条因果链。','Correct. External water potential was lower at first and higher after transfer. This reversed the net movement of water.'),tr('稳定的是净质量。水仍双向过膜，平均流入与流出量相等。','Stable mass indicates no measurable net change. Water still crosses both ways at equal average rates.')]
  const actions=[tr('回看质壁分离','Replay plasmolysis'),tr('回看换液瞬间','Replay the switch'),tr('看平衡时的水','Watch water at equilibrium')]
  $('feedback').innerHTML=`<div class="feedback"><p>${reasons[i]}</p>${i===1?`<p>Water moved out by osmosis through partially permeable membranes into a solution of lower water potential. After transfer, the gradient reversed and water entered the cells.</p>`:''}<button id="watch">${actions[i]} →</button></div>`
  $('watch').onclick=()=>{resume=true;dialog.close();plant=true;mode=i===2?'equal':'rescue';highlight();diagram.reset();view=model?'model':'diagram';rebuild();seek([.16,7.4,1][i],true)}
  $('feedback').scrollIntoView({block:'nearest'})
 })
}
// A prediction starts a fresh single-bath trial. Cancel leaves the previous run intact.
$('predict').onclick=()=>{
 const c=run.bath(time).toFixed(2)
 const options={in:tr('水净流入两个细胞','Net entry into both cells'),out:tr('水净流出两个细胞','Net loss from both cells'),same:tr('两者均无净移动','No net movement in either cell')}
 popup(`<h2>${tr('水一开始会往哪里走？','Which way will water move first?')}</h2>
 <p>${tr('两种细胞都从 1.00× 的胞内浓度开始，起始膨压为零。选定一种外液浓度，做出预测，启动新一轮对比。','Both cells start at 1.00× internally, with no initial pressure difference. Choose a bath concentration and make a prediction to start a new comparison.')}</p>
 <label class="trial" for="nextBath"><span>${tr('外液浓度','External concentration')}</span><output id="nextValue" for="nextBath">${c}×</output></label>
 <input id="nextBath" type="range" min=".7" max="2" step=".01" value="${c}">
 ${Object.entries(options).map(([dir,text],i)=>`<button class="option" data-guess="${dir}"><b>${'ABC'[i]}</b>${text}</button>`).join('')}`,
 tr('2b  /  预测与验证','2b  /  PREDICT AND TEST'))
 $('nextBath').oninput=e=>$('nextValue').textContent=Number(e.target.value).toFixed(2)+'×'
 all('[data-guess]').forEach(b=>b.onclick=()=>{
   mode='custom';concentration=Number($('nextBath').value);rebuild()
   prediction={guess:b.dataset.guess,answer:concentration>1?'out':concentration<1?'in':'same'}
   resume=!reduced;dialog.close();seek(reduced?2:0,resume)
   $('stage').scrollIntoView({block:'nearest'})
 })
}
$('graphExercise').onclick=()=>{
 graphPractice({en,plant,compare:view==='compare',time,mode,concentration,sample:run.sample,plot,popup,
   replay(t){resume=false;dialog.close();seek(t);$('stage').scrollIntoView({block:'nearest'})}})
}
const diagram=createDiagram($('diagram'),{
 onPause(){playing=false;queueMicrotask(ui)},
 onDetail:detail,
 onFocus3D:id=>model?changeView('model',id):detail(id)
})
function fallback(){
 model=null;spin=false
 $('fallback').hidden=false
 $('stage').classList.add('noGL')
 document.querySelector('[data-view=model]').disabled=true
 for(const id of ['view','spin','homeview'])$(id).hidden=true
 if(view==='model')view='diagram'
 translate()
}
try{
 if($('view').getContext('webgl2',{alpha:true,antialias:true,powerPreference:'high-performance'})){
   model=createModel({tr,detail,onOrbit:()=>setSpin(false),onLost:fallback})
 }else fallback()
}catch(err){console.warn('Falling back to diagrams',err);fallback()}
translate()
if(embedded){
  const notifySize=()=>parent.postMessage({kind:'labHeight',height:Math.ceil(document.body.getBoundingClientRect().height)},location.origin)
  new ResizeObserver(notifySize).observe(document.body)
  notifySize()
  // No user text is sent in either direction. Only the same-origin parent can reset the linked scene.
  addEventListener('message',e=>{
    if(e.source!==parent||e.origin!==location.origin)return
    if(e.data==='restartScene'){
      plant=params.get('cell')!=='animal'
      mode=['weak','equal','strong'].includes(params.get('scene'))?params.get('scene'):'equal'
      changeView(model?'model':'diagram');rebuild();seek(reduced?6:0,!reduced)
    }
    if(e.data==='pauseScene')seek(time)
  })
}
// The original standalone lab never shares a student's typed answer.
async function refreshIdentity(){
 if(document.hidden)return
 try{
   const r=await fetch('/api/session',{cache:'no-store'})
   if(r.ok&&!(await r.json()).user)location.reload()
 }catch{/* On a temporary network loss, the simulation remains local. */}
}
if(typeof BroadcastChannel==='function'){
 const tabs=new BroadcastChannel('glowsec')
 tabs.onmessage=e=>{if(e.data==='identity')location.reload()}
}
document.addEventListener('visibilitychange',refreshIdentity)
addEventListener('pageshow',e=>{if(e.persisted)refreshIdentity()})
let last=0,stamp=-1
function frame(now){
 const dt=last?Math.min(.10,(now-last)/1000):0
 last=now
 if(playing){
   time=clamp(time+dt*speed,0,duration)
   if(time>=duration){playing=false;ui()}
   else if(now-stamp>=60){ui();stamp=now}
 }
 if(view!=='diagram')model?.frame(dt,time,run)
 requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
