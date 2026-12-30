'use strict'
// Offline parser fixtures. No app server, internet, session or student accounts.
const assert=require('node:assert/strict')
const path=require('node:path')
const fs=require('node:fs')
const vm=require('node:vm')
const sandbox=vm.createContext({window:{}})
vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../frontend/public/assets/read-groups.js'),'utf8'),sandbox)
let count=0
function read(t,boxes){count++;return JSON.parse(JSON.stringify(sandbox.window.readGroups(t,boxes)))}
const original=name=>JSON.parse(fs.readFileSync(path.resolve(__dirname,'fixtures/'+({三种溶液:'beakers',四支试管:'tubes'})[name]+'.json'),'utf8'))
function check(t,values,scenes=null,names=null,boxes){
  const p=read(t,boxes)
  assert.ok(p,t)
  assert.equal(p.issue,'',JSON.stringify(p))
  assert.deepEqual(p.groups.map(g=>g.value),values,t)
  if(scenes)assert.deepEqual(p.groups.map(g=>g.scene),scenes,t)
  if(names)assert.deepEqual(p.groups.map(g=>g.label),names,t)
  return p
}
const trio=['weak','equal','strong'],blank=['unknown','unknown','unknown']
for(const name of ['三种溶液','四支试管']){
  const three=name==='三种溶液'
  const boxes=original(name).reverse()
  const text=sandbox.window.questionRows('',boxes)
  for(const useBoxes of [true,false]){
    const p=check(useBoxes?'':text,three?[0,5,10]:[.8,.2,.4,.6],three?trio:['strong','weak','equal','strong'],
      three?['P','Q','R']:['W','X','Y','Z'],useBoxes?boxes:[])
    assert.equal(p.cell,three?'tissue':'plant')
    assert.equal(p.vessel,three?'beaker':'tube')
    assert.equal(p.reference,three?null:.4)
    assert.equal(p.minutes,three?30:null)
    assert.deepEqual(p.groups.map(g=>g.changePercent),three?[10,0,-10]:[null,null,null,null])
    assert.ok(p.groups.every(g=>g.source===(three?'measurement':'reference')))
  }
}
check('Identical potato strips were placed in 0.1 M, 0.4 M and 0.9 M sucrose solutions.',[.1,.4,.9],blank)
check('Solution A: 0%, Solution B: 5%, Solution C: 10%',[0,5,10],blank,['A','B','C'])
check('Three identical potato strips were placed in sucrose solutions A, B and C with concentrations of 0, 5 and 10%.',[0,5,10],blank)
check('Plant cell sap is 0.3 M. Four test tubes P, Q, R and S contain 0.0 M, 0.10 M, 0.3 M and 0.5 M sucrose respectively.',[0,.1,.3,.5],['weak','weak','equal','strong'])
check('Solution X: 0.0 mol dm⁻³\nSolution Y: 0.2 mol dm⁻³\nSolution Z: 0.5 mol dm⁻³\nCell sap concentration 0.2 mol dm⁻³',[0,.2,.5],trio)
check('三根马铃薯条分别放入甲、乙、丙三种蔗糖溶液中。浓度分别是 0%、5%、10%。',[0,5,10],blank,['甲','乙','丙'])
check('三个试管中分别为0%、5%、10%的蔗糖溶液，马铃薯细胞液浓度为5%。',[0,5,10],trio)
check('Potato strips were placed in 3 solutions A, B and C.\nSolution Concentration (%) Initial mass (g) Final mass (g)\nA 0 8.0 8.8\nB 5 8.0 8.0\nC 10 8.0 7.2',[0,5,10],trio)
check('Potato strips were placed in 3 solutions A, B and C.\nSolution A B C\nConcentration (%) 0 5 10\nInitial mass (g) 8 8 8\nFinal mass (g) 8.8 8 7.2',[0,5,10],trio)
check('马铃薯条放入甲、乙、丙三种不同浓度的蔗糖溶液。\n甲 0% 8.0克 8.8克\n乙 5% 8.0克 8.0克\n丙 10% 8.0克 7.2克',[0,5,10],trio)
check('Solution A: 0% 8.0g → 8.8g; Solution B: 5% 8.0g → 8.0g; Solution C: 10% 8.0g → 7.2g.',[0,5,10],trio)
check('Three identical potato pieces, initially 5.0 g each, were placed in three sucrose solutions of 0%, 3%, 6%.\nFinal mass: 5.5 g, 5.0 g and 4.5 g.',[0,3,6],trio)
check('Tube 1: 0.2 M; Tube 2: 0.3 M; Tube 3: 0.4 M; Plant cells.',[.2,.3,.4],blank,['1','2','3'])
check('A red blood cell in each of the solutions: A distilled water, B isotonic saline, C hypertonic saline.',[0,null,null],trio)
check('Plant cells: solution P contains pure water. Solution Q is 5% sucrose. Solution R is 10% sucrose. The cell sap has a sucrose concentration of 5%.',[0,5,10],trio)
check('The cell sap of each plant cell contains 5% sucrose. Three beakers A, B and C contain 1%, 5%, and 9% sucrose.',[1,5,9],trio)
check('Plant cells in 0.1 M and 0.3 M sucrose solutions. 0.2 M is isotonic to the plant cells.',[.1,.3],['weak','strong'])
check('Tubes W X Y Z\nConcentration (%) 2 4 6 8\nInitial length (cm) 3 3 3 3\nFinal length (cm) 3.3 3.1 3.0 2.9',[2,4,6,8],['weak','weak','equal','strong'])
check('Three potato strips\nSolution X: 0% gained 10% of its mass.\nSolution Y: 3% gained 0% of its mass.\nSolution Z: 6% lost 10% of its mass.',[0,3,6],trio)
check('Three potato strips in sucrose solutions:\nConcentration (%) | Mass before (g) | Mass after (g)\n0 | 8 | 9\n5 | 8 | 8\n10 | 8 | 7',[0,5,10],trio)
check('Three plant cells in 0%, 5%, 10% sucrose solutions. Each cell contains 5% sucrose.',[0,5,10],trio)
check('Three potato strips in solutions 0%, 5% and 10%. Mass changes: +10%, 0% and -10%.',[0,5,10],trio)
check('Identical potato strips were placed in solutions A, B, C of 0%, 5% and 10% sucrose respectively. Initial masses: 6 g, 6 g, 6 g. Final masses: 6.3 g, 6 g and 5.7 g.',[0,5,10],trio)
check('Three potato strips are placed in sugar solutions A, B and C. A = 0%, B = 5%, C = 10%. Initial mass of each strip was 5 g. The final masses were 5.5 g, 5.0 g and 4.5 g respectively.',[0,5,10],trio)
check('把三条质量相同的马铃薯条分别放入0%、5%、10%的蔗糖溶液；30分钟后称量。质量分别为8.8g、8.0g、7.2g。初始质量都是8.0g。',[0,5,10],trio)
for(const s of [
  'A plant cell is placed in a concentrated sucrose solution.',
  '一根马铃薯条放在蔗糖溶液中，浸泡前为 8.0克，浸泡后为7.6克。',
  'A potato strip weighed 8 g then lost 0.4 g in a solution. Explain by osmosis.',
  'A plant cell is in a solution of 8% sucrose. Its mass changed by 3%.',
  'A potato strip lost 5% of its mass in 10% sucrose solution.',
  'A plant cell in 10% sucrose solution, the volume decreases by 15%.',
  'A plant cell has 5% sugar inside and is placed in a 7% sucrose solution.',
  'Three potato strips were placed in 10% sucrose solution in the same beaker.'
])assert.equal(read(s),null,s)
for(const [s,issue] of [
 ['Cells in 2% sucrose, then transferred to 5% sucrose.','sequential'],
 ['Three solutions of sucrose. Only 0% and 10% are legible.','missing'],
 ['Solution A: 0.2 M; Solution B: 5%','units'],
 ['Plant cells, 4% and 6% solutions. Cell sap concentration: 3%.\nInitial mass (g) 8 8\nFinal mass (g) 9 7','conflict'],
 ['Animal cells and plant cells in 2%, 4% and 6% solutions.','mixed'],
 ['Potato strips in 1%, 2%, 3%, 4%, 5%, 6%, 7% sucrose.','limit']
])assert.equal(read(s)?.issue,issue,s)
console.log('✓ '+count+' 项多组渗透数据解析检查通过，涵盖真实 OCR 坐标重排、横纵表、双语题设、单组与异常保护')
