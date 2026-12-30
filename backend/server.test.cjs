'use strict'
// These tests talk only to a throwaway server on the IPv4 loopback address.
const test = require('node:test')
const assert = require('node:assert/strict')
const http = require('node:http')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const {randomBytes} = require('node:crypto')
const {start,databasePath} = require('./server.cjs')

async function fixture(t, publicOrigin) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'glowsec-upstream-'))
  t.after(() => fs.rmSync(dir, {recursive:true,force:true}))
  const server = await start({port:0,dbPath:databasePath(dir),publicOrigin})
  t.after(() => new Promise(resolve => {
    server.close(resolve)
    server.closeAllConnections()
  }))
  const {address:host,port} = server.address()
  assert.equal(host,'127.0.0.1')
  return (route,headers={},json) => new Promise((resolve,reject) => {
    const req = http.request({host,port,path:route,method:json?'POST':'GET',
      headers:{'Content-Type':'application/json',...headers}}, res => {
      const parts=[]
      res.on('error',reject)
      res.on('data',chunk => parts.push(chunk))
      res.on('end',() => {
        const text=Buffer.concat(parts).toString()
        resolve({status:res.statusCode,cookies:res.headers['set-cookie'],text})
      })
    })
    req.on('error',reject)
    req.end(json ? JSON.stringify(json) : undefined)
  })
}

test('Only loopback addresses and exact HTTPS public origins are valid',async () => {
  await assert.rejects(start({address:'0.0.0.0'}),/loopback/)
  for(const publicOrigin of ['', 'http://www.example.com','https://www.example.com/app']) {
    await assert.rejects(start({publicOrigin}),/PUBLIC_ORIGIN/)
  }
  assert.throws(()=>databasePath('relative/path'),/absolute/)
})

test('Local mode protects OCR status and keeps private files off the web',async t=>{
  const request=await fixture(t)
  assert.equal((await request('/api/ocr-status')).status,401)
  for(const route of ['/database/schema.sql','/database/local/study.sqlite','/review.pdf']) {
    assert.equal((await request(route)).status,404)
  }
  assert.equal((await request('/',{Host:'www.example.com'})).status,403)
})

test('HTTPS upstream protects writes, cookies, OCR and client rate limits',async t=>{
  const origin='https://www.example.com'
  const request=await fixture(t,origin)
  const proxy={Host:'www.example.com','X-Forwarded-Proto':'https','X-Real-IP':'192.0.2.1'}
  assert.equal((await request('/')).status,403)
  assert.equal((await request('/',{...proxy,Host:'example.com'})).status,403)
  assert.equal((await request('/',{...proxy,'X-Forwarded-Proto':'http'})).status,403)
  assert.equal((await request('/',{...proxy,'X-Real-IP':'192.0.2.1, 192.0.2.2'})).status,403)
  assert.equal((await request('/',proxy)).status,200)
  const user={username:'ExampleUser',password:randomBytes(15).toString('hex')}
  assert.equal((await request('/api/register',{...proxy,origin:'http://www.example.com'},user)).status,403)
  const signed=await request('/api/register',{...proxy,origin},user)
  assert.equal(signed.status,200)
  const cookie=signed.cookies[0]
  assert.match(cookie,/^__Host-glowsec_session=/)
  for(const attribute of ['Secure','HttpOnly','SameSite=Lax','Path=/']) assert.ok(cookie.includes('; '+attribute))
  const headers={...proxy,origin,cookie:cookie.split(';')[0],'X-Session-Id':JSON.parse(signed.text).sessionId}
  const status=await request('/api/ocr-status',headers)
  assert.equal(status.status,200)
  assert.deepEqual(JSON.parse(status.text),{available:false})
  // No photo is submitted. Disabled recognition rejects before body parsing.
  assert.equal((await request('/api/recognize',headers,{})).status,403)
  assert.equal((await request('/api/progress',headers,{id:'2b'})).status,200)
  for(let i=0;i<59;i++) assert.equal((await request('/api/register',headers,{})).status,400)
  assert.equal((await request('/api/register',headers,{})).status,429)
  assert.equal((await request('/api/register',{...headers,'X-Real-IP':'192.0.2.2'},{})).status,400)
})
