// 2b only. Match explicit clues in the user's transcript, not arbitrary biology questions.
// This module has no network, DOM or persistence access. Render all text as plain text.
;(() => {
  'use strict'
  const unknown = 'unknown'
  const cells = {
    tissue:/\b(?:potato(?:es)?|carrot|plant tissue|vegetable strip|yam strip)\b|马铃薯|土豆|胡萝卜|植物组织/i,
    animal:/\b(?:animal cell|red blood cell|erythrocyte|cheek cell|rbc)s?\b|动物细胞|红细胞|红血球|口腔上皮细胞/i,
    plant:/\b(?:plant cell|onion (?:epiderm\w*|cell)|leaf cell|root hair|cell sap|protoplast|plasmolys\w*)s?\b|植物细胞|洋葱|根毛|叶肉细胞|细胞液|原生质体|质壁分离/i
  }
  const topic = /\bosmo(?:sis|tic)\b|water potential|plasmolys|渗透|水势|质壁分离/i
  const medium = /\b(?:soak\w*|immers\w*|solution|sucrose|saline|salt water)\b|浸泡|溶液|盐水|糖水|蔗糖/i
  const conditions = [
    // External water potential or concentration, relative to initial cell contents.
    ['strong',/\b(?:hypertonic|(?:more )?concentrated (?:\w+ ){0,2}solution|concentrated (?:salt|sugar) water)\b|高渗(?:溶液|液|环境)|浓(?:盐|糖|蔗糖|氯化钠)?(?:溶液|水)/i],
    ['weak',/\b(?:hypotonic|(?:more )?dilute (?:\w+ ){0,2}solution|(?:pure|distilled|deionised|deionized) water|less concentrated (?:\w+ ){0,2}solution)\b|低渗(?:溶液|液|环境)|稀(?:盐|糖|蔗糖|氯化钠)?(?:溶液|水)|蒸馏水|纯水|清水/i],
    ['equal',/\b(?:isotonic|equal water potentials?|same water potential|water potentials? (?:on both sides )?(?:is|are|was|were) (?:the same|equal)|no net (?:water (?:movement|flow)|movement of water))\b|等渗|等水势|水势(?:相同|相等|一致)|水(?:分子)?(?:无|没有)净移动/i],
    ['strong',/\b(?:outside|external(?: solution)?|surrounding solution|solution|bath|medium|soil)(?: (?:water potential|of the (?:solution|bath)))? (?:initially )?(?:(?:is|was|had|has|with|at|of) )?(?:a )?(?:lower water potential|higher solute concentration|more concentrated)\b|\bwater potential (?:of (?:the )?(?:external )?(?:solution|bath|soil)|outside) (?:is |was )?lower\b|(?:外液|外界|外部|溶液|细胞外)(?:的)?(?:水势(?:更|较)?低|(?:溶质)?浓度(?:更|较)?高)/i],
    ['weak',/\b(?:outside|external(?: solution)?|surrounding solution|solution|bath|medium|soil)(?: (?:water potential|of the (?:solution|bath)))? (?:initially )?(?:(?:is|was|had|has|with|at|of) )?(?:a )?(?:higher water potential|lower solute concentration|less concentrated|more dilute)\b|\bwater potential (?:of (?:the )?(?:external )?(?:solution|bath|soil)|outside) (?:is |was )?higher\b|(?:外液|外界|外部|溶液|细胞外)(?:的)?(?:水势(?:更|较)?高|(?:溶质)?浓度(?:更|较)?低)/i],
    ['strong',/\b(?:cell (?:sap|contents)|inside (?:the )?cell|cell) (?:initially )?(?:(?:is|was|had|has|with|at|of) )?(?:a )?(?:higher water potential|lower solute concentration|less concentrated|more dilute)\b|(?:胞内|细胞内|细胞液)(?:的)?(?:水势(?:更|较)?高|(?:溶质)?浓度(?:更|较)?低)/i],
    ['weak',/\b(?:cell (?:sap|contents)|inside (?:the )?cell|cell) (?:initially )?(?:(?:is|was|had|has|with|at|of) )?(?:a )?(?:lower water potential|higher solute concentration|more concentrated)\b|(?:胞内|细胞内|细胞液)(?:的)?(?:水势(?:更|较)?低|(?:溶质)?浓度(?:更|较)?高)/i],
    ['strong',/\b(?:water potential (?:is|was) (?:lower outside|higher inside)|water potential (?:of|in) (?:the |an? )?(?:(?:red blood|animal|plant) )?cell(?: sap| contents)? (?:was|is) higher|higher water potential (?:in the cell|inside))\b/i],
    ['weak',/\b(?:water potential (?:is|was) (?:higher outside|lower inside)|water potential (?:of|in) (?:the |an? )?(?:(?:red blood|animal|plant) )?cell(?: sap| contents)? (?:was|is) lower|lower water potential (?:in the cell|inside))\b/i],
    // Shape or measured effect. Do not infer a numerical bath concentration.
    ['weak',/\b(?:and|it|then|solution|water|medium) (?:swells?|swelled|became turgid)|swells|swelled|swelling\b|\bgain(?:ed|s)? \d+(?:\.\d+)? (?:grams?|g)(?: of water)?\b|吸水后膨胀/i],
    ['strong',/\b(?:and|it|then|solution|water|medium) (?:shrinks?|shrank|shrivelled)|shrinks|shrank|shrinking\b|\b(?:lost|loses?) \d+(?:\.\d+)? (?:grams?|g)(?: of water)?\b|失水后皱缩/i],
    ['equal',/\b(?:mass|weight) of (?:the |an? )?(?:\w+ ){1,4}(?:remained|stayed|was|is) (?:constant|unchanged|the same)\b/i],
    ['strong',/\b(?:plasmolys(?:is|ed|es)|(?:membrane|protoplast) (?:moves?|moved|pulls?|pulled|draws?|drew|shrinks?|shrank|separates?|separated|detaches?|detached) (?:away )?from (?:the )?(?:cell )?wall|(?:cell|vacuole|protoplast|cytoplasm)s? (?:shrinks?|shrank|shrunken|shriveled|shrivelled|shrivel|contracted|contracts?)|(?:loses?|lost) (?:water|mass)|(?:mass|weight) (?:decreased|decreases|fell|falls)|(?:water (?:leaves|left|moves? out of|moved out of)) (?:the )?cells?)\b|质壁分离|细胞膜.{0,5}(?:脱离|离开|分离)|(?:细胞|液泡|原生质体|中|后)(?:逐渐|明显|发生)?(?:失水|缩小|收缩|皱缩)|(?:质量|重量)(?:减小|减少|减轻|下降)/i],
    ['weak',/\b(?:(?:became|becomes?|turned|turns?) turgid|(?:cell|vacuole)s? (?:swells?|swelled|expand(?:ed|s)?|burst(?:s)?)|gain(?:ed|s)? (?:water|mass)|(?:mass|weight) (?:increased|increases|rose|rises)|water (?:enters?|entered|moves? into|moved into) (?:the )?cells?)\b|(?:细胞|液泡|中|后)(?:逐渐|明显)?(?:吸水|膨胀|胀大|变大)|(?:质量|重量)(?:增加|增大|上升)/i],
    ['equal',/\b(?:no change in (?:the )?(?:mass|weight)|(?:mass|weight) (?:did not change|(?:remained|stayed|was|is) (?:constant|unchanged|the same)))\b|(?:质量|重量)(?:保持不变|不变|没有变化|无变化)/i]
  ]

  const tidy=n=>Number(n.toFixed(6))
  function orderedMass(text) {
    // Require one unambiguous pair of positive gram readings and a temporal cue.
    const hits=[...text.matchAll(/(?<![\d.,+\-−])(\d{1,5}(?:\.\d{1,5})?)\s*(?:g(?:rams?)?\b|(?<!毫)克)/gi)]
    if(hits.length!==2 || /(?:\d|\.)\s*(?:mg|kg|毫克|千克|公斤)/i.test(text))return null
    const [a,b]=hits
    let before=Number(a[1]),after=Number(b[1])
    if(!before || !after)return null
    const mid=text.slice(a.index+a[0].length,b.index)
    if(mid.length>110 || /\b(?:or|strip [AB]|another)\b|或者|另一/i.test(mid))return null
    // Grams of solute, a concentration, or a change in grams are not endpoint weights.
    const prefix=h=>text.slice(Math.max(0,h.index-55),h.index)
    const suffix=h=>text.slice(h.index+h[0].length,h.index+h[0].length+30)
    if(hits.some(h=>/^\s*(?:\/|per\b|(?:of )?(?:salt|sugar|sucrose|NaCl|glucose|water|solution)\b|的?(?:盐|糖|蔗糖|水|溶液))/i.test(suffix(h)) ||
      /(?:\b(?:containing|contains?|dissolved|added|adding|using)|含有?|加入|加了|溶解)\s*$/i.test(prefix(h))))return null
    const loss=/(?:\b(?:lost|loses?|decreased by|fell by|loss of)|减(?:少|轻|小)?|下降)(?:了)?\s*$/i
    const gain=/(?:\b(?:gained|gains?|increased by|rose by|gain of)|增(?:加|重|大)?|上升)(?:了)?\s*$/i
    const delta=h=>loss.test(prefix(h))?-1:gain.test(prefix(h))?1:0
    if(delta(a))return null
    if(delta(b)){
      if(!/(?:\b(?:initial|original|weighed|before|initially)\b|初始|原重|原来|浸泡前)/i.test(prefix(a)+' '+mid) ||
        /\b(?:final|after)\s+(?:mass|weight)\b|最终质量|浸泡后的?质量(?:为|是)/i.test(prefix(a)))return null
      after=tidy(before+delta(b)*after)
      if(after<=0)return null
      return {before,after,unit:'g',delta:tidy(after-before),percent:tidy(100*(after-before)/before)}
    }
    if(hits.some(h=>/(?:\b(?:by|loss|gain|change|difference|increase|decrease)\b|变化量|差值|损失|相差)(?: of| is| was|为|是)?\s*$/i.test(prefix(h))))return null
    const nearby=text.slice(Math.max(0,a.index-42),b.index+b[0].length+42)
    const reverse=/after.{0,58}before|final.{0,58}initial|浸泡后.{0,32}浸泡前|最终.{0,32}起始/i.test(nearby)
    const ordered=/(?:\b(?:to|then)|→|->|到|变为|至)\s*$/i.test(mid) ||
      /before.{0,100}after|initial.{0,100}final|浸泡前.{0,60}浸泡后|初始.{0,60}最终/i.test(nearby)
    if(!ordered&&!reverse)return null
    if(reverse && /→|->/.test(mid))return null
    if(reverse)[before,after]=[after,before]
    return {before,after,unit:'g',delta:tidy(after-before),percent:tidy(100*(after-before)/before)}
  }
  function analyze(text,features={}) {
    const raw=String(text||'').slice(0,10000)
    const t=raw.normalize('NFKC').replace(/\s+/g,' ').trim()
    const evidence=[]
    const add=s=>{if(s && !evidence.includes(s))evidence.push(s)}
    const detected=Object.keys(cells).filter(k=>{
      const hit=t.match(cells[k])
      if(hit)add(hit[0])
      return Boolean(hit)
    })
    let conflict=detected.includes('animal') && detected.length>1
    const cell=conflict?unknown:detected[0]||unknown
    const mass=cell==='tissue'?orderedMass(t):null
    const scenes=new Set()
    if(mass){
      scenes.add(mass.delta>0?'weak':mass.delta<0?'strong':'equal')
      for(const h of t.matchAll(/\d+(?:\.\d+)?\s*(?:g(?:rams?)?\b|克)/gi))add(h[0])
    }
    const hasTopic=t.match(topic)
    if(hasTopic)add(hasTopic[0])
    const outside=t.replace(/\bless concentrated (?=(?:\w+ ){0,2}solution\b)/gi,'[dilute] ')
    for(const [key,re] of conditions){
      // 'Less concentrated' describes a dilute bath even though it contains 'concentrated'.
      const hit=(key==='strong'?outside:t).match(re)
      if(!hit)continue
      scenes.add(key)
      if(t.includes(hit[0]))add(hit[0])
    }
    // Multiple answers, a sequence of baths or negation must not auto-select a direction.
    const safe=t.replace(/(?:mass|weight) did not change|no net (?:water movement|movement of water|water flow)|no change in (?:mass|weight)|没有净移动|没有变化|保持不变|质量不变/gi,'')
    const uncertain=/\b(?:not|never|neither|without|except|false|incorrect|unlikely|whether|or|no)\b|(?:并未|并不|不会|不发生|没有|错误|未发生|还是|或是|并非|不正确|不吸水|不失水|不膨胀|不皱缩|不收缩|不缩小|不分离|不离开|不一定|未出现)|(?:^|\s)[Aa][).]\s.{1,170}?\s[Bb][).]\s/i.test(safe)
    const repeated=/\b(?:then (?:into|transferred|moved|placed)|second solution|another solution|returned to)\b|(?:换液|再放入|再移入|另一种溶液|后转入)/i.test(t)
    const relevant=Boolean(hasTopic||detected.length&&(mass||scenes.size||medium.test(t)||cell==='tissue'&&/\b(?:mass|weigh\w*|blot\w*)\b|质量|称量/i.test(t)))
    if(!relevant)return {cell:unknown,scene:unknown,relevant:false,conflict:false,evidence:[],mass:null}
    // A pair of nested outlines can flag a mismatch. Contours alone cannot define a cell or bath.
    const contour=features?.pairedContours
    const candidate=scenes.values().next().value
    if(candidate && ((contour==='contracted'&&candidate!=='strong')||(contour==='expanded'&&candidate!=='weak')))conflict=true
    if(cell==='animal' && contour)conflict=true
    const choices=/(?:^|\s)A\s+.{1,250}?\sB\s+.{1,250}?\sC\s+/.test(t)
    const hypothetical=/\b(?:will|would|could|can|does|did|might|if)\b[^.?。]{0,80}\b(?:swell\w*|shrink\w*|burst\w*|gain\w*|lose\w*|turgid|plasmolys\w*|increase\w*|decrease\w*)\b|(?:是否|会不会|可能)[^。？]{0,26}(?:膨胀|失水|吸水|收缩|质壁分离|增加|减少)/i.test(t)
    const internalBath=/\b(?:cell sap|cell contents|inside the cell|cytoplasm)\s+(?:is|was|contains?|contained)\s+(?:an? )?(?:concentrated|dilute|hypertonic|hypotonic|isotonic)\b|(?:细胞液|细胞内)(?:含有?|是|为)(?:浓|稀)/i.test(t)
    if(scenes.size>1 || repeated || uncertain || choices || hypothetical || internalBath)conflict=true
    return {cell,scene:conflict?unknown:candidate||unknown,relevant,conflict,evidence:evidence.slice(0,8),mass}
  }

  const line=(title,body)=>({title,body})
  const signed=n=>n>0?'+'+n:String(n)
  function explain({cell,scene,text},en=true){
    const tr=(zh,eng)=>en?eng:zh
    const initial=analyze(text)
    const confirmed=['strong','weak','equal'].includes(scene) && Object.hasOwn(cells,cell)
    if(!confirmed)return {
      title:tr('先核对条件','Check the conditions first'),
      steps:[line(tr('需要两个条件','Two pieces of information'),tr('找出细胞类型，再比较起始水势或查看前后质量读数。','Identify the cell type, then compare initial water potentials or check the mass readings.'))],
      answer:'',note:tr('条件不足时无法确定净移动方向。','There is not enough information to determine net movement.')
    }
    const out=scene==='strong',equal=scene==='equal',tissue=cell==='tissue',plant=cell==='plant'
    const adjusted=initial.conflict || !initial.relevant ||
        (initial.scene!==unknown&&initial.scene!==scene) ||
        (initial.cell!==unknown&&initial.cell!==cell)
    const mass=tissue&&!adjusted?initial.mass:null
    const title=equal?tr('为什么没有水的净移动？','Why is there no net water movement?'):
      tissue?out?tr('组织为什么变轻？','Why does the tissue lose mass?'):tr('组织为什么变重？','Why does the tissue gain mass?'):
      plant?out?tr('细胞膜为什么离开细胞壁？','Why does the membrane pull away from the wall?'):tr('植物细胞怎样变得膨胀挺立？','How does the plant cell become turgid?'):
      out?tr('动物细胞为什么皱缩？','Why does the animal cell shrink?'):tr('动物细胞为什么膨胀？','Why does the animal cell swell?')
    const steps=[]
    let data=''
    if(mass){
      const {before,after,delta,percent}=mass
      const rounded=Number(percent.toPrecision(4))
      const pct=signed(rounded)+'%'
      const change=after+' g − '+before+' g = '+signed(delta)+' g'
      const formula=signed(delta)+' ÷ '+before+' × 100% '+(rounded===percent?'= ':'≈ ')+pct
      data='The mass changed from '+before+' g to '+after+' g ('+pct+'). '
      if(equal)data='The mass remained at '+before+' g. '
      steps.push(line(tr('用初始质量计算百分比变化','Use the initial mass as the denominator'),change+'. '+formula+'. '+tr(
        '假设称量前吸干表面水分，质量变化只来自水的净移动。',
        'Assume both readings are after blotting and only water changes the mass.')))
    }
    const potential=equal?
      ['按确认的条件，起始时细胞内外水势相同，没有推动水净移动的水势差。','The solution and the cell contents initially had the same water potential.']:
      out?['按确认的条件，外液起始水势比细胞内低。水净移向水势较低的一侧。','The solution initially had a lower water potential than the cell contents.']:
      ['按确认的条件，外液起始水势比细胞内高。水净移向水势较低的一侧。','The solution initially had a higher water potential than the cell contents.']
    const crossing=equal?
      ['水仍可通过部分透性细胞膜双向移动，平均进出速率相同，因此没有水的净移动。','Water moved through the partially permeable cell membrane in both directions at equal average rates, so there was no net movement of water.']:
      out?['水通过部分透性的细胞膜，以渗透作用净流出细胞。',tissue?'Water moved out of the cells overall by osmosis through partially permeable cell membranes.':'Water moved out of the cell overall by osmosis through the partially permeable cell membrane.']:
      ['水通过部分透性的细胞膜，以渗透作用净流入细胞。',tissue?'Water moved into the cells overall by osmosis through partially permeable cell membranes.':'Water moved into the cell overall by osmosis through the partially permeable cell membrane.']

    const effect=equal?
      tissue?['组织质量不变与没有水的净移动相符。两次称量相同也可能来自测量精度的限制。','A stable mass is consistent with no net water movement. Small changes might also be below the precision of the balance.']:
      ['在此模型中，细胞膜包围的体积保持稳定。水分子仍在运动。','The volume enclosed by the membrane remained constant even though water molecules kept moving.']:
      tissue?out?['各细胞失去水分，组织质量随之减小。只有质量读数时，无法确定是否已发生质壁分离。','The tissue lost water and its mass fell. The mass readings alone do not establish plasmolysis.']:
      ['细胞吸水，液泡体积增大。组织含有更多水，质量随之增加。','Water uptake enlarged the vacuoles and increased the mass of the tissue.']:
      plant?out?['液泡缩小，原生质体收缩。失水足够多时，细胞膜随原生质体离开仍保持轮廓的细胞壁，发生质壁分离。','The vacuole and protoplast shrank. With sufficient water loss, the cell membrane pulled away from the rigid cell wall. This is plasmolysis.']:
      ['液泡增大，原生质体压向细胞壁。膨压逐渐增大，限制进一步吸水，细胞变得膨胀挺立。','The vacuole expanded and the contents pressed against the wall. Increasing turgor pressure opposed further net water uptake.']:
      out?['动物细胞没有细胞壁。水分流失时，细胞体积随之减小。','The animal cell has no cell wall, so the cell shrank as it lost water.']:
      ['动物细胞没有细胞壁限制膨胀。过量吸水时可能破裂，模型假设膜保持完整。','The animal cell has no wall to limit swelling. Excessive water uptake can cause it to burst.']
    steps.push(
      line(tr('比较起始水势','Compare initial water potentials'),tr(...potential)),
      line(tr('追踪水的净移动','Trace net water movement'),tr(...crossing)),
      line(tissue?tr('联系称量结果','Connect to the mass readings'):tr('联系图中结构','Connect to the structures'),tr(...effect))
    )
    const caution=adjusted?tr('题干可能有冲突或经过手动修正。以下仅按你确认的条件演示。','The text may conflict with your selection. This example uses the confirmed conditions only. '):''
    const scope=tissue?tr('模型演示单个植物细胞。组织质量变化不能直接换算为原生质体体积或外液浓度。','The model shows one plant cell. A tissue mass change cannot be converted directly into a protoplast volume or bath concentration.'):
      tr('模型使用示意浓度和相对时间。题图中的比例、粒子数和实际浓度需要另行核对。','The model uses illustrative concentrations and relative time. Do not read real dimensions, particle counts or concentrations from it.')
    return {title,steps,answer:data+[potential[1],crossing[1],effect[1]].join(' '),note:caution+scope}
  }

  // Stable IDs let a new attempt be tracked without overwriting the lesson's original exercise.
  // Order: a structure question, a data question, transfer to a different cell or setting.
  const bank={
    strong:[
      ['A leaf cell has lost water. A gap now separates the cell contents from the wall. Which boundary moved inwards?',
       ['The cell wall','The cell membrane','The outer surface of the leaf'],1,
       ['失水时较坚硬的细胞壁大致保持形状，细胞膜随原生质体缩小而向内移动。','The wall retains its shape. The membrane moves in with the shrinking protoplast.'],
       ['看图时先找出保持外形的硬壁，再找紧贴细胞质的那层。','Find the rigid outer layer first. Which boundary stays with the cytoplasm?']],
      ['A carrot strip falls from 6.0 g to 5.7 g after soaking and blotting. What is the percentage change in mass?',
       ['+5.0%', '−0.3%', '−5.0%'],2,
       ['变化量是 −0.3 g。用起始质量计算，−0.3 ÷ 6.0 × 100% = −5.0%。','The change was −0.3 g. Divide by the starting mass of 6.0 g and multiply by 100 to get −5.0%.'],
       ['先用末值减去初值，再除以初值。注意变化的正负。','Subtract the initial mass from the final mass. Divide by the starting value and check the sign.']],
      ['A red blood cell is placed in a solution of lower water potential than its contents. What happens initially?',
       ['Water moves out overall and the cell shrinks.','Water moves in overall and the cell swells.','Water stops crossing the membrane.'],0,
       ['外液水势较低，水经部分透性膜净流出，红细胞皱缩。','Net water movement is towards the lower water potential outside. The red blood cell shrinks.'],
       ['先指出哪一侧水势较低，再判断细胞是吸水还是失水。','Locate the lower water potential. What will happen to cell volume if water moves that way?']]
    ],
    weak:[
      ['A plant cell becomes turgid in dilute solution. Which structure resists further expansion?',
       ['The cell wall','The nucleus','A chloroplast'],0,
       ['细胞内容物压向细胞壁，膨压升高，限制继续吸水。','The contents press against the cell wall. Rising turgor pressure limits further net water uptake.'],
       ['哪一个结构能在细胞吸水时提供机械支撑？','Which structure provides mechanical support as the cell takes up water?']],
      ['After soaking and blotting, a potato strip changes from 4.0 g to 4.2 g. Water alone caused the change. What was true initially?',
       ['Water potential was lower outside.','Water potential was higher outside.','Water potentials were equal.'],1,
       ['增加的 0.2 g 表明水净流入。水由较高水势移向较低水势，所以起初外液水势较高。','The 0.2 g gain shows net water entry. Water moved from higher water potential outside to lower water potential inside.'],
       ['先看质量增加还是减少，再从水的净方向推断水势。','Use the direction of mass change to infer net water movement.']],
      ['Why might an animal cell burst in distilled water while a plant cell stays intact?',
       ['Animal cells absorb water by active transport.','The plant cell membrane stops all water entry.','An animal cell lacks a rigid cell wall.'],2,
       ['两者都能吸水。植物细胞壁能抵抗进一步膨胀，动物细胞没有这种支撑。','Both can take up water by osmosis. The rigid plant wall resists expansion. Animal cells lack that support.'],
       ['找出两种细胞在最外层结构上的差别。','Compare the outer structures of the two cells.']]
    ],
    equal:[
      ['Water potential is the same on both sides of a partially permeable membrane. What are the water molecules doing?',
       ['They stop moving.','They cross only into the cell.','They cross in both directions at equal average rates.'],2,
       ['水分子持续双向移动，平均进入量和流出量相等。','Water molecules still cross the membrane. Equal average rates give no net flow.'],
       ['把单个水分子的运动和整体净移动分开思考。','Distinguish individual molecular motion from net movement.']],
      ['A blotted potato strip weighs 3.5 g both before and after soaking. What does the balance show directly?',
       ['No measurable change in mass.','No water crossed any membrane.','Every cell has the same volume.'],0,
       ['两次读数相同，只能直接说明未测到净质量变化。','The balance detects no net mass change. It cannot track individual water molecules or cell volumes.'],
       ['天平可以直接测量的量是什么？','What quantity does the balance actually measure?']],
      ['A red blood cell is in water potential equilibrium with its solution. The solution is then replaced by one of lower water potential. Which change occurs first?',
       ['Water enters overall.','Water leaves overall.','Net movement remains zero.'],1,
       ['换液后外液水势更低，原有平衡被打破，水净流出。','Replacing the solution creates a gradient. Water now moves out overall towards lower water potential.'],
       ['换液后的水势关系已经改变。重新比较细胞内外。','Compare water potentials again after the solution is replaced.']]
    ]
  }
  function questions({scene},en=true){
    if(!Object.hasOwn(bank,scene))return []
    return bank[scene].map(([prompt,options,answer,why,hint],i)=>({
      id:'2b-'+scene+'-'+(i+1),prompt,options:options.slice(),answer,why:why[en?1:0],hint:hint[en?1:0]
    }))
  }
  window.photoTutor=Object.freeze({analyze,explain,questions})
})()
