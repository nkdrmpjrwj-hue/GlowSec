'use strict'
// node tests/lab-batch2.cjs
// All writes go to a fresh, disposable loopback instance, never to the Wi-Fi account store.
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const assert = require('node:assert/strict')
const {randomBytes} = require('node:crypto')
const {start} = require('../backend/server.cjs')

const {chromium} = require('playwright')

function checkPhysics(simulate) {
  // Exercise each selectable ratio independently of the displayed, rounded percentages.
  for(let i=70; i<=200; i++) {
    const c=i/100, {bath,sample}=simulate('custom',c)
    for(const cell of [true,false]) {
      assert.equal(sample(cell,0),1)
      let last=1
      for(let j=1; j<=180; j++) {
        const t=j/10, v=sample(cell,t)
        assert.equal(bath(t),c)
        assert.ok(Number.isFinite(v) && v>=.5 && v<=1/.7)
        assert.ok((v-last)*(1-c)>=0, 'wrong direction for c='+c+', t='+t)
        last=v
      }
    }
    const plant=sample(true,18), animal=sample(false,18)
    if(c<1) assert.ok(1<plant && plant<animal)
    if(c===1) assert.deepEqual([plant,animal],[1,1])
    if(c>1) assert.ok(plant===animal && animal<1)
  }
  const rescue=simulate('rescue'), strong=simulate('strong')
  assert.equal(rescue.bath(7.99),1.85)
  assert.equal(rescue.bath(8),.72)
  for(const cell of [true,false]) {
    const min=rescue.sample(cell,8)
    assert.equal(min,strong.sample(cell,8))
    assert.ok(rescue.sample(cell,7)>min && rescue.sample(cell,8.1)>min)
  }
  console.log('✓ 131 档外液浓度的初值、变化方向、体积范围及时间 8 换液连续性')
}

