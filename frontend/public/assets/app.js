const $=sel=>document.querySelector(sel), ids=Object.keys(course), lessons=Object.values(course), themeNames=['Cells & molecules','The human body','Plants & ecosystems','Continuity of life'], groups=[[1,2,3],[4,5,6,7,8,9],[10,11],[12,13,14]], symbols=['orbit','heart-pulse','leaf','dna']
const I=(name,size=18)=>`<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" aria-hidden="true">${icons[name]}</svg>`
const logo=`<svg width="39" height="39" viewBox="0 0 40 40" aria-hidden="true"><path fill="#007e69" d="M34 8C25-1 9 1 4 13-1 25 5 38 19 38c13 0 18-9 18-18H20v6h9c-3 6-13 7-18 0C4 16 15 5 25 11l4 3Z"/><path fill="#67c199" d="M33 0q0 8-8 9 8 1 8 9 1-8 8-9-7-1-8-9"/></svg>`
const root=$('#root'),panel=$('#panel'),completed=new Set(),missed=new Set()
let logged=false,view='mind',current='',cnOn=false,part=0,activeQ,answerOrder=[]
const number=n=>String(n).padStart(2,'0')
const within=n=>lessons.filter(t=>t.n===n)
function nav(page){
 $('#bar').innerHTML=`<div class="wrap top"><a class="brand" href="#home">${logo}<span>Glow<span>Sec</span></span></a>
 <nav class="nav" aria-label="Main">${[['home','Overview'],['map','Knowledge map'],['lab','Visual lab'],...(logged?[['exam','Exam mode']]:[])].map(([k,n])=>`<a class="${page===k?'is':''}" href="#${k}">${n}</a>`).join('')}</nav>
 ${accountNav(page)}</div>`
}
function modal(html,wide=false){
 panel.className=wide?'drawer':''
 panel.innerHTML=html
 if(!panel.open)panel.showModal()
 panel.scrollTop=0
}
const closeBtn=()=>`<button class="round" aria-label="Close" onclick="panel.close()">${I('x')}</button>`
panel.addEventListener('click',e=>{let b=panel.getBoundingClientRect();if(e.target===panel&&(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom))panel.close()})
const parts=[
 ['Mitochondrion','A folded inner membrane gives a large area for reactions in aerobic respiration. The cell uses the ATP produced to power its activities.','#ee8448',26,45,12,19,15,33],
 ['Nucleus','This purple structure contains most of the cell’s DNA. Genes help direct which proteins the cell makes. The darker spot inside is the nucleolus.','#9867de',56,32,83,9,70,16],
 ['Golgi body','These flattened sacs modify and sort proteins. Small vesicles carry the packaged products to other places in the cell or to its membrane.','#e6aa1d',41,63,17,84,30,80],
 ['Cell membrane','This thin boundary controls exchange between the cell and its surroundings. Water can pass through it by osmosis.','#04a893',88,55,88,75,93,66]
]
function cellStage(inLesson=false,decor=false){
 return `<div class="stage"><img class="cellpic" src="assets/cell.png" alt="Illustrated animal cell cutaway with mitochondria, nucleus, Golgi body and cell membrane" draggable="false">
 ${decor?'':`<svg class="leadlines" viewBox="0 0 100 75.76" fill="none" aria-hidden="true">${parts.map(([, , ,x,y,a,b,u,v])=>`<polyline stroke="white" stroke-width=".48" points="${x},${y*.7576} ${u},${v*.7576} ${a},${b*.7576}"/><polyline stroke="#356962" stroke-width=".19" points="${x},${y*.7576} ${u},${v*.7576} ${a},${b*.7576}"/>`).join('')}</svg>${parts.map(([name,,color,x,y,a,b],j)=>`<button class="hot part${j}" style="left:${a}%;top:${b}%;--spot:${color}" onclick="showPart(${j},${inLesson})"><b></b>${name}</button><button class="marker part${j}" aria-label="Explore ${name}" style="left:${x}%;top:${y}%" onclick="showPart(${j},${inLesson})">${I('plus',15)}</button>`).join('')}`}</div>`
}
function showPart(j,inside){
 part=j
 let [name,text]=parts[j]
 if(inside){
 document.querySelectorAll('.stage button').forEach(b=>b.classList.toggle('sel',b.classList.contains('part'+j)))
 $('#partText').innerHTML=`<b>${name}</b><p>${text}</p>`
 }else modal(`<div class="row"><span class="label">${I('scan',18)} Animal cell · ${number(j+1)} / 04</span>${closeBtn()}</div><h2>${name}</h2><p>${text}</p><div class="flex"><a href="#learn/1a" class="btn sm">Explore the cell ${I('arrow-right')}</a>${j===3?'<a href="#learn/2b" class="btn sm out">Try osmosis</a>':''}</div>`)
}
function photoLink(compact=false){
 const score=student?.photoCheck?.mask
 const last=score===undefined?'':' · Latest '+[1,2,4].filter(bit=>score&bit).length+'/3'
 return `<a class="photoLink${compact?' inlinePhoto':''}" href="./photo.html">
 <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h4l2-3h6l2 3h4a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1Z"/><circle cx="12" cy="12.8" r="4"/></svg>
 <span>Photo tutor${compact?' · Osmosis':`<small>2b · Scan a question, test it in 3D and try three checks.${last}</small>`}</span>${I('arrow-right',17)}</a>`
}
function home(){
 return `<section class="hero"><div class="wrap intro"><div>
 <div class="label">${I('microscope',19)} Singapore SEC <i></i> G3 Biology</div>
 <h1>Biology,<br>made <em>visible.</em></h1>
 <p>Explore all 14 chapters of SEC Biology with interactive models, clear explanations and quick checks.</p>
 <div class="flex actions"><a href="${logged?'#map':'#register'}" class="btn">Start learning ${I('arrow-right',20)}</a><a href="#learn/2b" class="link">${I('circle-play',22)} Explore osmosis</a></div>
 ${photoLink(true)}
 </div>${cellStage()}</div></section>
 <section class="syllabus"><div class="wrap"><div class="row"><h2>Explore by theme</h2><a class="link" href="#map">View full map ${I('arrow-right')}</a></div>
 <div class="themes">${themeNames.map((t,j)=>`<a class="theme t${j}" href="#theme/${j}"><div class="row"><div class="art">${I(symbols[j],31)}</div><div class="arrow">${I('arrow-up-right',20)}</div></div><div><h3>${t}</h3><small>${groups[j].length} chapters · ${lessons.filter(l=>l.section===j+1).length} concepts</small></div></a>`).join('')}</div></div></section>`
}
function topic(t,full=false){
 return `<a class="topic ${current===t.id?'sel':''}" onclick="panel.close()" href="#learn/${t.id}"><span class="code">${t.id}</span><div>${t.title} ${full?`<small> · ${t.zh}</small>`:''}<small class="topicState" data-progress="${t.id}">${briefProgress(t.id)}</small></div><div class="end">${topicIcons(t)}</div></a>`
}
function choose(n){

 modal(`<div class="row"><span class="label">Chapter ${number(n)} · ${within(n).length} concepts</span>${closeBtn()}</div><h2>${chapters[n]}</h2>${within(n).some(t=>models[t.id])?`<p class="sub">${I('scan',16)} Includes a visual model</p>`:''}${within(n).map(t=>topic(t,true)).join('')}`,true)
}
function knowledge(j=-1){
 let all=j===-1
 return `<section class="section wrap"><div class="intro2"><div><div class="label">${all?'SEC G3 BIOLOGY &nbsp; / &nbsp; K325':'<a href="#map">← All themes</a>'}</div><h1>${all?'Knowledge map':themeNames[j]}</h1><p>${all?'14 chapters · 127 concepts':groups[j].length+' chapters · '+lessons.filter(t=>t.section===j+1).length+' concepts'} &nbsp;·&nbsp; ${all?'Choose a chapter or search for a concept.':'Select a concept to start.'}</p></div><label class="search">${I('search',20)}<input type="search" placeholder="Search English, 中文 or code" aria-label="Search concepts" oninput="searchTopics(this.value,${j})"></label></div>
 ${all?photoLink()+'<div id="nextStudy">'+nextStudy()+'</div>':''}
 <div class="row mapbar">${all?`<div class="ctrl"><button onclick="changeView('mind')" id="mind">${I('network',16)} Mind map</button><button onclick="changeView('list')" id="list">${I('list',17)} All concepts</button></div>`:`<span class="sub">${I('scan',16)} Visual model available</span>`}
 <div class="flex" id="mapProgress">${mapProgress()}</div></div><div id="results"></div>${all?skillLink():''}</section>`
}
function mapProgress(){
 return `${missed.size?`<button class="link" onclick="review()">Review ${missed.size} ${I('rotate-ccw',15)}</button>`:''}<span class="sub">${I('circle-check',16)} ${completed.size} / 127 checks passed</span>`
}
function review(){modal(`<div class="row"><h2>Try again</h2>${closeBtn()}</div>${[...missed].map(id=>topic(course[id])).join('')}`,true)}
function changeView(k){view=k;$('.search input').value='';searchTopics('',-1)}
function searchTopics(v,j){
 let s=v.toLowerCase().trim()
 let list=lessons.filter(t=>j===-1||j===t.section-1)
 if(j===-1){for(let k of ['mind','list'])$('#'+k).classList.toggle('is',!s&&view===k)}
 if(s){
 let exact=list.filter(t=>t.id===s)
 let hit=exact.length?exact:list.filter(t=>[t.zh,t.title,t.id,t.body,t.hint,chapters[t.n],cnCh[t.n]].join(' ').toLowerCase().includes(s)).sort((a,b)=>Number((b.title+b.zh).toLowerCase().includes(s))-Number((a.title+a.zh).toLowerCase().includes(s)))
 $('#results').innerHTML=`<div class="box results"><p>${hit.length?hit.length+' matching concepts':'No matches here. Try a shorter term or search the full map.'}</p>${hit.map(t=>topic(t,true)).join('')}</div>`
 }else if(j===-1&&view==='mind')$('#results').innerHTML=mindMap()
 else $('#results').innerHTML=`<div class="chaptergrid">${(j===-1?groups.flat():groups[j]).map(n=>`<div class="box t${within(n)[0].section-1}"><div class="sub">CHAPTER ${number(n)}</div><h3>${chapters[n]}</h3>${within(n).map(t=>topic(t)).join('')}</div>`).join('')}</div>`
}
function mindMap(){
 return `<div class="box mind"><svg class="branches" viewBox="0 0 1000 620" preserveAspectRatio="none" fill="none" aria-hidden="true">${['#7fceb2','#f2b299','#b8d37a','#bcade8'].map((c,j)=>`<path stroke="${c}" stroke-width="3" d="${['M500 310 C395 310 450 193 340 193','M500 310 C605 310 550 193 660 193','M500 310 C400 310 450 485 340 485','M500 310 C600 310 550 485 660 485'][j]}"/>`).join('')}</svg><div class="hub">${I('microscope',27)}<strong>Biology</strong><small>K325</small></div>
 ${groups.map((ns,j)=>`<section class="branch t${j}"><h3>${I(symbols[j],23)} ${themeNames[j]}</h3><div class="blist">${ns.map(n=>`<a href="#chapter/${n}" title="${chapters[n]}"><span>${number(n)}</span>${shortCh[n]}<small class="chapterStats" data-chapter="${n}">${chapterStats(n)}</small>${I('chevron-right',15)}</a>`).join('')}</div></section>`).join('')}</div>`
}
function lab(){
 let art=['','droplets','chart-spline','heart-pulse','sprout','dna']
 return `<section class="section wrap"><div class="label">SEC G3 Biology · K325</div><h1>Visual lab</h1><p>Trace a process or change one condition. Then explain what you saw.</p>${photoLink()}<a class="threepromo" href="osmosis-3d.html?en" target="_blank" rel="noopener"><div class="flex">${I('orbit',26)}<div><strong>Osmosis in 3D</strong><span>Switch from 3D to an exam diagram, or change the solution and compare two cells.</span></div></div><span class="launch3">Open 3D lab ${I('arrow-up-right',17)}</span></a><div class="labs">${Object.entries(models).map(([id,label],j)=>`<a class="box labcard t${[0,3,2,1,2,3][j]}" href="#learn/${id}"><div class="labart">${j?I(art[j],90).replace('stroke-width="1.8"','stroke-width="1.1"'):'<img src="assets/cell.png" alt="Animal cell">'}</div><div class="row"><div><div class="label">Chapter ${number(course[id].n)} · ${id}</div><h3>${label}</h3></div>${I('arrow-up-right',23)}</div></a>`).join('')}</div></section>`
}
let osmState
function osmosis(){
 osmState={type:0,level:2,pred:null}
 return `<div class="osm"><div class="row"><span class="sub">Cell type</span><div class="ctrl" style="margin:0"><button id="animal" class="is" onclick="cellType(0)">Animal</button><button id="plant" onclick="cellType(1)">Plant</button></div><button class="round" aria-label="Reset prediction" onclick="resetOsm()">${I('rotate-ccw',16)}</button></div>
 <div id="osmpic"></div><div class="label">Outside solution vs initial cell contents</div>
 <div class="conditions" id="chooseOsm">${['More dilute','Same','More concentrated'].map((a,j)=>`<button onclick="osmLevel(${j})">${a}</button>`).join('')}</div><div id="observation" aria-live="polite"></div></div>`
}
function cellType(n){
 osmState.type=n
 $('#animal').classList.toggle('is',n===0);$('#plant').classList.toggle('is',n===1);drawOsm()
}
function resetOsm(){osmState.pred=null;osmState.level=2;cellType(0)}
function osmLevel(n){osmState.level=n;drawOsm()}
function predict(n){osmState.pred=n;osmState.predAt=osmState.level;drawOsm()}
function drawOsm(){
 let {type,level,pred,predAt}=osmState,reveal=pred!==null,k=reveal?level:1,plant=!!type
 let radius=[93,75,56][k],w=[174,164,120][k],h=[156,145,110][k],color='#168a86',particles=''
 let arrow=(x,y,l,r)=>`<g transform="translate(${x} ${y}) scale(${r} 1)" stroke-linejoin="round" stroke-linecap="round" stroke="${color}" stroke-width="${l>50?4:2.6}" fill="none"><path d="M${-l/2} 0h${l}m-8 -7 8 7-8 7"/></g>`
 for(let i=0;i<76;i++){
  let x=21+(i*89)%458,y=17+(i*47)%183
  if(Math.abs(x-250)<105||y>76&&y<146)continue
  if(i%6>=[1,3,6][level])continue
  particles+=`<circle cx="${x}" cy="${y}" r="4.7" fill="#9d83da"/>`
 }
 let shape=plant?`<rect x="157" y="25" width="186" height="168" rx="28" fill="#f5fbf3" stroke="#8fb85b" stroke-width="9"/><rect x="${250-w/2}" y="${109-h/2}" width="${w}" height="${h}" rx="26" fill="url(#cyto)" stroke="#03897d" stroke-width="3"/><rect x="${250-w/2+14}" y="${109-h/2+14}" width="${w-28}" height="${h-28}" rx="19" fill="#d8f7fa" stroke="#5598a5" stroke-width="1.5"/><ellipse cx="${250+w/2-11}" cy="115" rx="9" ry="18" fill="#2c8291"/>`:
 `<circle cx="250" cy="109" r="${radius}" fill="url(#cyto)" stroke="#0c9182" stroke-width="3"/><circle cx="244" cy="104" r="26" fill="#9c8ac9" stroke="#8674bb" stroke-width="2"/><circle cx="250" cy="98" r="10" fill="#71649e"/>`
 let r=plant?w/2:radius
 let state=plant?['Turgid','Flaccid','Plasmolysed'][k]:['Swells','Unchanged','Shrinks'][k]
 let why=plant?['The wall resists expansion. Pressure builds until water potential balances.','There is no net water uptake. In this model the cell starts without turgor.','The vacuole shrinks. With enough water loss the membrane pulls away from the rigid wall.'][k]:['The cell swells and may burst because it has no rigid wall.','Water still crosses in both directions at equal rates. Cell volume stays constant.','The cell loses water and shrinks. Its solutes become more concentrated.'][k]
 let outs=['Higher','Equal','Lower'][level],movement=['Net water entry','No net movement','Net water loss'][k]
 let arrows=[-1,1].map(side=>arrow(250+side*r,88,[76,48,26][k],-side)+arrow(250+side*r,126,[26,48,76][k],side)).join('')
 let dots=[[0,40],[25,-39],[-29,32],[-24,-38],[33,22],[39,-16],[-42,5]].map(([x,y])=>`<circle cx="${250+x*r/65}" cy="${109+y*r/65}" r="4.7" fill="#9d83da"/>`).join('')
 $('#osmpic').innerHTML=`<svg class="graph" viewBox="0 0 500 249" role="img" aria-label="${plant?'Plant':'Animal'} cell. Outside water potential is ${outs.toLowerCase()} compared with the cell at the start. ${reveal?movement+'. '+state:'Make a prediction.'}">
 <defs><radialGradient id="cyto" cx="30%" cy="25%" r="80%"><stop stop-color="#daf9e6"/><stop offset="1" stop-color="#7bd7b8"/></radialGradient></defs>
 <rect x="0" y="6" width="500" height="205" rx="18" fill="#eff8f9"/>${particles}${shape}${dots}
 ${reveal?arrows:''}
 <g fill="#144b4a" font-size="14" text-anchor="middle" font-weight="650"><text x="66" y="101">${outs} water</text><text x="66" y="119">potential</text><text x="431" y="114">${reveal?state:'Start'}</text></g>
 <circle cx="13" cy="230" r="5" fill="#9d83da"/><text x="25" y="235" fill="#50686c" font-size="13">Solute</text><text x="486" y="235" fill="#50686c" font-size="13" text-anchor="end">${reveal?'Arrows show initial water movement':'Initial state'} · Schematic</text></svg>`
 document.querySelectorAll('#chooseOsm button').forEach((b,i)=>b.classList.toggle('is',i===level))
 $('#observation').innerHTML=reveal?`<div class="explain"><b>${predAt===level&&pred>=0?(pred===level?'Correct · ':'Look again · '):''}${movement}</b><p>${['Water potential starts higher outside, so more water enters than leaves.','Both sides start at the same water potential.','Water potential starts lower outside, so more water leaves than enters.'][k]} ${why}</p></div><p class="sub" style="margin-top:10px">Try another solution or cell type. Solute cannot cross the membrane in this model.</p>`:`<div class="pred"><strong>Predict the initial net movement of water.</strong><div class="conditions"><button onclick="predict(0)">Into cell</button><button onclick="predict(1)">No net flow</button><button onclick="predict(2)">Out of cell</button></div><button class="link" onclick="predict(-1)">Show me the result ${I('arrow-right',16)}</button></div>`
}
function modelFor(id){
 if(id==='1a')return `<div class="cmodel">${cellStage(true)}<div class="explain" id="partText" aria-live="polite"></div></div>`
 return ({'2b':osmosis,'3f':enzymeModel,'5a':heartModel,'10i':photoModel,'14c':crossModel})[id]()
}
function onTag(){
 cnOn=!cnOn;$('#cn').hidden=!cnOn;$('#toggleCn').setAttribute('aria-expanded',String(cnOn));$('#toggleCn').innerHTML=I('languages',16)+(cnOn?'收起中文':'中文辅助')
}
function quick(t,shuffle=true){
 if(shuffle){
 activeQ=t.id;answerOrder=[1,2,3]
 for(let i=2;i>0;i--){let j=Math.floor(Math.random()*(i+1));[answerOrder[i],answerOrder[j]]=[answerOrder[j],answerOrder[i]]}
 }
 return `<div class="row"><span class="label">${I('circle-check',18)} Quick check</span><span class="sub">GlowSec original</span></div><h2>${t.q[0]}</h2><div id="answers">${answerOrder.map((k,n)=>`<button class="answer" data-n="${k}" onclick="grade(${k})"><b>${'ABC'[n]}</b>${t.q[k]}</button>`).join('')}</div><div id="feedback" aria-live="polite"></div>`
}
function lesson(t){
 let position=ids.indexOf(t.id),prev=ids[position-1],next=ids[position+1],model=!!models[t.id]
 let refs=t.refs.length?`<p class="sub" style="font-size:13px;margin:13px 0 6px"><a class="examref" target="_blank" rel="noopener" href="./specimens.html?code=${t.id}">6093 specimen index (中文) · ${t.refs.join(', ')} ↗</a></p>`:''
 let rel=t.rel
 return `<section class="section wrap"><div class="breadcrumb"><a href="#map">Knowledge map</a> ${I('chevron-right',14)} <button onclick="choose(${t.n})">${shortCh[t.n]} ${I('chevron-down',14)}</button> ${I('chevron-right',14)} <strong>${t.id}</strong></div>
 <div class="lessonGrid">
 <article class="reading"><div class="row"><div class="label">K325 &nbsp; / &nbsp; Concept ${t.id}</div><button id="toggleCn" class="tag" aria-expanded="${cnOn}" onclick="onTag()">${I('languages',16)} ${cnOn?'收起中文':'中文辅助'}</button></div>
 <h1>${t.title}</h1><p>${t.body}</p>
 <p class="hint" id="cn" lang="zh" ${cnOn?'':'hidden'}><strong>${t.zh}</strong><br>${t.hint}</p>
 <div class="tip"><b>${I('lightbulb',17)} Exam tip</b>${t.tip}</div>
 <div class="flex lessonActions"><button class="btn sm out" onclick="document.querySelector('.checker').scrollIntoView({block:'start'})">Quick check ${I('arrow-down',16)}</button><a class="btn sm" href="#exam/${t.id}">${I('notebook-pen',17)} Exam mode</a></div>
 <div id="lessonTrack">${lessonTrack(t.id)}</div>
 <div class="rule"></div><div class="label">Connect to</div><div class="links">${rel.map(id=>`<a class="tag" href="#learn/${id}">${models[id]?I('scan',14):''} ${course[id].title} ${I('arrow-up-right',14)}</a>`).join('')}</div>
 ${refs}<a class="link" style="font-size:13px" target="_blank" rel="noopener" href="${source}#page=${t.page}">SEAB syllabus · p.${t.page} ${I('arrow-up-right',14)}</a></article>
 ${model?`<section class="model box"><div class="row modhead"><div class="label">${I('scan',18)} Visual lab</div>${t.id==='2b'?'<a class="launch3" href="osmosis-3d.html?en" target="_blank" rel="noopener">Open 3D lab ↗</a>':'<span class="sub">'+models[t.id]+'</span>'}</div>${modelFor(t.id)}${t.id==='2b'?`<div class="labShortcuts">
 <a class="link" href="osmosis-3d.html?en&amp;scene=strong&amp;view=diagram" target="_blank" rel="noopener">${I('scan',16)} Exam diagram ↗</a>
 <a class="link" href="osmosis-3d.html?en&amp;scene=weak&amp;view=compare" target="_blank" rel="noopener">${I('orbit',16)} Compare cells ↗</a>
 ${photoLink(true)}
 </div>`:''}</section>`:`<section class="checker box">${quick(t)}</section>`}</div>
 ${model?reflection(t.id):''}
 ${model?`<section id="quizbelow" class="checker box">${quick(t)}</section>`:''}
 <div class="row next">${prev?`<a class="link" href="#learn/${prev}">${I('arrow-left')} ${course[prev].title}</a>`:'<a class="link" href="#map">Knowledge map</a>'}${next?`<a class="link" href="#learn/${next}">${course[next].title} ${I('arrow-right')}</a>`:'<a href="#map" class="link">Knowledge map</a>'}</div></section>`
}
function render(){
 panel.close()
 let [page,arg] = studyRoute()
 if(!page) return
 const activity=['exam','apply','plan'].includes(page)
 let t = ['learn','review'].includes(page)&&Object.hasOwn(course,arg)?course[arg]:null
 current=t?t.id:''
 let j=page==='theme'&&['0','1','2','3'].includes(arg)?+arg:-1
 let map=['map','theme','chapter'].includes(page)
 nav(map||page==='skills'||page==='plan'?'map':activity?'exam':t?(models[t.id]?'lab':'map'):page||'home')
 if(activity){
   renderStudyPage(page,arg)
   window.scrollTo(0,0)
   return
 }
 document.title=(page==='skills'?'Exam skills':t?t.title:map?'Knowledge map':page==='lab'?'Visual lab':page==='login'?'Log in':page==='register'?'Create account':'SEC Biology')+' · GlowSec'
 root.innerHTML=page==='skills'?skills():map?knowledge(j):t?lesson(t):page==='lab'?lab():page==='login'||page==='register'?authPage(page):home()
 if(map)searchTopics('',j)
 if(t)recordStudy(t.id)
 if(current==='1a')showPart(part,true)
 if(current==='2b')drawOsm()
 if(page==='chapter'&&Number.isInteger(+arg)&&+arg>=1&&+arg<=14){
 history.replaceState(null,'','#map')
 choose(+arg)
 }
 window.scrollTo(0,0)
 if(page==='review' && t)showReview(t.id)
}
startStudy()
panel.addEventListener('close',()=>{if(!panel.open)panel.innerHTML=''})
