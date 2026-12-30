'use strict'
// Real OCR on an original, public practice drawing. All requests use a fresh
// loopback-only service and a disposable database. No user photos or accounts.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const os=require('node:os')
const path=require('node:path')
const {randomBytes}=require('node:crypto')
const {start}=require('../backend/server.cjs')

const {chromium} = require('playwright')
const sample=path.join(__dirname,'../frontend/public/assets/photo-example.png')
const strip='A potato strip weighed 8.0 g before soaking and 7.6 g after blotting. Explain the change in mass by osmosis.'
const marker='PhotoTest-'+randomBytes(8).toString('hex')
const saved={cell:'plant',scene:'strong',mask:5}
const post=(ctx,url,stamp,data,type='application/json')=>ctx.request.post(url,{
  headers:{Origin:new URL(url).origin,'Content-Type':type,'X-Session-Id':stamp},data
})
const state=async ctx=>(await ctx.request.get('/api/session')).json()
const l=(p,sel)=>p.locator(sel)
const wait=(p,sel)=>l(p,sel).waitFor({state:'visible'})
const click=(p,sel)=>l(p,sel).click()
async function shot(p,label){
  if(!process.argv.includes('--screenshots'))return
  const folder=path.join(__dirname,'screenshots')
  fs.mkdirSync(folder,{recursive:true})
  await p.evaluate(()=>document.fonts.ready)
  await p.waitForTimeout(300)
  await p.screenshot({path:path.join(folder,label+'.png'),fullPage:true,animations:'disabled'})
}

async function checkTeaching(p){
  const result=await p.evaluate(strip=>{
    const {analyze,questions}=window.photoTutor
    const samples=[strip,'A potato strip was 5.0 g then 5.4 g after soaking.',
      'An animal cell is placed in distilled water.','A plant cell is in an isotonic solution.',
      'Explain the function of a ribosome.',
      'A 5 g potato strip was added to a solution containing 0.5 g of sucrose. Explain what happened by osmosis.',
      'A potato strip weighed 8 g before soaking and lost 0.4 g after soaking.',
      '马铃薯条浸泡前的质量是8克，浸泡后质量减少0.4克。计算质量减小的百分比。',
      '马铃薯条质量由8克减少到7.6克。',
      'A plant cell is placed in a solution. Will the cell swell?',
      'The cell sap is a concentrated solution of salts. The plant cell is placed in water.',
      'An animal cell is placed in a solution. A shrinks B looks the same C unknown D none',
      'A potato strip had a mass of 7.6 g after soaking and 8.0 g before soaking.']
    const cases=samples.map(text=>{
      const {cell,scene,mass}=analyze(text)
      return [cell,scene,mass?.percent??null]
    })
    const mismatch=analyze('A plant cell is placed in a concentrated sucrose solution.',{pairedContours:'expanded'})
    const items=['strong','weak','equal'].flatMap(scene=>questions({scene,cell:'plant'},true))
    return {cases,mismatch:mismatch.conflict&&mismatch.scene==='unknown',items}
  },strip)
  assert.deepEqual(result.cases,[['tissue','strong',-5],['tissue','weak',8],['animal','weak',null],
    ['plant','equal',null],['unknown','unknown',null],
    ['tissue','unknown',null],['tissue','strong',-5],['tissue','strong',-5],['tissue','strong',-5],
    ['plant','unknown',null],['plant','unknown',null],['animal','unknown',null],['tissue','strong',-5]])
  assert.equal(result.mismatch,true)
  assert.equal(new Set(result.items.map(q=>q.id)).size,9)
  assert.equal(new Set(result.items.map(q=>q.prompt)).size,9)
  for(const q of result.items){
    assert.equal(new Set(q.options).size,3)
    assert.ok(q.options[q.answer]&&q.why&&q.hint)
  }
  console.log('✓ 增减重、等渗、低浓度、差值与末重、溶质与组织质量、倒序读数、预测与选项、题图冲突及无关题，九题编号、题干和选项完整')
}

