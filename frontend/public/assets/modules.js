/* GlowSec: self-contained diagram cards for the local review prototype. */
function gsCardStyles(){
  return `<style>
.gsheart,.gscross{container-type:inline-size;color:#103f3c;font-size:14px;line-height:1.4;text-align:left;padding:18px 20px 19px;background:white;font-family:inherit;font-weight:450;letter-spacing:normal}
.gsheart button,.gscross button{cursor:pointer;letter-spacing:normal;font-size:inherit;font-weight:650;color:inherit;line-height:1.25;padding:0;display:inline-flex;justify-content:center;align-items:center;gap:6px;box-shadow:none;border:0;background:transparent;min-width:0}
.gsheart button:focus-visible,.gscross button:focus-visible{outline:3px solid #6a52b1;outline-offset:2px}
.gsheart button:hover,.gscross button:hover{filter:brightness(.96)}
.gsheart .gskey,.gscross .gskey{display:flex;align-items:center;gap:18px;justify-content:center;font-size:13px;color:#426560;font-weight:550}
.gsheart .gskey span,.gscross .gskey span{display:flex;align-items:center;gap:6px}
.gsheart .gskey i,.gscross .gskey i{border-radius:50%;width:10px;height:10px;background:var(--gscolor);display:inline-block;border:1px solid var(--gsborder,transparent)}
.gsheart .gsnote,.gscross .gsnote{background:#eff8f5;padding:12px 15px;border-radius:14px;color:#244e4a;font-size:14px;line-height:1.45;overflow-wrap:anywhere}
.gsheart .gsnote b,.gscross .gsnote b{color:#056e60;font-weight:700}
@container (max-width:380px){.gsheart .gskey,.gscross .gskey{gap:12px;font-size:12px}.gsheart .gsnote,.gscross .gsnote{font-size:13px;padding:10px 12px}}
</style>`
}
function gsCirculationStep(el,delta,absolute){
 const box=el.closest('.gsheart'), n=absolute?delta:(Number(box.dataset.gsstep)+delta+6)%6;
 box.dataset.gsstep=n;
 box.querySelector('.gsdiagram').innerHTML=gsCirculationDiagram(n);
 box.querySelector('.gsnote').innerHTML=gsCirculationText(n);
 box.querySelectorAll('.gsstep').forEach((b,i)=>b.setAttribute('aria-pressed',i===n?'true':'false'));
}
function gsCirculationText(n){
 const [title,why]=[
  ['Body → right atrium (RA)','Body cells take up oxygen. Oxygen-poor blood returns to the right atrium through the venae cavae. Veins carry blood towards the heart.'],
  ['Right atrium → right ventricle (RV)','Blood flows through the tricuspid valve. The valve closes when pressure in the right ventricle rises, preventing backflow into the atrium.'],
  ['Right ventricle → lungs','The pulmonary artery carries oxygen-poor blood away from the right ventricle. All arteries carry blood away from the heart.'],
  ['Lungs → left atrium (LA)','Blood gains oxygen in the lungs. Pulmonary veins carry this oxygen-rich blood towards the heart, into the left atrium.'],
  ['Left atrium → left ventricle (LV)','Blood flows through the mitral (bicuspid) valve. When the left ventricle contracts, this valve closes to prevent backflow.'],
  ['Left ventricle → body','The thick muscular wall of the left ventricle generates high pressure, pumping oxygen-rich blood through the aorta to the body.']
 ][n];
 return `<b style="display:block;margin-bottom:3px">${n+1} / 6 &nbsp; ${title}</b>${why}`;
}
function gsCirculationDiagram(n){
 const low='#2477b8',high='#d84f60';
 const tube=(i,d,x,y,r)=>{
   const color=i<=2?low:high,on=i===n;
   return `<path d="${d}" fill="none" stroke="#fff" stroke-width="15" stroke-linecap="round"/><g fill="${color}" opacity="${on?1:.56}">
    <path d="${d}" stroke="${color}" fill="none" stroke-width="${on?9:5}" stroke-linecap="round"/>
    <g transform="translate(${x},${y}) rotate(${r})"><path d="M-8 -9 L7 0 L-8 9Z"/></g>
   </g>`;
 };
 const label=(i,x,y,a,b='')=>`<text text-anchor="middle" x="${x}" y="${y}" fill="${n===i?(i<3?'#195a91':'#b32743'):'#3c5d5a'}" font-size="14" font-weight="${n===i?800:580}">${a}${b?`<tspan x="${x}" dy="16">${b}</tspan>`:''}</text>`;
 const cap=(active,x,y,label,icon)=>`<g transform="translate(${x} ${y})"><rect x="-73" y="-21" width="146" height="42" rx="21" fill="${active?'#ece7fc':'#f4f3fb'}" stroke="${active?'#9c88db':'#e1ddf1'}" stroke-width="1.7"/>${icon}<text x="12" y="5" fill="#50417c" font-weight="700" font-size="15" text-anchor="middle">${label}</text></g>`;
 const lungs=`<g transform="translate(-39 -1)" stroke="#7863ae" stroke-width="2" fill="#b9a5e6" stroke-linejoin="round"><path d="M-2 -4Q-4 -11 -8 -6Q-15 4 -12 12Q-3 11 -2 5Z M2 -4Q4 -11 8 -6Q15 4 12 12Q3 11 2 5Z"/><path d="M0 -12V-2L-7 4M0 -2L7 4" fill="none" stroke-linecap="round"/></g>`;
 const tissues=`<g transform="translate(-42 0)" stroke="#8069b7" fill="#cfc2f4" stroke-width="1.4">${[[0,-7],[-7,5],[7,5]].map(([x,y])=>`<g transform="translate(${x} ${y})"><path d="M-6 -3L0 -7L6 -3V3L0 7L-6 3Z"/><circle r="1.7" fill="#8069b7"/></g>`).join('')}</g>`;
 return `<svg viewBox="0 0 484 286" role="img" aria-label="Double circulation. Oxygen-poor blood flows from body to the right heart and lungs. Oxygen-rich blood returns to the left heart and then to the body. The patient's right is on your left." style="display:block;width:100%;max-width:462px;height:auto;margin:6px auto 10px;font-family:inherit">
 ${tube(2,'M198 176H132Q112 176 112 156V54Q112 29 137 29H180',112,77,-90)}
 ${tube(3,'M304 29H356Q382 29 382 55V88Q382 112 358 112H306',382,80,90)}
 ${tube(5,'M306 176H365Q392 176 392 201V232Q392 257 366 257H305',392,217,90)}
 ${tube(0,'M175 257H89Q64 257 64 232V138Q64 112 89 112H183',64,190,-90)}
 ${cap(n===2||n===3,242,29,'Lungs',lungs)}
 ${cap(n===0||n===5,242,257,'Body cells',tissues)}
 ${label(2,56,47,'Pulmonary','artery')}
 ${label(3,431,47,'Pulmonary','veins')}
 ${label(0,29,147,'Venae','cavae')}
 ${label(5,434,208,'Aorta')}
 <path d="M242 89C216 62 160 76 158 110C155 154 187 193 256 220Q272 226 285 215C312 190 335 140 324 104Q305 60 242 89Z" fill="#fff" stroke="#d2e5df" stroke-width="2.5"/>
 <path d="M237 98Q218 77 186 89Q165 98 169 122Q171 133 184 135H237Z" fill="#d8eeff" stroke="${n===0?low:'#b1d4ee'}" stroke-width="2"/>
 <path d="M237 149H180Q191 180 237 198Z" fill="#c8e5fc" stroke="${n===1?low:'#abd2f1'}" stroke-width="2"/>
 <path d="M247 98Q270 78 299 91Q319 100 314 122Q312 135 297 135H247Z" fill="#ffe2e3" stroke="${n===3?high:'#f7b7bd'}" stroke-width="2"/>
 <path d="M247 149H310Q304 179 276 208Q269 213 247 202Z" fill="#ffd0d4" stroke="${n===4?high:'#ed9ca6'}" stroke-width="3"/>
 ${[1,4].map((i)=>`<path d="M-6 0L0 6L6 0M0 -7V5" transform="translate(${i===1?209:278} 142)" stroke="${i===1?low:high}" stroke-width="${i===n?4:2.5}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`).join('')}
 <g font-size="16" font-weight="760" text-anchor="middle"><text x="208" y="117" fill="#18588c">RA</text><text x="217" y="172" fill="#18588c">RV</text><text x="277" y="117" fill="#a42e48">LA</text><text x="273" y="177" fill="#a42e48">LV</text></g>
 <g fill="#56736e" font-size="12" text-anchor="middle" font-weight="650"><text x="203" y="69">Right</text><text x="281" y="69">Left</text></g>
 </svg>`;
}
function heartModel(){
 return `${gsCardStyles()}<section aria-label="Trace the blood flow" class="gsheart" data-gsstep="0"><style>
 .gsheart .gsnav{display:flex;justify-content:space-between;align-items:center;gap:6px;margin:8px 0 12px}
 .gsheart .gssteps{display:flex;gap:3px}
 .gsheart .gsstep{width:30px;height:30px;border-radius:50%;color:#6e8a84;font-size:13px}
 .gsheart .gsstep[aria-pressed="true"]{color:#006f60;background:#d7f2e9}
 .gsheart .gsstep:hover{background:#edf7f4}
 .gsheart .gsflow{height:36px;padding:0 14px;border-radius:20px;background:#edf7f4;color:#0b685c}
 .gsheart .gsflow:last-child{background:#007c6d;color:white}
 .gsheart .gsflow svg{width:16px;height:16px}
 .gsheart .gsnote{min-height:105px}
 @container(max-width:405px){.gsheart .gsflow{width:36px;padding:0}.gsheart .gsflow span{display:none}.gsheart .gsstep{width:27px;height:27px}.gsheart .gssteps{gap:2px}}
 </style>
 <div class="gskey"><span><i style="--gscolor:#2477b8"></i>Oxygen-poor</span><span><i style="--gscolor:#d84f60"></i>Oxygen-rich</span></div>
 <div class="gsdiagram">${gsCirculationDiagram(0)}</div>
 <div class="gsnav"><button class="gsflow" type="button" onclick="gsCirculationStep(this,-1)" aria-label="Previous stage"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M9 4L3 10L9 16M3 10H17" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Back</span></button>
 <div class="gssteps">${[1,2,3,4,5,6].map(i=>`<button type="button" class="gsstep" onclick="gsCirculationStep(this,${i-1},true)" aria-pressed="${i===1}" aria-label="Stage ${i}">${i}</button>`).join('')}</div>
 <button class="gsflow" type="button" onclick="gsCirculationStep(this,1)" aria-label="Next stage"><span>Next</span><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M11 4L17 10L11 16M3 10H17" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div>
 <div role="status" class="gsnote">${gsCirculationText(0)}</div></section>`;
}
function gsBloom(isPurple){
 const fill=isPurple?'#a48ae2':'#fff', edge=isPurple?'#7856b3':'#73a392';
 return `<svg viewBox="0 0 44 44" aria-hidden="true" style="display:block;width:36px;height:36px;max-width:40%;flex:none">${[0,72,144,216,288].map(a=>`<path d="M22 24C20 18 11 16 14 8C17 0 27 0 30 8C33 16 24 18 22 24Z" transform="rotate(${a} 22 22)" stroke-width="1.4" fill="${fill}" stroke="${edge}"/>`).join('')}<circle cx="22" cy="22" r="6" fill="#ffd57d" stroke="#cc933e" stroke-width="1.2"/></svg>`;
}
function gsPairs(a,b){return [0,1,2,3].map(i=>[a[i%2],b[i>>1]].sort().join(''))}
function gsCrossNote(a,b,i){
 const pair=gsPairs(a,b)[i],colour=pair==='pp'?'white':'purple';
 return `<b>${a[i%2]} + ${b[i>>1]} → ${pair} · ${colour}.</b> Each box has a ½ × ½ = ¼ chance. ${pair==='pp'?'A white flower needs two recessive alleles.':'One P allele is enough for a purple flower.'} Small samples can differ from these predictions.`;
}
function gsCrossInfo(a,b,i){
 const pairs=gsPairs(a,b), count=pairs.filter(x=>x!=='pp').length;
 return `<div class="gsgrid" role="group" aria-label="Punnett square. Choose an outcome to trace its alleles.">
 <span style="font-size:19px;color:#80a198">×</span>
 <span class="gsh">${a[0]}</span><span class="gsh">${a[1]}</span>
 ${pairs.map((p,j)=>`${j%2?'':`<span class="gsh">${b[j>>1]}</span>`}<button class="gspair" data-gspurple="${p!=='pp'}" type="button" aria-label="Row ${1+(j>>1)}, column ${j%2+1}, ${p}, ${p==='pp'?'white':'purple'}" aria-pressed="${i===j}" onclick="gsChangeCross(this,2,${j})">${gsBloom(p!=='pp')}${p}</button>`).join('')}
 </div>
 <div class="gsstats"><div class="gsnums">${['PP','Pp','pp'].map(p=>`<span><b>${p}</b> ${pairs.filter(q=>p===q).length*25}%</span>`).join('')}</div>
 <div class="gsbar" aria-hidden="true">${[1,2,3,4].map(x=>`<i style="background:${x<=count?'#9a80d1':'#fff'}"></i>`).join('')}</div>
 <div class="gsperc"><span>Purple <b>${count}/4 · ${count*25}%</b></span><span>White <b>${4-count}/4 · ${100-count*25}%</b></span></div>
 </div>`;
}
function gsChangeCross(el,parent,j){
 const root=el.closest('.gscross'),g=root.dataset;
 if(parent!==2){
   g[parent===0?'gstop':'gsside']=['PP','Pp','pp'][j];
   el.parentElement.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',el===b?'true':'false'));
   j=3;
   root.querySelector('.gstable').innerHTML=gsCrossInfo(g.gstop,g.gsside,j);
 }else{
   root.querySelectorAll('.gspair').forEach((b,i)=>b.setAttribute('aria-pressed',i===j?'true':'false'));
 }
 root.querySelector('.gsnote').innerHTML=gsCrossNote(g.gstop,g.gsside,j);
}
function crossModel(){
 return `${gsCardStyles()}<section class="gscross" data-gstop="Pp" data-gsside="Pp" aria-label="Flower colour with complete dominance">
 <style>
 .gscross .gsparent{display:grid;grid-template-columns:1fr 1fr;gap:20px;margin:16px auto 12px;max-width:480px}
 .gscross .gsparent small{display:block;font-size:13px;font-weight:630;margin:0 0 5px;color:#446761}
 .gscross .gsoptions{display:flex;border-radius:12px;padding:4px;background:#eff6f4}
 .gscross .gsoptions button{font-size:15px;flex:1;height:32px;padding:0;border-radius:9px;color:#456963}
 .gscross .gsoptions button[aria-pressed="true"]{background:#007c6d;color:#fff}
 .gscross .gsoptions button[aria-pressed="false"]:hover{background:#dff2ec}
 .gscross .gsgrid{display:grid;grid-template-columns:38px repeat(2,1fr);grid-template-rows:28px 62px 62px;gap:6px;margin:2px auto 12px;max-width:398px;padding-right:38px}
 .gscross .gsgrid>span{display:flex;align-items:center;justify-content:center;font-size:18px;font-weight:700;color:#32645e}
 .gscross .gspair{display:flex;align-items:center;justify-content:center;gap:10px;position:relative;font-size:21px;font-weight:700;border-radius:13px;border:1px solid #e1d9f2;background:#f3effb;color:#5c4589}
 .gscross .gspair[data-gspurple="false"]{background:#f3faf6;border-color:#d2e6df;color:#245d4e}
 .gscross .gspair[aria-pressed="true"]{border-color:#007c6d;box-shadow:inset 0 0 0 1.25px #007c6d}
 .gscross .gspair[aria-pressed="true"]::after{position:absolute;content:'';width:6px;height:6px;background:#007c6d;border-radius:100%;right:8px;top:8px}
 .gscross .gsstats{max-width:480px;margin:0 auto 13px;font-size:13px;color:#486962}
 .gscross .gsstats b{font-weight:700;color:#133e39}
 .gscross .gsnums,.gscross .gsperc{display:flex;align-items:center;justify-content:space-between}
 .gscross .gsnums{justify-content:center;gap:18px}
 .gscross .gsnums b{margin-right:4px}
 .gscross .gsbar{display:grid;grid-template-columns:repeat(4,1fr);height:12px;overflow:hidden;border-radius:12px;margin:11px 0 7px;background:#b8cfc9;border:1px solid #b8cfc9;gap:2px}
 .gscross .gsnote{min-height:86px}
 @container(max-width:410px){
 .gscross .gsparent{gap:10px}.gscross .gsgrid{grid-template-columns:24px repeat(2,1fr);padding-right:12px}
 .gscross .gskey{font-size:11px;gap:10px;flex-wrap:wrap}
 .gscross .gspair{font-size:18px;gap:6px}
 .gscross .gsnums{gap:12px}
 .gscross .gsstats,.gscross .gsparent small{font-size:12px}
 }
 </style>
 <div class="gskey"><span><i style="--gscolor:#9a80d1"></i>P · purple (dominant)</span><span><i style="--gscolor:#fff;--gsborder:#73a392"></i>p · white (recessive)</span></div>
 <div class="gsparent">${['Parent 1 · top','Parent 2 · side'].map((txt,j)=>`<div><small>${txt}</small><div class="gsoptions" role="group" aria-label="${txt} genotype">${['PP','Pp','pp'].map((p,i)=>`<button type="button" aria-pressed="${i===1}" onclick="gsChangeCross(this,${j},${i})">${p}</button>`).join('')}</div></div>`).join('')}</div>
 <div class="gstable">${gsCrossInfo('Pp','Pp',3)}</div>
 <div class="gsnote" role="status">${gsCrossNote('Pp','Pp',3)}</div>
 </section>`;
}
