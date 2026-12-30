'use strict'
const {execFile}=require('node:child_process')
const path=require('node:path')
const {check,RequestError}=require('./store.cjs')
const maxSize=2621440
async function imageBytes(req) {
  check(/^image\/jpeg$/i.test(req.headers['content-type']||''),415,'Use a JPEG crop.')
  check(!(Number(req.headers['content-length'])>maxSize),413,'Choose a smaller crop.')
  const chunks=[]
  let size=0
  for await(const chunk of req.iterator({destroyOnReturn:false})){
    size+=chunk.length
    if(size>maxSize){req.resume();throw new RequestError(413,'Choose a smaller crop.')}
    chunks.push(chunk)
  }
  const bytes=Buffer.concat(chunks)
  check(size>16&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255&&bytes[size-2]===255&&bytes[size-1]===217,400,'Unreadable JPEG.')
  return bytes
}
function readOnMac(bytes){
  return new Promise((resolve,reject)=>{
    // Only the bundled script path is passed to the interpreter. No photo in argv, files or logs.
    const child=execFile('/usr/bin/osascript',['-l','JavaScript',path.join(__dirname,'vision.js')],
      {timeout:14000,maxBuffer:256*1024,env:{PATH:'/usr/bin:/bin',LANG:'en_US.UTF-8'}},(err,out)=>{
      if(err)return reject(new RequestError(503,'Local recognition is unavailable. Enter the question instead.'))
      let boxes
      try{boxes=JSON.parse(out)}catch{}
      if(!Array.isArray(boxes)||!boxes.every(b=>b&&typeof b.text==='string'&&
          [b.x,b.y,b.w,b.h].every(v=>Number.isFinite(v)&&v>=0&&v<=1))){
        return reject(new RequestError(422,'Cannot read the image. Try another crop.'))
      }
      const lines=boxes.map(b=>b.text)
      const text=lines.join('\n').trim()
      if(!text)return reject(new RequestError(422,'No readable text. Include the question or type it.'))
      resolve({lines,text,boxes})
    })
    child.stdin.on('error',()=>{}) // execFile reports an unavailable worker via its callback.
    child.stdin.end(bytes)
  })
}
async function recognize(req,limits,session){
  limits.attempt('scan-user/'+session.student,25)
  limits.attempt('scan-ip/'+req.socket.remoteAddress,60)
  check(limits.scans<2,429,'This Mac is reading another question. Try again shortly.')
  limits.scans++
  let bytes
  try{
    bytes=await imageBytes(req)
    return await readOnMac(bytes)
  }finally{
    if(bytes)bytes.fill(0)
    limits.scans--
  }
}
module.exports={recognize}
