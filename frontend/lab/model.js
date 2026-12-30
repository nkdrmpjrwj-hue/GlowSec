import * as T from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {gradient,clamp} from './simulation.mjs'
const $=s=>document.getElementById(s),all=s=>[...document.querySelectorAll(s)],PI=Math.PI,V=T.Vector3
export function createModel({tr,detail,onOrbit,onLost}){
 let plant=true,compare=false,spin=false,labels=true,playing=false,redraw=true,focused=''
 let setCamera,updateTags
let seed=8851
const rand=()=>((seed=1664525*seed+1013904223>>>0)/4294967296),rr=(a,b)=>a+(b-a)*rand()
 const canvas=$('view'),vp=$('viewport')
 const render=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'})
 render.setPixelRatio(Math.min(1.85,devicePixelRatio))
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(32,1,.1,70)
 const orbit=new OrbitControls(cam,canvas)
 orbit.enablePan=false;orbit.enableDamping=true;orbit.dampingFactor=.105;orbit.rotateSpeed=.68;orbit.zoomSpeed=.68;orbit.autoRotateSpeed=1.4
 let ww=1,hh=1,base=9.8,stack=false,w=1,h=1
 canvas.addEventListener('webglcontextlost',onLost)
 function fit(){
  const ratio=cam.position.length()/base
  if(!vp.clientWidth||!vp.clientHeight)return
  ww=vp.clientWidth;hh=vp.clientHeight;stack=compare&&ww<535
  w=compare&&!stack?Math.floor(ww/2):ww
  h=stack?Math.floor(hh/2):hh
  cam.aspect=w/h;cam.updateProjectionMatrix()
  base=compare?10.4*Math.max(1,1.12/cam.aspect):10.55*Math.max(1,1.48/cam.aspect)
  if(!compare&&cam.aspect<1.25)base*=.95
  orbit.minDistance=base*.52;orbit.maxDistance=base*1.87
  cam.position.setLength(base*clamp(ratio,.52,1.87));orbit.update()
  render.setSize(ww,hh,false);redraw=true
 }
 setCamera=()=>{cam.position.set(4.1,3.6,8.3).setLength(base);cam.up.set(0,1,0);orbit.target.set(0,0,0);orbit.update();redraw=true}
 setCamera();fit();new ResizeObserver(fit).observe(vp)
 canvas.ondblclick=setCamera
 orbit.addEventListener('change',()=>redraw=true)
 orbit.addEventListener('start',()=>{spin=false;onOrbit()})
 canvas.addEventListener('keydown',e=>{
  if(!['ArrowLeft','ArrowUp','ArrowRight','ArrowDown','+','-','=','0'].includes(e.key))return
  e.preventDefault()
  if(e.key==='0')setCamera()
  else if(e.key==='-'||e.key==='+'||e.key==='=')cam.position.multiplyScalar(e.key==='-'?1.11:.9)
  else{const sph=new T.Spherical().setFromVector3(cam.position);sph.theta+=e.key==='ArrowRight'?.17:e.key==='ArrowLeft'?-.17:0;sph.phi+=e.key==='ArrowDown'?.17:e.key==='ArrowUp'?-.17:0;sph.makeSafe();cam.position.setFromSpherical(sph)}
  orbit.update();redraw=true
 })
 const group=(parent,x=0,y=0,z=0)=>{let g=new T.Group();g.position.set(x,y,z);parent.add(g);return g}
 const light=(c,intensity,x,y,z)=>{let l=new T.DirectionalLight(c,intensity);l.position.set(x,y,z);scene.add(l)}
 scene.add(new T.HemisphereLight(0xbdf8ff,0x3882a6,1.55))
 light(0xfff7e5,2.65,3,6,4);light(0x61efff,2.1,-4,2,-4);light(0x82b9ff,1.1,-3,-1,3)
 const ball=new T.SphereGeometry(1,32,22),tiny=new T.SphereGeometry(1,9,6)
 function mesh(par,geo,mat,x=0,y=0,z=0){
  let obj=new T.Mesh(geo,mat);obj.position.set(x,y,z);par.add(obj);return obj
 }
 function mat(c,shininess=52){return new T.MeshPhongMaterial({color:c,shininess,specular:0x53868a})}
 function ell(par,material,x,y,z,rx,ry=rx,rz=rx){
  const g=mesh(par,rx<.07?tiny:ball,material,x,y,z);g.scale.set(rx,ry,rz);return g
 }
 function tube(par,pts,r,material,closed=false){
  const curve=new T.CatmullRomCurve3(pts,closed)
  return mesh(par,new T.TubeGeometry(curve,Math.max(18,pts.length*2),r,7,closed),material)
 }
 function glass(col,edge,opa,amount=1,texture=0){
  return new T.ShaderMaterial({uniforms:{c:{value:new T.Color(col)},e:{value:new T.Color(edge)},opacity:{value:opa},rim:{value:amount},pattern:{value:texture}},
   transparent:true,side:T.DoubleSide,depthWrite:false,
   vertexShader:`varying vec3 n; varying vec3 eye; varying vec3 pos;
    void main(){vec4 mv=modelViewMatrix*vec4(position,1.);eye=-mv.xyz;n=normalMatrix*normal;pos=position;gl_Position=projectionMatrix*mv;}`,
   fragmentShader:`varying vec3 n; varying vec3 eye; varying vec3 pos;
    uniform vec3 c;uniform vec3 e;uniform float opacity;uniform float rim;uniform float pattern;
    void main(){
      vec3 N=normalize(n),V=normalize(eye);float nv=abs(dot(N,V));
      float f=pow(1.-nv,2.35);
      vec3 r=reflect(-V,N);
      float strip=pow(max(0.,dot(r,normalize(vec3(-.45,.75,.43)))),28.)+.48*pow(max(0.,dot(r,normalize(vec3(.85,.1,.35)))),50.);
      float d=dot(N,normalize(vec3(-.5,.8,.45)))*.32+.76;
      float tex=pattern*(sin(pos.y*109.+2.*sin(pos.z*3.)+sin(pos.x*5.))*.5+.5);
      vec3 rgb=mix(c*d,e,f*.88+.12)+strip*vec3(.81,1.,.96)+tex*.16;
      float a=clamp(opacity+rim*f+strip*.54+tex*.15,0.,1.);
      if(!gl_FrontFacing)a*=.65;
      gl_FragColor=vec4(rgb,a);
      #include <colorspace_fragment>
    }`})
 }
 function shell(par,geo,material,order){let obj=mesh(par,geo,material);obj.renderOrder=order;return obj}
 function rounded(w,h,d,r,seg=7){return new RoundedBoxGeometry(w,h,d,seg,r)}
 const plantRoot=group(scene),animalRoot=group(scene),pp=group(plantRoot),ac=group(animalRoot)
 const wall=shell(plantRoot,rounded(3.94,2.78,2.43,.37),glass(0x1cb99e,0xadffe2,.071,.93,.24),6)
 const lip=shell(plantRoot,rounded(3.81,2.65,2.30,.32),glass(0x8feac3,0xa4f3db,.026,.58),5)
 const pg=shell(pp,rounded(3.77,2.61,2.26,.35),glass(0x25c19c,0x8ffff3,.122,1.35),4)
 const vac=shell(pp,rounded(2.91,1.83,1.54,.69,10),glass(0x2594df,0x7bdcff,.485,1.15,.06),2)
 vac.position.set(-.11,.015,-.024)
 const edge=new T.MeshBasicMaterial({color:0x5cf5ca,transparent:true,opacity:.42,depthWrite:false})
 function frame(par,w,h,r,z,material){
   const points=[]
   for(let i=0;i<4;i++){
    const a=(i===0||i===3?1:-1)*(w/2-r),b=(i<2?1:-1)*(h/2-r)
    for(let j=0;j<=8;j++){const t=(i+j/8)*Math.PI/2;points.push(new V(a+Math.cos(t)*r,b+Math.sin(t)*r,z))}
   }
   let m=tube(par,points,.009,material,true);m.renderOrder=7
 }
 for(let z of [-1,1]){
  frame(plantRoot,3.70,2.54,.25,z*1.175,edge)
  frame(plantRoot,3.87,2.71,.305,z*1.005,edge)
 }
 const membraneLine=new T.MeshBasicMaterial({color:0x9fffe0,transparent:true,opacity:.68,depthWrite:false})
 for(let z of [-1,1])frame(pp,3.63,2.47,.30,z*.951,membraneLine)
 const ag=new T.SphereGeometry(1,72,56)
 const attr=ag.attributes.position
 for(let i=0;i<attr.count;i++){
  let x=attr.getX(i),y=attr.getY(i),z=attr.getZ(i)
  const f=1+.034*Math.sin(4*x+3*z)*Math.cos(4*y)+.022*Math.sin(y*6-x)
  attr.setXYZ(i,x*f*1.87,y*f*1.52,z*f*1.53)
 }
 ag.computeVertexNormals()
 const animalMembrane=shell(ac,ag,glass(0x19b8b8,0x86f7f9,.235,1.11),4)
 let ag2=shell(ac,ag,glass(0x22899a,0x77fce2,.033,.79),3);ag2.scale.setScalar(.971)
 const nuMat=mat(0xae75ea,36),nucMat=mat(0x582c9a,60),violet=mat(0xebc2ff),poreMat=mat(0x8754bd)
 function nucleus(par,x,y,z,size){
  let obj=group(par,x,y,z);obj.scale.setScalar(size)
  ell(obj,nuMat,0,0,0,.91,.93,.82)
  let shellObj=shell(obj,ball,glass(0xc295f3,0xf2c8ff,.11,.85),2);shellObj.scale.set(1,1,.91)
  ell(obj,nucMat,.32,.19,.65,.292)
  for(let i=0;i<65;i++){
    let u=rr(-1,1),t=rr(0,2*PI),r=Math.sqrt(1-u*u),k=rr(.022,.062)
    ell(obj,i%2?violet:poreMat,.909*r*Math.cos(t),.93*u,.82*r*Math.sin(t),k)
  }
  return obj
 }
 const plantNu=nucleus(pp,1.12,.17,.55,.478),animalNu=nucleus(ac,.36,.12,.31,.72)
 const chlMat=mat(0x4da730,45),discMat=mat(0x9ce458,30)
 function chl(x,y,z,az,ay=0){
  const g=group(pp,x,y,z);g.rotation.set(.17,ay,az)
  let base=ell(g,chlMat,0,0,0,.33,.147,.136)
  for(let i=-3;i<=3;i++){let k=Math.sqrt(1-Math.pow(i/4,2));ell(g,discMat,i*.075,0,.057,.027,.125*k,.092*k)}
  let sk=shell(g,ball,glass(0x85f458,0xcfff87,.12,.68),3);sk.scale.set(.355,.169,.164)
 }
 ;[[-1.19,.75,.79,-.45],[-.35,1.013,.783,.12],[.56,.93,.842,-.31],[1.53,.785,.29,.52,.78],[-1.58,-.09,.58,-1.23],[-1.19,-.85,.78,-.45],[-.25,-1.03,.49,.04],[.53,-.955,.79,.4],[1.48,-.61,.49,-.83,.46],[-.75,.98,-.8,.07],[.64,-.99,-.68,-.2],[-1.57,.514,-.37,1.27],[1.50,.08,-.54,-1.03],[.69,.944,-.8,.28],[-1.06,-.858,-.79,.21]].forEach(x=>chl(...x))
 const mMat=mat(0xe86638,50),foldMat=mat(0xffc063,33)
 function mito(par,x,y,z,az,ay,sz){
  const g=group(par,x,y,z);g.rotation.set(.15,ay,az);g.scale.setScalar(sz)
  ell(g,mMat,0,0,0,.356,.168,.157)
  let pts=[]
  for(let i=0;i<=30;i++){
   let x=i/30*.515-.258,y=.076*Math.sin(i*1.07)
   pts.push(new V(x,y,.151*Math.sqrt(1-(x/.36)**2-(y/.17)**2)))
  }
  tube(g,pts,.019,foldMat)
 }
 ;[[-.76,-.49,.937,-.6,.1,.61],[.72,-.63,.931,.36,.165,.67],[-.5,1.069,-.36,.41,.96,.75],[-1.61,-.47,-.3,.47,1.25,.83],[.6,.12,-.95,.41,0,.8]].forEach(a=>mito(pp,...a))
 ;[[-.91,.48,.82,-.51,-.11,1.04],[1.21,.35,.446,.84,.66,.95],[.15,-.97,.632,.23,.55,1.02],[-.9,-.45,.642,.808,-.44,.99],[-.49,1.06,-.11,.3,-.31,.84],[.41,.61,-.863,.24,.19,1.1],[-1.23,.08,-.665,-.62,-.61,.79],[-.73,-.82,-.75,.5,.9,.71],[1.14,-.49,-.677,-.21,.37,.7]].forEach(a=>mito(ac,...a))
 const er1=mat(0x7577c9),er2=mat(0xbb8dea),gMat=mat(0xec9a41)
 for(let j=0;j<5;j++){
  let pts=[]
  for(let i=0;i<=30;i++){
   let a=1.65+i*.091,r=.803+j*.095
   pts.push(new V(.39+r*Math.cos(a),.12+r*.89*Math.sin(a),.29+.148*Math.cos(5*a+j*.51)-.042*j))
  }
  tube(ac,pts,.056,j%2?er1:er2)
 }
 for(let i=0;i<5;i++){
   let pts=[]
   for(let j=0;j<=14;j++){let a=j/14*2-1;pts.push(new V(.6+a*.39,-.47-i*.085+a*a*.139,1.02-.052*i+.06*Math.sin(a*3)))}
   tube(ac,pts,.047,i%2?gMat:foldMat)
 }
 const ves=[mat(0x5adcc9),mat(0x5b9fb4),mat(0x57a5b2),mat(0xc788da)]
 for(let i=0;i<98;i++){
  let u=rr(-1,1),t=rr(0,2*PI),r=Math.sqrt(1-u*u),s=rr(.75,.92)
  ell(ac,ves[i%4],1.83*r*Math.cos(t)*s,1.48*u*s,1.52*r*Math.sin(t)*s,rr(.026,.094))
 }
 for(let i=0;i<82;i++){
  let x=rr(-1.5,1.5),y=rr(-1.04,1.04),z=rr(.86,1.025)*(i%2?1:-1)
  ell(pp,ves[i%3],x,y,z,rr(.014,.047))
 }
 const parts=[['wall',new V(-1.87,.982,1.089),plantRoot,'#83f3ce'],['plasma',new V(1.76,-.83,1.009),pp,'#b3ffe7'],['vacuole',new V(-.45,-.34,.70),pp,'#8ad7ff'],['nucleus',new V(1.26,.31,.92),pp,'#d4a7ff']]
 const others=[['plasma',new V(-1.45,.83,.51),ac,'#b3ffe7'],['mito',new V(.15,-.97,.645),ac,'#ffbc66'],['nucleus',new V(.58,.29,.925),ac,'#d4a7ff'],['cyto',new V(-1.23,-.66,.05),ac,'#7de0ea']]
 const names={wall:['细胞壁','Cell wall'],plasma:['细胞膜','Cell membrane'],vacuole:['中央液泡','Vacuole'],nucleus:['细胞核','Nucleus'],mito:['线粒体','Mitochondrion'],cyto:['细胞质','Cytoplasm']}
 updateTags=()=>{
  const data=plant?parts:others
  $('tags').innerHTML=data.map(([id,,,c])=>`<button class="tag" data-id="${id}" style="--tag:${c}"><i></i>${tr(...names[id])}</button>`).join('')
  all('#tags [data-id]').forEach(b=>{b.classList.toggle('target',b.dataset.id===focused);b.onclick=()=>detail(b.dataset.id)})
  $('overlay').innerHTML=data.map(([,,,c])=>`<g><path fill="none" stroke="${c}" opacity=".77" stroke-width="1.15"/><circle fill="#08293c" stroke="${c}" stroke-width="1.9" r="3.5"/></g>`).join('')
  redraw=true
 }
 function placeLabels(){
  if(!labels||compare)return
  const v=new V()
  const data=(plant?parts:others).map(([,point,obj],i)=>{
    v.copy(point).applyMatrix4(obj.matrixWorld).project(cam)
    return {i,x:ww/2*(1+v.x),y:hh/2*(1-v.y)}
  }).sort((a,b)=>a.x-b.x)
  for(let side=0;side<2;side++){
   data.slice(2*side,2*side+2).sort((a,b)=>a.y-b.y).forEach(({i,x,y},n)=>{
    const layer=$('tags').children[i],g=$('overlay').children[i]
    const width=layer.offsetWidth,small=ww<530
    const left=side?ww-width-ww*.039:ww*.039
    let ty=clamp(y+(n?52:-52),n?hh*.61:Math.max(75,hh*.20),n?hh-.19*hh:hh*.37)
    if(small)ty=n?hh-63:73
    const anchor=left+(side?0:width)
    layer.style.transform=`translate(${left}px,${ty-layer.offsetHeight/2}px)`
    let end=anchor+(side?-1:1)*Math.min(23,Math.abs(x-anchor)/3)
    g.children[0].setAttribute('d',`M${x} ${y}L${end} ${ty}H${anchor}`)
    g.children[1].setAttribute('cx',x);g.children[1].setAttribute('cy',y)
    layer.hidden=(x<0||x>ww||y<0||y>hh);g.style.display=layer.hidden?'none':''
   })
  }
 }

 const droplet=new T.SphereGeometry(1,10,7)
 function swarm(max,color,lit,order){
   let m=new T.InstancedMesh(droplet,new T.MeshPhongMaterial({color,emissive:lit,shininess:40,transparent:true,opacity:.96,depthWrite:false}),max)
   scene.add(m);m.renderOrder=order;m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage)
   return m
 }
 const solutes=swarm(140,0xffb24b,0x9b4110,0),water=swarm(240,0x68eaff,0x2cacdd,8)
 const marker=new T.Object3D()
 function pushTo(m,x,y,z,r){
  marker.position.set(x,y,z);marker.scale.setScalar(r);marker.updateMatrix();m.setMatrixAt(m.count++,marker.matrix)
 }
 const specks=[]
 while(specks.length<140){
   let x=rr(-4.9,4.9),y=rr(-2.9,2.9),z=rr(-2.95,1.95)
   if(Math.abs(x)<2.36&&Math.abs(y)<1.99&&Math.abs(z)<1.89)continue
   specks.push([x,y,z,rr(.023,.053)])
 }
 const paths=[]
 for(let dir of [-1,1])for(let i=0;i<23;i++){
   const which=i%3,side=(i%2?1:-1)
   let x=rr(-.80,.80),y=rr(-.67,.67),z=rr(-.79,.79)
   if(which===0)x=side;else if(which===1)y=side;else z=side
   paths.push({x,y,z,dir,seed:rand(),i,which})
 }
 const pos=new Float32Array(320*3)
 for(let i=0;i<pos.length;i+=3){pos[i]=rr(-6,6);pos[i+1]=rr(-4,4);pos[i+2]=rr(-3.3,-1.9)}
 let geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(pos,3));let stars=new T.Points(geo,new T.PointsMaterial({color:0x91eceb,transparent:true,opacity:.41,size:.023}));scene.add(stars)
 function animateParticles(t,v,c,plant){
  const g=gradient(v,c,plant),a=Math.abs(g),size=Math.cbrt(v)
  water.count=0; solutes.count=0
  specks.slice(0,Math.floor(68*c)).forEach(([x,y,z,r],i)=>pushTo(solutes,x+.09*Math.sin(t*1.3+i),y+.089*Math.cos(i*2+t),z+.07*Math.sin(i+t),r))
  for(let path of paths){
    const {x,y,z,dir,i,which}=path
    const favor=(g>0?dir===-1:dir===1)
    const bias=Math.min(1,2.9*a),flux=11+(favor?12:-7)*bias
    if(i>=flux)continue
    const frac=(t*.515+path.seed)%1,f=dir>0?frac:1-frac
    let localScale=size
    let px,py,pz,off
    if(plant){
     off=(f-.38)*1.72
     px=x*(1.87*localScale+(which===0?off:0));py=y*(1.29*localScale+(which===1?off:0));pz=z*(1.115*localScale+(which===2?off:0))
    }else{
     const d=1/Math.hypot(x,y,z)
     off=(f-.38)*1.27
     px=x*d*1.87*(localScale+off);py=y*d*1.52*(localScale+off);pz=z*d*1.53*(localScale+off)
    }
    let rad=Math.min(1,frac*7,(1-frac)*7)*.043*clamp(flux-i,.01,1)
    for(let j=0;j<5;j++){
     let amp=1-j*.195,tail=dir*.052*j
     pushTo(water,px-x*tail*(plant&&which!==0?0:1),py-y*tail*(plant&&which!==1?0:1)+.018*Math.cos(t*4+i),pz-z*tail*(plant&&which!==2?0:1),rad*amp)
    }
  }
  solutes.instanceMatrix.needsUpdate=water.instanceMatrix.needsUpdate=true
 }
 // Highlight the actual membrane or organelle as well as its projected label.
 const materials={wall:[wall.material],plasma:[pg.material,animalMembrane.material],
   vacuole:[vac.material],nucleus:[nuMat,nucMat],mito:[mMat,foldMat],cyto:[ag2.material]}
 const initial=new Map(Object.values(materials).flat().map(m=>[m,m.uniforms?.opacity.value]))
 function focus(id){
   focused=id
   for(const [key,mats] of Object.entries(materials))for(const m of mats){
     if(m.uniforms)m.uniforms.opacity.value=id===key ? .59 : initial.get(m)
     else m.emissive.setHex(id===key?0xab630d:0)
   }
   updateTags()
 }
 function sync(state){
   const changed=compare!==state.compare
   const update=plant!==state.plant||labels!==state.labels||changed
   plant=state.plant;labels=state.labels;compare=state.compare
   if(changed||ww!==vp.clientWidth||hh!==vp.clientHeight)fit()
   if(update)updateTags()
   spin=state.spin;playing=state.playing;redraw=true
 }
 function paintFrame(dt,time,run){
   orbit.autoRotate=spin;orbit.update(dt)
   if(!redraw&&!playing&&!spin)return
   redraw=false
   function paint(asPlant,x,y){
     const v=run.sample(asPlant,time),scale=Math.cbrt(v)
     plantRoot.visible=asPlant;animalRoot.visible=!asPlant
     pp.scale.setScalar(scale);ac.scale.setScalar(scale)
     vac.scale.setScalar(Math.cbrt(Math.max(.4,(v-.19)/(.81*v))))
     animateParticles(time,v,run.bath(time),asPlant)
     render.setViewport(x,y,w,h);render.setScissor(x,y,w,h)
     render.render(scene,cam)
   }
   // One WebGL context and camera for both halves. Clear each scissor independently.
   render.setScissorTest(compare)
   if(compare){
     paint(true,0,stack?hh-h:0)
     paint(false,stack?0:ww-w,0)
   }else{
     paint(plant,0,0);placeLabels()
   }
 }
 updateTags()
 return {frame:paintFrame,sync,home:setCamera,refit:fit,updateTags,focus}
}
