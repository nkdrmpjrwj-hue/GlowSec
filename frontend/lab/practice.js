import {duration,changeAt,presets} from './simulation.mjs'

// Keep the question and graph tied to the same run. Use two decimal places
// so even the 0.99× bath's small increase in plant volume remains visible.
export function graphPractice({en,plant,compare,time,mode,concentration,sample,plot,popup,replay}) {
  const tr=(cn,eng)=>en?eng:cn
  const switched=mode==='rescue'
  const ratio=mode==='custom'?concentration:presets[mode]
  const bath=switched?presets.strong.toFixed(2)+'× → '+presets.weak.toFixed(2)+'×':ratio.toFixed(2)+'×'
  const start=switched?changeAt:0, end=duration
  const pct=(p,t)=>(100*sample(p,t)).toFixed(2)+'%'
  const before=compare?pct(true,end):pct(plant,start)
  const after=compare?pct(false,end):pct(plant,end)
  const correct=before===after?'same':parseFloat(after)>parseFloat(before)?'higher':'lower'
  const ticks=[0,changeAt,end]
  const selected=Number(time.toFixed(2))
  if(ticks.every(t=>Math.abs(t-selected)>.1))ticks.push(selected)
  ticks.sort((a,b)=>a-b)
  const cells=compare?[true,false]:[plant]
  const cell=p=>p?tr('植物原生质体','Plant protoplast'):tr('动物细胞','Animal cell')
  const question=compare?
    tr('在 t = 18 时，动物细胞的相对体积与植物原生质体相比如何？','At t = 18, how does the relative volume of the animal cell compare with that of the plant protoplast?'):
    tr(`在 t = 18 时，${cell(plant)}的相对体积与 t = ${start} 时相比如何？`,`At t = 18, how does the relative volume of the ${cell(plant).toLowerCase()} compare with its value at t = ${start}?`)
  const choices={higher:tr('更高','Higher'),same:tr('相同','The same'),lower:tr('更低','Lower')}
  popup(`<section id="gp-practice">
    <h2>${tr('读懂你的曲线','Read your graph')}</h2>
    <p class="gp-note">${tr('外液浓度相对于细胞初始浓度','Bath concentration relative to the initial cell concentration')} <b>${bath}</b></p>
    <figure class="gp-figure">${plot(end)}
      <figcaption>${tr('模拟时间（相对单位） · 初始体积为 100%','Time in model units · Initial volume = 100%')}</figcaption>
    </figure>
    <table id="gp-data">
      <thead><tr><th scope="col">${tr('模拟时间','Time')}</th>${cells.map(p=>`<th scope="col"><i class="gp-key${!p?(compare?' gp-dash':' gp-animal'):''}"></i>${cell(p)}</th>`).join('')}</tr></thead>
      <tbody>${ticks.map(t=>`<tr><th scope="row">${t}</th>${cells.map(p=>`<td>${pct(p,t)}</td>`).join('')}</tr>`).join('')}</tbody>
    </table>
    <div id="gp-quiz" role="group" aria-labelledby="gp-question">
      <h3 id="gp-question">${question}</h3>
      <div class="gp-options">${Object.entries(choices).map(([key,label])=>`<button data-gp-choice="${key}">${label}</button>`).join('')}</div>
      <div id="gp-hint" role="status"></div>
    </div>
  </section>`,tr('2b  /  原创读图练习','2b  /  ORIGINAL GRAPH PRACTICE'))
  const $=id=>document.getElementById('gp-'+id)
  const quiz=$('quiz')
  const dialog=quiz.closest('dialog')
  if(dialog) {
    dialog.scrollTop=0
    const practice=$('practice')
    dialog.addEventListener('close',()=>practice.remove(),{once:true})
  }
  for(const button of quiz.querySelectorAll('button')) button.onclick=()=>{
    const choice=button.dataset.gpChoice
    if(choice===correct){write();return}
    for(const other of quiz.querySelectorAll('[data-gp-choice]'))other.classList.toggle('gp-wrong',other===button)
    const reading=compare?
      tr(`在最后一行，动物细胞是 ${after}，植物原生质体是 ${before}。`,`Read the last row. The animal cell is at ${after} and the plant protoplast is at ${before}.`):
      tr(`从 t = ${start} 到 t = 18，读数从 ${before} 变为 ${after}。`,`Compare ${before} at t = ${start} with ${after} at t = 18.`)
    const hint=correct==='same'?(compare?
      tr('两条线可能重合。比较的是各自初始体积的百分比。','The lines can overlap. Compare percentages of each starting volume.'):
      tr('读数稳定时，水仍可双向过膜。','Water still crosses both ways when the volume is steady.')):
      choice==='same'?tr('曲线可能看起来很接近。请比较小数位。','Look at the decimal places, even if the lines appear flat.'):
      compare?tr('以植物原生质体为参照，再看动物细胞。','Use the plant reading as the reference for the animal cell.'):
      tr('用最后的读数减去较早的读数。','Subtract the earlier reading from the final one.')
    $('hint').innerHTML=`<p>${tr('再试一次。','Try again. ')}${reading} ${hint}</p>
      <button id="gp-replay">${tr('回到本次实验 t = 18','Revisit this run at t = 18')} →</button>`
    $('replay').onclick=()=>replay(end)
    $('hint').scrollIntoView({block:'nearest'})
  }

  function write(){
    const prompt=compare?
      `Use the readings to compare the two relative volumes at t = 18. Explain the pattern${switched?' before and after the change of solution':''} in terms of osmosis.`:
      `Quote readings to describe the change in ${cellName()} volume ${switched?'before and after the change of solution':'from t = 0 to t = 18'}. Explain it in terms of osmosis.`
    quiz.removeAttribute('aria-labelledby')
    quiz.innerHTML=`<h3 class="gp-ok" tabindex="-1">${tr('读图正确，试着用英文解释。','Correct. Now explain the graph.')}</h3>
      <p lang="en-SG">${prompt}</p>
      <label for="gp-answer">${tr('英文短答','Your answer')}</label>
      <textarea id="gp-answer" rows="4" maxlength="4000" lang="en-SG" autocomplete="off" spellcheck="false" placeholder="Use evidence from the graph…"></textarea>
      <p class="gp-note">${tr('仅供本次自评。关闭后清空，账号不记录。','For self-review only. Closing clears this practice. Nothing is saved to your account.')}</p>
      <button id="gp-review" class="gp-action" disabled>${tr('核对三个要点','Review my answer')} →</button>
      <div id="gp-rubric"></div>`
    $('answer').oninput=()=>$('review').disabled=!$('answer').value.trim()
    $('review').onclick=review
    quiz.querySelector('h3').focus({preventScroll:true})
    quiz.scrollIntoView({block:'nearest'})
  }

  function cellName(){return plant?'plant protoplast':'animal cell'}
  function rubric(){
    const equal=!switched&&ratio===1
    const shrinking=!switched&&ratio>1
    const evidence=compare?
      `At t = 18, the animal cell was at ${after} and the plant protoplast at ${before} of their respective starting volumes.`:
      equal?`The ${cellName()} volume stayed at 100% throughout the run.`:
      `The ${cellName()} volume ${switched?`fell from 100% to ${before} at t = 8, then rose to ${after}`:`${shrinking?'fell':'rose'} from 100% to ${after}`} by t = 18.`
    const motion=switched?
      'Water first moved out by osmosis through partially permeable membranes towards the lower water potential outside. At t = 8 the new solution had a higher water potential, so net movement reversed.':
      equal?'Water potentials were equal on both sides of the partially permeable membrane. Water crossed in both directions at equal average rates.':
      `The solution initially had a ${shrinking?'lower':'higher'} water potential than the cell contents. Water moved ${shrinking?'out':'in'} by osmosis through ${compare?'the partially permeable membranes':'the partially permeable membrane'}.`
    let consequence
    if(equal)consequence=compare?'Neither cell had a net gain of water, so the two curves overlap. This does not imply equal absolute volumes.':'With no net movement of water, the volume remained constant even though individual water molecules kept moving.'
    else if(shrinking)consequence=compare?
      'The plant wall kept its shape as the protoplast shrank. In this model the wall resists expansion only, so the two relative volumes fell together.':
      plant?'Water loss reduced the vacuole and protoplast volumes. The cell wall kept its shape.':'The animal cell has no wall. Its volume fell as it lost water, concentrating the remaining solution inside.'
    else consequence=compare?
      'As the plant protoplast pressed against the wall, turgor limited further water uptake. The animal cell had no wall and expanded further.':
      plant?'The vacuole expanded. Pressure against the wall raised the internal water potential and limited further net water entry.':
      'With no cell wall to resist expansion, the animal cell swelled. This model assumes that the cell membrane stays intact.'
    return [[tr('引用读数','Data'),evidence],[tr('水势和渗透方向','Water potential and osmosis'),motion],[tr('解释体积变化','Volume and structure'),consequence]]
  }

  function review(){
    if(!$('answer').value.trim())return
    $('review').hidden=true
    $('answer').readOnly=true
    const points=rubric()
    const panel=$('rubric')
    panel.innerHTML=`<div class="gp-bar"><h3 tabindex="-1">${tr('逐项自评','Check your reasoning')}</h3>
      <button id="gp-edit">${tr('修改答案','Edit answer')}</button></div>
      <p class="gp-note">${tr('含义相同即可，练习不计分。','Check the meaning, even if your wording differs. No grade is assigned.')}</p>
      ${points.map(([label,example],i)=>`<fieldset><legend>${i+1}. ${label}</legend><p lang="en-SG">${example}</p>
        <div class="gp-checks">${[tr('已写到','Included'),tr('待补充','Needs work')].map((option,k)=>`<label><input type="radio" name="gp-point-${i}" value="${1-k}">${option}</label>`).join('')}</div>
      </fieldset>`).join('')}
      <div id="gp-summary" role="status" hidden></div>`
    $('edit').onclick=()=>{
      panel.replaceChildren()
      $('review').hidden=false
      $('answer').readOnly=false
      $('answer').focus()
    }
    panel.onchange=()=>{
      const marked=Array.from(panel.querySelectorAll('input:checked'))
      if(marked.length!==3)return
      const gaps=points.filter((_,i)=>marked[i].value==='0').map(([name])=>name)
      const next=gaps.length?tr('再练习 ','Revisit ')+gaps.join(tr('、',', ')):tr('换一道题试试。','Try a new question.')
      $('summary').innerHTML=`<strong>${tr('自评已写到 ','Self-review · Included ')}${3-gaps.length}/3</strong>
        <p>${next}</p><a href="./index.html#exam/2b">${tr('进入 2b 英文考试训练','Continue to 2b exam mode')} →</a>`
      $('summary').hidden=false
      $('summary').scrollIntoView({block:'nearest'})
    }
    panel.querySelector('h3').focus({preventScroll:true})
    panel.scrollIntoView({block:'start'})
  }
}