async function width(p,...sizes){
  for(const width of sizes){
    await p.setViewportSize({width,height:850})
    const overflow=await p.evaluate(async()=>{
      await document.fonts.ready
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
      return document.documentElement.scrollWidth-document.documentElement.clientWidth
    })
    assert.ok(overflow<=1,'horizontal overflow at '+width+'px: '+overflow+'px')
  }
}

async function unauthenticated(ctx,base){
  for(const [entry,next] of [['/photo.html','photo'],['/photo.html?zh','photo-zh']]){
    const res=await ctx.request.get(entry,{maxRedirects:0})
    assert.equal(res.status(),302)
    assert.equal(res.headers().location,'/?next='+next+'#login')
  }
  assert.equal((await ctx.request.get('/assets/photo-example.png')).status(),401)
  // These should never reach the OCR engine or write a result.
  assert.equal((await post(ctx,base+'/api/recognize','',Buffer.from('no image'),'image/jpeg')).status(),401)
  assert.equal((await post(ctx,base+'/api/photo-check','',saved)).status(),401)
}

async function register(p,name,entry){
  await p.goto(entry)
  await wait(p,'form#login')
  await click(p,'.switchAuth a')
  await wait(p,'form#register #confirm')
  const password=randomBytes(18).toString('hex')
  await p.fill('#name',name)
  await p.fill('#pass',password)
  await p.fill('#confirm',password)
  await click(p,'form#register [type=submit]')
  await wait(p,'#capture-sample')
  const url=new URL(p.url())
  assert.equal(url.pathname+url.search,entry)
}

