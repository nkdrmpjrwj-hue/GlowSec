// Original line sections from the same relative volume as the 3D scene.
// Fixed coordinates on the wall, moving coordinates on the plasma membrane.
const names = {
  wall:['细胞壁','Cell wall'], plasma:['细胞膜','Cell membrane'], vacuole:['中央液泡','Vacuole'],
  nucleus:['细胞核','Nucleus'], mito:['线粒体','Mitochondrion'], cyto:['细胞质','Cytoplasm']
}
const hints = {
  wall:['最外层的双线代表细胞壁。失水时它仍保持轮廓。','The outer double line keeps its shape as water leaves.'],
  plasma:['这条细线包围细胞质。失水时它随细胞内容物向内移动。','This thin boundary follows the cell contents as water leaves.'],
  vacuole:['中央的大空间含有细胞液，失水时它会缩小。','This large space contains cell sap and shrinks as water leaves.'],
  nucleus:['留意内部有核仁的圆形结构。','Look for a round structure with a small nucleolus inside.'],
  mito:['观察这个椭圆形结构内膜的褶皱。','Notice the folds of its inner membrane.'],
  cyto:['细胞膜内、细胞核外的区域，包括其中的细胞器。','This material inside the cell membrane surrounds the nucleus and includes the organelles.']
}
const anchors = [
  [['wall',-194,-77],['nucleus',133,-33],['vacuole',-73,11],['plasma',187,82]],
  [['plasma',-170,-62],['nucleus',62,-45],['cyto',-103,57],['mito',107,82]]
]
const questions = [['plasma','wall','vacuole','nucleus'],['plasma','mito','cyto','nucleus']]
const units = (plant,v)=>({
  size:Math.cbrt(v),
  vac:plant?Math.cbrt(Math.max(.4,(v-.19)/(.81*v))):1
})
function nucleus(x,y,s){
  return `<g data-structure="nucleus" transform="translate(${x} ${y}) scale(${s})" stroke-width="1.8">
    <ellipse rx="36" ry="38"/><ellipse rx="32.8" ry="34.7" stroke-width="1.1"/>
    <circle cx="9" cy="6" r="10" fill="#f2f2f2"/>
    <path d="M-23,-8q5,-13 11,-7t6,-9m-8,47q-9,-1 -4,-9t-6,-7m31,-29q3,7 9,6t6,7" fill="none" stroke-width="1.3"/>
  </g>`
}
function mitochondrion(x,y,a){
  return `<g data-structure="mito" transform="translate(${x} ${y}) rotate(${a})" stroke-width="1.6">
    <ellipse rx="25" ry="12.4"/><path stroke-width="1.3" d="M-20 1Q-21 -6 -13 -6L-12 1Q-10 5 -9 1L-9 -7L-4 -8L-3 1Q-1 5 0 1L1 -8L6 -7L7 1Q8 5 10 1L11 -6C22 -5 24 5 11 7Q-18 12 -20 1Z"/>
  </g>`
}
function chloroplast(x,y,a){
  return `<g transform="translate(${x} ${y}) rotate(${a})" stroke-width="1.5"><ellipse rx="24" ry="10.5"/>
    <path d="M-18 0H18 M-14 -4h7m-7 2h7m-7 4h7m-7 2h7M-3 -4h7m-7 2h7m-7 4h7m-7 2h7M8 -4h7m-7 2h7m-7 4h7m-7 2h7" stroke-width="1"/>
  </g>`
}
const botanical = `
<g data-structure="wall">
  <rect x="-198" y="-141" width="396" height="282" rx="38" stroke-width="3"/>
  <rect x="-191" y="-134" width="382" height="268" rx="31" stroke-width="1.8"/>
</g>
<g class="dg-contents">
  <rect data-structure="plasma" fill="none" x="-187" y="-130" width="374" height="260" rx="27" stroke-width="2.3"/>
  <g class="dg-vac">
    <path data-structure="vacuole" d="M-91 -78 C-53 -84 24 -82 64 -73 Q97 -64 78 -34 Q59 -3 89 29 C115 66 82 81 44 78 Q-18 75 -81 82 C-119 86 -136 67 -131 33 Q-125 6 -131 -27 C-137 -60 -124 -76 -91 -78Z"/>
  </g>
  ${[[-142,-91,31],[-69,-104,-10],[31,-103,6],[101,-99,-16],[150,-81,37],[-158,-15,-83],[-156,72,69],[-104,104,6],[-11,104,-8],[63,103,11],[125,90,-32],[161,46,-57]].map(p=>chloroplast(...p)).join('')}
  ${nucleus(125,-15,1)}
  <g transform="translate(121 42) rotate(28) scale(.78)">${mitochondrion(0,0,0)}</g>
  <g transform="translate(-22 -104) scale(.6)">${mitochondrion(0,0,0)}</g>
</g>`
const animalOutline='M-170 -62C-143 -120 -82 -155 -3 -150C45 -147 90 -148 139 -102C189 -54 202 18 166 69C116 139 26 168 -68 139C-136 118 -219 45 -170 -62Z'
const animal = `<g class="dg-contents">
  <path data-structure="cyto" d="${animalOutline}" fill="#fff" stroke="none"/>
  <path data-structure="plasma" stroke-width="2.6" d="${animalOutline}" fill="none"/>
  <path d="M-150 5Q-129 -38 -98 -41T-49 -83 M-141 11Q-121 -31 -89 -36T-41 -83 M-133 18Q-113 -22 -82 -28T-30 -79" fill="none"/>
  ${[[-103,-75,-31],[-35,97,19],[107,82,32],[127,-65,62],[-75,6,39]].map(p=>mitochondrion(...p)).join('')}
  ${nucleus(36,-15,1.45)}
  <g fill="none">${[0,7,14,21].map(y=>`<path transform="translate(0 ${y})" d="M-11 43 Q18 65 63 56 Q19 74 -11 43Z" stroke-width="1.4"/>`).join('')}</g>
  <g stroke-width="1.2">${[[-81,86,4],[89,43,6],[75,69,3],[-26,26,8],[-16,35,4],[9,-102,5],[22,-94,3],[138,-14,8],[129,6,4],[-58,48,3],[55,112,6],[-144,-21,2.5],[-118,38,5],[77,-90,8]].map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>
</g>`

