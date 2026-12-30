'use strict'
const {DatabaseSync} = require('node:sqlite')
const {randomBytes, createHash, timingSafeEqual, argon2} = require('node:crypto')
const {promisify} = require('node:util')
const fs = require('node:fs')
const path = require('node:path')

const schema = fs.readFileSync(path.join(__dirname, '..', 'database', 'schema.sql'), 'utf8')
const argon = promisify(argon2)
const HOUR = 3600_000
const LIFETIME = 7 * 24 * HOUR
const IDLE = 12 * HOUR
const tokenDigest = token => createHash('sha256').update(token).digest('hex')
class RequestError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}
function check(ok, status, message) {
  if (!ok) throw new RequestError(status, message)
}
function validName(raw) {
  const name = typeof raw === 'string' ? raw.trim() : ''
  check(/^[A-Za-z0-9][A-Za-z0-9_.-]{2,23}$/.test(name), 400,
    'Use 3–24 letters (A–Z), numbers, dots, hyphens or underscores. Start with a letter or number.')
  return name
}
function validPass(value) {
  const length = typeof value === 'string' ? [...value].length : 0
  check(length >= 10 && length <= 128 && value.isWellFormed() && value.trim().length, 400,
    'Use a password with 10–128 characters. It cannot be only spaces.')
  return value
}
// Version 1 is Argon2id, 32 MiB, three passes, one lane. Never put passwords in SQL.
const derive = (password, salt) => argon('argon2id', {
  message:Buffer.from(password), nonce:salt, memory:32768, passes:3, parallelism:1, tagLength:32
})
async function verify(password, row) {
  // Perform the same password derivation for unknown and registered names.
  const actual = await derive(password, row?.salt || randomBytes(16))
  return !!row && timingSafeEqual(actual, row.verifier)
}
class StudyStore {
  constructor(filename, ids) {
    this.ids = ids
    fs.mkdirSync(path.dirname(filename), {recursive:true, mode:0o700})
    const db = this.db = new DatabaseSync(filename)
    fs.chmodSync(filename, 0o600)
    db.exec(schema)
    this.cleanup()
  }
  close() { this.db.close() }
  cleanup() {
    this.db.prepare('DELETE FROM sessions WHERE started<=? OR touched<=?').run(Date.now()-LIFETIME, Date.now()-IDLE)
  }
  // All transaction callbacks are synchronous. Recheck identities after awaiting the KDF.
  transaction(work) {
    this.db.exec('BEGIN IMMEDIATE')
    try {
      const result = work()
      this.db.exec('COMMIT')
      return result
    } catch (error) {
      this.db.exec('ROLLBACK')
      throw error
    }
  }
  identify(token) {
    if (!token) return null
    const now = Date.now()
    const session = this.db.prepare(`SELECT s.student, s.stamp, s.touched, s.digest, u.username
      FROM sessions s JOIN students u ON u.id=s.student
      WHERE s.digest=? AND s.started>? AND s.touched>?`).get(tokenDigest(token), now-LIFETIME, now-IDLE)
    if (!session) return null
    if (session.touched < now-300_000) {
      this.db.prepare('UPDATE sessions SET touched=? WHERE digest=?').run(now, session.digest)
    }
    return session
  }
  authenticate(token, stamp) {
    const user = this.identify(token)
    check(user, 401, 'Your session has ended. Please log in again.')
    check(stamp === user.stamp, 409, 'This browser changed accounts. Please reload to continue.')
    return user
  }
  state(session) {
    if (!session) return {user:null}
    const {student, username, stamp} = session
    const {last} = this.db.prepare('SELECT last FROM students WHERE id=?').get(student)
    const rows = this.db.prepare('SELECT concept, correct FROM results WHERE student=?').all(student)
    const completed = [], missed = []
    for (const row of rows) {
      if (this.ids.has(row.concept)) (row.correct ? completed : missed).push(row.concept)
    }
    const study = {}
    for (const {concept, ...entry} of this.db.prepare(`SELECT concept, wrong, corrected, probe, rubric,
        first_try AS firstTry, transfer, updated FROM practice WHERE student=?`).all(student)) {
      if (this.ids.has(concept)) study[concept] = entry
    }
    const photoCheck=this.db.prepare("SELECT 'comparison' AS scene,mask FROM photo_comparison WHERE student=?").get(student) ||
      this.db.prepare('SELECT cell,scene,mask FROM photo_check WHERE student=?').get(student)
    return {user:{username}, sessionId:stamp, completed, missed, study, ...(photoCheck?{photoCheck}:{}), last:this.ids.has(last) ? last : null}
  }
  revoke(token) {
    if (token) this.db.prepare('DELETE FROM sessions WHERE digest=?').run(tokenDigest(token))
  }
  issue(student, oldToken) {
    this.cleanup()
    this.revoke(oldToken)
    const token = randomBytes(32).toString('base64url')
    // The stamp goes to the UI to detect a stale tab. It cannot authenticate a request.
    const stamp = randomBytes(16).toString('hex')
    const now = Date.now()
    this.db.prepare('INSERT INTO sessions(digest,student,stamp,started,touched) VALUES (?,?,?,?,?)')
      .run(tokenDigest(token), student, stamp, now, now)
    return {token, body:this.state(this.identify(token))}
  }
  async register(body, token) {
    const name = validName(body.username)
    const password = validPass(body.password)
    const salt = randomBytes(16)
    const hash = await derive(password, salt)
    return this.transaction(() => {
      const result = this.db.prepare(`INSERT INTO students(username,salt,verifier)
        VALUES (?,?,?) ON CONFLICT(username) DO NOTHING`).run(name, salt, hash)
      check(result.changes, 409, 'That username is taken. Try another one or log in.')
      return this.issue(result.lastInsertRowid, token)
    })
  }
  async login(body, token) {
    const name = validName(body.username)
    const password = validPass(body.password)
    const row = this.db.prepare('SELECT id,salt,verifier FROM students WHERE username=?').get(name)
    const correct = await verify(password, row)
    return this.transaction(() => {
      check(correct && this.db.prepare('SELECT 1 FROM students WHERE id=? AND verifier=?').get(row.id,row.verifier),
        401, 'Incorrect username or password.')
      return this.issue(row.id, token)
    })
  }
  async credentials(body, token, stamp, deleting) {
    const {student} = this.authenticate(token, stamp)
    const password = validPass(body.password)
    const row = this.db.prepare('SELECT salt,verifier FROM students WHERE id=?').get(student)
    check(await verify(password, row), 400, 'Your current password is incorrect.')
    const salt = randomBytes(16)
    let hash
    if (!deleting) {
      const replacement = validPass(body.newPassword)
      check(password !== replacement, 400, 'Choose a different new password.')
      hash = await derive(replacement, salt)
    }
    return this.transaction(() => {
      this.authenticate(token, stamp)
      if (deleting) {
        this.db.prepare('DELETE FROM students WHERE id=?').run(student)
        return {token:null, body:{user:null}}
      }
      this.db.prepare('UPDATE students SET salt=?, verifier=? WHERE id=?').run(salt, hash, student)
      this.db.prepare('DELETE FROM sessions WHERE student=?').run(student)
      return this.issue(student, null)
    })
  }
  photoCheck(session,body){
    const {cell,scene,mask}=body
    if(scene==='comparison'){
      check(Object.keys(body).length===2&&Number.isInteger(mask)&&mask>=0&&mask<=7,400,'Invalid comparison result.')
      return this.transaction(()=>{
        this.db.prepare('DELETE FROM photo_check WHERE student=?').run(session.student)
        this.db.prepare('INSERT INTO photo_comparison(student,mask) VALUES(?,?) ON CONFLICT(student) DO UPDATE SET mask=excluded.mask').run(session.student,mask)
        return this.state(session)
      })
    }
    check(Object.keys(body).length===3&&['plant','animal','tissue'].includes(cell)&&
      ['strong','weak','equal'].includes(scene)&&Number.isInteger(mask)&&mask>=0&&mask<=7,
      400,'Invalid photo practice result.')
    // One distinct, completed set. No question text, predictions, images or OCR in the database.
    return this.transaction(()=>{
      this.db.prepare('DELETE FROM photo_comparison WHERE student=?').run(session.student)
      this.db.prepare(`INSERT INTO photo_check(student,cell,scene,mask) VALUES(?,?,?,?)
        ON CONFLICT(student) DO UPDATE SET cell=excluded.cell,scene=excluded.scene,mask=excluded.mask`)
        .run(session.student,cell,scene,mask)
      return this.state(session)
    })
  }
  progress(session, body) {
    const {id, answer, probe, forOption, rubric, transfer} = body
    check(this.ids.has(id), 400, 'Choose a valid concept.')
    // Accept only one action. A short answer is private to the page and never stored.
    const allowed = ['id','answer','probe','forOption','rubric','transfer']
    check(Object.keys(body).every(k=>allowed.includes(k)) &&
      [answer,probe,rubric,transfer].filter(v=>v!==undefined).length<=1,400,'Choose one activity.')
    check(answer === undefined || [1,2,3].includes(answer), 400, 'Choose a valid answer.')
    check(probe === undefined ? forOption===undefined :
      [1,2].includes(probe) && [2,3].includes(forOption),400,'Check your reasoning choice.')
    check(rubric === undefined || (Number.isInteger(rubric) && rubric>=0 && rubric<=7),400,'Review all three points.')
    check(transfer === undefined || [1,2,3].includes(transfer),400,'Choose a valid follow-up answer.')
    return this.transaction(() => {
      const keys=[session.student,id]
      this.db.prepare('UPDATE students SET last=? WHERE id=?').run(id,session.student)
      this.db.prepare('INSERT OR IGNORE INTO practice(student,concept) VALUES (?,?)').run(...keys)
      const now=Date.now()
      if (answer !== undefined) {
        const wasMissed = this.db.prepare('SELECT correct FROM results WHERE student=? AND concept=?').get(...keys)?.correct===0
        // The original course stores the correct option at q[1]. Display order is shuffled.
        this.db.prepare(`INSERT INTO results(student,concept,correct) VALUES(?,?,?)
           ON CONFLICT(student,concept) DO UPDATE SET correct=excluded.correct`)
          .run(session.student, id, Number(answer === 1))
        if(answer!==1) {
          this.db.prepare('UPDATE practice SET wrong=?, probe=NULL, updated=? WHERE student=? AND concept=?')
            .run(answer,now,...keys)
        } else {
          this.db.prepare('UPDATE practice SET corrected=MAX(corrected,?), updated=? WHERE student=? AND concept=?')
            .run(Number(wasMissed),now,...keys)
        }
      } else if (probe!==undefined) {
        // If another tab has already corrected the question, keep the more recent result.
        this.db.prepare(`UPDATE practice SET probe=?, updated=? WHERE student=? AND concept=? AND wrong=?
            AND EXISTS(SELECT 1 FROM results WHERE student=? AND concept=? AND correct=0)`)
          .run(probe,now,...keys,forOption,...keys)
      } else if (rubric!==undefined) {
        this.db.prepare('UPDATE practice SET rubric=?, updated=? WHERE student=? AND concept=?')
          .run(rubric,now,...keys)
      } else if (transfer!==undefined) {
        this.db.prepare('UPDATE practice SET transfer=?, first_try=COALESCE(first_try,?), updated=? WHERE student=? AND concept=?')
          .run(transfer,transfer,now,...keys)
      }
      return this.state(session)
    })
  }
}
module.exports = {StudyStore, RequestError, check, LIFETIME}