async function exercise(p,base){
  await register(p,'PhotoReader','/photo.html?zh')
  const ctx=p.context(),{sessionId}=await state(ctx)
  const send=(op,data,type)=>post(ctx,base+'/api/'+op,sessionId,data,type)
  assert.equal((await send('progress',{id:'2b',rubric:3})).status(),200)
  const prior=await state(ctx)
  assert.equal(prior.study['2b'].rubric,3)
  assert.equal((await send('photo-check',{...saved,mask:8})).status(),400)
  assert.equal((await send('photo-check',{...saved,scene:'unknown'})).status(),400)
  assert.equal((await send('photo-check',{...saved,text:marker})).status(),400)
  assert.equal((await post(ctx,base+'/api/photo-check','stale-session',saved)).status(),409)
  assert.equal((await send('recognize',{name:'not a photo'})).status(),415)
  assert.ok([400,415,422].includes((await send('recognize',Buffer.from('no image'),'image/jpeg')).status()))
  console.log('✓ 登录保护、注册后返回指定语言、过期标签页及无效题图与自测记录拦截')
  await checkTeaching(p)

  const requests=[]
  p.on('request',req=>{if(req.method()==='POST')requests.push(req)})
  const submitted=()=>requests.filter(r=>new URL(r.url()).pathname==='/api/recognize')
  assert.equal(await p.getAttribute('#capture-camera','capture'),'environment')
  await width(p,1366,320,390)
  await shot(p,'01-手机拍题')
  const blank=await p.evaluate(()=>{
    const canvas=document.createElement('canvas')
    canvas.width=720;canvas.height=500
    const ctx=canvas.getContext('2d')
    ctx.fillStyle='white';ctx.fillRect(0,0,720,500)
    return canvas.toDataURL('image/png').split(',')[1]
  })
  await p.setInputFiles('#capture-file',{name:'blank.png',mimeType:'image/png',buffer:Buffer.from(blank,'base64')})
  await p.waitForSelector('#capture-preview:visible,#capture-status[data-state=error]:visible')
  if(await p.isVisible('#capture-read'))await click(p,'#capture-read')
  await wait(p,'#capture-status[data-state=error]')
  assert.equal(submitted().length,0)
  if(await p.isVisible('#capture-clear'))await click(p,'#capture-clear')
  await p.setInputFiles('#capture-file',sample)
  await wait(p,'#capture-read')
  const shape=()=>l(p,'#capture-canvas').evaluate(el=>Math.sign(el.width-el.height))
  const orientation=await shape()
  await click(p,'#capture-rotate')
  await p.waitForFunction(sign=>{
    const el=document.querySelector('#capture-canvas')
    return Math.sign(el.width-el.height)===-sign
  },orientation)
  await click(p,'#capture-clear')
  await click(p,'#capture-sample')
  await wait(p,'#capture-read')
  const crop=async()=> (await l(p,'#capture-crop').boundingBox()).width
  const before=await crop()
  await l(p,'[data-corner=nw]').press('ArrowRight')
  assert.ok(await crop()<before)
  await click(p,'#capture-reset')
  assert.ok(Math.abs(await crop()-before)<1)
  await width(p,320,1366,390)
  assert.equal(submitted().length,0,'loading and editing must not upload a photo')
  await shot(p,'02-裁剪选区')
  const [res]=await Promise.all([
    p.waitForResponse(r=>new URL(r.url()).pathname==='/api/recognize',{timeout:40000}),
    click(p,'#capture-read')
  ])
  assert.equal(res.status(),200)
  const read=await res.json()
  assert.match(read.text,/sucrose/i)
  assert.match(read.text,/water potential/i)
  assert.ok(read.lines.length>1)
  assert.deepEqual(read.boxes.map(b=>b.text),read.lines)
  assert.equal(submitted().length,1)
  const req=submitted()[0],jpg=req.postDataBuffer()
  assert.equal(req.headers()['content-type'],'image/jpeg')
  assert.equal(req.headers()['x-session-id'],sessionId)
  assert.equal(jpg.readUInt16BE(0),0xffd8)
  assert.ok(jpg.length<=2.5*1024*1024)
  await wait(p,'#explanation')
  assert.equal(await p.isVisible('#stem'),false)
  assert.equal(await p.isVisible('#confirmScene'),false)
  assert.equal(await l(p,'#cellChoice,#sceneChoice').count(),0)
  assert.match(await p.textContent('#quote'),/plant cell/i)
  assert.match(await p.innerText('#contextText'),/植物细胞.*较浓/)
  await width(p,1366,320,390)
  console.log('✓ 选图、空白拦截、旋转、键盘裁剪与复位，主动提交一次 JPEG，识别英文原题后直接生成植物细胞浓溶液模型，无需填表')

  const quizOptions='#photoQuiz [data-option]:visible'
  assert.equal(await l(p,quizOptions).count(),0)
  assert.match(await p.innerText('#explanation'),/水势|water potential/i)
  const model=p.frameLocator('#modelFrame')
  await l(model,'[data-mode=strong].selected[aria-pressed=true]').waitFor({state:'attached'})
  await wait(model,'#timeline')
  await wait(model,'#concentration')
  const source=new URL(await p.getAttribute('#modelFrame','src'),base)
  assert.equal(source.origin,base)
  assert.equal(source.searchParams.get('cell'),'plant')
  assert.equal(source.searchParams.get('scene'),'strong')
  const adjust=(id,value)=>l(model,id).evaluate((el,v)=>{
    el.value=v
    el.dispatchEvent(new Event('input',{bubbles:true}))
  },value)
  await adjust('#timeline',12)
  assert.ok(parseFloat(await l(model,'#pct').innerText())<100)
  await shot(p,'04-手机模型讲解')
  await width(p,1366)
  await shot(p,'05-电脑模型讲解')
  await adjust('#concentration',.75)
  assert.ok(parseFloat(await l(model,'#pct').innerText())>100)
  await wait(model,'#explain')
  assert.match(await l(model,'#state').innerText(),/膨压|膨胀/)
  await click(p,'#restore')
  await l(model,'[data-mode=strong].selected').waitFor({state:'attached'})
  assert.equal(await l(model,'#concentration').inputValue(),'1.85')
  await click(p,'#repeat')
  await wait(p,'#walkthrough')
  assert.match(await p.innerText('#walkthrough'),/细胞壁/)
  await width(p,1366,320,390)
  assert.equal(await l(p,quizOptions).count(),0)
  assert.ok(!(await state(ctx)).photoCheck)
  await click(p,'#understood')
  const questions=new Set()
  // Strong-solution questions have answer indices 1, 2, 0. Deliberately miss the second.
  for(const option of [1,0,0]){
    await wait(p,'#photoQuiz [data-option="0"]')
    assert.equal(await l(p,quizOptions).count(),3)
    questions.add(await p.innerText('#photoQuiz'))
    await click(p,'#photoQuiz [data-option="'+option+'"]')
    await wait(p,'#nextPhotoQuestion')
    if(questions.size===1){
      await click(p,'#reviewModel')
      await wait(p,'#explanation')
      await click(p,'#understood')
      await wait(p,'#nextPhotoQuestion')
    }
    await width(p,320,390)
    if(questions.size===2)await shot(p,'06-自测与反馈')
    await click(p,'#nextPhotoQuestion')
  }
  assert.equal(questions.size,3)
  await wait(p,'#photoSummary')
  await p.waitForSelector('#photoSaved[data-state=saved]',{state:'attached'})
  const after=await state(ctx)
  assert.deepEqual(after.photoCheck,saved)
  assert.equal(after.study['2b'].rubric,3)
  const writes=requests.filter(req=>new URL(req.url()).pathname==='/api/photo-check')
  assert.equal(writes.length,1)
  assert.deepEqual(writes[0].postDataJSON(),saved)
  await width(p,320,1366,390)
  await shot(p,'07-学习结果')
  const plan=await ctx.newPage()
  await plan.goto('/#plan')
  await wait(plan,'.photoLink')
  assert.match(await l(plan,'.photoLink').innerText(),/Latest 2\/3/)
  await plan.close()
  console.log('✓ 同源 3D 实验随浓度变化，确认理解后出现三题，首答 2/3 的记录与原有英文自评分开保存')

  await click(p,'#photoReset')
  await wait(p,'#manualEntry')
  await click(p,'#manualEntry')
  await wait(p,'#stem')
  assert.ok(await l(p,'#confirmScene').isDisabled())
  await p.fill('#stem','Explain the function of a ribosome.')
  await click(p,'#confirmScene')
  await wait(p,'#match')
  assert.match(await p.innerText('#match'),/渗透/)
  assert.ok(await p.isVisible('#stem'))
  assert.equal(await l(p,'#modelFrame, #vessels').count(),0)
  assert.equal(await p.isVisible('#explanation'),false)
  await p.fill('#stem',strip+' '+marker)
  await click(p,'#confirmScene')
  await wait(p,'#explanation')
  assert.match(await p.innerText('#contextText'),/植物组织.*较浓/)
  assert.match(await p.innerText('#explanation'),/0\.4|5\s*%/)
  await p.reload()
  await wait(p,'#capture-sample')
  assert.ok(!(await l(p,'body').innerText()).includes(marker))
  if(await l(p,'#stem').count())assert.equal(await p.inputValue('#stem'),'')
  assert.deepEqual((await state(ctx)).photoCheck,saved)
  assert.equal(submitted().length,1)
  const storage=await p.evaluate(()=>JSON.stringify([localStorage,sessionStorage]))
  for(const r of requests)if(!submitted().includes(r)){
    const body=r.postData()||''
    assert.ok(!body.includes(marker)&&!body.includes('sucrose')&&!body.includes('potato strip'))
  }
  assert.ok(!storage.includes(marker)&&!storage.includes('sucrose')&&!storage.includes('data:image/'))
  console.log('✓ 无关题不给出模型，主动输入称量题后能匹配组织失重，刷新后保留验证成绩，不保留草稿或题图')
  return jpg
}

