
'use strict'
// Practice content is loaded only in a signed-in tab. Course and study IDs match.
const practiceBank = Object.freeze({...practiceA, ...practiceB, ...practiceC})
const progressFor = id => student.study?.[id] || {}
const assessed = r => Number.isInteger(r.rubric)
const needsWriting = r => assessed(r) && r.rubric!==7
const hasPoint = (mask,i) => Boolean(mask & (1<<i))
const checkCount = mask => [0,1,2].filter(i=>hasPoint(mask,i)).length
const gaps = id => practiceBank[id][1].slice(1).filter((item,i)=>!hasPoint(progressFor(id).rubric,i)).map(item=>item[0])
const safeText = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const practiceText = id => practiceBank[id].map(row=>row.map(item=>Array.isArray(item)?item.map(safeText):safeText(item)))
function mixChoices(order) {
  for(let n=order.length-1;n>0;n--){
    const j=Math.floor(Math.random()*(n+1))
    ;[order[j],order[n]]=[order[n],order[j]]
  }
  return order
}
function milestones(id) {
  const r=progressFor(id)
  return [
    [missed.has(id)?'Retry quick check':completed.has(id)?(r.corrected?'Corrected':'Check passed'):'Quick check',
      missed.has(id)?'again':completed.has(id)?'ok':'off',missed.has(id)?'review':'learn'],
    [assessed(r)?`Self-review ${checkCount(r.rubric)}/3`:'Written answer',needsWriting(r)?'again':assessed(r)?'ok':'off','exam'],
    [r.transfer ? (r.transfer!==1?'Retry new question':r.firstTry===1?'First try correct':'Correct on retry'):'New question',
      r.transfer?(r.transfer===1?'ok':'again'):'off','apply']
  ]
}
function briefProgress(id){
  const bits=milestones(id).filter(([,kind])=>kind!=='off')
  return bits.length ? bits.map(([label])=>label).join(' · ') : student.study?.[id] ? 'Opened' : ''
}
function lessonTrack(id){
  return milestones(id).map(([label,kind,route],i)=>{
    const mark=kind==='again'?'rotate-ccw':kind==='ok'?'circle-check':'circle-dot'
    if(!i)return `<button class="ms ${kind}" onclick="document.querySelector('.checker').scrollIntoView({block:'start'})">${I(mark,14)} ${label}</button>`
    return `<a class="ms ${kind}" href="#${route}/${id}">${I(mark,14)} ${label}</a>`
  }).join('')
}
function chapterStats(n){
  const group=within(n)
  const due=group.filter(t=>needsReview(t.id)).length
  const done=group.filter(t=>completed.has(t.id)).length
  if(due)return `<b>${due} to review</b>`
  return done ? `${done}/${group.length} passed` : `${group.length}`
}
function needsReview(id){
  const r=progressFor(id)
  return missed.has(id)||needsWriting(r)||(!!r.transfer&&r.transfer!==1)
}
// Priority is actionable, never a guessed mastery score. Give a new question once before retrying.
function suggestion(id) {
  const r=progressFor(id)
  if(missed.has(id))return [0,'review','Review mistake',r.probe?'Use your reasoning check to try the original again.':'Check the reasoning behind your answer.']
  if(r.transfer&&r.transfer!==1)return [1,'apply','Retry question','Revisit how this idea applies in a different situation.']
  if(needsWriting(r))return [2,!r.transfer?'apply':'exam',!r.transfer?'Try a new question':'Rewrite answer','Practise again · '+gaps(id).join(' / ')]
  if(assessed(r)&&!r.transfer)return [3,'apply','Try a new question','Apply your explanation to a different situation.']
  if(completed.has(id)&&!assessed(r))return [4,'exam','Write an answer','You passed the quick check. Can you explain why in English?']
  if(!completed.has(id)&&student.study?.[id])return [5,'review','Try quick check','Check what you remember from the lesson.']
  if(!assessed(r)&&r.transfer)return [6,'exam','Write an answer','Put your reasoning into words.']
  return [7,'learn','Open lesson','Start with a concept, then explain it in your own words.']
}
function orderedStudy() {
  return ids.filter(id=>student.study?.[id]||missed.has(id)||completed.has(id))
    .sort((a,b)=>suggestion(a)[0]-suggestion(b)[0]||(progressFor(b).updated-progressFor(a).updated)||Number(b===student.last)-Number(a===student.last))
}
function nextStudy(){
  const ordered=orderedStudy()
  let choice=ordered.find(id=>suggestion(id)[0]!==7)
  if(!choice)choice=student.last&&course[student.last].rel.find(id=>!student.study?.[id])||(!ordered.length?'2b':ids.find(id=>!student.study?.[id]))
  const done=!choice
  const [rank,type,action,message]=done?[7,'plan','See results','Revisit any topic or start another round of practice.']:suggestion(choice)
  const url=done?'#plan':`#${type}/${choice}`
  const title=done?'All concepts practised':`${choice} · ${course[choice].title}`
  const pending=ordered.filter(needsReview).length
  const writing=ordered.filter(id=>assessed(progressFor(id))).length
  const first=ordered.filter(id=>progressFor(id).firstTry===1).length
  return `<section class="personal">
    <div class="upNext">
      <div><span class="label">${I(rank<3?'rotate-ccw':'waypoints',16)} ${rank<3?'Review next':ordered.length?'Up next':'Suggested start'}</span>
      <h3>${title}</h3><p>${safeText(message)}</p></div>
      <a class="btn sm" href="${url}" id="nextTask">${action} ${I('arrow-right',16)}</a>
    </div>
    <a class="summaryLink" href="#plan">
      <div class="row"><strong>My progress</strong>${I('arrow-up-right',18)}</div>
      <div class="miniStats"><div><b>${pending}</b>To review</div><div><b>${writing}</b>Self-reviewed</div><div><b>${first}</b>First try correct</div></div>
    </a></section>`
}
function refreshStudyView(){
  const link=document.querySelector('.photoLink:not(.inlinePhoto)')
  if(link)link.outerHTML=photoLink()
  const slot=$('#nextStudy')
  if(slot)slot.innerHTML=nextStudy()
  for(const n of document.querySelectorAll('[data-progress]')) n.textContent=briefProgress(n.dataset.progress)
  for(const n of document.querySelectorAll('[data-chapter]')) n.innerHTML=chapterStats(+n.dataset.chapter)
  if($('#lessonTrack'))$('#lessonTrack').innerHTML=lessonTrack(current)
  if($('#studyResults'))drawDirectory()
}
function studyDirectory(exams) {
  const fields=exams?[['all','All concepts'],['due','To review'],['unwritten','Not written yet'],['assessed','Self-reviewed']]:
    [['visited','My activity'],['due','To review'],['missed','Missed checks'],['assessed','Self-reviewed'],['first','First try correct'],['all','All concepts']]
  return `<section class="section wrap directory" data-mode="${exams?'exam':'plan'}">
    <div class="intro2"><div><a class="label" href="#map">${I('arrow-left',16)} Knowledge map</a>
    <h1>${exams?'Exam mode':'My progress'}</h1>
    <p>${exams?'Write a Paper 2–style answer, review three points and try a different question.':'Review your work across 14 chapters. Select a step to practise it again.'}</p></div>
    <label class="search">${I('search',20)}<input id="studySearch" type="search" placeholder="Search English, 中文 or code" aria-label="Search practice" oninput="drawDirectory()"></label></div>
    ${exams?'':photoLink()}
    <div class="studyTools"><div class="flex" id="studyFilters">${fields.map(([key,label],i)=>`<button class="tag" data-filter="${key}" aria-pressed="${i===0}" onclick="filterStudy(this)">${label}</button>`).join('')}</div>
    <select id="studyChapter" aria-label="Filter by chapter" onchange="drawDirectory()"><option value="">All 14 chapters</option>${groups.flat().map(n=>`<option value="${n}">${number(n)} · ${shortCh[n]}</option>`).join('')}</select></div>
    <div id="studyResults"></div>
  </section>`
}
function filterStudy(button){
  document.querySelectorAll('#studyFilters button').forEach(item=>item.setAttribute('aria-pressed',item===button))
  drawDirectory()
}
function drawDirectory(){
  const exams=$('.directory').dataset.mode==='exam'
  const filter=$('#studyFilters [aria-pressed=true]').dataset.filter
  const match=$('#studySearch').value.trim().toLowerCase(), chapter=+$('#studyChapter').value
  const set=filter==='all'||filter==='unwritten'?ids:orderedStudy()
  const pick=set.filter(id=>{
    const t=course[id],r=progressFor(id)
    if(chapter&&t.n!==chapter)return false
    if(match&&(Object.hasOwn(course,match)?match!==id:![id,t.title,t.zh,chapters[t.n],cnCh[t.n]].join(' ').toLowerCase().includes(match)))return false
    if(filter==='due')return needsReview(id)
    if(filter==='missed')return missed.has(id)
    if(filter==='assessed')return assessed(r)
    if(filter==='unwritten')return !assessed(r)
    if(filter==='first')return r.firstTry===1
    return true
  })
  const head=`<div class="row resultCount"><strong aria-live="polite">${pick.length} ${pick.length===1?'concept':'concepts'}</strong><span>${exams?'GlowSec originals · Self-assessment':'First try counts the first attempt at the new question.'}</span></div>`
  if(!pick.length){
    $('#studyResults').innerHTML=head+`<div class="box noStudy"><h3>${match||chapter?'No matches here':filter==='due'?'Nothing to review right now':'No activity in this view yet'}</h3><p>Browse the course to choose a practice question.</p><button class="btn sm out" onclick="$('#studySearch').value='';$('#studyChapter').value='';filterStudy(document.querySelector('[data-filter=all]'))">See all concepts ${I('arrow-right',15)}</button></div>`
    return
  }
  $('#studyResults').innerHTML=head+`<div class="box tracker"><div class="trackerHead"><span>Concept</span><span>Quick check</span><span>Paper 2 practice</span><span>New question</span></div>`+pick.map(id=>{
    const t=course[id],r=progressFor(id)
    const link=exams?'exam':suggestion(id)[1]
    return `<div class="trackerLine" data-lesson="${id}"><div><a class="trackerTitle" href="#${link}/${id}"><em>${id}</em>${t.title}</a>
      ${needsWriting(r)?`<a class="studyGap" href="#exam/${id}">Revisit · ${safeText(gaps(id).join(' / '))}</a>`:''}</div>
      ${milestones(id).map(([label,kind,route],i)=>{
        const icon=kind==='off'?['book-open','pencil-line','shuffle'][i]:kind==='ok'?'circle-check':'rotate-ccw'
        return `<a class="ms ${kind}" href="#${i===0?'review':route}/${id}">${I(icon,15)}${label}</a>`
      }).join('')}</div>`
  }).join('')+'</div>'
}