export function drawCell(plant,volume){
  const {size,vac}=units(plant,volume)
  const drawing=(plant?botanical:animal)
    .replace('class="dg-contents"',`class="dg-contents" transform="scale(${size})"`)
    .replace('class="dg-vac"',`class="dg-vac" transform="scale(${vac})"`)
  return `<svg xmlns="http://www.w3.org/2000/svg" class="dg-cell" viewBox="-218 -177 436 354" stroke="#172325" fill="#fff" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${drawing}</svg>`
}

export function createDiagram(container,{onDetail,onPause,onFocus3D}) {
  let en=false, plant=null, volume=1, show=true, step=-1, selected='', score=0, completed=false
  let points, order, picture, vacuole, layout
  const tr=(zh,eng)=>en?eng:zh
  container.innerHTML=`
    <div class="dg-tools">
      <strong class="dg-caption"></strong>
      <div class="dg-group"><button id="diagramLabels" type="button"></button><button id="diagramQuiz" type="button"></button></div>
    </div>
    <div class="dg-board">
      <div class="dg-draw"></div>
      <svg class="dg-leads" aria-hidden="true">${[0,1,2,3].map(()=>'<g><path fill="none"/><circle r="2.6"/></g>').join('')}</svg>
      ${['A','B','C','D'].map(letter=>`<button type="button" class="dg-part"><b>${letter}</b><span class="dg-name"></span></button>`).join('')}
    </div>
    <div class="dg-response">
      <div id="diagramFeedback" role="status" aria-live="polite"></div>
      <div class="dg-group"><button id="diagramFocus" type="button"></button><button id="diagramNext" type="button"></button></div>
    </div>`
  const el=s=>container.querySelector(s)
  const board=el('.dg-board'), drawing=el('.dg-draw'), buttons=[...container.querySelectorAll('.dg-part')]
  const lines=[...el('.dg-leads').children], labels=el('#diagramLabels'), quiz=el('#diagramQuiz')
  const next=el('#diagramNext'), focus3D=el('#diagramFocus'), result=el('#diagramFeedback')
  const letter=id=>'ABCD'[points.findIndex(p=>p[0]===id)]
  const name=id=>tr(...names[id])
  const mark=id=>id===order[step]?'dg-hit':id===selected?'dg-miss':''
  function measure(){
    const w=board.clientWidth,h=board.clientHeight
    if(!w||!h||!points)return
    const compact=w<655, gap=w<455?9:18, midway=w/2
    const scale=compact?Math.min(w*.88/436,(h-74)/354):Math.min((w-316)/436,h*.95/354)
    const zoom=Math.max(.14,scale)
    const labelY=compact?23:Math.max(28,h*.22)
    drawing.style.width=436*zoom+'px'
    drawing.style.height=354*zoom+'px'
    const ends=buttons.map((b,i)=>{
      let right=i%2===1,y=i<2?labelY:h-labelY
      const width=b.offsetWidth,x=right?w-gap-width:gap
      b.style.left=x+'px';b.style.top=y+'px'
      // Leader lines terminate beside the printed letters or underneath wide labels on portrait screens.
      return [compact?(right?Math.max(midway+35,x+width/2):Math.min(midway-35,x+width/2)):x+(right?0:width),compact?y+(i<2?1:-1)*b.offsetHeight/2:y]
    })
    layout={zoom,ends,cx:midway,cy:h/2}
    position()
  }
  function position(){
    const {size,vac}=units(plant,volume)
    picture.setAttribute('transform',`scale(${size})`)
    if(vacuole)vacuole.setAttribute('transform',`scale(${vac})`)
    if(!layout)return
    const {zoom,ends,cx,cy}=layout
    points.forEach(([id,x,y],i)=>{
      const factor=zoom*(id==='wall'?1:size)*(id==='vacuole'?vac:1)
      const px=cx+factor*x,py=cy+factor*y
      const [line,dot]=lines[i].children
      line.setAttribute('d',`M${ends[i][0]} ${ends[i][1]}L${px} ${py}`)
      dot.setAttribute('cx',px); dot.setAttribute('cy',py)
    })
  }
  function sync(){
    if(!points)return
    const testing=step>=0, visible=show&&!testing, target=order[step], answered=!!selected
    container.dataset.target=target||''
    container.dataset.result=!answered?'':selected===target?'correct':'wrong'
    labels.textContent=visible?tr('隐藏标注','Hide labels'):tr('显示标注','Show labels')
    labels.setAttribute('aria-pressed',String(visible))
    labels.hidden=testing
    quiz.textContent=testing?tr('退出辨认','Exit quiz'):tr('辨认结构','Identify')
    quiz.setAttribute('aria-pressed',String(testing))
    el('.dg-caption').textContent=plant?tr('图 1　植物细胞','Fig. 1 · Plant cell'):tr('图 2　动物细胞','Fig. 2 · Animal cell')
    buttons.forEach((b,i)=>{
      const [id]=points[i]
      b.dataset.part=id
      b.lastElementChild.textContent=name(id)
      b.lastElementChild.hidden=!visible
      b.setAttribute('aria-disabled',String(answered))
      b.className='dg-part '+(answered?mark(id):'')
      lines[i].setAttribute('class',answered?mark(id):'')
    })
    for(const shape of drawing.querySelectorAll('[data-structure]')) {
      shape.classList.toggle('dg-answer',answered&&shape.dataset.structure===target)
    }
    next.hidden=focus3D.hidden=!answered
    focus3D.textContent=tr('在 3D 中看','See in 3D')
    next.textContent=step===3?tr('完成','Finish'):tr('下一题 →','Next →')
    if(answered){
      const verdict=selected===target?tr('正确','Correct'):tr('正确位置','Correct label')
      result.innerHTML=`<strong>${verdict} · ${letter(target)}　${name(target)}</strong><span>${tr(...hints[target])}</span>`
    }else if(testing){
      result.innerHTML=`<strong>${step+1} / 4　${tr('在 A–D 中选出','Choose A–D for the ')}${en?name(target).toLowerCase():name(target)}${tr('。','.')}</strong>`
    }else{
      result.textContent=completed?tr(`辨认完成，答对 ${score} / 4 题。点击标注复习结构。`,`You got ${score} / 4. Select a label to review its function.`):
        visible?tr('点击标注查看结构与功能。图示未按比例绘制。','Select a label to explore its function. Diagram not to scale.'):
        tr('先想一想各个结构的名称，再点字母核对。','Name each structure, then select its letter to check.')
    }
    measure()
  }
  function clear(){step=-1;selected='';completed=false;score=0}
  function setLabels(value){clear();show=!!value;sync()}
  labels.onclick=()=>setLabels(!show)
  quiz.onclick=()=>{
    if(step>=0){clear();sync();return}
    onPause()
    clear();step=0;sync()
    buttons[0].focus({preventScroll:true})
  }
  function choose(id){
    if(step<0){onDetail(id);return}
    if(selected)return
    selected=id
    if(id===order[step])score++
    sync()
    next.focus({preventScroll:true})
  }
  buttons.forEach(b=>b.onclick=()=>choose(b.dataset.part))
  drawing.onclick=e=>{
    if(step>=0)return // Use the lettered buttons when testing.
    const id=e.target.closest('[data-structure]')?.dataset.structure
    if(id&&points.some(p=>p[0]===id))choose(id)
  }
  focus3D.onclick=()=>{if(selected)onFocus3D(order[step])}
  next.onclick=()=>{
    if(!selected)return
    step++; selected=''
    if(step===4){completed=true;step=-1;show=true}
    sync()
    ;(completed?quiz:buttons[0]).focus({preventScroll:true})
  }
  new ResizeObserver(measure).observe(board)
  document.fonts?.ready.then(measure)
  function update(state){
    const languageChanged=en!==state.en
    en=state.en
    volume=state.volume
    if(plant!==state.plant){
      plant=state.plant
      points=anchors[plant?0:1];order=questions[plant?0:1]
      clear()
      drawing.innerHTML=drawCell(plant,volume)
      picture=el('.dg-contents');vacuole=el('.dg-vac')
      sync()
    }else if(languageChanged)sync()
    else position()
  }
  return {update,setLabels,reset:()=>setLabels(true)}
}
