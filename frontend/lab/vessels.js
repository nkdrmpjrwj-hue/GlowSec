// One optical bench, generated from the group's specimen, vessel and measurements.
// Each beaker has a viewport of its own. Rotating it never hides a neighbouring group.
import * as T from 'three'
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
const clamp=(v,min,max)=>Math.max(min,Math.min(max,Number(v)||0))
const tau=Math.PI*2
const vec=(...args)=>new T.Vector3(...args)
const style=(el,css)=>Object.assign(el.style,css)
function randomSequence(){
 let seed=2349
 return ()=>((seed=1664525*seed+1013904223>>>0)/4294967296)
}
function skin(base,edge,alpha,fresnel=.5){
 return new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,
  uniforms:{base:{value:new T.Color(base)},edge:{value:new T.Color(edge)},alpha:{value:alpha},fresnel:{value:fresnel}},
  vertexShader:`
    varying vec3 N; varying vec3 P;
    void main(){
      N=normalMatrix*normal;P=position;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
  fragmentShader:`
    varying vec3 N; varying vec3 P;
    uniform vec3 base,edge; uniform float alpha,fresnel;
    void main(){
      vec3 n=normalize(N);
      float f=pow(1.-abs(n.z),2.6);
      float a=pow(max(0.,dot(n,normalize(vec3(-.72,.12,.68)))),130.);
      float b=pow(max(0.,dot(n,normalize(vec3(.91,-.02,.43)))),275.);
      float light=(a+b)*smoothstep(-1.4,-.42,P.y);
      vec3 tint=mix(base,edge,.11+.72*f)+light*vec3(.67,.92,1.);
      gl_FragColor=vec4(tint,min(.98,alpha+fresnel*f+light*.55)*(gl_FrontFacing?1.:.55));
      #include <colorspace_fragment>
    }`
 })
}
function laboratory(canvas,context,cell,isTube,draw){
 const renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true,powerPreference:'low-power'})
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,2))
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-2,2,2,-2,.2,40)
 scene.add(new T.HemisphereLight(0xf5ffff,0x35789f,1.45))
 function key(c,i,x,y,z){
   const l=new T.DirectionalLight(c,i);l.position.set(x,y,z);scene.add(l)
 }
 key(0xfff4d2,2.05,-4,6,7)
 key(0x74fff3,1.4,1,5,-4)
 key(0x92beff,1.0,5,-2,1)
 const rig=new T.Group()
 scene.add(rig)
 const mesh=(parent,g,m,x=0,y=0,z=0,order=0)=>{
   const obj=new T.Mesh(g,m)
   obj.renderOrder=order;obj.position.set(x,y,z);parent.add(obj);return obj
 }
 const paint=(color,shininess=28)=>new T.MeshPhongMaterial({color,shininess,specular:0x315257})
 const clear=(color,opacity)=>new T.MeshBasicMaterial({color,opacity,transparent:true,depthWrite:false,side:T.DoubleSide})
 const sphere=new T.SphereGeometry(1,28,20)
 const oval=(parent,mat,x,y,z,w,h=w,d=w,order=0)=>{
   const obj=mesh(parent,sphere,mat,x,y,z,order);obj.scale.set(w,h,d);return obj
 }
 const torus=(r,y,w,mat,order)=>{mesh(rig,new T.TorusGeometry(r,w,8,80),mat,0,y,0,order).rotation.x=Math.PI/2}
 const R=isTube?.61:1.09,top=isTube?1.52:1.16,bottom=isTube?-1.52:-1.16,surface=isTube?.94:.77
 const liquidR=R-.042
 function wall(radius,low,high,glass,order){
  const line=[]
  const fillet=isTube?radius:.11
  for(let i=0;i<=14;i++){
   const theta=i*Math.PI/28
   line.push(new T.Vector2(radius-fillet+fillet*Math.sin(theta),low+fillet*(1-Math.cos(theta))))
  }
  line.push(new T.Vector2(radius,high))
  return mesh(rig,new T.LatheGeometry(line,72),glass,0,0,0,order)
 }
 wall(R,bottom,top,skin(0x56a8b4,0xd6f9ff,.026,.52),7)
 const solution=skin(0x1794ae,0x8afced,.17,.18)
 wall(liquidR,bottom+.075,surface,solution,4)
 const rim=clear(0xc9fffd,.82)
 torus(R,top,.027,rim,10)
 torus(R-.014,top-.048,.009,clear(0x67afbe,.58),9)
 if(!isTube){
  torus(R-.056,bottom+.026,.029,clear(0x83d1dd,.62),9)
  torus(R-.012,bottom+.09,.014,rim,9)
  const floor=mesh(rig,new T.CircleGeometry(R-.09,72),clear(0x50c9d8,.13),0,bottom+.08,0,1)
  floor.rotation.x=-Math.PI/2
 }
 torus(liquidR,surface,.014,clear(0x73fff0,.81),5)
 const topWater=mesh(rig,new T.CircleGeometry(liquidR,72),clear(0x54d9d9,.16),0,surface,0,5)
 topWater.rotation.x=-Math.PI/2
 // Graduation marks only, never a scale of invented measurements.
 const marks=[]
 for(let i=0;i<11;i++){
   const y=-.78+i*(top-.21+.78)/10, length=(i%2===0?.25:.135)/(isTube?.82:1)
   for(let j=0;j<5;j++)for(let k=0;k<2;k++){
     const a=.43+(j+k)*length/5
     marks.push(-R*Math.sin(a),y,R*Math.cos(a))
   }
 }
 const grad=new T.BufferGeometry()
 grad.setAttribute('position',new T.Float32BufferAttribute(marks,3))
 const ticks=new T.LineSegments(grad,new T.LineBasicMaterial({transparent:true,color:0xd8fcff,opacity:.76,depthWrite:false}))
 ticks.renderOrder=10;rig.add(ticks)
 const sample=new T.Group(),core=new T.Group()
 sample.position.y=isTube?-.15:-.23
 rig.add(sample); sample.add(core)
 const random=randomSequence()
 if(cell==='tissue'){
   sample.rotation.z=isTube?-.14:-.36
   const w=isTube?.385:.49,h=isTube?1.61:1.37
   const body=new T.MeshPhongMaterial({color:0xf4ce74,shininess:13,specular:0x603c1c})
   mesh(core,new RoundedBoxGeometry(w,h,w*.88,4,.062),body)
   const flecks=new T.InstancedMesh(new T.SphereGeometry(1,5,4),paint(0xc59748),120)
   const m=new T.Object3D()
   for(let i=0;i<120;i++){
    const a=(i%4)*Math.PI/2
    const x=w*(random()-.5)*.76,r=.005+random()*.011
    m.position.set(x*Math.cos(a)+w*.5*Math.sin(a),(random()-.5)*h*.91,.88*(-x*Math.sin(a)+w*.5*Math.cos(a)))
    m.scale.set(r,r*1.28,r);m.updateMatrix()
    flecks.setMatrixAt(i,m.matrix)
   }
   core.add(flecks)
 }else{
   const ratio=isTube?.67:1
   sample.scale.setScalar(ratio)
   const nucleus=paint(0xa476e4),nucleolus=paint(0x614399)
   if(cell==='plant'){
     sample.rotation.y=-.12
     mesh(sample,new RoundedBoxGeometry(1.29,1.29,.93,5,.12),skin(0x278b72,0x9cf79c,.10,.65),0,0,0,3)
     const edges=new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(1.26,1.26,.90)),new T.LineBasicMaterial({color:0x8ffbb4,transparent:true,opacity:.67,depthWrite:false}))
     edges.renderOrder=3;sample.add(edges)
     mesh(core,new RoundedBoxGeometry(1.235,1.235,.865,5,.17),skin(0x34c792,0xabffe3,.13,.69),0,0,0,2)
     mesh(core,new RoundedBoxGeometry(.87,.83,.64,6,.25),paint(0x2b9ead),-.095,-.06,.015)
     const leaf=paint(0x97d848)
     for(let j=0;j<14;j++){
      const a=j*tau/14
      oval(core,leaf,.51*Math.sin(a),.51*Math.cos(a),j%2?.30:-.30,.113,.058,.044).rotation.z=-a
     }
   }else{
     oval(core,skin(0xfd6c83,0xffb599,.27,.87),0,0,0,.67,.64,.64,2)
     const organelles=paint(0xffb48b)
     for(let j=0;j<15;j++){
       const a=tau*j/15
       oval(core,organelles,.48*Math.sin(a),.43*Math.cos(a),(random()-.5)*.66,.088,.04,.04).rotation.z=-a
     }
   }
   const x=cell==='plant'?.305:.08,y=cell==='plant'?.15:.03,z=cell==='plant'?.27:.09
   const rad=cell==='plant'?.155:.28
   oval(core,nucleus,x,y,z,rad)
   oval(core,nucleolus,x+.006,y+.015,z+rad*.83,rad*.34)
 }
 // Solute particles occupy the bath only. Their density is relative, not a particle count.
 const dots=new T.InstancedMesh(new T.SphereGeometry(1,7,5),new T.MeshBasicMaterial({color:0xffc56c}),96)
 rig.add(dots)
 const dot=new T.Object3D()
 for(let i=0;i<96;i++){
  const a=tau*random(),rad=liquidR*(.79+random()*.17)
  dot.position.set(rad*Math.sin(a),-.85+random()*(surface+.81),rad*Math.cos(a))
  dot.scale.setScalar((.009+random()*.011)*(isTube?.84:1));dot.updateMatrix()
  dots.setMatrixAt(i,dot.matrix)
 }
 // Blue arrows show net movement through the specimen boundary. No net arrow at equilibrium.
 const arrowMat=new T.MeshBasicMaterial({color:0x91faff,transparent:true,depthTest:false,depthWrite:false})
 const arrows=[]
 for(const dir of [-1,1]){
  const arrow=new T.Group()
  const scale=isTube?.73:1
  mesh(arrow,new T.CylinderGeometry(.016,.016,.23,7),arrowMat,0,-.042,0,11)
  mesh(arrow,new T.ConeGeometry(.065,.127,14),arrowMat,0,.111,0,11)
  arrow.scale.setScalar(scale)
  arrows.push({dir,arrow}); scene.add(arrow)
 }
 const ctrl=new OrbitControls(camera,canvas)
 ctrl.enablePan=false;ctrl.enableDamping=false;ctrl.zoomSpeed=.67;ctrl.rotateSpeed=.53
 ctrl.minZoom=.76;ctrl.maxZoom=2.35
 ctrl.minPolarAngle=.65;ctrl.maxPolarAngle=1.94
 function resetView(){
   camera.zoom=1;camera.position.set(2.6,3.05,10)
   ctrl.target.set(0,0,0);ctrl.update();camera.updateProjectionMatrix();draw()
 }
 ctrl.addEventListener('change',draw)
 resetView()
 function resize(w,h){
   renderer.setSize(w,h,false)
   renderer.setScissorTest(true)
 }
 function keypress(key){
   if(key==='0')return resetView()
   if(key==='+'||key==='='||key==='-'){
    camera.zoom=clamp(camera.zoom*(key==='-'?.86:1.16),ctrl.minZoom,ctrl.maxZoom)
    camera.updateProjectionMatrix()
   }else{
    const s=new T.Spherical().setFromVector3(camera.position)
    s.phi+=key==='ArrowUp'?-.13:key==='ArrowDown'?.13:0
    s.theta+=key==='ArrowLeft'?-.18:key==='ArrowRight'?.18:0
    camera.position.setFromSpherical(s)
   }
   ctrl.update();draw()
 }
 function paintVessel({x,y,w,h},state,phase,fullH){
   const aspect=w/h,half=Math.max(isTube?1.78:1.72,(isTube?.78:1.27)/aspect)
   camera.left=-half*aspect;camera.right=half*aspect;camera.top=half;camera.bottom=-half;camera.updateProjectionMatrix()
   const change=clamp(state.change,-.25,.25)
   const strength=clamp(state.strength,0,1)
   const size=1+(cell==='plant'?Math.min(.041,change):change)
   core.scale.setScalar(size)
   if(cell==='tissue'){
     core.scale.y=1+change*.7
     // Keep the lower end resting on the vessel floor as the specimen changes.
     const tilt=Math.abs(sample.rotation.z)
     const extent=((isTube?1.61:1.37)*core.scale.y*Math.cos(tilt)+(isTube?.385:.49)*size*Math.sin(tilt))*.5
     sample.position.y=bottom+(isTube?.225:.113)+extent
   }
   dots.count=Math.round(96*strength*(isTube?.55:1))
   solution.uniforms.alpha.value=.12+.068*strength
   const outward=state.scene==='strong',direction=outward?1:-1
   for(const {dir,arrow} of arrows){
     arrow.visible=outward||state.scene==='weak'
     const offset=(cell==='tissue'?(isTube?.255:.32):(isTube?.43:.65))*size
     const travel=(phase-.5)*direction*(isTube?.128:.23)
     arrow.position.set(dir*(offset+travel),sample.position.y,0).applyQuaternion(camera.quaternion)
     arrow.quaternion.copy(camera.quaternion);arrow.rotateZ(-dir*direction*Math.PI/2)
   }
   renderer.setViewport(x,fullH-y-h,w,h)
   renderer.setScissor(x,fullH-y-h,w,h)
   renderer.render(scene,camera)
 }
 function dispose(){
  ctrl.dispose()
  const used=new Set()
  scene.traverse(obj=>{
   for(const r of [obj.geometry,obj.material,obj.isInstancedMesh?obj:null])if(r&&!used.has(r)){used.add(r);r.dispose()}
  })
   renderer.dispose()
   if(!context.isContextLost())renderer.forceContextLoss()
 }
 return {resetView,resize,paintVessel,dispose,keypress}
}

// A full experiment schematic stays available when WebGL is absent or the context is lost.
function schematic(canvas,cell,isTube){
 const pen=canvas.getContext('2d')
 const ratio=Math.min(devicePixelRatio||1,2)
 const resize=(w,h)=>{canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);pen.setTransform(ratio,0,0,ratio,0,0)}
 const paintVessel=({x,y,w,h},state,phase)=>{
  pen.save()
  pen.clearRect(x,y,w,h)
  pen.translate(x+w/2,y+h/2)
  const unit=Math.min(w/(isTube?1.73:2.62),h/(isTube?3.62:3.22))
  pen.scale(unit,unit)
  const R=isTube?.61:1.09,half=isTube?1.45:1.23
  pen.beginPath();pen.moveTo(-R,-half);pen.lineTo(-R,half-(isTube?R:0))
  if(isTube)pen.arc(0,half-R,R,Math.PI,0,true)
  else pen.lineTo(R,half)
  pen.lineTo(R,-half)
  pen.strokeStyle='#d2f7ff';pen.lineWidth=.024;pen.stroke()
  pen.clip()
  pen.fillStyle='#197183';pen.fillRect(-R,-.72,2*R,2.5)
  const rand=randomSequence()
  pen.fillStyle='#ffd07e'
  for(let i=0;i<Math.round(94*clamp(state.strength,0,1));i++){
   pen.beginPath();pen.arc((rand()-.5)*R*1.92,rand()*1.78-.66,.018,0,tau);pen.fill()
  }
  const side=isTube?.43:.68, size=side*(1+clamp(state.change,-.25,cell==='plant'?.02:.25))
  pen.translate(0,.15)
  if(cell==='tissue'){
   pen.fillStyle='#f6d78d';pen.fillRect(-size*.36,-size*1.1,size*.72,size*2.2)
  }else if(cell==='plant'){
   pen.strokeStyle='#cdffac';pen.lineWidth=.043;pen.strokeRect(-side,-side,side*2,side*2)
   pen.fillStyle='#65d6a7';pen.fillRect(-size,-size,size*2,size*2)
   pen.fillStyle='#158592';pen.fillRect(-size*.7,-size*.68,size*1.19,size*1.36)
  }else{
   pen.beginPath();pen.fillStyle='#ec8495';pen.arc(0,0,size,0,tau);pen.fill()
   pen.beginPath();pen.fillStyle='#764cb3';pen.arc(0,0,size*.44,0,tau);pen.fill()
  }
  if(state.scene==='weak'||state.scene==='strong'){
   const sign=state.scene==='weak'?-1:1
   for(const dir of [-1,1]){
    const xx=dir*(size*(cell==='tissue'?.4:1)+sign*(phase-.5)*.15)
    pen.strokeStyle='#acfbff';pen.lineWidth=.032
    pen.beginPath();pen.moveTo(xx-dir*sign*.18,0);pen.lineTo(xx+dir*sign*.14,0)
    pen.moveTo(xx+dir*sign*.04,-.067);pen.lineTo(xx+dir*sign*.14,0);pen.lineTo(xx+dir*sign*.04,.067);pen.stroke()
   }
  }
  pen.restore()
 }
 return {paintVessel,resize,resetView(){},dispose(){},keypress(){}}
}

window.createVessels=function(container,{cell,groups,en=false,vessel='beaker'}){
 if(!Array.isArray(groups)||!groups.length)throw new TypeError('Provide the groups for this experiment')
 const n=groups.length, isTube=vessel==='tube'
 const root=document.createElement('div')
 root.className='vessels-display'
 style(root,{position:'relative',overflow:'hidden',width:'100%',height:'100%',minHeight:'150px',isolation:'isolate',background:'radial-gradient(ellipse at 50% 45%, #13505d, #062934 90%)',color:'#e5ffff',fontFamily:'inherit'})
 const entries=groups.map((g,i)=>{
   const item=document.createElement('div')
   item.className='vessel-panel'
   style(item,{position:'absolute',display:'flex',justifyContent:'center',alignItems:'start',pointerEvents:'none',borderRadius:'14px',boxSizing:'border-box'})
   const label=document.createElement('div')
   label.className='vessel-label'
   style(label,{display:'flex',alignItems:'center',whiteSpace:'nowrap',borderRadius:'50px',background:'#03252dcc',border:'1px solid #59939377',maxWidth:'100%',minWidth:'0',lineHeight:'1.2',fontVariantNumeric:'tabular-nums'})
   const name=document.createElement('span'),value=document.createElement('span')
   style(name,{display:'inline-block',color:'#9af3d3',fontWeight:'750'})
   style(value,{fontWeight:'560',textOverflow:'ellipsis',overflow:'hidden'})
   label.append(name,value);item.append(label);root.append(item)
   return {item,label,name,value}
 })
 container.replaceChildren(root)
 let canvas,display,width,height,cells=[],tid=0,removed=false,active=true,states=groups.map(g=>({...g})),seen=false
 const motion=window.matchMedia('(prefers-reduced-motion: reduce)')
 function mount(flat=false){
   canvas?.remove()
   canvas=document.createElement('canvas')
   style(canvas,{position:'absolute',inset:'0',display:'block',width:'100%',height:'100%',outlineOffset:'-4px',zIndex:'1'})
   root.append(canvas)
   let gl
   if(!flat)try{gl=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'})}catch{}
   if(gl){
     try{display=laboratory(canvas,gl,cell,isTube,requestDraw)}
     catch{return mount(true)}
     canvas.tabIndex=0
     canvas.setAttribute('aria-label',en?'3D comparison. Drag to rotate, pinch to zoom, double click to reset.':'三维对比。拖动旋转，双指缩放，双击复位。')
     canvas.addEventListener('dblclick',display.resetView)
     canvas.addEventListener('keydown',e=>{
       if(['ArrowRight','ArrowLeft','ArrowUp','ArrowDown','0','-','+','='].includes(e.key)){
         e.preventDefault();display.keypress(e.key)
       }
     })
     canvas.addEventListener('webglcontextlost',e=>{
       if(removed)return
       e.preventDefault()
       display.dispose();mount(true);measure()
     },{once:true})
   }else{
     display=schematic(canvas,cell,isTube)
     canvas.setAttribute('aria-label',en?'2D comparison diagram':'二维实验对比图')
   }
   root.dataset.mode=gl?'3d':'2d'
   container.dataset.vesselMode=root.dataset.mode
 }
 function measure(){
   const w=root.clientWidth,h=root.clientHeight
   if(removed||!h||!w)return
   width=w;height=h
   const cols=(n>3&&w/n<Math.max(111,h*(isTube?.47:.54)))?Math.ceil(n/2):n
   const rows=Math.ceil(n/cols)
   cells=entries.map(({item,label},i)=>{
     const row=Math.floor(i/cols),count=Math.min(cols,n-row*cols)
     const offset=(cols-count)*.5
     const x1=Math.round(w*((i%cols)+offset)/cols),x2=Math.round(w*((i%cols)+1+offset)/cols)
     const y1=Math.round(h*row/rows),y2=Math.round(h*(row+1)/rows)
     const wide=x2-x1,high=y2-y1,tiny=wide<111
     const pad=high<195?4:10,bar=high<195?26:31
     style(item,{left:x1+3+'px',top:y1+3+'px',width:wide-6+'px',height:high-6+'px',paddingTop:pad+'px'})
     style(label,{fontSize:(tiny?10:wide<148?12:14)+'px',padding:tiny?'4px 6px':'5px 10px',gap:tiny?'4px':'8px'})
     return {x:x1,y:y1+bar+pad,w:wide,h:Math.max(1,high-bar-pad-2)}
   })
   display.resize(w,h)
   requestDraw()
 }
 function requestDraw(){
   if(tid||removed||!active)return
   tid=requestAnimationFrame(refresh)
 }
 function refresh(ts){
   tid=0
   if(removed||!active||!width||!height)return
   let animate=false
   for(let i=0;i<n;i++){
    const st=states[i],moving=!motion.matches&&st.playing&&(st.scene==='weak'||st.scene==='strong')
    const phase=moving?(ts%1470)/1470:.5
    animate=animate||moving
    display.paintVessel(cells[i],st,phase,height)
   }
   if(animate)requestDraw()
 }
 function update(next){
   if(removed)return
   for(let i=0;i<n;i++){
    const st=states[i]={...states[i],...next[i]}
    const {item,name,value,label}=entries[i]
    const gName=String(st.label??i+1)
    const gValue=st.value===null||st.value===undefined||st.value===''?'':String(st.value)+(st.unit?(st.unit==='%'?'':' ')+st.unit:'')
    if(name.textContent!==gName)name.textContent=gName
    if(value.textContent!==gValue)value.textContent=gValue
    if(!seen||item.dataset.active!==String(Boolean(st.active))){
      item.dataset.active=String(Boolean(st.active))
      style(item,{boxShadow:st.active?'inset 0 0 0 1.5px #82efc89c':'none',background:st.active?'linear-gradient(#78fbd415,transparent)':'transparent'})
      style(label,{background:st.active?'#adf0d9':'#05252fca',color:st.active?'#103a38':'#e2fcff'})
      name.style.color=st.active?'#005745':'#9af3d3'
    }
   }
   seen=true;requestDraw()
 }
 mount();update(states);measure()
 const resize=new ResizeObserver(measure)
 resize.observe(root)
 const visibility=typeof IntersectionObserver==='function'?new IntersectionObserver(es=>{
   active=es[0].isIntersecting
   if(active)requestDraw()
 }):null
 visibility?.observe(root)
 return {
  update,
  resetView(){if(!removed)display.resetView()},
  destroy(){
   if(removed)return
   removed=true;cancelAnimationFrame(tid);resize.disconnect();visibility?.disconnect()
   display.dispose();root.remove();delete container.dataset.vesselMode
  }
 }
}
