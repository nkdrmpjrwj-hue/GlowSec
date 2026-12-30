/* Account state is confined to this page. Only the browser holds the session cookie. */
let student = null
let saving = Promise.resolve()
let changingIdentity = false
let leaving = false
const tabs = typeof BroadcastChannel === 'function' ? new BroadcastChannel('glowsec') : null
const connectionMessage = 'Could not reach GlowSec. Check your connection and try again.'

async function api(endpoint, data, sessionId) {
  const headers = {Accept:'application/json'}
  if(data) headers['Content-Type'] = 'application/json'
  if(sessionId) headers['X-Session-Id'] = sessionId
  const abort = new AbortController()
  const timeout = setTimeout(() => abort.abort(),15000)
  let response, body
  try {
    response = await fetch('/api/'+endpoint,{
      method:data ? 'POST' : 'GET', headers, cache:'no-store',
      credentials:'same-origin', signal:abort.signal, keepalive:endpoint==='progress',
      body:data ? JSON.stringify(data) : undefined
    })
    body = await response.json()
  } catch {
    throw new Error(connectionMessage)
  } finally {
    clearTimeout(timeout)
  }
  if(!response.ok) {
    const error = new Error(body.error || 'Please try again.')
    error.status = response.status
    throw error
  }
  return body
}

function navigateFresh(path) {
  if(leaving) return
  leaving = true
  panel.close()
  root.replaceChildren()
  $('#bar').replaceChildren()
  // A hash change alone would keep the previous account's course scripts loaded.
  if(path.startsWith('/#')) {
    history.replaceState(null,'',path)
    location.reload()
  } else {
    location.replace(path)
  }
}

// Only known, local destinations may be used as post-login links.
function requestedLesson(hash) {
  const [key, arg, extra] = hash.split('/')
  if(extra !== undefined) return false
  switch(key) {
    case 'exam': return arg===undefined || Object.hasOwn(course,arg)
    case 'apply': case 'review': case 'learn': return Object.hasOwn(course,arg)
    case 'theme': return /^[0-3]$/.test(arg)
    case 'chapter': return /^([1-9]|1[0-4])$/.test(arg)
    case 'plan': case 'lab': case 'map': case 'skills': return arg === undefined
    default: return false
  }
}

function destination() {
  const query = new URLSearchParams(location.search)
  const next = query.get('next')
  if(next==='photo'||next==='photo-zh') return '/photo.html'+(next==='photo-zh'?'?zh':'')
  if(next==='3d' || next==='3d-en') {
    const options=next==='3d-en'?['en']:[]
    const scene=query.get('scene'),view=query.get('view')
    if(['weak','equal','strong'].includes(scene))options.push('scene='+scene)
    if(['diagram','compare'].includes(view))options.push('view='+view)
    return '/osmosis-3d.html'+(options.length?'?'+options.join('&'):'')
  }
  if(next==='specimens') {
    const code = query.get('code')
    return '/specimens.html'+(Object.hasOwn(course,code)?'?code='+encodeURIComponent(code):'')
  }
  return '/#'+(next && requestedLesson(next)?next:'map')
}

function studyRoute() {
  const hash = location.hash.slice(1)
  const auth = ['login','register'].includes(hash)
  if(logged && auth) {
    const target = destination()
    if(!target.startsWith('/#')) {
      navigateFresh(target)
      return []
    }
    history.replaceState(null,'',target)
    return target.slice(2).split('/')
  }
  if(auth) return [hash]
  if(!requestedLesson(hash)) {
    if(location.search || (hash && hash!=='home')) history.replaceState(null,'','/#home')
    return ['home']
  }
  if(logged) return hash.split('/')
  history.replaceState(null,'','/?next='+encodeURIComponent(hash)+'#login')
  return ['login']
}

function accountNav(page) {
  if(logged) return `<button class="btn sm out" id="accountButton" onclick="account()">${I('user',16)}<span>${student.user.username}</span>${I('chevron-down',15)}</button>`
  if(page==='login') return `<a href="#register" class="btn sm dark">Sign up ${I('arrow-up-right',17)}</a>`
  return `<div class="guestNav">${page==='register'?'':'<a class="link" href="#register">Sign up</a>'}<a href="#login" class="btn sm dark">Log in ${I('arrow-up-right',17)}</a></div>`
}

