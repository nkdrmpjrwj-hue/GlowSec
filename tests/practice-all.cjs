'use strict'
// Exercise all student practice routes on a loopback-only server and disposable DB.
// Run with node tests/practice-all.cjs in the GlowSec workspace.
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const assert = require('node:assert/strict')
const { randomBytes } = require('node:crypto')
const { start } = require('../backend/server.cjs')

const {chromium} = require('playwright')

function readBank() {
  const merged = {}
  const questionSets = [new Set(),new Set(),new Set()]
  for (const suffix of ['a','b','c']) {
    const filename = path.join(__dirname,'..','frontend','public','assets','practice-'+suffix+'.js')
    const raw = fs.readFileSync(filename,'utf8').trim()
    const prefix = 'const practice'+suffix.toUpperCase()+' = '
    assert.ok(raw.startsWith(prefix) && raw.endsWith(';'),filename)
    const data = JSON.parse(raw.slice(prefix.length,-1))
    for(const [id,entry] of Object.entries(data)) {
      assert.ok(!Object.hasOwn(merged,id),id+' repeated across banks')
      assert.equal(entry.length,3,id)
      const [probe,exam,transfer]=entry
      assert.deepEqual(entry.map(row=>row.length),[6,4,5],id)
      assert.ok(exam.slice(1).every(point=>Array.isArray(point)&&point.length===2),id)
      assert.ok(entry.flat(2).every(s=>typeof s==='string'&&s.trim()),id)
      assert.equal(new Set(probe.slice(1,3)).size,2,id)
      assert.equal(new Set(probe.slice(3)).size,3,id+' branch feedback')
      assert.equal(new Set(transfer.slice(1,4)).size,3,id)
      entry.forEach((row,i)=>questionSets[i].add(row[0]))
      merged[id]=entry
    }
  }
  assert.equal(Object.keys(merged).length,127)
  assert.deepEqual(questionSets.map(s=>s.size),[127,127,127])
  return merged
}

// Run inside the page with actual button/input events and the app's own save queue.
// Await hash navigation first, then await the writes triggered by that page.
async function practiceLesson({id,index,entry}) {
  const [probe,exam,follow]=entry
  const fail = message=>{throw Error(id+' '+location.hash+' '+message)}
  const check = (test,message)=>{ if(!test) fail(message) }
  const node = selector=>document.querySelector(selector)||fail('missing '+selector)
  const all = selector=>[...document.querySelectorAll(selector)]
  const visibleWidth = stage=>check(document.documentElement.scrollWidth<=innerWidth+1,stage+' horizontal overflow')
  const read = selector=>node(selector).textContent.trim()
  const checkText = (selector,expected)=>check(read(selector).includes(expected.trim()),'unexpected '+selector+' content')
  const mark = selector=>check(node(selector).dataset.state==='saved',selector+' failed to save')
  const record = ()=>student.study[id]
  async function go(hash,selector) {
    await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(Error('route timeout '+hash)),7000)
      window.addEventListener('hashchange',()=>{clearTimeout(timer);resolve()},{once:true})
      if(selector)node(selector).click()
      else location.hash=hash
    })
    await saving
    check(location.hash===hash && current===id && student.last===id,'route or last lesson mismatch')
  }
  await go('#learn/'+id)
  checkText('.breadcrumb strong',id)
  checkText('.checker h2',course[id].q[0])
  for(const [option,choice,tip] of [[2,2,3],[2,1,4],[3,1,5]]) {
    node('#answers [data-n="'+option+'"]').click()
    await saving
    mark('#saveStatus')
    check(record().wrong===option && missed.has(id) && !record().probe,'original mistake not saved or stale probe')
    check(all('#answers .answer:disabled').length===3 && !document.querySelector('#answers .good'),'original answer revealed too soon')
    checkText('.repair p',probe[0])
    for(const i of [1,2])checkText('[data-probe="'+i+'"]',probe[i])
    node('[data-probe="'+choice+'"]').click()
    await saving
    mark('#probeSaved')
    check(record().probe===choice,'reasoning choice mismatch')
    checkText('.repair.resolved',probe[tip])
    checkText('.repair.resolved details p',course[id].q[4])
    check(all('#answers .answer.good[data-n="1"]').length===1,'missing original solution')
    visibleWidth('reasoning')
    node('.repairActions .link').click()
  }
  node('#answers [data-n="1"]').click()
  await saving
  mark('#saveStatus')
  check(record().corrected===1 && completed.has(id) && !missed.has(id),'correction')
  await go('#exam/'+id,'#feedback a[href="#exam/'+id+'"]')
  checkText('.activityHead h1',course[id].title)
  checkText('.prompt h2',exam[0])
  check(node('#compare').disabled && !read('#rubricPane'),'sample exposed before response')
  const response=node('#response')
  response.value='Practice response for concept '+id+'.'
  response.dispatchEvent(new Event('input',{bubbles:true}))
  node('#compare').click()
  check(response.readOnly && all('#rubricPane fieldset').length===3,'review workflow')
  const mask=index%8
  for(let i=0;i<3;i++){
    const point=all('#rubricPane fieldset')[i]
    check(point.querySelector('legend').textContent.includes(exam[i+1][0].trim()),'point heading')
    check(point.querySelector('p').textContent.includes(exam[i+1][1].trim()),'point explanation')
    check(node('#saveReview').disabled,'saved before all points marked')
    node('input[name=point'+i+'][value="'+((mask>>i)&1)+'"]').click()
  }
  check(!node('#saveReview').disabled,'save blocked')
  node('#saveReview').click()
  await saving
  mark('#rubricSave')
  check(record().rubric===mask,'rubric mismatch')
  for(let i=0;i<3;i++)if(!(mask&(1<<i)))checkText('#rubricResult p',exam[i+1][0])
  visibleWidth('written answer')
  await go('#apply/'+id,'#rubricResult a[href="#apply/'+id+'"]')
  checkText('.activityHead h1',course[id].title)
  checkText('.transfer h2',follow[0])
  const first=1+(index%3)
  for(const attempt of first===1?[1]:[first,1]){
    for(const k of [1,2,3])checkText('.transfer [data-option="'+k+'"]',follow[k])
    node('.transfer [data-option="'+attempt+'"]').click()
    await saving
    mark('#transferSave')
    check(record().transfer===attempt && record().firstTry===first,'first or latest attempt mismatch')
    checkText('#transferFeedback p',follow[4])
    check(all('.transfer .answer:disabled').length===3,'unlocked answers')
    check(all('.transfer .good[data-option="1"]').length===1 && all('.transfer .bad').length===(attempt===1?0:1),'choice feedback')
    visibleWidth('transfer')
    if(attempt!==1)node('#retryTransfer').click()
  }
}

