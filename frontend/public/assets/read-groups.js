// Read a parallel osmosis experiment. No model parameters, user data or network state are retained.
// Unknown water movement is a valid result: a group ranking does not imply an isotonic midpoint.
;(() => {
  'use strict'
  const clean=s=>String(s??'').normalize('NFKC').replace(/[−–—]/g,'-').replace(/[ \t]+/g,' ').trim()
  const known=x=>Number.isFinite(x)
  const unique=values=>Array.from(new Set(values))
  const numberWords={two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,二:2,两:2,三:3,四:4,五:5,六:6,七:7,八:8,九:9,十:10}
  const countOf=s=>numberWords[s.toLowerCase()]||Number(s)
  const specimen={
    animal:/\b(?:animal cells?|red blood cells?|erythrocytes?|cheek cells?|rbcs?)\b|红细胞|动物细胞|红血球|口腔上皮/i,
    tissue:/\b(?:potato(?:es)?|carrot|yam|vegetable|plant tissue|cucumber|sweet potato)\b|马铃薯|土豆|萝卜|植物组织|黄瓜|番薯/i,
    plant:/\b(?:plant cells?|onion|leaf cells?|guard cells?|epidermal cells?|root hairs?|protoplasts?|cell sap|palisade cells?)\b|植物细胞|洋葱|保卫细胞|根毛|叶肉|细胞液|原生质体/i
  }
  // The OCR API need not return words in reading order. Recover lines using centre height.
  function linesFrom(text,boxes){
    const valid=Array.isArray(boxes)?boxes.slice(0,160).filter(b=>b&&b.text&&[b.x,b.y,b.w,b.h].every(known)&&b.h>0):[]
    if(!valid.length)return text.split(/\r?\n/).map(clean).filter(Boolean)
    const rows=[]
    for(const b of valid.sort((a,b)=>(a.y+a.h/2)-(b.y+b.h/2))){
      const cy=b.y+b.h/2
      const row=rows.at(-1)
      if(row && Math.abs(row.cy-cy)<.7*Math.max(b.h,row.h)){
        row.cy=(row.cy*row.boxes.length+cy)/(row.boxes.length+1)
        row.boxes.push(b)
      }else rows.push({cy,h:b.h,boxes:[b]})
    }
    return rows.map(row=>clean(row.boxes.sort((a,b)=>a.x-b.x).map(b=>b.text).join(' '))).filter(Boolean)
  }
  const concentrationUnit=/^(?:%|M|mM|g\/L|g\/100 mL|mol\/kg)$/
  const measureUnit=/^(?:g|mg|kg|mm|cm)$/
  function unit(s){
    if(!s)return ''
    const compact=s.replace(/\s+/g,'')
    if(/^mmol|^mM$/.test(compact))return 'mM'
    if(compact==='mol/kg')return compact
    if(/^mol|^M$/i.test(compact))return 'M'
    if(/^g\//i.test(compact))return /100/.test(compact)?'g/100 mL':'g/L'
    return ({'克':'g','厘米':'cm','毫米':'mm','千克':'kg','毫克':'mg',grams:'g',gram:'g'})[compact.toLowerCase()]||compact.toLowerCase()
  }
  // Order matters for e.g. "0.4 mol dm⁻³" and "0.4 g/L". Time & volume are not concentrations.
  const unitToken=/(?:m?mol\s*(?:\/\s*)?(?:dm\s*[-^]?\s*3|[lL]|kg)|g\s*\/\s*(?:100\s*ml|l)|mM|M|%|mm|cm|mg|kg|g(?:rams?)?|千克|毫克|厘米|毫米|克|m[lL]|minutes?|mins?|hours?|hrs?|分钟|小时|毫升|°C)(?![A-Za-z])/gi
  const numberToken=new RegExp('(?<![A-Za-z0-9.])([+-]?(?:\\d{1,5}(?:\\.\\d{1,5})?|\\.\\d{1,5}))\\s*('+unitToken.source+')?','gi')
  const isConc=n=>concentrationUnit.test(n.unit)
  const isMeasure=n=>measureUnit.test(n.unit)
  function numbers(s){
    const hits=[...s.matchAll(numberToken)].map(m=>({value:Number(m[1]),unit:unit(m[2]),at:m.index,end:m.index+m[0].length}))
    // In "0, 0.1 and 0.2 M", inherit the unit only within the delimited list.
    for(let i=hits.length-2;i>=0;i--){
      const a=hits[i],b=hits[i+1]
      if(!a.unit && (isConc(b)||isMeasure(b)) && /^\s*(?:[,、;，/]\s*)?(?:and|及|与|和|或|、|,|，|;)\s*$/i.test(s.slice(a.end,b.at)))a.unit=b.unit
    }
    return hits
  }
  const sceneTerms=[
    ['weak',/\b(?:hypotonic|pure water|distilled water|deioni[sz]ed water|gained (?:mass|weight|water)|mass increased|swelled|became turgid)\b|蒸馏水|纯水|清水|低渗|质量增(?:加|大)|增重|吸水膨胀/i],
    ['strong',/\b(?:hypertonic|lost (?:mass|weight|water)|mass decreased|shrank|became (?:shrunken|plasmolysed))\b|高渗|质量减(?:少|小)|失重|失水皱缩|发生质壁分离/i],
    ['equal',/\b(?:isotonic|mass (?:did not change|remained (?:constant|unchanged))|no net (?:water movement|movement of water))\b|等渗|质量不变|质量没有变化/i]
  ]
  const water=/\b(?:pure|distilled|deioni[sz]ed) water\b|蒸馏水|纯水|清水/i
  function descriptor(s){
    if(/\b(?:not|whether|which|what|why|if|will|would|except|may|could)\b|哪个|哪种|哪组|是否|预测|如果|为何|为什么|可能/i.test(s))return ''
    const matches=sceneTerms.filter(([,re])=>re.test(s))
    return matches.length===1?matches[0][0]:''
  }
  const labelToken=/(?<![A-Za-z0-9])([A-Z](?:\d{1,2})?|[甲乙丙丁戊己庚辛])(?![A-Za-z0-9])/g
  const numbered=/(?:\b(?:test tubes?|tubes?|beakers?|solutions?|groups?|containers?)|试管|溶液|烧杯|组别|容器)\s*(?:no\.?\s*)?([1-9]\d?)(?![.\d%])/gi
  const labelStart=/^\s*(?:(?:[Ss]olution|[Bb]eaker|[Tt]est tube|[Tt]ube|[Gg]roup|[Cc]ontainer|溶液|烧杯|试管|容器|组别)\s*)?[(]?([A-Z]\d{0,2}|[甲乙丙丁戊己庚辛]|\d{1,2})(?![\da-zA-Z.%])[)]?(?:组|溶液)?\s*[:|,]?\s*/
  function labelHits(line){
    const units=numbers(line)
    const labels=[]
    for(const m of line.matchAll(labelToken)){
      // A capital unit and an English article are not a vessel label.
      if(units.some(n=>n.at<=m.index&&n.end>m.index))continue
      const prefix=line.slice(0,m.index),tail=line.slice(m.index+m[0].length)
      if(/(?:\/|\(|\b(?:in|unit|per))\s*$/i.test(prefix)&&/^[MLGC]$/.test(m[1])&&/^(?:[)\s]|$)/.test(tail))continue
      if(m[1]==='A' && /^\s+(?:student|group|set|plant|potato|red|cell|sample|strip|carrot|test|solution|piece|scientist|class|diagram|beaker)\b/i.test(tail) && !/solution\s*$/i.test(prefix))continue
      labels.push({label:m[1],at:m.index,end:m.index+m[0].length})
    }
    for(const m of line.matchAll(numbered))labels.push({label:m[1],at:m.index,end:m.index+m[0].length})
    return labels.sort((a,b)=>a.at-b.at)
  }
  const startWord=/\b(?:initial(?:ly)?|before|original|starting|start)\b|初始|开始|起始|原重|浸泡前|实验前|前质量|初重/i
  const endWord=/\b(?:final(?:ly)?|after|end|ending)\b|最终|结束|最后|浸泡后|实验后|后质量|末重|分钟后/i
  const changeWord=/\b(?:percentage|percent|%)?\s*changes? in (?:mass|weight|length)|(?:mass|length|weight) (?:percentage )?change|(?:质量|重量|长度)(?:的)?变化(?:率|百分比)?/i
  const concentrationWord=/\b(?:concentration|concn|conc\.|sucrose|salt|saline|sugar)\b|浓度|蔗糖|糖水|盐水/i
  const measureWord=/\b(?:mass|length|weight|weighed)\b|长度|质量|重量|称量|重为/i
  function unitsIn(line){return [...line.matchAll(unitToken)].filter(m=>!/[A-Za-z]/.test(line[m.index-1]||'')).map(m=>unit(m[0]))}
  // A reference must describe the inside or an identified isotonic value, not simply the first number.
  function refAt(s,n){
    const left=s.slice(Math.max(0,n.at-85),n.at),right=s.slice(n.end,n.end+65)
    if(/\b(?:cell sap of (?:each |the |a )?(?:plant |onion |potato )?cells? (?:is|was|contains?|contained|has)|cells? (?:initially )?(?:contains?|contained|have an internal concentration of|has an internal concentration of))\s*$/i.test(left)||
       /^\s*(?:sucrose |sugar |salt )?inside(?:\s|$)/i.test(right))return true
    return /(?:\b(?:cell (?:sap|contents|interior)|inside the cells?|internal|intracellular|isotonic|equivalent|cytoplasm|inside (?:of )?the potato|potato(?: tissue)?(?:'s)? (?:internal )?solute)\b(?:\s+(?:concentration|solute|sucrose|salt|solution|water|potential|has|have|a|the|was|is|of|equal|to|with|contains?|contained|same|as|equivalent|initial|initially|at|about|be|estimated|approximately|in|by|mass|assume)){0,10}|(?:细胞内|细胞液|内部|内液|等渗点|等渗浓度|等渗液|等渗溶液)(?:蔗糖|的|溶质|浓度|质量分数|等于|相当于|是|为|含有|含|约|初始|溶液|相当|与){0,9})\s*[:=]?\s*$/i.test(left) ||
      /^\s*(?:(?:sucrose |salt |sugar )?solution )?(?:is |was )?(?:isotonic (?:to|with)|inside (?:the )?cells?|in (?:the )?cell sap)|^\s*(?:的)?(?:蔗糖)?(?:浓度)?(?:与|和)(?:该)?(?:细胞液|细胞内)等渗/i.test(right)
  }
  // Percentage observations can appear in the same sentence as the bath strength.
  // "lost 10% of its mass in 5% sucrose" describes one solution, not two.
  function percentObservation(s,n){
    if(n.unit!=='%')return false
    const left=s.slice(Math.max(0,n.at-60),n.at),right=s.slice(n.end,n.end+40)
    if(/(?:\b(?:lost|loses?|decreas(?:e|ed|es) by|fell by|reduc(?:ed|tion) by|loss of|shr[aie]nk(?:s|ing)? by)\b|(?:质量|重量|长度|体积)?(?:减(?:少|轻|小)?|下降|缩小)了?)\s*$/i.test(left)){
      n.value=-Math.abs(n.value)
      return true
    }
    if(/(?:\b(?:gain(?:s|ed)?|increase[sd]? by|rose by|gain of)\b|(?:质量|重量|长度|体积)?(?:增(?:加|重|大)?|上升)了?)\s*$/i.test(left))return true
    return /(?:\b(?:change[sd]? (?:by|of)|change in (?:mass|weight|length|volume)(?: of| was| is)?|mass change)\b|变化率?(?:是|为)?)\s*[:=]?\s*$/i.test(left)||
      /^\s*(?:of (?:the |its )?(?:starting |original |initial )?(?:mass|weight|volume|length)|(?:change|increase|decrease) in (?:mass|length|volume))/i.test(right)
  }
  function header(line){
    const u=unitsIn(line)
    const metrics=[]
    for(const [key,regex] of [['value',concentrationWord],['before',startWord],['after',endWord],['pct',changeWord]]){
      const idx=line.search(regex)
      if(idx!==-1)metrics.push([idx,key])
    }
    return {cols:metrics.sort((a,b)=>a[0]-b[0]).map(m=>m[1]),cu:u.find(x=>concentrationUnit.test(x)),mu:u.find(x=>measureUnit.test(x))}
  }
  const measured=(before,after)=>known(before)&&before>0&&known(after)&&after>0?Number(((after-before)*100/before).toFixed(6)):null
  const fromChange=delta=>delta===0?'equal':delta>0?'weak':'strong'

  function readGroups(text,boxes=[]){
    const lines=linesFrom(String(text??'').slice(0,10000),boxes)
      .flatMap(s=>s.slice(0,5000).split(/(?:[。;]+|\.\s+(?=[A-Z][a-z]))\s*/)).filter(Boolean)
    const t=lines.join(' ')
    if(!t)return null
    const animal=specimen.animal.test(t),tissue=specimen.tissue.test(t),plant=specimen.plant.test(t)
    const cell=animal?'animal':tissue?'tissue':plant?'plant':'unknown'
    const vessel=/\b(?:test[- ]?tubes?|boiling tubes?|tubes?)\b|试管/i.test(t)?'tube':'beaker'
    const countMatch=t.match(/(?<![\d.\-])\b(two|three|four|five|six|seven|eight|nine|ten|[2-9]|10)\b(?:\s+(?:equal|different|identical|sets?|of|separate|potato|pieces|same|sized|carrot|plant|animal|onion|red|blood|sucrose|salt|sugar|test|aqueous|glucose|labelled|labeled|beetroot)){0,7}\s+(?:solutions?|tubes?|strips?|samples?|containers?|slices?|beakers?|concentrations?|cylinders?|discs?|groups?|pieces?|cells?|chips?|blocks?)\b/i)||
      t.match(/([二两三四五六七八九十2-9]|10)\s*(?:个|种|组|根|条|杯|份|支|段|块)(?:不同|浓度|相同|的|分别|等量|大小|质量|一致|蔗糖|盐水|糖水|盐|糖|植物|动物|马铃薯|土豆|胡萝卜|红|装有|试验|实验){0,9}(?:条|细胞|溶液|烧杯|试管|马铃薯|土豆|胡萝卜|糖水|盐水|样本|样品|浓度|容器|实验)/)
    let expected=countMatch?countOf(countMatch[1]):null
    const times=[...t.matchAll(/(\d+(?:\.\d+)?)\s*(minutes?|mins?|hours?|hrs?|分钟|小时)(?![a-z])/gi)].map(m=>Number(m[1])*(/hour|hr|小时/i.test(m[2])?60:1))
    const minutes=unique(times).length===1&&times[0]>0?times[0]:null
    const sequence=/\b(?:then\s+(?:it\s+)?(?:(?:was|is)\s+)?(?:into|placed|immersed|transferred|moved|put)|subsequently transferred|one after (?:the )?other|sequentially|successively|followed by|returned to|solution (?:was |is )?(?:changed|replaced)|transferred from)\b|再放入|再移入|依次放入|先后放入|换液|转移到|后转入|转入另一/i.test(t)
    const refs=[],allConc=[],records=new Map(),grid={},labels=[]
    let issue='',layout=null,sharedBefore=null,unnamed=0
    function setIssue(code){if(!issue)issue=code}
    function setGrid(key,entries){
      if(entries.length<2)return
      if(!grid[key]||grid[key].length<entries.length)grid[key]=entries
    }
    function record(label){
      if(!records.has(label))records.set(label,{label})
      return records.get(label)
    }
    function put(g,key,n){
      if(!n)return
      if(g[key] && g[key].value!==n.value)setIssue('conflict')
      else g[key]=n
    }
    function row(g,s,parts,table=null){
      const dir=descriptor(s)
      if(dir)g.dir=dir
      if(water.test(s)&&dir==='weak')g.water=true
      const data=parts.filter(n=>isConc(n)||isMeasure(n)||n.unit==='')
      if(table?.cols.length===data.length&&table.cols.length>=2){
        const mapped=table.cols.map((key,i)=>({key,n:{...data[i],unit:data[i].unit||(key==='value'?table.cu:key==='pct'?'%':table.mu)||''}}))
        if(mapped.every(({key,n})=>key==='value'||key==='pct'?isConc(n):isMeasure(n))){
          for(const {key,n} of mapped)put(g,key,n)
          return
        }
      }
      const conc=parts.filter(x=>isConc(x)&&!x.observation),weights=parts.filter(isMeasure)
      const percent=parts.filter(x=>x.observation)
      if(conc.length===1)put(g,changeWord.test(s)&&!percent.length?'pct':'value',conc[0])
      if(percent.length===1)put(g,'pct',percent[0])
      if(weights.length===2&&!/(?:\b(?:lost|gained|change of|decreased by|increased by|by|of sucrose|of salt)\b|减少了?|增加了?|减轻|损失|含有)/i.test(s)){
        const reverse=startWord.test(s)&&endWord.test(s)&&s.search(endWord)<s.search(startWord)
        put(g,'before',weights[reverse?1:0])
        put(g,'after',weights[reverse?0:1])
      }else if(weights.length===1){
        if(endWord.test(s)&&!startWord.test(s))put(g,'after',weights[0])
        if(startWord.test(s)&&!endWord.test(s))put(g,'before',weights[0])
      }
    }
    for(const line of lines){
      const nums=numbers(line)
      const h=header(line)
      const points=labelHits(line)
      const labelsOnly=points.length>=2 && unique(points.map(p=>p.label)).length===points.length
      if(labelsOnly&&(!labels.length||points.length>labels.length)&&!/[?？]/.test(line))labels.splice(0,labels.length,...points.map(p=>p.label))
      const numericNames=line.match(/(?:\b(?:solutions?|beakers?|groups?|tubes?)|溶液|试管|烧杯)\s*[:]?\s*((?:\d{1,2}\s*(?:[,、]\s*(?:and\s+)?|and\s+|及|和|与)){1,7}\d{1,2})(?![.%\d])/i)
      if(numericNames&&!/^\s*(?:%|M\b)/.test(line.slice(numericNames.index+numericNames[0].length))){
        const names=numericNames[1].match(/\d+/g)
        if(names&&names.length>labels.length)labels.splice(0,labels.length,...names)
      }
      const main=nums.filter(n=>{
        if(percentObservation(line,n)){n.observation=true;return true}
        if(isConc(n)&&refAt(line,n)){refs.push(n);return false}
        return true
      })
      const conc=main.filter(n=>isConc(n)&&!n.observation),weights=main.filter(isMeasure)
      const isChange=changeWord.test(line)&&!concentrationWord.test(line)
      if(!isChange)allConc.push(...conc)
      if(!conc.length&&!weights.length&&h.cols.length>=2 && (h.cols.includes('after')||h.cols.includes('pct'))){
        layout=h
        continue
      }
      if(weights.length===1&&/(?:\b(?:each|all|every|identical|same)\b|每|各|均为|都是|相同)/i.test(line)&&!endWord.test(line)&&!changeWord.test(line))sharedBefore=weights[0]
      // One labelled record per line, or several records separated by their labels.
      if(points.length>=2){
        for(const [i,k] of points.entries()){
          const end=points[i+1]?.at??line.length
          const region=line.slice(k.end,end)
          const parts=main.filter(n=>n.at>=k.end&&n.at<end)
          if(parts.filter(n=>isConc(n)&&!n.observation).length<=1&&(parts.some(isConc)||parts.filter(isMeasure).length===2||descriptor(region)))row(record(k.label),region,parts)
        }
      }else {
        // A concentration table can omit the ID column entirely. Do not mistake
        // "0 | 8.0 | 8.8" for group 0 and lose the concentration column.
        const readings=main.filter(n=>!n.unit||isConc(n)||isMeasure(n))
        if(!points.length&&layout?.cols.includes('value')&&layout.cols.length===readings.length&&
          /^\s*\|?\s*[\d.]/.test(line)&&!/(?:from|till|until|after|before|then|到|至)/i.test(line)){
          const tag=labels[unnamed]||String.fromCharCode(65+unnamed)
          unnamed++
          row(record(tag),line,readings,layout)
          continue
        }
        const name=line.match(labelStart)
        const id=points[0]?.label??(name&&/^\d/.test(name[1])?name[1]:null)
        if(id&&(points[0]||name)){
          const begin=points[0]?.end??name[0].length
          const region=line.slice(begin),parts=main.filter(x=>x.at>=begin)
          if(parts.filter(n=>isConc(n)&&!n.observation).length<=1&&parts.filter(isMeasure).length<=2&&
            (parts.some(isConc)||parts.some(isMeasure)||descriptor(region)||(layout&&parts.length>=2))){
            row(record(id),region,parts,layout)
            continue
          }
        }
      }
      // One property per line across columns (the transposed layout).
      const bare=main.filter(n=>n.unit==='')
      if(h.cols.length===1 && bare.length>=2){
        const key=h.cols[0],inherited=key==='value'?h.cu:key==='pct'?'%':h.mu
        if(inherited)setGrid(key,bare.map(n=>({...n,unit:inherited})))
      }
      if(conc.length>=2)setGrid(isChange?'pct':'value',conc)
      if(weights.length>=2 && startWord.test(line)!==endWord.test(line))setGrid(startWord.test(line)?'before':'after',weights)
      if(weights.length>=2&&/(?:质量|长度|重量)(?:分别)?为/.test(line)&&!startWord.test(line)&&!endWord.test(line)&&/分钟后|小时后/.test(t))setGrid('after',weights)
    }
    const validRecords=[...records.values()].filter(r=>r.value||r.before||r.after||r.dir||r.pct)
    const nRows=validRecords.length
    const nCols=Math.max(0,...Object.values(grid).map(a=>a.length))
    const marked=/\b(?:solutions|test tubes|beakers|concentrations|groups|containers)\b|分别|不同浓度|种溶液|组溶液|组实验/i.test(t)
    const namedCount=countMatch&&/(?:solutions?|tubes?|containers?|beakers?|concentrations?|groups?|溶液|烧杯|试管|糖水|盐水|浓度|容器)/i.test(countMatch[0])
    const multi=namedCount||nRows>=2||nCols>=2||allConc.length>=2||(labels.length>=2&&marked)||(expected&&(marked||sceneTerms.filter(([,re])=>re.test(t)).length>=2))
    if(!multi)return null
    const ref=refs[0]
    if(refs.some(n=>n.value!==ref.value||n.unit!==ref.unit))setIssue('conflict')
    const inferred=nRows>=2?nRows:nCols>=2?nCols:allConc.length
    const n=Math.max(inferred,labels.length>=2&&marked?labels.length:0)
    if(sequence)issue='sequential'
    if(animal&&(tissue||plant))setIssue('mixed')
    if(n>6||expected>6)setIssue('limit')
    if(n<2||expected&&expected!==n)setIssue('missing')
    if(nRows>=2&&nCols>=2&&nRows!==nCols&&validRecords.filter(x=>!x.water).length!==nCols)setIssue('missing')
    const useNamed=labels.length===n&&validRecords.every(r=>labels.includes(r.label))
    const grouped=Array.from({length:Math.min(n,6)},(_,i)=>{
      const label=useNamed?labels[i]:validRecords[i]?.label||(labels.length===n?labels[i]:String.fromCharCode(65+i))
      const r=records.get(label)||{label}
      if(!r.value&&allConc.length===n&&!grid.value&&!r.water)r.value=allConc[i]
      for(const [key,entries] of Object.entries(grid)){
        if(entries.length===n)put(r,key,entries[i])
      }
      if(!r.before&&sharedBefore&&r.after)r.before=sharedBefore
      return r
    })
    const units=unique([...grouped.map(g=>g.value?.unit),ref?.unit].filter(Boolean))
    const commonUnit=units.length===1?units[0]:''
    if(units.length>1)setIssue('units')
    const groups=grouped.map(g=>{
      const value=g.value?.value??(g.water?0:null)
      const before=g.before?.value??null,after=g.after?.value??null
      const mu=g.before?.unit||g.after?.unit||''
      if(g.before&&g.after&&g.before.unit!==g.after.unit)setIssue('units')
      const calculated=measured(before,after)
      const change=calculated??g.pct?.value??null
      if(known(calculated)&&g.pct&&Math.abs(g.pct.value-calculated)>.5)setIssue('conflict')
      if(known(value)&&value<0||known(before)&&before<=0||known(after)&&after<=0)setIssue('conflict')
      const candidates=[]
      if(known(change))candidates.push(['measurement',fromChange(change)])
      if(g.dir)candidates.push(['explicit',g.dir])
      if(ref && commonUnit && known(value))candidates.push(['reference',fromChange(ref.value-value)])
      const [source,scene]=candidates[0]||['unknown','unknown']
      if(candidates.some(c=>c[1]!==scene))setIssue('conflict')
      return {label:g.label,value,unit:g.value?.unit||commonUnit,before,after,measureUnit:mu,scene,source,changePercent:change}
    })
    if(unique(groups.map(g=>g.label)).length!==groups.length)setIssue('conflict')
    if(groups.some(g=>g.value===null&&g.scene==='unknown'&&g.before===null&&g.after===null))setIssue('missing')
    return {cell,groups,vessel,reference:ref?.value??null,unit:commonUnit,minutes,expected,issue}
  }
  window.questionRows=(text,boxes)=>linesFrom(String(text??''),boxes).join('\n')
  window.readGroups=readGroups
})()