// The follow-up is a new piece of evidence. The first wrong choice alone never labels a misconception.
function feedbackButtons(t,option,probe){
  const again=`<button class="link" onclick="restartQuick()">${probe?'Try again':'Retry without help'} ${I('rotate-ccw',15)}</button>`
  const equal=t.id==='2b'&&option===3&&probe===1
  const jump=t.id==='2b'?`<button class="btn out sm" onclick="seeOsmosis(${equal?1:0})">${equal?'Compare equal potentials':'See net entry'} ${I('arrow-up-right',15)}</button>`:
    `<button class="btn sm out" onclick="document.querySelector('${models[t.id]?'.model':'.reading'}').scrollIntoView({block:'center'})">${models[t.id]?'Revisit model':'Read lesson'} ${I('arrow-up-right',15)}</button>`
  return `<div class="flex repairActions">${probe?again+jump:jump+again}
    ${probe&&t.id==='2b'?`<a class="tag" href="osmosis-3d.html?en&amp;scene=${equal?'equal':'weak'}" target="_blank" rel="noopener">Watch in 3D ${I('arrow-up-right',14)}</a>`:''}</div>`
}
function seeOsmosis(level){
  cellType(1);osmLevel(level);predict(-1)
  const back=document.createElement('button')
  back.className='link'
  back.textContent='Return to question ↓'
  back.onclick=()=>$('.checker').scrollIntoView({block:'center'})
  $('#observation').append(back)
  $('.model').scrollIntoView({block:'center'})
}
function restartQuick(){
  $('.checker').innerHTML=quick(course[current])
  $('.checker').scrollIntoView({block:'center'})
  $('.answer').focus({preventScroll:true})
}
function lockQuick(option,reveal){
  document.querySelectorAll('#answers .answer').forEach(btn=>{
    const value=+btn.dataset.n
    btn.disabled=true
    btn.classList.toggle('bad',value===option&&value!==1)
    btn.classList.toggle('good',reveal&&value===1)
    markAnswer(btn)
  })
}
function markAnswer(button){
  if(button.querySelector('.choiceMark'))return
  const correct=button.classList.contains('good')
  if(correct||button.classList.contains('bad')){
    const mark=document.createElement('span')
    mark.className='choiceMark'
    mark.textContent=correct?'Correct':'Incorrect'
    button.append(mark)
  }
}
function showProbe(t,option){
  const probe=practiceText(t.id)[0]
  lockQuick(option,false)
  $('#feedback').innerHTML=`<div class="repair">
    <div class="label">${I('git-fork',17)} Reasoning check</div>
    <p>${probe[0]}</p>
    <div class="probes">${mixChoices([1,2]).map(k=>`<button class="probe" data-probe="${k}" onclick="resolveProbe(${option},${k})">${probe[k]}</button>`).join('')}</div>
    ${feedbackButtons(t,option,0)}</div><div id="saveStatus"></div>`
}
function resolveProbe(option,choice,replay=false){
  const t=course[current],probe=practiceText(current)[0], ok=choice===1
  lockQuick(option,true)
  const advice=probe[ok?option+2:3]
  const reason=current==='2b'?(ok?(option===2?'Compare water potentials':'Test the equal case'):'Read the mass change'):ok?'Connect it to the original question':'Start with the key idea'
  const evidence=current==='2b'?`<div class="evidenceStrip">${!ok?'5.4 g − 5.0 g = +0.4 g':option===2?'Higher outside → net water entry':'Equal potentials → no net mass change'}</div>`:''
  $('#feedback').innerHTML=`<div class="repair resolved">
    <div class="label">${I('lightbulb',17)} ${reason}</div>
    <p>${ok?'Yes. ':''}${advice}</p>${evidence}
    <p><strong>${ok?'Your reasoning':'Key distinction'}</strong> · ${probe[1]}</p>
    <details><summary>Why the original answer works</summary><p>${t.q[4]}</p></details>
    ${feedbackButtons(t,option,choice)}</div><div class="studySave" id="probeSaved"></div>`
  if(!replay)saveActivity({id:current,probe:choice,forOption:option},$('#probeSaved'))
}
function grade(k){
  const t=course[activeQ]
  if(k!==1)showProbe(t,k)
  else{
    lockQuick(k,true)
    const nx=ids[ids.indexOf(t.id)+1]
    $('#feedback').innerHTML=`<div class="explain"><strong>Correct. Can you explain why?</strong><p>${t.q[4]}</p>
      <div class="flex"><a class="btn sm" href="#exam/${t.id}">Write an exam answer ${I('arrow-right',16)}</a>
      <button class="link" onclick="restartQuick()">Try again ${I('rotate-ccw',15)}</button>
      <a class="tag" href="${nx?'#learn/'+nx:'#map'}">${nx?'Next concept':'Back to map'}</a></div></div><div id="saveStatus"></div>`
  }
  recordStudy(t.id,k,$('#saveStatus'))
  if($('#feedback').getBoundingClientRect().bottom>window.innerHeight)$('#feedback').scrollIntoView({block:'nearest'})
}
function showReview(id){
  const r=progressFor(id)
  if(missed.has(id)&&r.wrong){
    if(r.probe)resolveProbe(r.wrong,r.probe,true)
    else showProbe(course[id],r.wrong)
  }
  $('.checker').scrollIntoView({block:'center'})
}

