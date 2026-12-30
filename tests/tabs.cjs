'use strict'
// 在本机临时目录内使用独立的测试数据库和一个全新的浏览器环境，不访问局域网服务。
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const {randomBytes} = require('node:crypto')
const {start} = require('../backend/server.cjs')

const {chromium} = require('playwright')

async function createAccount(page, name) {
  const password = randomBytes(16).toString('hex')
  await page.goto('/#register')
  await page.fill('#name',name)
  await page.fill('#pass',password)
  await page.fill('#confirm',password)
  await page.click('#register button[type=submit]')
  await page.waitForSelector('.mind')
}
async function serverState(page) {
  const response = await page.request.get('/api/session')
  assert.equal(response.status(),200)
  return response.json()
}
async function run() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'glowsec-tabs-'))
  let server, browser
  try {
    server = await start({address:'127.0.0.1',port:0,dbPath:path.join(dir,'tabs.sqlite')})
    browser = await chromium.launch({channel:'chrome',headless:true})
    const context = await browser.newContext({baseURL:'http://127.0.0.1:'+server.address().port})
    context.setDefaultTimeout(9000)
    const errors = []
    context.on('page',tab=>tab.on('pageerror',e=>errors.push(e.message)))
    const first = await context.newPage()
    await createAccount(first,'GlowTab1')
    const second = await context.newPage()
    const visited = second.waitForResponse(r=>r.url().endsWith('/api/progress') && r.ok())
    await second.goto('/#learn/2b')
    await visited
    await second.click('.answer[data-n="2"]')
    await second.waitForSelector('#saveStatus[data-state=saved]')
    await first.locator('#mapProgress button').filter({hasText:'Review 1'}).waitFor()
    assert.deepEqual((await serverState(first)).missed,['2b'])
    console.log('✓ 同一浏览器两个标签页自动同步错题')
    await second.click('#feedback .link')
    await context.setOffline(true)
    await second.click('.answer[data-n="1"]')
    await second.waitForSelector('#saveStatus[data-state=failed]')
    await second.waitForSelector('#connection button')
    await context.setOffline(false)
    assert.deepEqual((await serverState(first)).missed,['2b'])
    await second.click('#connection button')
    await second.waitForSelector('#saveStatus[data-state=saved]')
    await first.locator('#mapProgress').filter({hasText:'1 / 127'}).waitFor()
    assert.deepEqual((await serverState(first)).completed,['2b'])
    assert.deepEqual((await serverState(first)).missed,[])
    console.log('✓ 模拟断网答题，提示未保存，复网后点击重试，已保存答案与两个窗口一致')
    await first.click('#accountButton')
    await first.click('#logoutButton')
    await first.waitForSelector('.hero')
    await second.waitForSelector('form#login')
    assert.equal(await second.locator('.reading,#accountButton').count(),0)
    assert.deepEqual(await serverState(first),{user:null})
    console.log('✓ 一个标签页退出，另一页自动退出并清除上一位学生的信息')
    await createAccount(first,'GlowTab2')
    await second.waitForSelector('.mind')
    assert.match(await second.innerText('#accountButton'),/GlowTab2/)
    assert.match(await second.innerText('#mapProgress'),/0 \/ 127/)
    const state = await serverState(second)
    assert.deepEqual([state.completed,state.missed,state.last],[[],[],null])
    assert.deepEqual(errors,[])
    console.log('✓ 切换至另一个账号，两个标签页均不保留原用户的进度、错题或上次课程')
  } finally {
    if(browser) await browser.close()
    if(server) await new Promise(resolve=>{server.close(resolve);server.closeAllConnections()})
    fs.rmSync(dir,{recursive:true,force:true})
  }
}
run().catch(err=>{console.error(err);process.exitCode=1})