async function run(){
  const bank=readBank()
  console.log('✓ 127 个知识点各有诊断题、三项自评短答与新情境题，三类题干分别不重复')
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'glowsec-practice-'))
  let server,browser
  try{
    server=await start({address:'127.0.0.1',port:0,dbPath:path.join(dir,'qa.sqlite')})
    const baseURL='http://127.0.0.1:'+server.address().port
    browser=await chromium.launch({channel:'chrome',headless:true})
    const context=await browser.newContext({baseURL,viewport:{width:1366,height:844},reducedMotion:'reduce'})
    const page=await context.newPage()
    page.setDefaultTimeout(12000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
    await page.goto('/#register')
    const pass=randomBytes(20).toString('hex')
    await page.fill('#name','Practice.Mock')
    await page.fill('#pass',pass)
    await page.fill('#confirm',pass)
    await page.click('form#register button[type=submit]')
    await page.waitForSelector('.mind')
    const keys=await page.evaluate(async()=>{
      await document.fonts.ready
      return Object.keys(course)
    })
    assert.deepEqual([...keys].sort(),Object.keys(bank).sort())
    for(const [index,id] of keys.entries()){
      await page.evaluate(practiceLesson,{id,index,entry:bank[id]})
      if(index%32===31)console.log('  已验证 '+(index+1)+' / '+keys.length)
    }
    console.log('✓ 127 课逐题点选三种诊断反馈、订正原题、完成英文自评、提交新题并保存，1366 像素无横向溢出')
    await page.goto('/#plan')
    await page.reload()
    await page.waitForSelector('.trackerLine')
    const result=await page.request.get('/api/session')
    assert.equal(result.status(),200)
    const state=await result.json()
    assert.deepEqual(state.completed.sort(),[...keys].sort())
    assert.deepEqual(state.missed,[])
    const rows=await page.locator('.trackerLine').evaluateAll(lines=>Object.fromEntries(lines.map(row=>[row.dataset.lesson,{
      labels:[...row.querySelectorAll('.ms')].map(a=>a.textContent.trim()),
      gap:row.querySelector('.studyGap')?.textContent||''
    }])))
    assert.equal(Object.keys(rows).length,127)
    for(const [index,id] of keys.entries()){
      const r=state.study[id],mask=index%8,first=1+index%3
      assert.deepEqual([r.corrected,r.rubric,r.firstTry,r.transfer],[1,mask,first,1],id)
      const count=mask.toString(2).split('1').length-1
      assert.deepEqual(rows[id].labels,['Corrected','Self-review '+count+'/3',first===1?'First try correct':'Correct on retry'],id)
      for(let i=0;i<3;i++)if(!(mask&(1<<i)))assert.ok(rows[id].gap.includes(bank[id][1][i+1][0]),id+' gap')
      if(mask===7)assert.equal(rows[id].gap,'')
    }
    for(const [filter,count] of [['due',keys.filter((_,i)=>i%8!==7).length],['first',keys.filter((_,i)=>i%3===0).length],['assessed',127],['missed',0]]){
      await page.click('[data-filter="'+filter+'"]')
      assert.equal(await page.locator('.trackerLine').count(),count,filter)
    }
    assert.deepEqual(errors,[])
    console.log('✓ 刷新后核对全部 127 条记录、三项进度标识、遗漏要点、首答与重试记录和个人地图筛选')
  }finally{
    try{if(browser)await browser.close()}finally{
      if(server)await new Promise(resolve=>{server.close(resolve);server.closeAllConnections()})
      fs.rmSync(dir,{recursive:true,force:true})
    }
  }
}
run().catch(err=>{console.error(err);process.exitCode=1})