async function exercise(page,simulate) {
  const click=sel=>page.locator(sel).click()
  const wait=sel=>page.locator(sel).waitFor({state:'visible'})
  const range=(selector,value)=>page.locator(selector).evaluate((el,v)=>{
    el.value=v
    el.dispatchEvent(new Event('input',{bubbles:true}))
  },value)
  const seek=t=>range('#timeline',t)
  const bath=c=>range('#concentration',c)
  const read=async sel=>Number.parseFloat(await page.innerText(sel))
  const question=id=>'#diagram button[data-part="'+id+'"]'
  const choose=value=>click('#gp-quiz [data-gp-choice="'+value+'"]')
  async function view(name) {
    await click('#views button[data-view="'+name+'"]')
    await wait('#views button[data-view="'+name+'"].selected[aria-pressed=true]')
    assert.equal(await page.locator('#views button[aria-pressed=true]').count(),1)
    assert.equal(await page.isVisible('#diagram'),name==='diagram')
    assert.equal(await page.isVisible('#viewport'),name!=='diagram')
    assert.equal(await page.isVisible('#pair'),name==='compare')
  }
  async function checkState(t,c,cell,mode='custom') {
    const run=simulate(mode,c)
    assert.equal(+await page.inputValue('#timeline'),t)
    assert.equal(+await page.inputValue('#concentration'),run.bath(t))
    assert.equal(await read('#ratio'),run.bath(t))
    assert.ok(await page.isVisible('#start'),'the experiment should be paused')
    const cells=cell==='both'?['plant','animal']:[cell]
    assert.equal(await page.locator('#chart [data-curve]').count(),cells.length)
    for(const kind of cells) {
      const output=cells.length===2?'#'+kind+'Pct':'#pct'
      await wait(output)
      const shown=await read(output)
      const actual=100*run.sample(kind==='plant',t)
      assert.ok(Math.abs(shown-actual)<.051, kind+' displayed '+shown+'%, model '+actual+'%')
      if(cells.length===2) assert.equal(await read('#'+kind+'Read'),shown)
      const d=await page.getAttribute('#chart [data-curve='+kind+']','d')
      assert.doesNotMatch(d,/NaN|Infinity/)
      assert.match(d,/^M/)
    }
  }
  async function width(w,modal=false) {
    await page.setViewportSize({width:w,height:840})
    const overflow=await page.evaluate(async open=>{
      await document.fonts.ready
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
      const target=open?document.querySelector('#dialog'):document.documentElement
      return target.scrollWidth-target.clientWidth
    },modal)
    assert.ok(overflow<=1,'horizontal overflow at '+w+'px: '+overflow+'px')
  }

  await page.goto('/osmosis-3d.html?en&view=diagram&scene=strong')
  await wait('form#login')
  await click('.switchAuth a')
    await page.waitForSelector('form#register #confirm')
  const password=randomBytes(20).toString('base64url')
  await page.fill('#name','GraphReader')
  await page.fill('#pass',password)
  await page.fill('#confirm',password)
  await click('form#register [type=submit]')
  await wait('#views button[data-view=diagram].selected')
  assert.equal(new URL(page.url()).searchParams.get('scene'),'strong')
  await wait('[data-mode=strong].selected')
  await page.goto('/osmosis-3d.html?en')
  await wait('#views button[data-view=model].selected')
  assert.match(page.url(),/osmosis-3d\.html\?en$/)
  const writes=[]
  page.on('request',r=>{if(r.method()!=='GET')writes.push(new URL(r.url()).pathname)})

  await seek(7.99)
  await checkState(7.99,null,'plant','rescue')
  await view('diagram')
  await checkState(7.99,null,'plant','rescue')
  const scale=()=>page.getAttribute('#diagram .dg-contents','transform')
  const before=await scale()
  await seek(8)
  await checkState(8,null,'plant','rescue')
  await seek(16)
  assert.notEqual(await scale(),before)
  await bath(1.53)
  await checkState(16,1.53,'plant')
  await click('#diagramLabels')
  assert.equal(await page.getAttribute('#diagramLabels','aria-pressed'),'false')
  assert.equal(await page.locator('#diagram .dg-name:visible').count(),0)
  await click('#diagramLabels')
  assert.equal(await page.locator('#diagram .dg-name:visible').count(),4)
  await click('#diagramQuiz')
  await wait('#diagram[data-target=plasma]')
  await click(question('wall'))
  await wait('#diagram[data-result=wrong]')
  assert.match(await page.innerText('#diagramFeedback'),/membrane/i)
  await click('#diagramFocus')
  await wait('#tags [data-id=plasma].target')
  await checkState(16,1.53,'plant')
  await click('#focusNote')
  for(const part of ['wall','vacuole','nucleus']) {
    await click('#diagramNext')
    await wait('#diagram[data-target='+part+']')
    await page.locator(question(part)).press('Enter')
    await wait('#diagram[data-result=correct]')
  }
  await click('#diagramNext')
  assert.match(await page.innerText('#diagramFeedback'),/3\s*\/\s*4/)
  await click('[data-cell=animal]')
  assert.equal(await page.locator(question('wall')).count(),0)
  await wait(question('mito'))
  await bath(.8)
  await view('model')
  await checkState(16,.8,'animal')
  await view('compare')
  await checkState(16,.8,'both')
  console.log('✓ 登录后进入实验，3D 与线图同步，隐藏标注、定位膜与壁、错选后 3D 高亮、键盘完成辨认')

  await click('#predict')
  await range('#nextBath',1.9)
  await click('#close')
  await checkState(16,.8,'both')
  for(const [c,guess,expected] of [[.7,'out','Observed net entry'],[1,'same','Correct'],[1.08,'out','Correct']]){
    await click('#predict')
    await range('#nextBath',c)
    await click('[data-guess='+guess+']')
    await checkState(2,c,'both')
    assert.ok((await page.innerText('#predictionResult')).includes(expected))
  }
  await seek(16)
  console.log('✓ 线图和指定外液在注册后恢复，预测取消保留原实验，三种起始净移动方向均核对')
  for(const c of [.7,.99,1,1.01,2]) {
    await bath(c)
    await checkState(16,c,'both')
  }
  assert.equal(await page.isVisible('#predictionResult'),false)
  await click('#resetRun')
  await checkState(0,2,'both')
  await click('#play')
  await page.waitForFunction(()=>Number(document.querySelector('#timeline').value)>.1)
  await click('#play')
  assert.ok(await read('#plantPct')<100)
  await click('[data-mode=weak]')
  await seek(18)
  await checkState(18,null,'both','weak')
  const midpoint=await page.locator('#chart svg').evaluate(svg=>{
    const pt=new DOMPoint(172.5,60).matrixTransform(svg.getScreenCTM())
    return [pt.x,pt.y]
  })
  await page.mouse.click(...midpoint)
  assert.ok(Math.abs(+await page.inputValue('#timeline')-9)<.15,'selecting the graph should seek to its midpoint')
  await click('[data-mode=equal]')
  await seek(10)
  await checkState(10,null,'both','equal')
  console.log('✓ 同时比较两种体积，浓度滑杆、归零、重播、预设、曲线回看和重叠曲线')

  await click('#graphExercise')
  await choose('same')
  await wait('#gp-answer')
  await click('#close')
  await bath(.8)
  await click('#graphExercise')
  await choose('lower')
  await click('#gp-replay')
  assert.equal(await page.isVisible('#dialog'),false)
  await checkState(18,.8,'both')
  await click('#graphExercise')
  await wait('#gp-data')
  const data=await page.innerText('#gp-data')
  for(const plant of [true,false]) {
    const expected=(100*simulate('custom',.8).sample(plant,18)).toFixed(2)+'%'
    assert.ok(data.includes(expected),'graph question should use the current experiment: '+expected)
  }
  await choose('higher')
  await wait('#gp-answer')
  assert.ok(await page.isDisabled('#gp-review'))
  await page.fill('#gp-answer','The animal cell swells more. Turgor limits further net water entry into the plant cell.')
  await click('#gp-review')
  for(const i of [0,1,2]) await click('[name="gp-point-'+i+'"][value="'+(i===2?0:1)+'"]')
  await wait('#gp-summary')
  assert.match(await page.innerText('#gp-summary'),/2\s*\/\s*3/)
  await wait('#dialog a[href$="#exam/2b"]')
  await width(320,true)
  await click('#close')
  await view('model')
  await bath(1.53)
  await click('#graphExercise')
  await choose('lower')
  await wait('#gp-answer')
  await click('#close')
  assert.deepEqual(writes,[], 'local lab practice should not submit responses')
  console.log('✓ 单条和双条曲线读图训练、错误回看保留条件、英文自评 2/3、考试入口、本地练习无提交')

  for(const lang of ['en','zh']) {
    if(lang==='zh') await click('#lang')
    assert.ok((await page.getAttribute('html','lang')).startsWith(lang))
    for(const name of ['diagram','compare','model']) {
      await view(name)
      for(const w of [320,390,768,900,1366]) await width(w)
    }
  }
  await page.goto('/#learn/2b')
  await wait('.labShortcuts a[href*=diagram]')
  for (const [link,name,mode] of [['diagram','diagram','strong'],['compare','compare','weak'],['graphLink','compare','weak']]){
    if(link==='graphLink'){await page.goto('/#exam/2b'); await wait('a.graphLink')}
    const selector=link==='graphLink'?'a.graphLink':'.labShortcuts a[href*='+link+']'
    const [lab]=await Promise.all([page.waitForEvent('popup'),click(selector)])
    await lab.waitForSelector('#views [data-view='+name+'].selected')
    await lab.waitForSelector('[data-mode='+mode+'].selected')
    await lab.close()
  }
  console.log('✓ 2b 讲解页和考试页的三个入口均保留目标视图和外液条件')
  // Only the test tab loses WebGL support. Neither the real application nor its settings change.
  await page.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(kind,...args){
      return kind.startsWith('webgl')?null:original.call(this,kind,...args)
    }
  })
  await page.goto('/osmosis-3d.html?en&scene=strong')
  await wait('#fallback')
  await wait('#diagram')
  await wait('[data-mode=strong].selected')
  await seek(5)
  await checkState(5,null,'plant','strong')
  await view('compare')
  await checkState(5,null,'both','strong')
  assert.equal(await page.locator('#pair .paperCell svg:visible').count(),2)
  await width(320)
  console.log('✓ 中英文三个视图 320–1366px 五档宽度，禁用 WebGL 后仍可用线图与双细胞对比')
}

