'use strict'
// Isolated storage tests. No CLI options, live server or existing database.
const {StudyStore,RequestError} = require('../backend/store.cjs')
const {DatabaseSync} = require('node:sqlite')
const assert = require('node:assert/strict')
const {randomBytes} = require('node:crypto')
const path = require('node:path')
const os = require('node:os')
const fs = require('node:fs')
const tmp = fs.mkdtempSync(path.join(os.tmpdir(),'glowsec-upgrade-'))
const file = path.join(tmp,'fixture.sqlite')
const ids = new Set(['1a','2b','2c','3f','5a','14c'])
const secret = () => randomBytes(20).toString('hex')
const credentials = username => ({username,password:secret()})
const checkError = status => error => error instanceof RequestError && error.status===status
let store
function open() { store=new StudyStore(file,ids) }
function close() { if(store) store.close();store=null }
function inspect(fn) {
  const db = new DatabaseSync(file)
  try{return fn(db)}finally{db.close()}
}
const read = s => store.state(store.identify(s.token))
const auth = s => store.authenticate(s.token,s.body.sessionId)
const write = (s,fields,id='2b') => store.progress(auth(s),{id,...fields})

async function test() {
  const first = credentials('Map_Oak')
  const second = credentials('Map_Pine')
  const text = 'Private short response '+secret()
  open()
  const a = await store.register(first)
  const b = await store.register(second)
  write(a,{answer:1},'1a')
  write(a,{answer:3})
  write(a,{},'3f')
  write(b,{answer:1})
  close()
  // Restore the previous schema in this disposable fixture. Legacy records knew
  // only correct/incorrect and the last concept. No earlier self-review exists.
  inspect(db=>{
    db.exec('DROP TABLE practice')
    const counts=['students','sessions','results'].map(t=>db.prepare('SELECT COUNT(*) AS n FROM '+t).get().n)
    assert.deepEqual(counts,[2,2,3])
  })
  open()
  const oldA=read(a),oldB=read(b)
  assert.equal(oldA.sessionId,a.body.sessionId)
  assert.equal(oldA.user.username,first.username)
  assert.deepEqual([oldA.last,oldA.missed,oldA.completed],['3f',['2b'],['1a']])
  assert.deepEqual([oldB.last,oldB.missed,oldB.completed],['2b',[],['2b']])
  assert.deepEqual(Object.keys(oldA.study).sort(),['1a','2b','3f'])
  assert.deepEqual(Object.keys(oldB.study),['2b'])
  for (const entry of [...Object.values(oldA.study),...Object.values(oldB.study)]) {
    assert.deepEqual(entry,{wrong:null,corrected:0,probe:null,rubric:null,firstTry:null,transfer:null,updated:0})
  }
  const another=await store.login(first)
  assert.deepEqual(another.body.study,oldA.study)
  console.log('✓ 临时旧版库升级保留账号、密码登录、会话、上次学习、正确与错题。旧记录不推断选项、不补记自评或新题分数')

  const corrected = write(a,{answer:1})
  assert.deepEqual(corrected.completed.sort(),['1a','2b'])
  assert.deepEqual(corrected.missed,[])
  assert.equal(corrected.study['2b'].corrected,1)
  assert.equal(corrected.study['2b'].wrong,null)
  assert.equal(write(a,{answer:1},'1a').study['1a'].corrected,0)
  assert.equal(write(a,{answer:2}).study['2b'].wrong,2)
  assert.equal(write(a,{probe:2,forOption:2}).study['2b'].probe,2)
  assert.equal(write(a,{answer:3}).study['2b'].probe,null)
  assert.equal(write(another,{probe:2,forOption:2}).study['2b'].probe,null)
  assert.equal(write(a,{probe:1,forOption:3}).study['2b'].probe,1)
  assert.equal(write(a,{answer:1}).study['2b'].corrected,1)
  assert.equal(write(another,{probe:2,forOption:3}).study['2b'].probe,1)
  assert.deepEqual(read(another),{...read(a),sessionId:another.body.sessionId})
  console.log('✓ 历史错题订正、首次答对、追问和原错项绑定、切换错项及已订正时丢弃过时追问')

  for(let mask=0;mask<=7;mask++)assert.equal(write(a,{rubric:mask}).study['2b'].rubric,mask)
  write(a,{rubric:3})
  write(a,{transfer:2})
  let item=write(a,{transfer:1}).study['2b']
  assert.deepEqual([item.rubric,item.firstTry,item.transfer,item.corrected],[3,2,1,1])
  assert.ok(item.updated>0)
  write(a,{transfer:1},'14c')
  write(a,{transfer:3},'14c')
  item=read(a).study['14c']
  assert.deepEqual([item.rubric,item.firstTry,item.transfer],[null,1,3])
  assert.deepEqual(read(b),oldB)
  write(b,{rubric:0})
  write(b,{transfer:1})
  write(b,{answer:3})
  assert.deepEqual([read(b).study['2b'].rubric,read(b).study['2b'].firstTry],[0,1])
  assert.deepEqual([read(a).study['2b'].rubric,read(a).study['2b'].firstTry],[3,2])
  assert.throws(()=>store.authenticate(b.token,a.body.sessionId),checkError(409))
  console.log('✓ 三项自评的 8 种组合、未评与零项区分、换题首次与最近结果分开、同一概念多账号隔离')

  const savedA=read(a), savedB=read(b)
  const invalid=[
    {id:'unknown'},{answer:0},{rubric:-1},{rubric:8},{rubric:2.5},{rubric:null},{rubric:'3'},
    {probe:2},{probe:0,forOption:2},{probe:1,forOption:1},{forOption:2},
    {transfer:'1'},{transfer:4},{transfer:false},{rubric:1,answer:1},{transfer:1,rubric:7},
    {response:text},{rubric:3,writing:text},{student:2,transfer:1}
  ]
  for(const change of invalid)assert.throws(()=>write(a,change,'2c'),checkError(400))
  assert.deepEqual(read(a),savedA)
  assert.deepEqual(read(b),savedB)
  close()
  for(const name of fs.readdirSync(tmp))assert.ok(!fs.readFileSync(path.join(tmp,name)).includes(text))
  console.log('✓ 无效字段、越界或混合提交共 '+invalid.length+' 种均被拒绝，记录不变，短答原文未写入库文件')

  open()
  assert.deepEqual(read(a),savedA)
  assert.deepEqual(read(b),savedB)
  const studentId=auth(a).student
  await store.credentials({password:first.password},a.token,a.body.sessionId,true)
  assert.deepEqual(read(a),{user:null})
  assert.deepEqual(read(another),{user:null})
  assert.deepEqual(read(b),savedB)
  const recycled=await store.register(first)
  assert.deepEqual(recycled.body.study,{})
  assert.deepEqual([recycled.body.last,recycled.body.missed,recycled.body.completed],[null,[],[]])
  close()
  inspect(db=>{
    for(const table of ['practice','sessions','results']){
      assert.equal(db.prepare('SELECT COUNT(*) AS n FROM '+table+' WHERE student=?').get(studentId).n,0)
    }
    assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[])
  })
  open()
  assert.deepEqual(read(b),savedB)
  assert.deepEqual(read(recycled).study,{})
  console.log('✓ 再次启动不改写进度，删除联动清理全部学习记录与会话，同名新账号为空，其他学生数据保留')
}
test().catch(error=>{console.error(error);process.exitCode=1}).finally(()=>{
  close()
  fs.rmSync(tmp,{recursive:true,force:true})
})
