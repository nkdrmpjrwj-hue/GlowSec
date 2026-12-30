'use strict'
// No credentials, host or database can be supplied on the command line.
const {start} = require('../backend/server.cjs')
const {DatabaseSync} = require('node:sqlite')
const {randomBytes} = require('node:crypto')
const assert = require('node:assert/strict')
const os = require('node:os')
const fs = require('node:fs')
const path = require('node:path')
const dir = fs.mkdtempSync(path.join(os.tmpdir(),'glowsec-api-'))
const dbPath = path.join(dir,'test.sqlite')
const secret = () => randomBytes(20).toString('base64url')
const first = {username:'Test_Moss', password:secret()}
const second = {username:'Test.Oak', password:first.password}
let server, url
async function listen() {
  server=await start({address:'127.0.0.1',port:0,dbPath})
  url='http://127.0.0.1:'+server.address().port
}
async function close() {
  if (server?.listening) await new Promise(resolve=>{server.close(resolve);server.closeAllConnections()})
}
function session(headers) {
  const raw=headers.get('set-cookie')
  assert.match(raw,/HttpOnly/)
  assert.match(raw,/SameSite=Lax/)
  return raw.split(';')[0]
}
async function post(op,body,status=200,user={},origin=url) {
  const headers = {'Content-Type':'application/json',Origin:origin}
  if (user.cookie) headers.cookie=user.cookie
  if (user.stamp) headers['X-Session-Id']=user.stamp
  const result = await fetch(url+'/api/'+op,{method:'POST',headers,body:JSON.stringify(body)})
  const data = await result.json()
  if (status!==null) assert.equal(result.status,status,op+' returned '+result.status+' instead of '+status)
  if (result.status!==200) assert.equal(typeof data.error,'string')
  const cookie = result.headers.get('set-cookie') ? session(result.headers) : user.cookie
  return {data,cookie,stamp:data.sessionId,status:result.status}
}
async function state(user={}) {
  const r = await fetch(url+'/api/session',{headers:user.cookie?{cookie:user.cookie}:{}})
  assert.equal(r.status,200)
  assert.equal(r.headers.get('cache-control'),'no-store')
  return r.json()
}
async function run() {
  await listen()
  assert.deepEqual(await state(),{user:null})
  const home = await (await fetch(url+'/')).text()
  assert.ok(home.includes('assets/public.js') && !home.includes('assets/course.js'))
  for (const file of ['course','charts','modules','skills','practice-a','practice-b','practice-c','study']) {
    assert.equal((await fetch(url+'/assets/'+file+'.js')).status,401)
  }
  for (const [name,target] of [
    ['osmosis-3d.html','3d'],['osmosis-3d.html?en','3d-en'],
    ['osmosis-3d.html?en&view=diagram&scene=strong','3d-en&scene=strong&view=diagram'],
    ['osmosis-3d.html?scene=weak&view=compare','3d&scene=weak&view=compare'],
    ['osmosis-3d.html?scene=unrecognised&view=other','3d'],['specimens.html?code=2b','specimens&code=2b']
  ]) {
    const r=await fetch(url+'/'+name,{redirect:'manual'})
    assert.equal(r.status,302)
    assert.equal(r.headers.get('location'),'/?next='+target+'#login')
  }
  for(const file of ['review.pdf','database/schema.sql','backend/store.cjs','tests/fixtures/tubes.png']){
    assert.equal((await fetch(url+'/'+file)).status,404,file)
  }
  console.log('✓ 未登录首页、课程与独立实验权限、回跳地址、非公开文件不对外提供')
  await post('register',first,403,{},'https://example.org')
  await post('register',{...first,username:'a'},400)
  await post('register',{...first,password:'123'},400)
  await post('register',{...first,password:'a'.repeat(129)},400)
  await post('register',{...first,password:' '.repeat(15)},400)
  await post('progress',{id:'2b',answer:1},401)
  console.log('✓ 表单来源、用户名、密码长度、空白与未登录提交校验')
  const registrations=await Promise.all([first,{...first,username:first.username.toUpperCase()}].map(v=>post('register',v,null)))
  assert.deepEqual(registrations.map(r=>r.status).sort(),[200,409])
  const a=registrations.find(r=>r.status===200)
  const b=await post('register',second)
  assert.notEqual(a.stamp,b.stamp)
  assert.ok(!JSON.stringify(a.data).includes(a.cookie.split('=')[1]))
  const page=await fetch(url+'/assets/course.js',{headers:{cookie:a.cookie}})
  assert.equal(page.status,200);assert.ok((await page.text()).includes('Inside a typical cell'))
  await post('progress',{id:'2b',answer:2},409,{cookie:b.cookie,stamp:a.stamp})
  await post('progress',{id:'0',answer:1},400,a)
  await post('progress',{id:'2b',answer:4},400,a)
  await post('progress',{id:'2b',answer:2},200,a)
  await post('progress',{id:'14c',answer:1},200,a)
  await post('progress',{id:'3f'},200,a)
  const saved=await state(a)
  assert.deepEqual([saved.last,saved.completed,saved.missed],['3f',['14c'],['2b']])
  assert.deepEqual(await state(b),b.data)
  console.log('✓ 同名并发注册只建一个账号、用户名大小写、访问记录、错题、账号隔离与旧标签保护')
  await close()
  assert.equal(fs.statSync(dbPath).mode & 0o777,0o600)
  const file = fs.readFileSync(dbPath)
  assert.ok(!file.includes(first.password))
  assert.ok(!file.includes(a.cookie.split('=')[1]))
  const db = new DatabaseSync(dbPath)
  const rows=db.prepare('SELECT salt,verifier FROM students').all()
  assert.equal(rows.length,2)
  assert.notDeepEqual(rows[0].salt,rows[1].salt)
  assert.notDeepEqual(rows[0].verifier,rows[1].verifier)
  db.close()
  await listen()
  assert.deepEqual(await state(a),saved)
  await post('progress',{id:'2b',answer:1},200,a)
  assert.deepEqual((await state(a)).missed,[])
  assert.deepEqual((await state(a)).completed.sort(),['14c','2b'])
  console.log('✓ 数据库文件权限、独立盐、无明文密码及原始会话令牌、服务重启持久化和订正')
  const a2=await post('login',first)
  const newPassword = '小麦 ' + secret()
  await post('password',{password:secret(),newPassword},400,a)
  const changed=await post('password',{password:first.password,newPassword},200,a)
  for (const old of [a,a2]) assert.deepEqual(await state(old),{user:null})
  await post('login',first,401)
  const another=await post('login',{username:first.username,password:newPassword})
  assert.deepEqual(another.data.completed.sort(),['14c','2b'])
  await post('logout',{},200,another)
  assert.deepEqual(await state(another),{user:null})
  await post('delete-account',{password:first.password},400,changed)
  await post('delete-account',{password:newPassword},200,changed)
  assert.deepEqual(await state(changed),{user:null})
  assert.deepEqual(await state(b),b.data)
  const recycled=await post('register',first)
  assert.deepEqual([recycled.data.completed,recycled.data.missed,recycled.data.last],[[],[],null])
  await close()
  const after = new DatabaseSync(dbPath)
  assert.equal(after.prepare('SELECT count(*) AS n FROM results').get().n,0)
  after.exec('UPDATE sessions SET touched=1')
  after.close()
  await listen()
  assert.deepEqual(await state(b),{user:null})
  await post('progress',{id:'2b'},401,b)
  console.log('✓ 多设备登录、改密撤销旧会话、中文密码、登出、本人确认删除、同名重注册无旧记录、会话过期')
  const pupils=Array.from({length:20},(_,i)=>({username:'Pilot-'+i,password:secret()}))
  const t=performance.now()
  const group=await Promise.all(pupils.map(u=>post('register',u)))
  assert.equal(new Set(group.map(r=>r.stamp)).size,20)
  await Promise.all(group.map((u,i)=>post('progress',{id:'2b',answer:i%2+1},200,u)))
  const results=await Promise.all(group.map(state))
  results.forEach((r,i)=>{
    assert.equal(r.user.username,pupils[i].username)
    assert.deepEqual([r.completed,r.missed],i%2?[[],['2b']]:[['2b'],[]])
  })
  console.log('✓ 20 个隔离测试账号在本机同时注册、提交和读取不同结果，耗时 '+((performance.now()-t)/1000).toFixed(2)+' 秒')
}
run().catch(error=>{console.error(error);process.exitCode=1}).finally(async()=>{
  await close()
  fs.rmSync(dir,{recursive:true,force:true})
})
