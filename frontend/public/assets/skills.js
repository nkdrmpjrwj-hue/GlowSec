const reflections={
'1a':['How can an animal cell regulate uptake without a cell wall?','The cell membrane…','The cell membrane is partially permeable. It controls the movement of substances into and out of the cytoplasm. A rigid cell wall would provide support.','Name the regulating structure, describe its property and distinguish it from a wall.'],
'2b':['Why does a plant cell lose turgor in concentrated salt solution?','The water potential outside the cell…','The solution has a lower water potential than the cell sap, so water leaves by osmosis through partially permeable membranes. The vacuole shrinks and the cell contents press less strongly against the wall.','Did you compare water potentials, identify the membrane and explain the loss of pressure?'],
'3f':['Two samples show low activity at 5 °C and 70 °C. Why might only one recover on returning to 37 °C?','At 5 °C, the frequency of…','Cooling reduces successful collisions. Warming a cold sample restores those collisions. Exposure to high heat can denature the enzyme, so the substrate no longer fits its active site even after cooling.','Separate the reversible change in collisions from a lasting change in structure. Assume a typical human enzyme.'],
'5a':['How can an artery carry oxygen-poor blood?','A vessel is classified according to…','An artery carries blood away from the heart. The pulmonary artery leads from the right ventricle to the lungs, where the blood will gain oxygen.','Check the direction, the pumping chamber and the site of gas exchange.'],
'10i':['How would you check whether CO₂ limits the rate at high light intensity?','Keeping light and temperature constant…','Keep light intensity and temperature constant and increase carbon dioxide concentration. A rise in the rate supports the idea that carbon dioxide was limiting at the original setting.','Name the changed factor, controls and expected result. A flat curve alone is insufficient.'],
'14c':['Two purple parents have a white offspring. Explain how this can happen in the model.','A white flower must inherit…','A white offspring has genotype pp. Each purple parent must have supplied p while having a dominant P allele, so both are Pp. The probability of pp in each cross is one quarter.','Connect the phenotype to both parental genotypes. A probability does not promise a fixed count.']
}
function reflection(id){
 const [prompt,start,example,criteria]=reflections[id]
 return `<section class="box" id="practice"><div class="label">${I('pencil-line',18)} Explain in English</div><h3>${prompt}</h3><p>Use the model to check your thinking. Then write a short explanation in your own words.</p><textarea class="write" aria-label="Your own explanation" rows="2" placeholder="${start}"></textarea><details><summary>Compare with a sample explanation</summary><p>${example}</p><p>${criteria}</p><p class="sub">Self-review only. Your writing stays on this page.</p></details>${id==='2b'?'<div style="margin-top:14px"><a class="link" href="#skills">Try the potato data example →</a></div>':''}</section>`
}
const commandPairs=[
['Calculate','Write the expression, substitute the values, show the steps and include the unit where appropriate.'],
['Comment','Pick out a relevant feature, then say what it means in context. Use the available marks to judge depth.'],
['Compare','Give a similarity and a difference on matched features. Use both subjects in the same sentence where possible.'],
['Define','Give the precise meaning of the term. An example alone rarely shows the whole meaning.'],
['Describe','Report what you observe, such as the direction and size of a change. Reserve its cause for an explanation.'],
['Determine','Use measurements or a graph to work out a value indirectly. Show the calculation or construction.'],
['Discuss','Connect points and evidence, consider limitations and justify a conclusion where appropriate.'],
['Estimate','Choose a reasonable approximation and make any assumptions clear.'],
['Explain','Use a biological principle to connect cause and result. Name the intermediate change.'],
['Find','Check the context to decide whether to read, measure or calculate.'],
['List','Give separate brief points and respect the requested number.'],
['Measure','Read a quantity directly using a suitable scale. Match precision to the instrument.'],
['Outline','State the essential steps or features in order.'],
['Predict / deduce','Apply the pattern or given evidence to infer an outcome. Take account of earlier answers.'],
['Sketch','For a graph show the expected shape and key levels. For an object retain proportions and important features.'],
['State','Give the requested point directly.'],
['Suggest','Apply familiar ideas to this new situation and give a plausible response consistent with the evidence.'],
['What is meant by…','Give the meaning, then use the context and marks to decide whether to add its significance.']]
function skillLink(){return `<a href="#skills" class="box row skillLink"><div class="flex"><span class="art t3">${I('notebook-pen',25)}</span><div><h3>Exam skills</h3><span class="sub">Investigations, data and 18 command words</span></div></div>${I('arrow-right',21)}</a>`}
function skills(){
 return `<section class="wrap section skills"><a href="#map" class="link">${I('arrow-left')} Knowledge map</a><h1>Exam skills</h1>
 <p>Follow a sample investigation from a prediction to a conclusion. This is a reasoning exercise with invented data. Practical skills also need supervised hands-on work.</p>
 <div class="skillgrid"><div class="box reasoning">
 <div class="label">Paper 3 · Worked example</div><h2>What does a change in mass tell us?</h2>
 <p>Three potato pieces start at different masses. Each spends the same time in a different sucrose solution. Compare changes relative to the starting mass.</p>
 <div class="tablewrap"><table><thead><tr><th>Sucrose<br>g / dm³</th><th>Start<br>g</th><th>End<br>g</th><th>Change<br>%</th></tr></thead><tbody>
 <tr><td>0</td><td>5.0</td><td>5.4</td><td>+8</td></tr><tr><td>50</td><td>4.0</td><td>4.0</td><td>0</td></tr><tr><td>100</td><td>6.0</td><td>5.4</td><td>−10</td></tr></tbody></table></div>
 <div class="label">Read the evidence</div>
 <h3>Which solution is closest to the initial water potential of the cells?</h3>
 <div class="flex" id="evidence">${[0,50,100].map(x=>`<button class="btn sm out" onclick="evidence(${x},this)">${x} g / dm³</button>`).join('')}</div>
 <p class="explain" id="reason" aria-live="polite">Find the piece whose mass barely changes.</p>
 <a class="link" href="#learn/2b">Return to osmosis ${I('arrow-right')}</a></div>
 <div class="box reasoning"><div class="label">Four skill areas</div>
 <h3>01 &nbsp; Plan</h3><p>Vary sucrose concentration and measure percentage change in mass. Control time, temperature, tissue source and dimensions. Use repeats at each level. Identify hazards and follow teacher guidance on safe handling.</p>
 <h3>02 &nbsp; Measure and observe</h3><p>Check the balance zero, blot surfaces consistently and record readings to the balance precision. Distinguish what you observed from the mechanism you infer.</p>
 <h3>03 &nbsp; Present the data</h3><p>(5.4 − 5.0) ÷ 5.0 × 100% = +8%. Plot concentration on the horizontal axis and percentage change on the vertical axis. Include units and make room for negative results.</p>
 <h3>04 &nbsp; Analyse and evaluate</h3><p>As concentration increased, mass change fell from +8% to −10%. Clinging liquid would bias final mass upwards. Use consistent blotting and repeat near the zero crossing. One piece at each level gives no estimate of variation.</p></div></div>
 <section class="box reasoning"><h2>Units, scales and drawings</h2><p>Convert lengths before calculating magnification. A 36 mm drawing of a 0.12 mm specimen gives 36 ÷ 0.12 = ×300. Use a large clear single outline, keep proportions, label with straight lines and draw only features you observe.</p><p>Check length (mm, cm, m), area (cm², m²), volume (cm³, dm³, m³), mass (mg, g, kg), concentration (g / dm³), time (ms, s, min), temperature (°C) and energy (J). pH and magnification have no physical units. Keep intermediate precision and round the final answer appropriately.</p></section>
 <section class="box reasoning"><div class="label">Papers 1–3</div><h2>What does the question ask?</h2><div class="verbs">${commandPairs.map(([a,b])=>`<details><summary>${a}</summary><p>${b}</p></details>`).join('')}</div></section>
 <a class="link" href="${source}#page=25" target="_blank" rel="noopener">K325 syllabus · pp. 25–29 ${I('arrow-up-right',16)}</a></section>`
}
function evidence(x,b){
 for(let item of $('#evidence').children)item.classList.toggle('out',item!==b)
 $('#reason').textContent=({0:'The first piece gained mass. Water entered overall, so the solution had a higher initial water potential.',50:'Correct. There is no measurable mass change at 50 g / dm³. This suggests equal initial water potentials within the resolution of the measurements. Water can still move both ways.',100:'The last piece lost mass. Water left overall, so the solution had a lower initial water potential.'})[x]
}