function passwordField(id, label, isNew=false) {
  return `<div class="field passwordField">
    <label for="${id}">${label}</label>
    <div class="passwordInput">
      <input id="${id}" name="${id}" required type="password" autocomplete="${isNew?'new':'current'}-password"${isNew && id!=='confirm'?' aria-describedby="passwordTip"':''}>
      <button type="button" onclick="toggleSecret(this)" aria-label="Show ${label.toLowerCase()}" aria-controls="${id}" aria-pressed="false">${I('eye',18)}</button>
    </div>
  </div>`
}

function toggleSecret(button) {
  const field = document.getElementById(button.getAttribute('aria-controls'))
  const show = field.type==='password'
  field.type = show?'text':'password'
  button.setAttribute('aria-pressed',String(show))
  button.innerHTML = I(show?'eye-off':'eye',18)
}

const passwordTip = '<small class="fieldNote" id="passwordTip">10–128 characters. Aim for 15 or more.</small>'
const authError = '<div class="err" id="authError" role="alert" hidden></div>'
const networkNote = '<p class="networkNote">Use a unique password for GlowSec and keep your school password private.</p>'

function authPage(page) {
  const join = page==='register'
  const next = new URLSearchParams(location.search).get('next')
  const action = join?'Create account':'Log in'
  let intro = join?'Choose a nickname to keep track of your progress. Avoid your real name.':'Continue your lessons and revisit missed questions.'
  if(!join && next) {
    const where = next.startsWith('photo')?'the osmosis photo tutor':next.startsWith('3d')?'the 3D osmosis lab':next==='specimens'?'the specimen paper index':'your study materials'
    intro = 'Log in or create an account to open '+where+'.'
  }
  return `<section class="login"><div class="wrap">${cellStage(false,true)}
    <form id="${page}" class="box" method="post" onsubmit="submitAccount(event)">
      <div class="label">${I('microscope',17)} SEC G3 Biology</div>
      <h1>${join?'Create account':'Welcome back'}</h1>
      <p class="sub">${intro}</p>
      <label class="field" for="name">Username</label>
      <input class="usernameInput" id="name" name="username" required autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" ${join?'aria-describedby="nameTip"':''}>
      ${join?'<small class="fieldNote" id="nameTip">3–24 characters. Start with a letter or number. Use A–Z, 0–9, a dot, a hyphen or an underscore.</small>':''}
      ${passwordField('pass','Password',join)}
      ${join?passwordTip+passwordField('confirm','Confirm password',true):''}
      ${networkNote}
      ${authError}
      <button class="btn" type="submit">${action} ${I('arrow-right')}</button>
      <div class="switchAuth">${join?'Already have an account? <a class="link" href="#login">Log in</a>':'New to GlowSec? <a class="link" href="#register">Create account</a>'}</div>
    </form></div></section>`
}

function account(message='') {
  if(!student?.user || changingIdentity) return
  const last = student.last && course[student.last]
  modal(`<div id="profile">
    <div class="row"><span class="label">${I('user')} My account</span>${closeBtn()}</div>
    <h2>${student.user.username}</h2>
    ${message?'<p id="passwordSuccess" role="status">'+message+'</p>':''}
    <div class="stats"><div class="row"><strong>${completed.size} / ${ids.length} checks passed</strong><span>${missed.size} to revisit</span></div>
      <progress aria-label="Quick checks passed" max="${ids.length}" value="${completed.size}"></progress>
      <a href="#plan" id="allProgress" class="link" onclick="panel.close()">View my progress ${I('arrow-right',15)}</a>
      ${missed.size?`<button class="link" id="reviewMissed" onclick="review()">${I('rotate-ccw',16)} Review missed questions</button>`:''}
    </div>
    ${last?`<a class="resumeLink row" id="resumeLesson" href="#learn/${last.id}" onclick="panel.close()"><div><span class="label">Resume lesson · ${last.id}</span><strong>${last.title}</strong></div>${I('arrow-right',20)}</a>`:'<p class="sub">Open a concept to start tracking your progress.</p>'}
    <div class="row profileActions">
      <button class="link" id="changePassword" onclick="manageAccount()">Change password</button>
      <button class="btn sm out" id="logoutButton" onclick="logOut(this)">${I('log-out',16)} Log out</button>
    </div>
    <button class="deleteLink" id="deleteAccount" onclick="manageAccount(true)">Delete account</button>
    ${authError}
  </div>`)
}