function practiceHeader(t,apply){
  const r=progressFor(t.id)
  return `<div class="practiceTrail"><div class="breadcrumb"><a href="#map">Knowledge map</a>${I('chevron-right',14)}<a href="#exam">Exam mode</a>${I('chevron-right',14)}<a href="#learn/${t.id}">${t.id} · ${t.title}</a></div>
    <a class="link" href="#plan">${I('chart-spline',16)} My progress</a></div>
    <div class="row activityHead"><div><span class="label">Chapter ${number(t.n)} &nbsp; / &nbsp; ${shortCh[t.n]}</span><h1>${t.title}</h1></div>
      <div class="modeSwitch"><a href="#exam/${t.id}" ${apply?'':'aria-current="page"'}>${I('notebook-pen',16)} Written answer</a>
      <a href="#apply/${t.id}" ${apply?'aria-current="page"':''}>${I('shuffle',16)} ${r.transfer?'Follow-up':'New question'}</a></div>
    </div>`
}
function examPage(t){
  const [,exam]=practiceText(t.id),r=progressFor(t.id)
  const prior=assessed(r)?`<details class="prior"><summary>Previous self-review · ${checkCount(r.rubric)}/3</summary><p>${needsWriting(r)?'Revisit '+safeText(gaps(t.id).join(' · ')):'You identified all three points in your previous response.'}</p></details>`:''
  const art=t.id==='2b'?`<figure class="tissue">
    <svg viewBox="0 0 372 118" role="img" aria-label="Plant tissue on a balance, before 8.0 grams and after blotting 7.6 grams">
      ${['8.0 g','7.6 g'].map((m,i)=>`<g transform="translate(${i*221} 2)">
      <path d="M4 57h143v31q0 7-7 7H11q-7 0-7-7Z" fill="#badccf"/>
      <rect y="50" width="151" height="12" rx="6" fill="#f2faf5"/>
      <g transform="translate(${i?34:27},${i?10:6}) scale(${i?.89:1})"><path d="M3 14 22 0h70L74 14Z" fill="#f9e79c"/><path d="M3 14h71v29H3Z" fill="#edc873"/><path d="M74 14 92 0v29L74 43Z" fill="#c79e4d"/><g fill="#ae7d3e"><circle cx="23" cy="23" r="1.7"/><circle cx="52" cy="32" r="1.5"/><circle cx="62" cy="18" r="1.3"/></g></g>
      <rect x="32" y="65" width="87" height="27" rx="5" fill="#15413e"/>
      <text x="76" y="85" text-anchor="middle" font-family="DM" font-weight="600" font-size="18" fill="white">${m}</text>
      <text x="76" y="114" text-anchor="middle" font-family="DM" font-size="13" fill="#d1e9dd">${i?'After blotting':'Before soaking'}</text>
      </g>`).join('')}
      <path d="M165 56h40m-9-9 9 9-9 9" stroke="#a0d9c4" fill="none" stroke-width="2.5"/>
    </svg></figure>`:''
  return `<section class="wrap section practiceSurface">${practiceHeader(t,false)}
    <div class="examGrid">
      <div class="promptSide"><div class="prompt">
        <div class="row"><span class="label">${I('notebook-pen',18)} Paper 2 practice</span><span>3 points</span></div>
        <h2>${exam[0]}</h2>${art}
        <div class="original">GlowSec original &nbsp;·&nbsp; Self-assessment</div>
      </div>${prior}${t.id==='2b'?`<a class="link graphLink" href="osmosis-3d.html?en&amp;scene=weak&amp;view=compare" target="_blank" rel="noopener">${I('orbit',16)} Practise reading a simulated graph ↗</a>`:''}</div>
      <div class="box answerBook">
        <div class="row"><label for="response" class="bookTitle">Your answer</label><span id="wordCount" class="sub">0 words</span></div>
        <textarea id="response" rows="6" maxlength="4000" placeholder="Write your explanation in English…" autocomplete="off" oninput="countWords()"></textarea>
        <div id="writeTools"><p class="privacy">${I('lock-keyhole',14)} Your writing stays on this page. Only your self-review choices are saved.</p>
        <button class="btn" id="compare" onclick="compareResponse()" disabled>Review my answer ${I('arrow-right',17)}</button></div>
        <div id="rubricPane"></div>
      </div>
    </div></section>`
}
function countWords(){
  const words=$('#response').value.trim().match(/\S+/gu)?.length||0
  $('#wordCount').textContent=words+' word'+(words===1?'':'s')
  $('#compare').disabled=!words
}
function compareResponse(){
  if(!$('#response').value.trim())return
  const points=practiceText(current)[1].slice(1)
  $('#response').readOnly=true
  $('#writeTools').hidden=true
  $('#rubricPane').innerHTML=`<section class="rubricBody">
    <div class="row"><h2>Check your reasoning</h2><button class="link" onclick="editResponse()">Edit answer</button></div>
    <p class="sub">Compare the meaning, even if you used different words. Mark each point yourself.</p>
    ${points.map(([name,sentence],i)=>`<fieldset>
      <legend><span>${i+1}</span>${name}</legend><p>${sentence}</p>
      <div class="pointOptions">${['Included','Needs work'].map((label,j)=>`<label><input type="radio" name="point${i}" value="${1-j}" onchange="updateRubric()">${label}</label>`).join('')}</div></fieldset>`).join('')}
    <details class="sample"><summary>Read a full sample answer</summary><p>${points.map(v=>v[1]).join(' ')}</p></details>
    <div class="row reviewActions"><span class="sub" id="markCount" aria-live="polite">0 of 3 reviewed</span>
    <button class="btn sm" id="saveReview" disabled onclick="saveRubric()">Save self-review ${I('check',17)}</button></div>
    <p class="sub">For practice only. This is your own review, with no official grade.</p>
    <div id="rubricResult"></div></section>`
  $('#rubricPane').scrollIntoView({block:'nearest'})
}
function editResponse(){
  $('#response').readOnly=false
  $('#rubricPane').replaceChildren()
  $('#writeTools').hidden=false
  $('#response').focus()
}
function updateRubric(){
  const count=document.querySelectorAll('.pointOptions input:checked').length
  $('#saveReview').disabled=count!==3
  $('#markCount').textContent=`${count} of 3 reviewed`
  $('#rubricResult').replaceChildren()
}
function saveRubric(){
  const checked=document.querySelectorAll('.pointOptions input:checked')
  if(checked.length!==3)return
  const rubric=Array.from(checked).reduce((mask,el,i)=>mask|(+el.value<<i),0)
  const id=current
  const missing=practiceText(id)[1].slice(1).filter((p,i)=>!hasPoint(rubric,i))
  $('#saveReview').disabled=true
  $('#rubricResult').innerHTML=`<div class="reviewFinish"><strong>${checkCount(rubric)}/3 points included · Self-review</strong>
    <p>${missing.length?'Focus next on '+missing.map(v=>v[0]).join(' · '):'Try this concept in a different situation.'}</p>
    <div class="flex"><a class="btn sm" href="#apply/${id}">${progressFor(id).transfer?'Revisit follow-up':'Try a new question'} ${I('arrow-right',16)}</a>
    <a class="link" href="#map">My map</a></div><div class="studySave" id="rubricSave" role="status"></div></div>`
  saveActivity({id,rubric},$('#rubricSave'))
  $('#rubricResult').scrollIntoView({block:'nearest'})
}

