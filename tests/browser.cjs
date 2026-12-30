'use strict'
// node tests/browser.cjs [--screenshots]
// 此脚本只在回环地址随机端口运行。每次启动均新建临时数据库和两个隔离的浏览器环境。
const { randomBytes } = require('node:crypto')
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const assert = require('node:assert/strict')
const { start } = require('../backend/server.cjs')

const {chromium} = require('playwright')
const screenshots = process.argv.includes('--screenshots')
const secret = () => randomBytes(18).toString('base64url')
const anna = { name:'Orchid.27', pass:secret() }
const ben = { name:'Biology_Student_2027-123', pass:secret() }

async function state(p) {
  const res = await p.request.get('/api/session')
  assert.equal(res.status(), 200)
  return res.json()
}
async function checkWidth(p) {
  await p.evaluate(() => document.fonts.ready)
  const [actual, available] = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth])
  assert.ok(actual <= available+1, '横向溢出 '+p.url()+' '+actual+' > '+available)
}
async function shot(p, name) {
  if (screenshots) {
    fs.mkdirSync(path.join(__dirname,'screenshots'),{recursive:true})
    await p.evaluate(() => document.fonts.ready)
    await p.screenshot({path:path.join(__dirname,'screenshots',name+'.png'),animations:'disabled',fullPage:name.startsWith('01-')})
  }
}
async function enter(p, user, register = false) {
  const form = p.locator(register?'form#register':'form#login')
  await form.locator('#name').fill(user.name)
  await form.locator('#pass').fill(user.pass)
  if (register) await form.locator('#confirm').fill(user.pass)
  await form.locator('button[type=submit]').click()
}
async function signOut(p) {
  await p.click('#accountButton')
  await p.click('#logoutButton')
  await p.waitForSelector('form#login, .hero')
  assert.equal((await state(p)).user, null)
}
async function answer(p, option) {
  await p.click('.answer[data-n="'+option+'"]')
  await p.waitForSelector('#saveStatus[data-state=saved]')
  assert.equal(await p.locator('.answer:disabled').count(), 3)
  assert.equal(await p.locator('.answer.bad').count(), option===1?0:1)
  if(option!==1) {
    // Let the learner answer the diagnostic before revealing the original answer.
    assert.equal(await p.locator('.answer.good').count(),0)
    assert.equal(await p.locator('#feedback .probe').count(),2)
    await p.click('#feedback [data-probe="1"]')
    await p.waitForSelector('#probeSaved[data-state=saved]')
  }
  assert.equal(await p.locator('.answer.good').count(), 1)
  assert.ok((await p.innerText('#feedback p')).trim().length>0)
}
async function range(p, selector, value) {
  await p.locator(selector).evaluate((el,x) => {
    el.value = x
    el.dispatchEvent(new Event('input', {bubbles:true}))
  }, value)
}