function manageAccount(remove=false) {
  if(!student?.user || changingIdentity) return
  modal(`<div class="row"><button class="link" onclick="account()">${I('arrow-left',16)} My account</button>${closeBtn()}</div>
    <form id="${remove?'deleteForm':'passwordForm'}" method="post" onsubmit="submitAccount(event)">
      <h2>${remove?'Delete account?':'Change password'}</h2>
      <p class="sub">${remove?`This permanently deletes <strong>${student.user.username}</strong>, all lesson progress and all missed questions. This cannot be undone. Enter your current password to confirm.`:'Changing your password will log you out on all other devices.'}</p>
      <input name="username" autocomplete="username" value="${student.user.username}" hidden>
      ${passwordField('oldPass','Current password')}
      ${remove?'':passwordField('newPass','New password',true)+passwordTip+passwordField('confirm','Confirm new password',true)}
      ${networkNote}
      ${authError}
      <div class="flex formActions"><button type="submit" class="btn sm${remove?' danger':''}">${remove?'Delete permanently':'Save password'}</button>
      <button class="btn sm out" type="button" onclick="account()">Cancel</button></div>
    </form>`)
}

function showFormError(form, message) {
  const box = form.querySelector('#authError')
  box.textContent = message
  box.hidden = !message
}

function accountRequest(form) {
  const name = form.querySelector('#name')
  const password = form.querySelector('#pass,#oldPass').value
  const newPassword = form.querySelector('#newPass')?.value
  const confirm = form.querySelector('#confirm')
  if(confirm && confirm.value !== (newPassword ?? password)) throw new Error('The passwords do not match.')
  if(name) return [form.id,{username:name.value.trim(),password}]
  if(form.id==='deleteForm') return ['delete-account',{password}]
  return ['password',{password,newPassword}]
}

function sessionEnded(error) {
  if(!student?.user || ![401,409].includes(error.status)) return false
  // Never retry this account's writes under a newly issued cookie.
  navigateFresh('/#login')
  return true
}

async function submitAccount(event) {
  event.preventDefault()
  if(changingIdentity || leaving) return
  const form = event.currentTarget
  const submit = form.querySelector('[type=submit]')
  const label = submit.innerHTML
  showFormError(form,'')
  changingIdentity = true
  submit.disabled = true
  submit.textContent = 'Please wait…'
  try {
    const [endpoint, payload] = accountRequest(form)
    await saving
    if(leaving) return
    const result = await api(endpoint,payload,student?.sessionId)
    tabs?.postMessage('identity')
    if(endpoint==='password') {
      changingIdentity = false
      applyStudy(result)
      account('Password changed. Your other devices are signed out.')
    } else {
      navigateFresh(endpoint==='delete-account' ? '/#home' : destination())
    }
  } catch(error) {
    if(!sessionEnded(error)) showFormError(form,error.message)
  } finally {
    changingIdentity = false
    submit.disabled = false
    submit.innerHTML = label
  }
}

async function logOut(button) {
  if(changingIdentity || leaving) return
  changingIdentity = true
  button.disabled = true
  const form = $('#profile')
  try {
    await saving
    if(leaving) return
    await api('logout',{},student.sessionId)
    tabs?.postMessage('identity')
    navigateFresh('/#home')
  } catch(error) {
    if(!sessionEnded(error)) showFormError(form,error.message)
  } finally {
    changingIdentity = false
    button.disabled = false
  }
}