async function run() {
  const {simulate}=await import('../frontend/lab/simulation.mjs')
  checkPhysics(simulate)
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'glowsec-lab-'))
  let server,browser
  try {
    server=await start({address:'127.0.0.1',port:0,dbPath:path.join(tmp,'lab.sqlite')})
    const baseURL='http://127.0.0.1:'+server.address().port
    browser=await chromium.launch({channel:'chrome',headless:true})
    const ctx=await browser.newContext({baseURL,reducedMotion:'reduce',viewport:{width:1366,height:866}})
    ctx.setDefaultTimeout(9000)
    const errors=[]
    ctx.on('request',r=>{if(r.url().startsWith('http') && new URL(r.url()).origin!==baseURL) errors.push('external request')})
    ctx.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+new URL(r.url()).pathname)})
    const page=await ctx.newPage()
    ctx.on('page',p=>p.on('pageerror',e=>errors.push(e.message)))
    page.on('pageerror',e=>errors.push(e.message))
    await exercise(page,simulate)
    assert.deepEqual(errors,[])
  } finally {
    await browser?.close()
    if(server)await new Promise(done=>{server.close(done);server.closeAllConnections()})
    fs.rmSync(tmp,{recursive:true,force:true})
  }
}
run().catch(err=>{console.error(err);process.exitCode=1})