async function run(){
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'glowsec-photo-'))
  const dbPath=path.join(tmp,'test.sqlite')
  let browser,server
  try {
    server=await start({address:'127.0.0.1',port:0,dbPath})
    const baseURL='http://127.0.0.1:'+server.address().port
    browser=await chromium.launch({channel:'chrome',headless:true})
    const errors=[]
    async function context(settings){
      const ctx=await browser.newContext({baseURL,reducedMotion:'reduce',serviceWorkers:'block',...settings})
      ctx.setDefaultTimeout(11000)
      ctx.on('page',page=>page.on('pageerror',e=>errors.push(e.message)))
      await ctx.route(/^https?:/,route=>{
        if(new URL(route.request().url()).origin===baseURL)return route.continue()
        errors.push('foreign request')
        return route.abort()
      })
      return ctx
    }
    const ctx=await context({viewport:{width:1366,height:850},hasTouch:true})
    await unauthenticated(ctx,baseURL)
    const jpg=await exercise(await ctx.newPage(),baseURL)
    const mobile=await context({isMobile:true,hasTouch:true,viewport:{width:390,height:840}})
    const p=await mobile.newPage()
    await register(p,'SecondReader','/photo.html')
    assert.ok(!(await state(mobile)).photoCheck)
    await l(p,'#capture-sample').tap()
    await wait(p,'#capture-read')
    await width(p,390,320)
    await l(p,'#capture-read').tap()
    await wait(p,'#explanation')
    assert.equal(await p.isVisible('#stem'),false)
    assert.match(await p.innerText('#contextText'),/Plant cell.*concentrated/)
    await l(p,'#edit').tap()
    await wait(p,'#stem')
    assert.match(await p.inputValue('#stem'),/plant cell/i)
    const corrected='An animal cell is placed in an isotonic solution.'
    await p.fill('#stem',corrected)
    // A deliberate correction supersedes the original shape clues without a menu.
    await l(p,'#confirmScene').tap()
    await wait(p,'#explanation')
    assert.equal(await p.textContent('#quote'),corrected)
    assert.match(await p.innerText('#contextText'),/Animal cell.*Equal water potential/)
    const frame=p.frameLocator('#modelFrame')
    await wait(frame,'#state')
    assert.match(await l(frame,'#state').innerText(),/Stable volume/)
    assert.equal(await l(frame,'#pct').innerText(),'100%')
    assert.equal(await l(frame,'#metric').innerText(),'Relative cell volume')
    await width(p,320,390)
    await l(p,'#understood').tap()
    await wait(p,'#photoQuiz [data-option="0"]')
    assert.ok(!(await state(mobile)).photoCheck)
    console.log('✓ 触屏模拟选择示例并真实识别，主动更正原题后更新为等渗动物细胞，模型体积 100%，未交卷不写成绩')
    await l(p,'#photoReset').tap()
    const question=path.join(__dirname,'fixtures/potato.jpg')
    const [picker]=await Promise.all([p.waitForEvent('filechooser'),l(p,'#capture-take').tap()])
    assert.equal(await picker.element().getAttribute('capture'),'environment')
    await picker.setFiles(question)
    await l(p,'#capture-read').tap()
    await wait(p,'#explanation')
    assert.equal(await p.isVisible('#stem'),false)
    assert.equal(await p.isVisible('#confirmScene'),false)
    const translated=await p.textContent('#quote')
    assert.match(translated,/马铃薯/)
    assert.match(translated,/7\.6\s*克/)
    assert.match(await p.innerText('#contextText'),/Plant tissue.*concentrated/)
    assert.match(await p.innerText('#explanation'),/-5%/)
    await wait(p.frameLocator('#modelFrame'),'#state')
    await shot(p,'08-中文图题英文解析')
    console.log('✓ 用模拟文件选择器向拍照入口提供一张倾斜的中文原创图题，识别 8.0 克和 7.6 克，算得 −5%')
    assert.deepEqual(errors,[])
    await browser.close();browser=null
    await new Promise(done=>{server.close(done);server.closeAllConnections()})
    server=null
    const bytes=fs.readFileSync(dbPath)
    for(const fragment of [marker,'sucrose solution','potato strip',jpg.subarray(2000,2500),jpg.toString('base64').slice(2000,2500)])
      assert.ok(!bytes.includes(fragment),'unexpected text or image data in the temporary account database')
    console.log('✓ 第二账号隔离，双语页面和移动触摸模拟，320/390/1366 宽度、无浏览器外部请求，临时数据库未检出题干与样图特征')
  } finally {
    await browser?.close()
    if(server)await new Promise(done=>{server.close(done);server.closeAllConnections()})
    fs.rmSync(tmp,{recursive:true,force:true})
  }
}
run().catch(err=>{console.error(err);process.exitCode=1})
