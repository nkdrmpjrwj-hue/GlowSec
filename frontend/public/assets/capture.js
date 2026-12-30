/* The student chooses a crop locally. Only a fresh JPEG of that crop is sent to this Mac. */
;(() => {
  'use strict'
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))
  const canvas=(w,h)=>{
    const c=document.createElement('canvas')
    c.width=w;c.height=h
    return c
  }

  // Look for two clean side-by-side pairs of *closed* rounded rectangles.
  // We deliberately reject ambiguous images. This is only a visual clue, not a diagnosis.
  function inspect(image) {
    const k=Math.min(1,950/Math.max(image.width,image.height))
    const w=Math.max(1,Math.round(k*image.width)),h=Math.max(1,Math.round(k*image.height))
    const probe=canvas(w,h),ctx=probe.getContext('2d',{willReadFrequently:true})
    ctx.drawImage(image,0,0,w,h)
    const pix=ctx.getImageData(0,0,w,h).data, mask=new Uint8Array(w*h),list=new Int32Array(w*h)
    let lo=255,hi=0
    for(let i=0;i<mask.length;i++){
      const y=(pix[4*i]*3+pix[4*i+1]*6+pix[4*i+2])/10
      if(y<lo)lo=y
      if(y>hi)hi=y
      if(y<135)mask[i]=1
    }
    if(hi-lo<21)return null
    const boxes=[]
    function visit(j){if(mask[j]){mask[j]=0;list[end++]=j}}
    let end
    for(let i=0;i<mask.length;i++){
      if(!mask[i])continue
      end=0;visit(i)
      let l=w,r=0,t=h,b=0
      for(let j=0;j<end;j++){
        const n=list[j],x=n%w,y=Math.floor(n/w)
        if(x<l)l=x;if(x>r)r=x;if(y<t)t=y;if(y>b)b=y
        if(x)visit(n-1)
        if(x<w-1)visit(n+1)
        if(y)visit(n-w)
        if(y<h-1)visit(n+w)
      }
      const dx=r-l,dy=b-t
      if(dx<Math.max(54,w*.10)||dy<Math.max(36,h*.065)||dx>0.48*w||dx/dy<1.05||dx/dy>2.15||end>dx*dy*.2)continue
      let along=0
      for(let j=0;j<end;j++){
        const x=list[j]%w,y=Math.floor(list[j]/w)
        if(Math.min((x-l)/dx,(r-x)/dx,(y-t)/dy,(b-y)/dy)<.056)along++
      }
      if(along/end>.93)boxes.push({l,r,t,b,dx,dy})
    }
    const pairs=[]
    for(const outer of boxes){
      const inner=boxes.filter(a=>a.l>outer.l&&a.r<outer.r&&a.t>outer.t&&a.b<outer.b&&
        Math.abs(a.l+a.r-outer.l-outer.r)<outer.dx*.1&&Math.abs(a.t+a.b-outer.t-outer.b)<outer.dy*.1&&
        a.dx/outer.dx>.54&&a.dy/outer.dy>.54&&Math.abs(a.dx/outer.dx-a.dy/outer.dy)<.08)
      if(inner.length===1)pairs.push({...outer,ratio:inner[0].dx/outer.dx})
    }
    if(pairs.length!==2)return {}
    const [a,b]=pairs.sort((a,b)=>a.l-b.l)
    if(a.r>=b.l||Math.abs(a.t-b.t)>a.dy*.08||Math.abs(a.dx-b.dx)>a.dx*.08||
      Math.abs(a.dy-b.dy)>a.dy*.08||Math.abs(a.ratio-b.ratio)<.12||Math.max(a.ratio,b.ratio)<.89)return {}
    return {pairedContours:a.ratio>b.ratio?'contracted':'expanded'}
  }

  const icons={
    camera:'<path d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="4"/>',
    photo:'<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m20 14-4-4L6 20"/>',
    rotate:'<path d="M21 10a9 9 0 1 0-2 8M21 4v6h-6"/>',
    crop:'<path d="M5 2v17h17M2 5h17v17M10 14l4-4M11 10h3v3"/>',
    close:'<path d="m6 6 12 12M6 18 18 6"/>',
    read:'<path d="M3 8V3h5m8 0h5v5M3 16v5h5m8 0h5v-5M7 9h10M7 12h10M7 15h6"/>',
    shield:'<path d="m12 3 8 3v5q0 6-8 10-8-4-8-10V6zM9 12l2 2 4-4"/>',
    arrow:'<path d="M4 12h16m-6-6 6 6-6 6"/>'
  }
  const icon=id=>'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+icons[id]+'</svg>'

  window.createCapture=function(root,{en=true,onRead,onDirty,onBusy}={}){
    const tr=(cn,eng)=>en?eng:cn
    const parts={nw:tr('左上','Top left'),ne:tr('右上','Top right'),se:tr('右下','Bottom right'),sw:tr('左下','Bottom left')}
    const full=()=>({l:0,r:1,t:0,b:1})
    let job=0,request=null,drag=null,crop=full(),hasImage=false,destroyed=false,objectURL=null
    const host=document.createElement('div')
    host.className='capture-widget'
    const btn=(id,sym,caption)=>'<button class="capture-btn" id="capture-'+id+'" type="button">'+icon(sym)+'<span>'+caption+'</span></button>'
    host.innerHTML=`
      <input id="capture-camera" type="file" accept="image/*" capture="environment" hidden>
      <input id="capture-file" type="file" accept="image/*" hidden>
      <div class="capture-sources">
        ${btn('take','camera',tr('拍照','Take photo'))}
        ${btn('choose','photo',tr('选择图片','Choose image'))}
      </div>
      <button id="capture-trio" class="capture-sample" type="button">
        <svg viewBox="0 0 156 82" fill="none" stroke-width="2" stroke-linecap="round" stroke="#80e0c1" aria-hidden="true">
          ${[0,1,2].map(i=>`<g transform="translate(${i*51},0)"><path d="M6 8h39M9 8v52q0 5 5 5h23q5 0 5-5V8"/>
          <path d="M12 27h27v31q0 4-4 4H16q-4 0-4-4Z" fill="#336f75" stroke="none"/><path d="M11 27h29"/><rect x="21" y="${32+i*3}" width="9" height="${26-i*3}" rx="2" fill="#ffce79" stroke="none"/>
          <text x="25" y="80" text-anchor="middle" stroke="none" fill="#caffed" font-size="12">${'PQR'[i]}</text></g>`).join('')}
        </svg>
        <span><b>${tr('试试三组溶液','Compare three solutions')}</b><small>${tr('马铃薯条 · 直接生成模型','Potato strips · Run the example')}</small></span>${icon('arrow')}
      </button>
      <button id="capture-sample" class="capture-sample" type="button">
        <svg viewBox="0 0 165 78" fill="none" stroke-width="2.3" stroke="currentColor" aria-hidden="true">
          <rect x="4" y="10" width="62" height="54" rx="10"/><rect x="8" y="14" width="54" height="46" rx="7" fill="#c3ebd9"/>
          <ellipse cx="29" cy="37" rx="14" ry="15" fill="#f4fff9" stroke-width="1.6"/><circle cx="52" cy="30" r="5" fill="#3d9d86" stroke-width="1"/>
          <path d="M72 37h20l-6-6m6 6-6 6" stroke-linejoin="round" stroke-linecap="round"/>
          <rect x="99" y="10" width="62" height="54" rx="10"/><rect x="109" y="20" width="42" height="34" rx="6" fill="#c3ebd9"/>
          <ellipse cx="125" cy="37" rx="10" ry="11" fill="#f4fff9" stroke-width="1.6"/><circle cx="142" cy="32" r="3.5" fill="#3d9d86" stroke-width="1"/>
        </svg>
        <span><b>${tr('试试单个细胞','Try a single cell')}</b><small>${tr('植物细胞 · 换液前后','Plant cell · Before and after')}</small></span>${icon('arrow')}
      </button>
      <div id="capture-preview" hidden>
        <div class="capture-tools">${btn('rotate','rotate',tr('旋转','Rotate'))}${btn('reset','crop',tr('全图','Full image'))}${btn('clear','close',tr('移除','Remove'))}</div>
        <div class="capture-bed">
          <div class="capture-board">
            <canvas id="capture-canvas" role="img" aria-label="${tr('待识别的题图','Question preview')}"></canvas>
            <div id="capture-crop">
              <button type="button" class="capture-pan" aria-label="${tr('移动裁剪区','Move selection')}" aria-describedby="capture-guide"></button>
              ${Object.keys(parts).map(key=>`<button type="button" class="capture-handle" data-corner="${key}" aria-label="${parts[key]+tr('裁剪角',' crop corner')}" aria-describedby="capture-guide"></button>`).join('')}
            </div>
          </div>
        </div>
        <div id="capture-guide">${tr('拖四角裁剪，拖中间移动，也可用方向键调整。','Drag corners to crop or the centre to move. Arrow keys also work.')}</div>
      </div>
      <p class="capture-note">${icon('shield')}<span>${tr('先裁去姓名和学号。选区只会交给当前 Mac 上运行的本机识别服务。','Crop out names and IDs. The selected area is read on this Mac.')}</span></p>
      ${btn('read','read',tr('读题并生成模型','Read & build model'))}
      <div id="capture-status" role="status" aria-live="polite"></div>`
    root.replaceChildren(host)
    const $=s=>host.querySelector('#capture-'+s)
    const picture=$('canvas'),board=picture.parentElement,frame=$('crop'),read=$('read')
    const originalLabel=read.lastElementChild.textContent
    const status=(state,message='')=>{
      $('status').dataset.state=state
      $('status').textContent=message
      host.setAttribute('aria-busy',String(state==='busy'))
      onBusy?.(state==='busy')
      read.disabled=state==='busy'||!hasImage
      read.hidden=!hasImage
      read.lastElementChild.textContent=state==='busy'?tr('识别中…','Reading…'):state==='error'?tr('重新识别','Try again'):state==='done'?tr('再次识别','Read again'):originalLabel
    }
    function invalidate(){
      job++;request?.abort();request=null
      if(objectURL){URL.revokeObjectURL(objectURL);objectURL=null}
    }
    function changed(){
      invalidate()
      status('ready')
      onDirty?.()
    }
    function showImage(value){
      hasImage=value
      $('preview').hidden=!value
      $('sample').hidden=value
      $('trio').hidden=value
    }
    function draw(){
      const {l,t,r,b}=crop
      for(const [key,v] of Object.entries({left:l,right:r,top:t,bottom:b}))board.style.setProperty('--'+key,v*100+'%')
      frame.style.left=l*100+'%';frame.style.top=t*100+'%'
      frame.style.width=(r-l)*100+'%';frame.style.height=(b-t)*100+'%'
      frame.setAttribute('aria-label',tr('选区','Selection')+' '+Math.round((r-l)*picture.width)+' × '+Math.round((b-t)*picture.height))
    }
    function orient(){
      board.style.width='min(100%, '+(360*picture.width/picture.height)+'px)'
      draw()
    }
    function clear(){
      drag=null
      showImage(false)
      picture.width=picture.height=1
      crop=full()
      changed()
    }
    $('clear').onclick=()=>{clear();$('choose').focus()}
    $('reset').onclick=()=>{crop=full();draw();changed()}
    $('rotate').onclick=()=>{
      const temp=canvas(picture.height,picture.width),ctx=temp.getContext('2d')
      ctx.translate(temp.width,0);ctx.rotate(Math.PI/2);ctx.drawImage(picture,0,0)
      picture.width=temp.width;picture.height=temp.height
      picture.getContext('2d').drawImage(temp,0,0)
      temp.width=temp.height=1
      crop={l:1-crop.b,r:1-crop.t,t:crop.l,b:crop.r}
      orient();changed()
    }
    async function load(file,example=false){
      if(!file&&!example)return
      clear()
      const key=job
      status('busy',tr('正在载入…','Loading image…'))
      if(file&&(!file.size||file.size>25*1024*1024||/svg/i.test(file.type)||!/^image\//i.test(file.type))){
        status('error',tr('请选择 25 MB 以内的照片或截图。','Choose a photo or screenshot up to 25 MB.'))
        return
      }
      const img=new Image()
      try{
        if(file)objectURL=URL.createObjectURL(file)
        img.src=example?(example==='trio'?'/assets/photo-trio.png':'/assets/photo-example.png'):objectURL
        await img.decode()
        if(job!==key||destroyed)return
        const w=img.naturalWidth,h=img.naturalHeight
        if(!w||!h||w*h>66000000)throw Error('dimensions')
        const scale=Math.min(1,3000/Math.max(w,h))
        picture.width=Math.max(1,Math.round(w*scale));picture.height=Math.max(1,Math.round(h*scale))
        const ctx=picture.getContext('2d')
        ctx.fillStyle='#fff';ctx.fillRect(0,0,picture.width,picture.height)
        ctx.imageSmoothingQuality='high';ctx.drawImage(img,0,0,picture.width,picture.height)
        showImage(true);orient();status('ready')
        if(example==='trio')read.click()
      }catch{
        if(job===key)status('error',example?tr('示例未载入。请刷新页面后重试。','Sample unavailable. Refresh and try again.'):tr('此图无法读取。请换用 JPG 或 PNG 截图。','Could not open the image. Try a JPEG or PNG screenshot.'))
      }finally{
        if(job===key&&objectURL){URL.revokeObjectURL(objectURL);objectURL=null}
      }
    }
    $('take').onclick=()=>$('camera').click()
    $('choose').onclick=()=>$('file').click()
    $('sample').onclick=()=>load(null,true)
    $('trio').onclick=()=>load(null,'trio')
    for(const source of ['camera','file'])$(source).onchange=e=>{
      const img=e.target.files[0];e.target.value='';load(img)
    }
    host.ondragover=e=>{e.preventDefault();e.dataTransfer.dropEffect='copy'}
    host.ondrop=e=>{e.preventDefault();load(e.dataTransfer.files[0])}

    function shift(pos,corner,dx,dy){
      const next={...pos}
      if(!corner){
        dx=clamp(dx,-pos.l,1-pos.r);dy=clamp(dy,-pos.t,1-pos.b)
        next.l+=dx;next.r+=dx;next.t+=dy;next.b+=dy
      }else{
        const minW=Math.min(1,48/board.clientWidth),minH=Math.min(1,48/board.clientHeight)
        if(corner.includes('w'))next.l=clamp(pos.l+dx,0,pos.r-minW)
        else next.r=clamp(pos.r+dx,pos.l+minW,1)
        if(corner.includes('n'))next.t=clamp(pos.t+dy,0,pos.b-minH)
        else next.b=clamp(pos.b+dy,pos.t+minH,1)
      }
      if(Object.keys(next).every(k=>next[k]===crop[k]))return
      crop=next;draw()
      if(!drag||!drag.dirty){changed();if(drag)drag.dirty=true}
    }
    frame.onpointerdown=e=>{
      if(drag||e.button!==0||!e.target.matches('button'))return
      drag={x:e.clientX,y:e.clientY,id:e.pointerId,corner:e.target.dataset.corner,initial:crop}
      e.target.setPointerCapture(e.pointerId)
    }
    frame.onpointermove=e=>{
      if(drag?.id!==e.pointerId)return
      shift(drag.initial,drag.corner,(e.clientX-drag.x)/board.clientWidth,(e.clientY-drag.y)/board.clientHeight)
    }
    frame.onlostpointercapture=frame.onpointercancel=frame.onpointerup=e=>{if(drag?.id===e.pointerId)drag=null}
    frame.onkeydown=e=>{
      const direction={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key]
      if(!direction)return
      e.preventDefault()
      const amount=e.shiftKey ? .05 : .01
      shift(crop,e.target.dataset.corner,direction[0]*amount,direction[1]*amount)
    }
    read.onclick=async()=>{
      if(!hasImage||read.disabled||drag)return
      // Do not send a photo to a remote origin, even with a stale tab.
      if(location.protocol!=='http:'||location.hostname!=='127.0.0.1')return
      invalidate()
      const key=job,ctrl=request=new AbortController()
      const current=()=>key===job&&!destroyed
      status('busy',tr('正在识别选区…','Reading selection…'))
      let timer
      try{
        const x=Math.round(crop.l*picture.width),y=Math.round(crop.t*picture.height)
        const w=Math.round(crop.r*picture.width)-x,h=Math.round(crop.b*picture.height)-y
        if(Math.min(w,h)<30){
          status('error',tr('选区太小，请扩大选区或换用清晰照片。','Selection too small. Enlarge it or use a clearer photo.'));return
        }
        const k=Math.min(1,2100/Math.max(w,h))
        const tile=canvas(Math.round(w*k),Math.round(h*k)),ctx=tile.getContext('2d')
        ctx.imageSmoothingQuality='high'
        ctx.drawImage(picture,x,y,w,h,0,0,tile.width,tile.height)
        const features=inspect(tile)
        if(!features){
          status('error',tr('选区空白或对比度太低。请重新裁剪或换图。','The selection looks blank or too faint. Adjust the crop or choose another photo.'));return
        }
        let blob
        for(const quality of [.91,.79,.62,.45]){
          blob=await new Promise(resolve=>tile.toBlob(resolve,'image/jpeg',quality))
          if(!current())return
          if(blob?.size&&blob.size<2500000)break
        }
        tile.width=tile.height=1
        if(!blob?.size||blob.size>=2500000||blob.type!=='image/jpeg'){
          status('error',tr('图片过大，请缩小选区。','Image too large. Try a smaller selection.'));return
        }
        timer=setTimeout(()=>ctrl.abort(),30000)
        const r=await fetch('/api/recognize',{method:'POST',credentials:'same-origin',
          headers:{'Content-Type':'image/jpeg','X-Session-Id':window.photoSession},body:blob,signal:ctrl.signal})
        const data=await r.json().catch(()=>null)
        if(!current())return
        if(!r.ok){
          const msg=r.status===401||r.status===409?tr('登录已失效，请刷新页面重新登录。','Session ended. Refresh the page and sign in again.'):
            r.status===429?tr('识别请求较多，请稍等后重试。','Too many requests. Wait a moment and try again.'):
            r.status===422?tr('没有读到题干。请调整选区或手动输入。','No question text found. Adjust the crop or type the question.'):
            r.status===503?tr('本机识别暂时不可用，请直接输入题目。','Local recognition is unavailable. Type the question instead.'):
            typeof data?.error==='string'?data.error:tr('识别失败，请稍后重试。','Unable to read this selection. Try again.')
          status('error',msg);return
        }
        if(typeof data?.text!=='string'||!data.text.trim()){
          status('error',tr('没有读到题干，请旋转、重选或手动输入。','No text found. Rotate, adjust the crop, or type the question.'));return
        }
        status('done',tr('已读题。可以调整选区后重试。','Read complete. You can crop and retry.'))
        onRead?.({text:data.text,boxes:data.boxes||[],features})
      }catch{
        if(current())status('error',tr('未能完成识别，请检查本机服务。','Could not finish reading. Check the local service and try again.'))
      }finally{
        clearTimeout(timer)
        if(current())request=null
      }
    }
    status('ready')
    return {destroy(){
      destroyed=true;invalidate();drag=null
      picture.width=picture.height=1;host.remove()
    }}
  }
})()