function newQuestion(t) {
  const r=progressFor(t.id),item=practiceText(t.id)[2]
  return `<section class="wrap section practiceSurface">${practiceHeader(t,true)}
    <div class="box checker transfer">
    <div class="row"><span class="label">${I('shuffle',16)} ${r.transfer?'Follow-up · Retry':'New question'}</span><span class="sub">GlowSec original</span></div>
    <h2>${item[0]}</h2>
    <div class="transferOptions">${mixChoices([1,2,3]).map((v,i)=>`<button class="answer" data-option="${v}" onclick="applyAnswer(${v})"><b>${'ABC'[i]}</b>${item[v]}</button>`).join('')}</div>
    <div id="transferFeedback" aria-live="polite"></div>
    <p class="privacy">${I('circle-dot',15)} ${r.firstTry?'Your first attempt is already recorded. Retrying updates your latest answer.':'Try it unaided. Your first attempt and latest answer are recorded separately.'}</p>
    </div>
  </section>`
}
async function applyAnswer(option){
  const id=current,t=course[id],item=practiceText(id)[2],ok=option===1
  for(const b of document.querySelectorAll('.transferOptions button')){
    b.disabled=true
    if(+b.dataset.option===1)b.classList.add('good')
    else if(+b.dataset.option===option)b.classList.add('bad')
    markAnswer(b)
  }
  const feedback=$('#transferFeedback')
  feedback.innerHTML=`<div class="explain"><strong>${ok?'Correct':'Review the reasoning'}</strong><p>${item[4]}</p>
    <div class="flex"><a class="btn sm" href="${ok?'#plan':'#learn/'+id}">${ok?'See my progress':'Revisit lesson'} ${I('arrow-right',16)}</a>
    <a class="link" href="#exam/${id}">Practise writing</a>
    ${ok?'':'<button class="tag" id="retryTransfer" onclick="retryTransfer()">Retry</button>'}</div><div class="studySave" id="transferSave"></div></div>`
  feedback.scrollIntoView({block:'nearest'})
  await saveActivity({id,transfer:option},$('#transferSave'))
  if(ok && feedback.isConnected && $('#transferSave').dataset.state==='saved'){
    feedback.querySelector('strong').textContent=progressFor(id).firstTry===1?'Correct · First attempt passed':'Correct on retry'
  }
}
function retryTransfer(){
  root.innerHTML=newQuestion(course[current])
  $('.transferOptions button').focus()
}
function renderStudyPage(page,id) {
  document.title=(id?course[id].title+' · ': '')+(page==='plan'?'My progress':'Exam mode')+' · GlowSec'
  if(!id){
    root.innerHTML=studyDirectory(page==='exam')
    drawDirectory()
    return
  }
  current=id
  root.innerHTML=page==='apply'?newQuestion(course[id]):examPage(course[id])
  recordStudy(id)
}
