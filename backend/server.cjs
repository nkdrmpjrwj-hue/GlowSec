'use strict'
const fs = require('node:fs')
const path = require('node:path')
const http = require('node:http')
const {isIP} = require('node:net')
const {StudyStore, RequestError, check, LIFETIME} = require('./store.cjs')

const {recognize}=require('./recognize.cjs')
const loopback = '127.0.0.1'
const publicDir = path.join(__dirname,'..','frontend','public')
const publicAssets = ['app.js','account.js','style.css','study.css','cell.png','dm-sans-latin-wght-normal.woff2',
  'instrument-serif-latin-400-italic.woff2','dm-sans-OFL.txt','instrument-serif-OFL.txt','Lucide-LICENSE.txt']
const lessons = ['course.js','skills.js','charts.js','modules.js','practice-a.js','practice-b.js','practice-c.js','study.js']
const contentTypes = {'.html':'text/html; charset=utf-8',
  '.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png',
  '.woff2':'font/woff2','.txt':'text/plain; charset=utf-8'}
function buildBundle() {
  const files = new Map()
  const locked = new Set(['/photo.html','/assets/photo-example.png','/assets/photo.js','/assets/photo.css','/assets/capture.js','/assets/capture.css','/assets/photo-tutor.js','/osmosis-3d.html', '/specimens.html', ...lessons.map(f => '/assets/'+f)])
  for(const asset of ['photo-trio.png','read-groups.js','experiment.js','vessels.js'])locked.add('/assets/'+asset)
  for (const route of ['/index.html', ...publicAssets.map(f => '/assets/'+f), ...locked]) {
    files.set(route, fs.readFileSync(path.join(publicDir,route)))
  }
  const script = files.get('/assets/course.js').toString()
  const extract = key => JSON.parse(script.split('const '+key+' = ')[1].split('\nconst ')[0].trim().replace(/;$/, ''))
  const course = extract('course')
  const ids = new Set(Object.keys(course))
  const stub = Object.fromEntries(Object.entries(course).map(([id,{n,section}]) => [id,{n,section}]))
  files.set('/assets/public.js', Buffer.from('const course = '+JSON.stringify(stub)+';\nconst icons = '+JSON.stringify(extract('icons'))+';'))
  const guest = Buffer.from(files.get('/index.html').toString()
    .replace('assets/course.js','assets/public.js')
    .replace(/<script src="(?:\.\/)?assets\/([\w.-]+)"><\/script>/g,
      (tag, name) => lessons.includes(name) ? '' : tag))
  if (!guest.includes('public.js') || !guest.includes('account.js') || lessons.some(name=>guest.includes('assets/'+name))) {
    throw Error('Check signed-out asset references in index.html.')
  }
  return {files, locked, ids, guest}
}
function sessionCookie(token,site) {
  const secure = site.secure ? '; Secure' : ''
  return site.cookieName+'='+(token || '')+'; HttpOnly; Path=/; SameSite=Lax'+secure+'; Max-Age='+(token ? LIFETIME / 1000 : 0)
}
function getToken(req,cookieName) {
  const value = (req.headers.cookie || '').split(';').map(c => c.trim())
    .find(c => c.startsWith(cookieName+'='))?.slice(cookieName.length+1)
  return value && /^[\w-]{43}$/.test(value) ? value : null
}
function send(res, status, data, type, head=false) {
  res.writeHead(status, {'Content-Type':type, 'Content-Length':data.length})
  res.end(head ? undefined : data)
}
function json(res, status, body) {
  send(res, status, Buffer.from(JSON.stringify(body)), 'application/json; charset=utf-8', res.req.method==='HEAD')
}
async function readJson(req) {
  check(/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || ''), 415, 'Send a JSON request.')
  check(!(Number(req.headers['content-length']) > 4096), 413, 'This request is too long.')
  let size = 0
  const pieces = []
  for await (const chunk of req.iterator({destroyOnReturn:false})) {
    size += chunk.length
    if (size > 4096) {
      req.resume()
      throw new RequestError(413, 'This request is too long.')
    }
    pieces.push(chunk)
  }
  let data
  try { data = JSON.parse(Buffer.concat(pieces).toString('utf8')) } catch {}
  check(data && typeof data==='object' && !Array.isArray(data), 400, 'Check the form and try again.')
  return data
}
// In-memory rate limits for account operations and local recognition.
class Limits {
  windows = new Map()
  active = 0
  scans = 0
  clean() {
    const now = Date.now()
    for (const [key,item] of this.windows) if (item.end<=now) this.windows.delete(key)
  }
  attempt(key, max) {
    let item = this.windows.get(key)
    if (!item || item.end<=Date.now()) {
      item = {end:Date.now()+300000, count:0}
      this.windows.set(key,item)
    }
    check(++item.count<=max, 429, 'Too many attempts. Please try again in five minutes.')
  }
  async run(ip, operation, body, session, task) {
    this.attempt('ip/'+ip, 60)
    const name = (session?.username || (typeof body.username==='string' ? body.username : '')).trim().toLowerCase().slice(0,24)
    const failureKey = (operation==='login' ? 'login/' : 'manage/') + name
    if (operation !== 'register') this.attempt(failureKey, 10)
    check(this.active<48, 503, 'The class is busy signing in. Please try again shortly.')
    this.active++
    try {
      const result = await task()
      if (operation !== 'register') this.windows.delete(failureKey)
      return result
    } finally { this.active-- }
  }
}
async function api(req, res, pathname, site, store, limits, token, clientIP) {
  const op = pathname.slice(5)
  if(op==='ocr-status'){
    check(req.method==='GET',405,'Use GET.')
    check(store.identify(token),401,'Please log in.')
    return json(res,200,{available:site.ocrAvailable})
  }
  if (op==='session') {
    check(req.method==='GET',405,'Use GET.')
    return json(res,200,store.state(store.identify(token)))
  }
  check(['register','login','logout','password','delete-account','progress','recognize','photo-check'].includes(op),404,'Not found.')
  check(req.method==='POST',405,'Use POST.')
  check(req.headers.origin===site.origin,403,'Please use the form on this site.')
  const stamp = req.headers['x-session-id']
  if(op==='recognize'){
    const user=store.authenticate(token,stamp)
    check(site.ocrAvailable,403,'Image recognition is disabled. Enter the question instead.')
    const result=await recognize(req,limits,user)
    store.authenticate(token,stamp)
    return json(res,200,result)
  }
  const body = await readJson(req)
  const auth = op==='register' || op==='login'
  const session = auth ? null : store.authenticate(token,stamp)
  if(op==='photo-check')return json(res,200,store.photoCheck(session,body))
  if (op==='progress') return json(res,200,store.progress(session,body))
  if (op==='logout') {
    store.revoke(token)
    res.setHeader('Set-Cookie',sessionCookie(null,site))
    return json(res,200,{user:null})
  }
  const result = await limits.run(clientIP, op, body, session, () =>
    auth ? store[op](body,token) : store.credentials(body,token,stamp,op==='delete-account'))
  res.setHeader('Set-Cookie',sessionCookie(result.token,site))
  json(res,200,result.body)
}
// Public mode is intentionally a loopback-only upstream for one trusted HTTPS proxy.
// No incoming header selects the external domain or turns on OCR.
function externalSite(origin) {
  if (origin === undefined) return null
  let url
  try { url = new URL(origin) } catch { throw Error('Expected PUBLIC_ORIGIN=https://www.example.com') }
  if (url.protocol !== 'https:' || url.origin !== origin) {
    throw Error('PUBLIC_ORIGIN must be an exact HTTPS origin without a path or trailing slash.')
  }
  return {origin,host:url.host,secure:true,cookieName:'__Host-glowsec_session',ocrAvailable:false}
}
function databasePath(directory = path.join(__dirname,'..','database','local')) {
  if (!path.isAbsolute(directory)) throw Error('DATA_DIR must be an absolute path.')
  return path.join(directory,'study.sqlite')
}
async function start({address=loopback,port=0,dbPath=databasePath(),publicOrigin}={}) {
  if (address!==loopback) throw Error('GlowSec accepts loopback binding only.')
  if (!Number.isInteger(port) || port<0 || port>65535) throw Error('Invalid listening port.')
  if (!path.isAbsolute(dbPath)) throw Error('Expected an absolute database path.')
  const proxySite=externalSite(publicOrigin)
  const {files,ids,locked,guest} = buildBundle()
  const store = new StudyStore(dbPath, ids)
  const limits = new Limits()
  const sweep = setInterval(() => {limits.clean();store.cleanup()}, 300000)
  sweep.unref()
  let site
  async function handle(req,res) {
    res.setHeader('X-GlowSec-App','glowsec')
    res.setHeader('Cache-Control','no-store')
    res.setHeader('Referrer-Policy','same-origin')
    res.setHeader('X-Content-Type-Options','nosniff')
    const embedded=req.url.split('?')[0]==='/osmosis-3d.html' && new URLSearchParams(req.url.split('?')[1]).has('embed')
    res.setHeader('X-Frame-Options',embedded?'SAMEORIGIN':'DENY')
    res.setHeader('Cross-Origin-Resource-Policy','same-origin')
    res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=()')
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; object-src 'none'; frame-ancestors "+(embedded?"'self'":"'none'")+"; form-action 'self'; base-uri 'none'; connect-src 'self'")
    check(req.socket.remoteAddress===loopback && req.headers.host===site.host,403,'Use the configured GlowSec address.')
    let clientIP=req.socket.remoteAddress
    if (site.secure) {
      // The proxy must replace these headers, not append untrusted request values.
      clientIP=req.headers['x-real-ip']
      check(req.headers['x-forwarded-proto']==='https' && typeof clientIP==='string' && isIP(clientIP),403,'Invalid proxy request.')
    }
    const token = getToken(req,site.cookieName)
    let route = req.url.split('?')[0]
    if (route.startsWith('/api/')) return api(req,res,route,site,store,limits,token,clientIP)
    check(['GET','HEAD'].includes(req.method),405,'Use GET.')
    if (route==='/') route='/index.html'
    if (route==='/favicon.ico') { res.writeHead(204);return res.end() }
    let data = files.get(route)
    check(data,404,'Not found.')
    if ((route==='/index.html' || locked.has(route)) && !store.identify(token)) {
      if (route==='/index.html') data=guest
      else if (route.endsWith('.html')) {
        const search = new URLSearchParams(req.url.split('?')[1])
        const code = search.get('code')
        const target = route==='/photo.html' ? (search.has('zh')?'photo-zh':'photo') : route==='/specimens.html'
          ? 'specimens'+(ids.has(code) ? '&code='+code : '')
          : search.has('en') ? '3d-en' : '3d'
        const extras = new URLSearchParams()
        if(route==='/osmosis-3d.html'){
          const scene=search.get('scene'),view=search.get('view')
          if(['weak','equal','strong'].includes(scene))extras.set('scene',scene)
          if(['diagram','compare'].includes(view))extras.set('view',view)
        }
        res.writeHead(302,{Location:'/?next='+target+(extras.size?'&'+extras:'')+'#login'})
        return res.end()
      } else throw new RequestError(401,'Please log in.')
    }
    send(res,200,data,contentTypes[path.extname(route)],req.method==='HEAD')
  }
  const server = http.createServer({requestTimeout:15000, headersTimeout:10000},(req,res) => {
    handle(req,res).catch(error => {
      if (res.headersSent || res.destroyed) return res.destroy()
      if (error instanceof RequestError) {
        if(!req.complete) req.resume()
        if (error.status===429) res.setHeader('Retry-After','300')
        return json(res,error.status,{error:error.message})
      }
      // Do not log request bodies, cookies, SQL values or usernames.
      console.error('Request failed', error.code || error.name)
      json(res,500,{error:'Could not save or load your data. Please try again.'})
    })
  })
  const cleanup = () => {clearInterval(sweep); store.close()}
  return new Promise((resolve,reject) => {
    function failed(error) {cleanup();reject(error)}
    server.once('error',failed)
    server.listen(port,address,() => {
      const host=address+':'+server.address().port
      site=proxySite || {
        origin:'http://'+host,host,secure:false,cookieName:'glowsec_session',
        ocrAvailable:process.platform==='darwin' && fs.existsSync('/usr/bin/osascript') &&
          fs.existsSync(path.join(__dirname,'vision.js'))
      }
      server.removeListener('error',failed)
      server.once('close',cleanup)
      resolve(server)
    })
  })
}
module.exports = {start,databasePath}
if (require.main===module) {
  process.umask(0o077)
  const {PUBLIC_ORIGIN:publicOrigin,DATA_DIR,PORT='8765'}=process.env
  async function main() {
    if (!/^[1-9][0-9]{0,4}$/.test(PORT)) throw Error('Expected PORT between 1 and 65535.')
    const dbPath=databasePath(DATA_DIR)
    const server=await start({port:Number(PORT),dbPath,publicOrigin})
    console.log('GlowSec running at '+(publicOrigin || 'http://'+loopback+':'+PORT))
    function stop() { server.close() }
    process.once('SIGTERM',stop)
    process.once('SIGINT',stop)
  }
  main().catch(error => {console.error('Startup failed',error.code || error.message);process.exitCode=1})
}
