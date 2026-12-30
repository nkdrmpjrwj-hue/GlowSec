/* GlowSec · theoretical curves for comparing conditions. No empirical rates. */
function enzymeModel(){return gcBuild(false)}
function photoModel(){return gcBuild(true)}
function gcActivity(t){
  let d=t-37;
  return d<=0?100*Math.exp((d-4*Math.expm1(d/4))/15):100*Math.exp(-d*d/145);
}
function gcProduction(light,co2){
  let cap=[36,62,90][co2], incoming=1.25*light;
  if(incoming<=.70*cap)return incoming;
  if(incoming>=1.30*cap)return cap;
  return incoming-(incoming-.70*cap)**2/(1.20*cap);
}
function gcSeries(photo,level){
  let parts=[];
  for(let n=0;n<=200;n++){
    let rate=photo?gcProduction(n/2,level):gcActivity(n*.35);
    parts.push((n?'L':'M')+(n*2.5)+' '+(160-1.60*rate).toFixed(2));
  }
  return parts.join('');
}
function gcFeedback(photo,x,level){
  if(!photo){
    if(x<17)return ['Slow collisions','Molecules move slowly, so fewer collisions lead to a reaction. Gentle warming usually restores enzyme activity.'];
    if(x<37)return ['More successful collisions','With more kinetic energy, molecules collide more often. More enzyme–substrate complexes form each second.'];
    if(x===37)return ['Peak activity','This enzyme works fastest at 37 °C in these conditions. Other enzymes can have different optimum temperatures.'];
    if(x<50)return ['Past the optimum','Extra heat begins to disrupt the shape of the active site. Fewer substrates fit, even though molecules move faster.'];
    return ['Denaturation','Heat alters the active site, so the substrate may no longer fit. Cooling a denatured enzyme may not restore its activity.'];
  }
  let l=x*1.25, cap=[36,62,90][level];
  if(!x)return ['No light energy','Without light, the plant cannot power photosynthesis. Changing CO₂ alone has no effect here. Respiration can still continue.'];
  if(l<=.7*cap)return ['Light limits the rate','More light supplies more energy for photosynthesis. The curves overlap here, so adding CO₂ alone has no effect.'];
  if(l<1.3*cap){
    if(level<2)return ['Two factors matter','The curve still rises with light. At this same light level, a higher CO₂ concentration also increases the rate. Try it.'];
    return ['Light still helps','The curve is flattening, but increasing light still raises the rate. Compare the lower CO₂ curves at this same light level.'];
  }
  if(level<2)return ['CO₂ limits the rate','Extra light no longer helps. The plant needs more CO₂ to make carbohydrates. Raise CO₂ and keep light intensity fixed.'];
  return ['A plateau','Extra light has no effect. Temperature or CO₂ could limit the rate. To find out, vary just one of them at a time in a new test.'];
}
function gcBuild(photo){
  let id='gc'+(gcBuild.gcSerial=(gcBuild.gcSerial||0)+1), max=photo?100:70, initial=photo?55:37, start=0;
  let levels=['Low','Medium','High'],rangeTitle=photo?'Light intensity':'Temperature';
  let curves=photo?[0,1,2]:[0],series=curves.map(k=>gcSeries(photo,k));
  let ticks=photo?[0,20,40,60,80,100]:[0,10,20,30,40,50,60,70];
  let redraw="gcRedraw(this.closest('.gc-box'))",note=gcFeedback(photo,initial,start);
  let dots=curves.map(k=>photo?gcProduction(initial,k):gcActivity(initial)),value=dots[start];
  let at=initial/max*100;
  return `<section class="gc-box" data-mode="${photo?'photo':'enzyme'}" data-level="0" style="--gc-x:${at}%;--gc-y:${value}%" aria-label="${photo?'Light and carbon dioxide in photosynthesis':'Temperature and enzyme activity'}">
  <style>
.gc-box{container-type:inline-size;display:block;width:100%;background:white;color:#103f3c;border-radius:20px;font:inherit;text-align:left;line-height:1.35;--gc-teal:#007c6d;--gc-soft:#edf8f4;--gc-purple:#7561b4}
.gc-box *{box-sizing:border-box}
.gc-box .gc-in{padding:19px 24px 18px}
.gc-box .gc-top,.gc-box .gc-read,.gc-box .gc-model,.gc-box .gc-tool,.gc-box .gc-choices,.gc-box .gc-note{display:flex;align-items:center;gap:10px}
.gc-box .gc-top{justify-content:space-between}
.gc-box .gc-read{gap:9px}
.gc-box .gc-read b{font-size:29px;line-height:1.1;font-weight:700;letter-spacing:-1.2px;color:var(--gc-teal);font-variant-numeric:tabular-nums}
.gc-box .gc-read span{font-size:13px;font-weight:600;line-height:1.22}
.gc-box .gc-model{font-size:12px;color:#586e6d;gap:10px}
.gc-box .gc-reset{border:1px solid #deebe7;width:31px;height:31px;display:grid;place-items:center;border-radius:9px;cursor:pointer}
.gc-box .gc-reset:hover{background:var(--gc-soft);color:var(--gc-teal)}
.gc-box .gc-plot{height:151px;position:relative;margin:26px 14px 31px 40px;isolation:isolate;touch-action:pan-y;cursor:crosshair}
.gc-box[data-mode="photo"] .gc-plot{height:130px;margin-right:62px}
.gc-box .gc-plot svg{width:100%;height:100%;display:block;overflow:visible;position:absolute;inset:0;pointer-events:none}
.gc-box .gc-grid{position:absolute;width:100%;border-top:1px dashed #dce6e3;left:0;pointer-events:none}
.gc-box .gc-grid:first-child{border-top:1px solid #adc6bf}
.gc-box .gc-label,.gc-box .gc-tick{position:absolute;color:#657e7a;font-weight:500;font-size:11px;line-height:1;white-space:nowrap}
.gc-box .gc-label{right:calc(100% + 9px);transform:translateY(-55%)}
.gc-box .gc-tick{top:calc(100% + 10px);transform:translateX(-50%);pointer-events:none}
.gc-box .gc-curve{fill:none;stroke:#b3a7da;stroke-width:1.8;stroke-dasharray:4 5;stroke-linecap:round;stroke-linejoin:round;vector-effect:non-scaling-stroke}
.gc-box .gc-curve.gc-hot{stroke:var(--gc-teal);stroke-width:3;stroke-dasharray:none}
.gc-box .gc-guide{position:absolute;left:var(--gc-x);bottom:0;height:100%;border-left:1px dashed #69ad9f;pointer-events:none}
.gc-box[data-mode="enzyme"] .gc-guide{height:var(--gc-y)}
.gc-box .gc-knot{position:absolute;left:var(--gc-x);transform:translate(-50%,50%);pointer-events:none;border-radius:50%;width:8px;height:8px;background:#9987ce;border:1px solid white}
.gc-box .gc-knot.gc-hot{width:14px;height:14px;background:var(--gc-teal);border:2px solid white;box-shadow:0 0 0 5px #007c6d22;z-index:2}
.gc-box .gc-name{position:absolute;left:calc(100% + 11px);font-size:11px;font-weight:600;color:var(--gc-purple);transform:translateY(50%);cursor:pointer;padding:4px 0}
.gc-box .gc-name.gc-hot{color:var(--gc-teal);font-weight:750}
.gc-box .gc-peak{position:absolute;bottom:100%;left:52.857%;transform:translateX(-50%);color:var(--gc-purple);font-size:11px;font-weight:600;white-space:nowrap;padding-bottom:12px}
.gc-box[data-mode="enzyme"] .gc-plot{margin-top:37px;height:153px}
.gc-box .gc-tool{font-size:14px;font-weight:600;min-height:38px;justify-content:space-between}
.gc-box .gc-output{background:var(--gc-soft);color:var(--gc-teal);padding:5px 10px;border-radius:8px;font-size:14px;white-space:nowrap;font-weight:700;font-variant-numeric:tabular-nums}
.gc-box .gc-choices{gap:2px;padding:3px;background:#f3f5f6;border-radius:10px}
.gc-box .gc-choices button{font-size:13px;font-weight:600;color:#586e6d;min-width:60px;padding:6px 11px;border-radius:7px;cursor:pointer;background:transparent}
.gc-box .gc-choices button[aria-pressed=true]{color:white;background:var(--gc-teal)}
.gc-box .gc-choices button[aria-pressed=false]:hover{background:white}
.gc-box .gc-range{width:100%;cursor:pointer;display:block;appearance:none;-webkit-appearance:none;height:24px;margin:1px 0 9px;padding:0;border:none;box-shadow:none;border-radius:6px;background:linear-gradient(90deg,#007c6d var(--gc-x),#deebe8 var(--gc-x)) center / 100% 5px no-repeat;accent-color:#007c6d}
.gc-box .gc-range::-webkit-slider-thumb{appearance:none;-webkit-appearance:none;width:18px;height:18px;background:white;border:5px solid #007c6d;border-radius:50%;box-shadow:0 1px 4px #00484038}
.gc-box .gc-range::-moz-range-thumb{width:10px;height:10px;background:white;border:5px solid #007c6d;border-radius:50%}
.gc-box button:focus-visible,.gc-box .gc-range:focus-visible{outline:3px solid #9875de;outline-offset:2px}
.gc-box .gc-context{font-size:12px;color:#627b77;line-height:1.4;margin-bottom:5px;margin-top:4px}
.gc-box .gc-note{margin-top:12px;padding:13px 16px;border-radius:13px;background:var(--gc-soft);align-items:flex-start;gap:10px}
.gc-box .gc-note svg{flex:none;margin-top:1px;color:var(--gc-teal)}
.gc-box .gc-note b{display:block;font-weight:700;font-size:14px;margin:0 0 4px;color:#075f55}
.gc-box .gc-note span{display:block;font-size:13px;line-height:1.45;color:#315e58}
@container (max-width:455px){
.gc-box .gc-in{padding:18px 16px}
.gc-box .gc-read{gap:6px}
.gc-box .gc-read b{font-size:25px}
.gc-box .gc-read span{font-size:12px;max-width:55px}
.gc-box .gc-model{font-size:11px;gap:7px}
.gc-box .gc-tool{font-size:13px}
.gc-box .gc-choices button{min-width:0;font-size:12px;padding:7px 10px}
.gc-box .gc-note{padding:12px;gap:7px}
.gc-box .gc-plot{margin-left:32px;margin-right:10px}
.gc-box[data-mode="photo"] .gc-plot{margin-right:49px}
.gc-box .gc-label,.gc-box .gc-tick,.gc-box .gc-name{font-size:10px}
.gc-box .gc-label{right:calc(100% + 5px)}
.gc-box .gc-name{left:calc(100% + 7px)}
}
</style>
<div class="gc-in">
<div class="gc-top">
  <div class="gc-read"><b>${value}%</b><span>Relative rate</span></div>
  <div class="gc-model">Illustrative ${photo?'curves':'curve'}
    <button type="button" class="gc-reset" title="Reset model" aria-label="Reset model" onclick="gcReset(this.closest('.gc-box'))"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="M3 5v6h6M3.4 11A9 9 0 1 1 6 19"/></svg></button>
  </div>
</div>
<div class="gc-plot" onclick="gcPlotClick(this,event)" role="group" aria-label="${photo?'Relative gross photosynthesis rate against light intensity, at three CO₂ levels':'Relative reaction rate against temperature'}">
${[0,25,50,75,100].map(y=>`<div class="gc-grid" style="bottom:${y}%"><span class="gc-label">${y}%</span></div>`).join('')}
${ticks.map(x=>`<span class="gc-tick" style="left:${100*x/max}%">${x}</span>`).join('')}
<svg aria-hidden="true" viewBox="0 0 500 160" preserveAspectRatio="none">
  <defs><linearGradient id="${id}-shade" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#28b798" stop-opacity=".25"/><stop offset="1" stop-color="#28b798" stop-opacity=".02"/></linearGradient></defs>
  <path class="gc-fill" fill="url(#${id}-shade)" d="${series[start]} L500 160 H0Z"/>
  ${[...curves].reverse().map(k=>`<path class="gc-curve ${k===start?'gc-hot':''}" data-k="${k}" d="${series[k]}"/>`).join('')}
</svg>
<div class="gc-guide"></div>
${curves.map(k=>`<div class="gc-knot ${k===start?'gc-hot':''}" data-k="${k}" style="bottom:${dots[k]}%"></div>`).join('')}
${photo?levels.map((name,k)=>`<button type="button" class="gc-name ${k===start?'gc-hot':''}" data-k="${k}" style="bottom:${gcProduction(100,k)}%" aria-label="Select ${name.toLowerCase()} CO₂" onclick="gcChoose(this,${k})">${name}</button>`).join(''):'<div class="gc-peak">Optimum · 37 °C</div>'}
</div>
<label class="gc-tool" for="${id}-range">${rangeTitle}<output class="gc-output">${initial}${photo?' a.u.':' °C'}</output></label>
<input class="gc-range" id="${id}-range" type="range" min="0" max="${max}" step="1" value="${initial}" aria-label="${photo?'Light intensity in arbitrary units':'Temperature in degrees Celsius'}" oninput="${redraw}">
${photo?`<div class="gc-tool"><span>CO₂ level</span><div class="gc-choices">${levels.map((s,k)=>`<button type="button" data-k="${k}" aria-label="${s} CO₂" aria-pressed="${k===start}" onclick="gcChoose(this,${k})">${s}</button>`).join('')}</div></div>`:''}
<div class="gc-context">${photo?'Gross photosynthesis · Fixed temperature · Light in arbitrary units':'Fresh samples · Fixed pH and substrate concentration'}</div>
<div class="gc-note" aria-live="polite" aria-atomic="true">
<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="M9 18c0-4-4-4-4-9a7 7 0 1 1 14 0c0 5-4 5-4 9zM10 22h4M12 18v-6m-2-2 2 2 2-2"/></svg>
<div><b>${note[0]}</b><span>${note[1]}</span></div></div>
</div></section>`
}
function gcRedraw(box){
  let photo=box.dataset.mode==='photo',x=+box.querySelector('.gc-range').value,k=+box.dataset.level;
  let rate=photo?gcProduction(x,k):gcActivity(x),note=gcFeedback(photo,x,k);
  let shown=rate<.5?'<1%':rate>99.5&&rate<100?'>99%':Math.round(rate)+'%';
  box.querySelector('.gc-read b').textContent=rate===0?'0%':shown;
  box.style.setProperty('--gc-x',100*x/(photo?100:70)+'%');
  box.style.setProperty('--gc-y',rate+'%');
  box.querySelector('.gc-output').textContent=x+(photo?' a.u.':' °C');
  box.querySelectorAll('.gc-knot').forEach(dot=>dot.style.bottom=(photo?gcProduction(x,+dot.dataset.k):rate)+'%');
  if(box.querySelector('.gc-note b').textContent!==note[0]){
    box.querySelector('.gc-note b').textContent=note[0];
    box.querySelector('.gc-note span').textContent=note[1];
  }
}
function gcChoose(button,k){
  let box=button.closest('.gc-box');box.dataset.level=k;
  box.querySelectorAll('[data-k]').forEach(tag=>{tag.classList.toggle('gc-hot',+tag.dataset.k===k);if(tag.hasAttribute('aria-pressed'))tag.setAttribute('aria-pressed',+tag.dataset.k===k)});
  let curve=box.querySelector('.gc-curve.gc-hot');
  curve.parentNode.append(curve);
  box.querySelector('.gc-fill').setAttribute('d',curve.getAttribute('d')+' L500 160 H0Z');
  gcRedraw(box);
}
function gcReset(box){
  let range=box.querySelector('.gc-range');range.value=range.defaultValue;
  if(box.dataset.mode==='photo')gcChoose(range,0);else gcRedraw(box);
}
function gcPlotClick(plot,event){
  if(event.target.closest('button'))return;
  let box=plot.closest('.gc-box'),rect=plot.getBoundingClientRect(),range=box.querySelector('.gc-range');
  range.value=Math.round(+range.max*(event.clientX-rect.left)/rect.width);gcRedraw(box);
}