async function mapAndQuiz(p) {
  await p.waitForSelector('.mind')
  assert.equal(await p.locator('.blist a').count(), 14)
  await p.fill('.search input','渗透')
  assert.match(await p.innerText('.results'), /Osmosis/)
  await p.fill('.search input','Osmosis')
  assert.ok(await p.isVisible('.results a[href="#learn/2b"]'))
  await p.fill('.search input','14c')
  assert.equal(await p.locator('.results .topic').count(), 1)
  await p.fill('.search input','no_results_expected')
  assert.match(await p.innerText('.results'), /No matches/)
  await p.click('#mind')
  await p.click('.blist a[href="#chapter/2"]')
  await p.click('#panel a[href="#learn/2b"]')
  await p.click('#toggleCn')
  assert.ok(await p.isVisible('#cn'))
  await p.click('.pred .conditions button:first-child')
  for(const kind of ['animal','plant']) {
    await p.click('#'+kind)
    for (const [i,term] of ['Net water entry','No net movement','Net water loss'].entries()) {
      await p.locator('#chooseOsm button').nth(i).click()
      assert.ok((await p.innerText('#observation')).includes(term))
    }
  }
  await p.click('#practice summary')
  assert.ok(await p.isVisible('#practice details p'))
  await answer(p, 2)
  assert.deepEqual((await state(p)).missed, ['2b'])
  await p.click('#feedback button.btn')
  assert.ok(await p.isVisible('#plant.is'))
  await p.reload()
  await p.click('#accountButton')
  assert.match(await p.getAttribute('#resumeLesson', 'href'), /#learn\/2b$/)
  await p.click('#reviewMissed')
  assert.equal(await p.locator('#panel .topic').count(), 1)
  await p.keyboard.press('Escape')
}

async function specimens(p) {
  const [tab] = await Promise.all([p.waitForEvent('popup'),p.click('.examref')])
  try {
    assert.equal(await tab.inputValue('#code'),'2b')
    assert.equal(await tab.locator('#rows tr').count(),1)
    await tab.click('button[type=reset]')
    assert.equal(await tab.locator('#rows tr').count(),82)
    await tab.selectOption('#code','14c')
    assert.match(await tab.getAttribute('#lesson','href'), /index\.html#learn\/14c$/)
  } finally { await tab.close() }
}

async function lab3d(p) {
  const [tab] = await Promise.all([p.waitForEvent('popup'),p.click('.launch3')])
  try {
    await tab.waitForSelector('.tag')
    assert.equal(await tab.isVisible('#error'),false)
    assert.match(await tab.title(), /Osmosis/)
    for (const [time,word] of [[0.2,'Net water loss'],[7.9,'Dynamic equilibrium'],[8.04,'Net water entry']]) {
      await range(tab,'#timeline',time)
      assert.ok((await tab.innerText('#state')).includes(word))
    }
    for (const cell of ['animal','plant']) {
      await tab.click('[data-cell='+cell+']')
      for (const mode of ['strong','weak','equal','rescue']) {
        await tab.click('[data-mode='+mode+']')
        await range(tab,'#timeline',16)
        const percent = Number.parseInt(await tab.innerText('#pct'))
        assert.ok(mode==='equal'?percent===100:mode==='strong'?percent===54:cell==='plant'?percent===102:percent>120)
      }
    }
    await tab.click('#lang')
    await range(tab,'#timeline',5)
    const before = await tab.locator('#overlay path').first().getAttribute('d')
    await tab.mouse.move(396,368)
    await tab.mouse.down()
    await tab.mouse.move(570,456,{steps:8})
    await tab.mouse.up()
    await tab.waitForFunction(d=>document.querySelector('#overlay path').getAttribute('d')!==d,before)
    await tab.click('#homeview')
    await tab.click('[data-id="wall"]')
    assert.match(await tab.innerText('#body'),/支撑/)
    await tab.click('#close')
    for(const width of [1366,768,390]) {
      await tab.setViewportSize({width,height:844})
      await checkWidth(tab)
    }
  } finally { await tab.close() }
}

async function mobileAccount(p) {
  await p.goto('/')
  await checkWidth(p)
  await p.click('.actions .btn')
  await p.waitForSelector('form#register')
  await checkWidth(p)
  await enter(p, {...anna,name:anna.name.toLowerCase()},true)
  await p.waitForSelector('#authError:not(:empty)')
  assert.equal((await state(p)).user, null)
  await enter(p,ben,true)
  await p.waitForSelector('.mind')
  await checkWidth(p)
  const fresh = await state(p)
  assert.equal(fresh.user.username,ben.name)
  assert.deepEqual(fresh.completed,[])
  assert.deepEqual(fresh.missed,[])
  assert.equal(fresh.last,null)
  await p.click('.blist a[href="#chapter/1"]')
  await p.click('#panel a[href="#learn/1a"]')
  await p.click('.part1.hot')
  assert.match(await p.innerText('#partText'),/Nucleus/)
  await checkWidth(p)
  await answer(p,1)
  await p.click('#accountButton')
  await checkWidth(p)
  await p.click('#changePassword')
  await checkWidth(p)
  const next = {...ben,pass:secret()}
  await p.fill('#oldPass',ben.pass)
  await p.fill('#newPass',next.pass)
  await p.fill('#confirm',next.pass)
  await p.click('#passwordForm button[type=submit]')
  await p.waitForSelector('#passwordSuccess')
  await p.keyboard.press('Escape')
  await signOut(p)
  await p.goto('/#login')
  await checkWidth(p)
  await enter(p,ben)
  await p.waitForSelector('#authError:not(:empty)')
  assert.equal((await state(p)).user,null)
  await enter(p,next)
  await p.waitForSelector('.mind')
  assert.deepEqual((await state(p)).completed,['1a'])
  await p.click('#accountButton')
  await p.click('#resumeLesson')
  await p.waitForSelector('.cmodel')
  await p.click('#accountButton')
  await p.click('#deleteAccount')
  await p.fill('#oldPass',next.pass)
  await p.click('#deleteForm button[type=submit]')
  await p.waitForSelector('form#login, .hero, form#register')
  assert.equal((await state(p)).user,null)
  await p.goto('/#login')
  await enter(p,next)
  await p.waitForSelector('#authError:not(:empty)')
  assert.equal((await state(p)).user,null)
}

async function model(p, id) {
  if(id === '3f') {
    await range(p,'.gc-range',37)
    assert.equal(await p.innerText('.gc-read b'),'100%')
    await range(p,'.gc-range',70)
    assert.notEqual(await p.innerText('.gc-read b'),'100%')
  } else if(id==='5a') {
    await p.click('[aria-label="Next stage"]')
    assert.equal(await p.getAttribute('.gsheart','data-gsstep'),'1')
  } else if(id==='10i') {
    await range(p,'.gc-range',100)
    await p.click('.gc-choices button[data-k="2"]')
    assert.equal(await p.innerText('.gc-read b'),'90%')
  } else if(id==='14c') {
    assert.equal(await p.locator('[data-gspurple=false]').count(),1)
    await p.locator('.gsoptions button').first().click()
    assert.equal(await p.locator('[data-gspurple=false]').count(),0)
  }
}

async function allLessons(p) {
  await p.goto('/#map')
  await p.click('.skillLink')
  await p.locator('#evidence button').nth(1).click()
  assert.match(await p.innerText('#reason'), /Correct/)
  await p.click('.nav a[href="#lab"]')
  await p.waitForSelector('.threepromo')
  assert.equal(await p.locator('.labcard').count(),6)
  await p.click('.nav a[href="#map"]')
  await p.click('#list')
  const links = await p.locator('.chaptergrid .topic').evaluateAll(nodes=>nodes.map(node=>node.hash))
  assert.equal(new Set(links).size,127)
  let connections = 0, models = 0, references = 0
  for (const hash of links) {
    const id = hash.substring('#learn/'.length)
    await p.evaluate(h=>{location.hash=h},hash)
    await p.waitForFunction(id=>document.querySelector('.breadcrumb strong')?.textContent===id, id)
    const lesson = await p.evaluate(()=>{
      const get = s => document.querySelector(s)?.textContent.trim()
      const els = s => [...document.querySelectorAll(s)]
      return {
        complete:['.reading h1','.reading p','#cn','.tip','.checker h2'].every(s=>!!get(s)),
        choices:els('button.answer').map(el=>el.dataset.n).sort().join(''),
        model:!!get('.model'),reference:!!get('.examref'),
        links:els('.reading .links a').map(el=>el.hash),
        overflow:document.documentElement.scrollWidth>innerWidth+1
      }
    })
    assert.ok(lesson.complete,id+' 讲解或自测缺失')
    assert.equal(lesson.choices,'123',id+' 选项')
    assert.equal(lesson.overflow,false,id+' 页面溢出')
    for (const target of lesson.links) assert.ok(links.includes(target),id+' 关联 '+target)
    connections+=lesson.links.length
    references+=Number(lesson.reference)
    if(lesson.model) { ++models; await model(p,id) }
    await answer(p,1)
  }
  assert.equal(models,6)
  await p.goto('/#map')
  await p.reload()
  await p.click('#list')
  assert.equal(await p.locator('.chaptergrid .done').count(),127)
  const final = await state(p)
  assert.equal(new Set(final.completed).size,127)
  assert.equal(final.missed.length,0)
  console.log('✓ 127 个知识点路由、讲解和自测提交，'+connections+' 条内部关联，'+references+' 个样题入口，'+models+' 个交互模型，考试技能页')
}

async function run() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(),'glowsec-browser-'))
  let server,browser
  try {
    server = await start({address:'127.0.0.1',port:0,dbPath:path.join(tmp,'test.sqlite')})
    const baseURL='http://127.0.0.1:'+server.address().port
    browser=await chromium.launch({channel:'chrome',headless:true})
    console.log('Node '+process.version+' · Chrome '+browser.version()+' · Playwright')
    const errors=[]
    async function client(width, mobile=false) {
      const context=await browser.newContext({baseURL,viewport:{width,height:844},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'})
      context.setDefaultTimeout(10000)
      context.on('page',page=>{
        page.on('pageerror',err=>errors.push(err.message))
        page.on('console',msg=>{
          if(msg.type()==='error' && !msg.text().startsWith('Failed to load resource:')) errors.push(msg.text())
        })
      })
      context.on('request',r=>{
        if(r.url().startsWith('http')&&new URL(r.url()).origin!==baseURL) errors.push('外部资源 '+r.url())
      })
      context.on('response',r=>{
        const route=new URL(r.url()).pathname
        if(r.status()>=400 && !(route==='/api/register'&&r.status()===409 || route==='/api/login'&&r.status()===401)) {
          errors.push(route+' '+r.status())
        }
      })
      return context.newPage()
    }
    const p=await client(1366)
    await p.goto('/')
    await p.waitForSelector('.hero')
    await checkWidth(p)
    await p.click('.hot.part0')
    await p.waitForSelector('dialog[open]')
    await p.keyboard.press('Escape')
    await p.click('.actions .btn')
    await p.waitForSelector('form#register')
    await checkWidth(p)
    await shot(p,'01-自助注册')
    await enter(p,anna,true)
    await mapAndQuiz(p)
    console.log('✓ 桌面注册、14 章导图、中英文和编号搜索、双语切换、渗透预测、答错后刷新保留错题')
    await specimens(p)
    await lab3d(p)
    console.log('✓ 样题筛选与跳转链接、3D 时间轴和旋转、两类细胞共 8 组模式、中文标注、三档视口')
    const narrow=await client(390,true)
    await mobileAccount(narrow)
    assert.deepEqual((await state(p)).missed,['2b'])
    assert.deepEqual((await state(p)).completed,[])
    await narrow.context().close()
    console.log('✓ 390px 注册、重名反馈、24 字符用户名、独立进度、改密、登出、新旧密码验证、继续学习、删除账号')
    await p.bringToFront()
    await signOut(p)
    await p.goto('/#learn/2b')
    await p.waitForSelector('form#login')
    assert.equal(await p.locator('.reading').count(),0)
    await enter(p,{...anna,name:anna.name.toUpperCase()})
    await p.waitForSelector('#osmpic')
    await p.click('.nav a[href="#map"]')
    await p.click('#accountButton')
    await shot(p,'02-进度与错题')
    await p.click('#reviewMissed')
    await p.click('#panel a[href="#learn/2b"]')
    await answer(p,3)
    await p.click('#feedback .link')
    await answer(p,1)
    await p.reload()
    await p.waitForSelector('#osmpic')
    assert.deepEqual((await state(p)).missed,[])
    assert.deepEqual((await state(p)).completed,['2b'])
    console.log('✓ 账号切换后原用户重新登录、大小写兼容、知识点深链回跳、错题订正')
    // Check the entry point used by the shared 3D QR code, including a login in a new page.
    const direct=await client(768)
    await direct.goto('/osmosis-3d.html?en')
    await direct.waitForSelector('form#login')
    assert.match(direct.url(),/next=3d-en#login/)
    await enter(direct,anna)
    await direct.waitForSelector('#timeline')
    assert.match(direct.url(),/osmosis-3d\.html\?en$/)
    const other=await direct.context().newPage()
    await other.goto('/#map')
    await other.waitForSelector('.mind')
    await signOut(other)
    await direct.waitForSelector('form#login')
    await direct.goto('/specimens.html?code=14c')
    await direct.waitForSelector('form#login')
    await enter(direct,anna)
    await direct.waitForSelector('#rows tr')
    assert.equal(await direct.inputValue('#code'),'14c')
    await direct.context().close()
    console.log('✓ 扫码路径从英文 3D 登录后回到实验、跨窗口登出、样题筛选登录后保留')
    await p.bringToFront()
    await allLessons(p)
    assert.deepEqual(errors,[])
    console.log('✓ 页面脚本、资源和网络检查通过')
  } finally {
    if(browser) await browser.close()
    if(server) await new Promise(resolve=>{server.close(resolve);server.closeAllConnections()})
    fs.rmSync(tmp,{recursive:true,force:true})
  }
}
run().catch(err=>{console.error(err);process.exitCode=1})
