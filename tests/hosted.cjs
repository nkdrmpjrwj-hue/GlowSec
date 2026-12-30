'use strict'
// A negative capability probe must leave only the text tools on screen.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {randomBytes}=require('node:crypto')
const {start}=require('../backend/server.cjs')
async function run(){
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'glowsec-text-'))
 const server=await start({port:0,dbPath:path.join(tmp,'db.sqlite')})
 let browser
 try{
  browser=await chromium.launch({channel:'chrome',headless:true})
  const p=await browser.newPage({baseURL:'http://127.0.0.1:'+server.address().port,viewport:{width:390,height:850},reducedMotion:'reduce'})
  p.setDefaultTimeout(12000)
  const issues=[]
  p.on('pageerror',e=>issues.push(e.message))
  p.on('request',r=>{if(new URL(r.url()).pathname==='/api/recognize')issues.push('unexpected image request')})
  let fail=false
  await p.route('**/api/ocr-status',route=>fail?route.abort():route.fulfill({json:{available:false}}))
  await p.goto('/photo.html?zh')
  await p.locator('.switchAuth a').click()
  await p.waitForSelector('form#register #confirm')
  const pass=randomBytes(16).toString('hex')
  await p.fill('#name','TextStudy')
  await p.fill('#pass',pass)
  await p.fill('#confirm',pass)
  await p.click('form#register [type=submit]')
  await p.waitForSelector('#capture button')
  assert.equal(await p.locator('[type=file]').count(),0)
  await p.locator('#capture button').first().click()
  await p.waitForSelector('#vessels')
  assert.deepEqual(await p.locator('[data-group]').evaluateAll(nodes=>nodes.map(n=>n.dataset.flow)),['weak','equal','strong'])
  fail=true
  await p.goto('/photo.html')
  await p.waitForSelector('#capture button')
  assert.equal(await p.locator('[type=file]').count(),0)
  await p.locator('#capture button').last().click()
  await p.waitForSelector('#modelFrame')
  assert.deepEqual(issues,[])
  console.log('✓ Disabled or unavailable local OCR shows text examples, both interactive models work without a photo request')
 }finally{
  await browser?.close()
  await new Promise(resolve=>{server.close(resolve);server.closeAllConnections()})
  fs.rmSync(tmp,{recursive:true,force:true})
 }
}
run().catch(err=>{console.error(err);process.exitCode=1})
