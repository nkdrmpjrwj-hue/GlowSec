'use strict'
;(()=>{
const $=id=>document.getElementById(id), all=s=>[...document.querySelectorAll(s)]
const zh=new URLSearchParams(location.search).has('zh')
const en=!zh, tr=(cn,eng)=>zh?cn:eng
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const cells={unknown:tr('请选择…','Select…'),plant:tr('植物细胞','Plant cell'),animal:tr('动物细胞','Animal cell'),tissue:tr('植物组织','Plant tissue')}
const scenes={unknown:cells.unknown,strong:tr('水势更低 · 较浓','Lower potential · concentrated'),weak:tr('水势更高 · 较稀','Higher potential · dilute'),equal:tr('水势相等','Equal water potential')}
let canRead=false,experiment=null,transcript='',boxes=[]
let stage=0,capture,features={},detected={},scenario,questions=[],picks=[],busy=false
const tabs=typeof BroadcastChannel==='function'?new BroadcastChannel('glowsec'):null
function initLabels(){
 document.documentElement.lang=zh?'zh-Hans':'en-SG'
 document.title=tr('拍题讲解 · 渗透作用','Photo tutor · Osmosis')+' · GlowSec'
 for(const el of all('[data-tr]'))el.textContent=tr(...el.dataset.tr.split('|'))
 $('language').textContent=tr('English','中文')
}
function clearScene(){
 experiment?.destroy()
 experiment=null
 $('modelBox').replaceChildren()
}
function show(step){
 stage=step
 $('start').hidden=step>2
 $('check').hidden=step!==2
 $('manualEntry').hidden=step!==1
 $('intro').hidden=step!==1
 $('lesson').hidden=step!==3
 $('photoQuiz').hidden=step!==4
 $('photoSummary').hidden=step!==5
 $('photoReset').hidden=step<2
 const position=Math.max(1,step-1)
 all('.steps li').forEach((el,i)=>{
   el.classList.toggle('done',i+1<position)
   if(i+1===position)el.setAttribute('aria-current','step')
   else el.removeAttribute('aria-current')
 })
}
function jump(el){
 el.scrollIntoView({block:'start'})
 el.focus({preventScroll:true})
}
// Hosted pages never mount the Mac photo reader. Text examples still run the
// same parser, scene generator and quizzes. No screenshot upload is offered.
function textExamples(){
 const root=$('capture')
 root.replaceChildren()
 document.querySelector('#source h2').textContent=tr('渗透作用实验','Osmosis experiments')
 document.querySelector('#source .muted').textContent=tr('这个版本提供文字题与实验示例。照片识别仅在本机 Mac 版可用。','Use a text question or a worked example. Image recognition is available only in the local Mac edition.')
 document.querySelector('#intro p').textContent=tr('从题目文字中读取标签、浓度和测量值，让各组在同一时间轴上比较。','Build a comparison from the group names, concentrations and readings in the question.')
 const samples=[
   [tr('三组溶液 · 文字示例','Three solutions · Text example'),
    ['Three identical potato strips are placed in sucrose solutions for 30 minutes.',
    'Solution Sucrose Initial mass Final mass','P 0% 8.0 g 8.8 g','Q 5% 8.0 g 8.0 g','R 10% 8.0 g 7.2 g',
    'Compare the changes in mass. Explain in terms of water potential.'].join('\n')],
   [tr('植物细胞 · 文字示例','Plant cell · Text example'),
    'A plant cell is placed in a concentrated sucrose solution. Explain why the cell membrane moves away from the cell wall.']
 ]
 for(const [name,text] of samples){
   const btn=document.createElement('button')
   btn.type='button';btn.className='light';btn.style.margin='6px'
   btn.textContent=name
   btn.onclick=()=>{$('stem').value=text;generate()}
   root.append(btn)
 }
}
function reset(){
 if(busy)return
 capture?.destroy()
 clearScene();boxes=[];transcript=''
 for(const id of ['stem','quote','explanation','photoQuiz','photoSummary'])$(id).replaceChildren()
 $('stem').value=''
 scenario=null;features={};picks=[];questions=[];detected={}
 if(!canRead){textExamples();show(1);window.scrollTo(0,0);return}
 capture=window.createCapture($('capture'),{en,onBusy:reading=>{
   $('manualEntry').disabled=reading
   $('stem').readOnly=reading
   updateButton()
 },onRead:({text,features:info,boxes:layout})=>{
   features=info||{}
   boxes=layout||[]
   transcript=(window.questionRows(text,boxes)||text).slice(0,5000)
   $('stem').value=transcript
   generate()
 },onDirty:()=>{
   features={};boxes=[];transcript='';$('stem').value='';show(1);$('photoReset').hidden=false
 }})
 show(1)
 window.scrollTo(0,0)
}
function updateButton(){
 $('confirmScene').disabled=!$('stem').value.trim()||$('stem').readOnly
}
function editText(msg=''){
 clearScene()
 show(2);updateButton()
 $('match').textContent=msg
 jump(msg?$('checkHeading'):$('stem'))
}
function generate(){
 const text=$('stem').value.trim()
 if(!text)return
 const original=transcript===text
 const multi=window.readGroups(text,original?boxes:[])
 const problem={
  missing:tr('没有读全所有组，暂不合并。请把完整的表头和各组数据一起拍入。','Some groups are missing. Include all headings and rows in one photo.'),
  conflict:tr('各组数据互相矛盾，暂时无法确定对应关系。请只拍这一道题。','Conflicting group data. Try a closer crop of this one question.'),
  sequential:tr('这是依次换液的实验。目前拍题只支持单次处理和并排对照，不能把先后步骤画成多组。','These are successive treatments. Parallel groups would misrepresent the experiment.'),
  units:tr('各组单位不同，无法直接比较。','The units are inconsistent across groups.'),
  limit:tr('目前支持最多六组同时对照。','This version supports up to six simultaneous groups.'),
  mixed:tr('题里混合了不同样本，目前一次只能比较同种样本。','Mixed specimen types are not supported in one comparison.')
 }
 if(multi){
   if(multi.issue||multi.groups.length<2)return editText(problem[multi.issue]||problem.missing)
   if(multi.cell==='unknown')return editText(tr('看到了多组数据，但没有读出实验对象。请把说明实验材料的那一行也拍进去。','Group data found. Include the line that names the specimens in the photo.'))
   scenario={text,scene:'comparison',cell:multi.cell,spec:multi}
 }else{
   detected=window.photoTutor.analyze(text,original?features:{})
   if(!detected.relevant)return editText(tr('这张图没有读到支持的渗透题。可重新裁剪，保留完整题干和数据。','No supported osmosis question found. Try a crop with the whole question and data.'))
   if(detected.conflict||detected.cell==='unknown'||detected.scene==='unknown')return editText(
     detected.conflict?tr('读到的线索有冲突，无法可靠判断水的方向。可重拍题干和图，避开其他题目与选项。','The clues conflict. Crop out other questions or answer choices and retry.'):
     tr('现有内容还不能判断样本或水流方向。请把题干、图注和前后读数一起拍入。','Include the specimen, captions and before/after readings so the direction can be determined.'))
   scenario={text,scene:detected.scene,cell:detected.cell}
 }
 picks=[];questions=[];$('understood').textContent=tr('我理解了，做 3 道题 →','I understand · Try 3 questions →')
 explain()
}
function tellLab(msg){if(experiment)return msg==='pauseScene'?experiment.pause():experiment.restore();$('modelFrame')?.contentWindow?.postMessage(msg,location.origin)}
window.addEventListener('message',e=>{
 if(e.origin!==location.origin||!$('modelFrame')||e.source!==$('modelFrame').contentWindow)return
 const h=e.data?.height
 if(e.data?.kind==='labHeight'&&Number.isFinite(h)&&stage===3)$('modelFrame').style.height=Math.min(1500,Math.max(h+3,395))+'px'
})
function explain(){
 const {cell,scene,text,spec}=scenario
 clearScene()
 const result=spec?window.photoExperiment.describe(spec,en):window.photoTutor.explain(scenario,en)
 $('quote').textContent=text
 $('quote').parentElement.open=false
 $('contextText').textContent=cells[cell]+'  /  '+(spec?spec.groups.map(x=>x.label).join(' · ')+(spec.minutes?'  /  '+spec.minutes+' min':''):scenes[scene])
 $('modelHeading').textContent=spec?(spec.groups.length+tr(' 组同步实验',' parallel groups')):tr('动手验证','Test the model')
 $('modelNote').textContent=result.note
 $('walkthrough').hidden=true
 $('explanation').innerHTML=`<div class="eyebrow">2b　/　${tr('渗透作用','OSMOSIS')}</div><h2>${esc(result.title)}</h2>
 ${spec?`<div class="readings">${result.rows.map(r=>`<div><b>${esc(r.title)}</b><span>${esc(r.body)}</span></div>`).join('')}</div>`:''}
 <ol class="reasons">${result.steps.map(s=>`<li><h3>${esc(s.title)}</h3><p>${esc(s.body)}</p></li>`).join('')}</ol>
 <details class="example"><summary>${tr('英文示范回答','Sample exam answer')}</summary><p lang="en-SG">${esc(result.answer)}</p></details>
 <p class="small">${tr('讲解使用题目中的条件。调节模型只改变演示。','The explanation follows the original setup. Sliders change the demonstration only.')}</p>`
 show(3)
 if(spec){
   experiment=window.photoExperiment.mount($('modelBox'),spec,en)
   window.scrollTo(0,0)
   return
 }
 const frame=document.createElement('iframe')
 frame.id='modelFrame';frame.title=tr('渗透作用交互模型','Interactive osmosis model')
 frame.src='/osmosis-3d.html?embed&scene='+scene+'&cell='+(cell==='animal'?'animal':'plant')+(en?'&en':'')
 $('modelBox').replaceChildren(frame)
 window.scrollTo(0,0)
}
function startQuiz(){
 tellLab('pauseScene')
 questions=scenario.spec?window.photoExperiment.questions(scenario.spec,en):window.photoTutor.questions(scenario,en);picks=[]
 show(4);renderQuestion()
}
function renderQuestion(){
 const n=picks.length
 const q=questions[n]
 $('photoQuiz').innerHTML=`<div class="eyebrow">${tr('原创验证题','ORIGINAL CHECK')}　${n+1} / ${questions.length}</div>
 <h2 lang="en-SG" tabindex="-1">${esc(q.prompt)}</h2>
 <div class="options">${q.options.map((option,i)=>`<button lang="en-SG" data-option="${i}"><b>${'ABC'[i]}</b>${esc(option)}</button>`).join('')}</div>
 <div id="feedback" role="status"></div><button class="link" id="reviewModel">${tr('回看讲解和模型','Review the model')}</button>`
 $('reviewModel').onclick=()=>{
   show(3);window.scrollTo(0,0);tellLab('restartScene')
   $('understood').textContent=tr('继续自测 →','Resume practice →')
 }
 const opts=all('#photoQuiz [data-option]')
 opts.forEach((btn,i)=>btn.onclick=()=>{
  if(picks.length!==n)return
  picks.push(i)
  const ok=i===q.answer
  opts.forEach((b,j)=>{b.disabled=true;b.classList.toggle('right',j===q.answer);b.classList.toggle('wrong',j===i&&!ok)})
  $('feedback').innerHTML=`<h3>${ok?tr('答对了','Correct'):tr('正确选项为 ','Correct option · ')+'ABC'[q.answer]}</h3>
   ${ok?'':`<p>${esc(q.hint)}</p>`}<p>${esc(q.why)}</p>
   <button id="nextPhotoQuestion" class="primary">${n===2?tr('查看结果','See results'):tr('下一题 →','Next question →')}</button>`
  $('nextPhotoQuestion').onclick=()=>picks.length<3?renderQuestion():finish()
  $('feedback').scrollIntoView({block:'nearest'})
 })
 window.scrollTo(0,0);$('photoQuiz').querySelector('h2').focus({preventScroll:true})
}
async function save(result){
 if(busy)return
 busy=true;$('photoReset').disabled=true
 const target=$('photoSaved')
 target.dataset.state='saving';target.textContent=tr('正在保存…','Saving…')
 const controller=new AbortController()
 const timer=setTimeout(()=>controller.abort(),10000)
 try{
   const r=await fetch('/api/photo-check',{method:'POST',headers:{'Content-Type':'application/json','X-Session-Id':window.photoSession},body:JSON.stringify(result),signal:controller.signal})
   if(r.status===401||r.status===409)return forget()
   if(!r.ok)throw Error()
   target.dataset.state='saved';target.textContent=tr('本轮成绩已保存至个人进度。','Saved to My progress.')
   tabs?.postMessage('progress')
 }catch{
   target.dataset.state='error'
   target.innerHTML=`${tr('未保存，请恢复网络后','Not saved. Reconnect and ')}<button class="link">${tr('重试','retry')}</button>`
   target.querySelector('button').onclick=()=>save(result)
 }finally{clearTimeout(timer);busy=false;$('photoReset').disabled=false}
}
function finish(){
 const right=questions.map((q,i)=>q.answer===picks[i])
 const mask=right.reduce((m,v,i)=>v?m|(1<<i):m,0)
 const {cell,scene}=scenario
 show(5);window.scrollTo(0,0)
 $('photoSummary').innerHTML=`<div class="eyebrow">2b　/　${tr('自测结果','PRACTICE RESULT')}</div>
 <h2>${tr('本轮答对','This round')}　${right.filter(Boolean).length} / 3</h2>
 ${questions.map((q,i)=>`<details class="outcome" ${right[i]?'':'open'}><summary>${i+1}　${right[i]?tr('答对','Correct'):tr('需要复习','Revisit')}</summary><p lang="en-SG">${esc(q.prompt)}</p><b lang="en-SG">${esc(q.options[q.answer])}</b><p>${esc(q.why)}</p></details>`).join('')}
 <p id="photoSaved" role="status"></p>
 <div class="between"><a href="./#learn/2b">${tr('复习 2b 讲解','Review lesson 2b')}</a><a class="primary" href="./#exam/2b">${tr('练习英文短答 →','Written practice →')}</a></div>`
 save(scenario.spec?{scene,mask}:{cell,scene,mask})
}
function forget(){
 clearScene();capture?.destroy();document.body.replaceChildren();location.replace('/photo.html'+(zh?'?zh':''))
}
async function session(){
 try{
  const res=await fetch('/api/session',{cache:'no-store'})
  if(!res.ok)throw Error()
  const state=await res.json()
  if(!state.user||(window.photoSession&&state.sessionId!==window.photoSession))return forget()
  $('notice').hidden=true
  if(!window.photoSession){
    let enabled=false
    if(location.protocol==='http:'&&location.hostname==='127.0.0.1'){
      try{
        const local=await fetch('/api/ocr-status',{cache:'no-store'})
        enabled=local.ok&&(await local.json()).available===true
      }catch{/* Offline capability checks must never enable uploads. */}
    }
    if(window.photoSession)return
    canRead=enabled
    window.photoSession=state.sessionId;reset()
  }
 }catch{
  $('notice').hidden=false;$('notice').textContent=tr('暂时无法连接服务，请检查网络后重试。','Cannot reach GlowSec. Check the connection and retry.')
  const b=document.createElement('button');b.className='link';b.textContent=tr('重试','Retry');b.onclick=session;$('notice').append(b)
 }
}
initLabels()
$('photoReset').onclick=reset
$('manualEntry').onclick=()=>editText()
$('stem').oninput=updateButton
$('confirmScene').onclick=generate
$('restore').onclick=()=>tellLab('restartScene')
$('edit').onclick=()=>editText()
$('repeat').onclick=()=>{
 tellLab('restartScene')
 const {scene,cell}=scenario
 const out=scene==='strong'
 const hint=scenario.spec?window.photoExperiment.describe(scenario.spec,en).hint:scene==='equal'?
   tr('把时间轴从头拖到尾。体积一直是 100%，但水分子仍在双向通过膜。试把外液调浓，体积还会保持不变吗？','Move the timeline from start to finish. Volume stays at 100% while water moves both ways. Now increase the concentration. Does the volume still stay constant?'):
   cell==='tissue'?(out?
    tr('先想天平上少了什么。水从细胞净流出，一条组织里许多细胞都失水，整条就变轻了。模型只显示其中一个细胞。','What left the strip on the balance? Water left many cells, so the whole strip became lighter. This model shows just one of those cells.'):
    tr('想想称量前为什么要擦干。去掉表面水后，增加的质量才更能说明水进入了组织。看一个细胞吸水时的变化。','Why blot the strip? Removing surface water makes the gain better evidence that water entered the tissue. Watch one cell take up water.')):
   cell==='animal'?(out?
    tr('把时间拉回原点，记住细胞边缘的位置，再向右拖。水流出后，没有细胞壁支撑，整个边缘都向内移。','Note the edge at time zero and move the slider forward. As water leaves, the whole outline shrinks. There is no rigid wall.'):
    tr('先观察细胞边缘，再向前拖时间。水进入时，细胞向外膨胀。这里假设细胞膜完整，真实细胞吸水过多时可能破裂。','Watch the outline as time advances. It expands as water enters. The model keeps the membrane intact, but a real cell can burst.')):
   out?tr('先盯着最外面的细胞壁，再把时间往前拖。壁的位置几乎没变，里面的膜却向内退。两者之间的空隙就是失水后的线索。','Keep your eye on the outer wall as time advances. It barely moves, while the inner membrane pulls back. Look for the gap left by water loss.'):
    tr('看液泡吸水增大。细胞内容物向外压，细胞壁又限制它继续膨胀。再把外液调浓，看看哪一层先向内缩。','Watch the vacuole fill. The contents press outwards against a wall that resists expansion. Now concentrate the solution and see which boundary pulls back.')
 $('walkthrough').textContent=hint
 $('walkthrough').hidden=false
 $('explanation').querySelector('details').open=true
 jump($('walkthrough'))
}
$('understood').onclick=()=>{
 if(questions.length){tellLab('pauseScene');show(4);window.scrollTo(0,0);return}
 startQuiz()
}
$('language').onclick=()=>{
 if(busy||((stage>1||!$('photoReset').hidden)&&!confirm(tr('切换语言会清除本页尚未保存的内容，是否继续？','Switching language clears this draft. Continue?'))))return
 location.replace('/photo.html'+(en?'?zh':''))
}
if(tabs)tabs.onmessage=e=>{if(e.data==='identity')forget()}
addEventListener('pageshow',e=>{if(e.persisted)forget()})
document.addEventListener('visibilitychange',()=>{if(!document.hidden)session()})
session()
})()