function applyStudy(data) {
  student = data
  logged = !!student.user
  completed.clear()
  missed.clear()
  if(!logged) return
  student.completed.forEach(id=>completed.add(id))
  student.missed.forEach(id=>missed.add(id))
  if($('#mapProgress')) $('#mapProgress').innerHTML = mapProgress()
  document.querySelectorAll('.topic').forEach(link=>{
    const id = link.hash.split('/')[1]
    link.querySelector('.end').innerHTML = topicIcons(course[id])
  })
  refreshStudyView()
  if($('#profile')) account()
}

function topicIcons(t) {
  return (models[t.id]?I('scan',17):'')+(completed.has(t.id)
    ? `<span class="done">${I('circle-check',17)}</span>`
    : missed.has(t.id)?I('rotate-ccw',16):I('chevron-right',15))
}

function setConnection(message, retry) {
  const banner = $('#connection')
  banner.hidden = !message
  banner.textContent = message || ''
  if(retry) {
    const button = document.createElement('button')
    button.className = 'link'
    button.textContent = 'Try again'
    button.onclick = () => {
      setConnection('')
      retry()
    }
    banner.append(button)
  }
}

// Serialize visits and answers so a slow visit response cannot displace a later result.
// Preserve the order of failed attempts (including a wrong first try followed by a retry).
// The queue is tab-local. It contains only action codes, never the written response.
const unsaved = []
function warnUnsent() {
  if(!unsaved.length) {
    setConnection('')
    return
  }
  setConnection('Some checks have not been saved. Keep this tab open. ',()=>saveActivity())
}

function recordStudy(id,answer,status) {
  return saveActivity(answer===undefined?{id}:{id,answer},status)
}

function saveActivity(action,status) {
  if(!logged || leaving) return
  const stamp = student.sessionId
  if(status) {
    status.dataset.state = 'saving'
    status.textContent = 'Saving…'
  }
  saving = saving.then(async()=>{
    if(leaving || stamp!==student.sessionId) return
    if(status)unsaved.push({action,status})
    try {
      let data
      while(unsaved.length){
        const item=unsaved[0]
        data=await api('progress',item.action,stamp)
        if(leaving || stamp!==student.sessionId) return
        unsaved.shift()
        if(item.status.isConnected){
          item.status.dataset.state='saved'
          item.status.textContent='Saved to your account'
        }
      }
      if(action && !status)data=await api('progress',action,stamp)
      if(leaving || stamp!==student.sessionId) return
      if(data)applyStudy(data)
      warnUnsent()
      tabs?.postMessage('progress')
    } catch(error) {
      if(sessionEnded(error)) return
      for(const item of unsaved) {
        item.status.dataset.state = 'failed'
        item.status.textContent = 'Not saved. '+error.message
      }
      if(unsaved.length) warnUnsent()
      else if(action)setConnection('Could not save your last lesson. ',()=>recordStudy(action.id))
    }
  })
  return saving
}

async function syncSession() {
  if(leaving || changingIdentity) return
  const pending = saving
  await pending
  if(leaving || changingIdentity || pending!==saving) return
  const stamp = student.sessionId
  try {
    const data = await api('session')
    if(leaving || changingIdentity || pending!==saving || stamp!==student.sessionId) return
    if(data.sessionId!==student.sessionId) {
      navigateFresh(data.user?'/#map':'/#login')
      return
    }
    if(data.user && JSON.stringify(student)!==JSON.stringify(data)) applyStudy(data)
  } catch {
    if(!unsaved.length) setConnection(connectionMessage+' ',syncSession)
    return
  }
  warnUnsent()
}

async function startStudy() {
  try {
    const data = await api('session')
    if(!!data.user !== (typeof models!=='undefined')) {
      // The cookie changed while this page was loading.
      navigateFresh(data.user?'/#map':'/#login')
      return
    }
    applyStudy(data)
  } catch(error) {
    setConnection(error.message+' ',()=>location.reload())
    return
  }
  window.addEventListener('hashchange',render)
  window.addEventListener('pageshow',event=>{
    if(event.persisted) location.reload()
  })
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden) syncSession()
  })
  window.addEventListener('online',syncSession)
  if(tabs) tabs.onmessage = syncSession
  render()
}
