const fs=require('node:fs'), assert=require('node:assert/strict');
// Run with Node.js 24 beside the original, unmodified JSON delivered with this test.
// No network, model access or n8n credentials are used. Executes the checked workflow's
// Code node bodies locally, with in-memory replacements for n8n data and API replies.
const raw=fs.readFileSync(require('node:path').join(__dirname,'Shorts-Strict.json'));
assert.equal(require('node:crypto').createHash('sha256').update(raw).digest('hex'),'b66664b37beefeb7a30a4fac0dc1ff6bb21e3cc99cf6d136540f76ae42985f81','The workflow has changed. Use the original audited file for these tests.');
const w=JSON.parse(raw), N=w.nodes, names=N.map(n=>n.name), by=Object.fromEntries(N.map(n=>[n.name,n])),C=w.connections;
const Async=Object.getPrototypeOf(async()=>{}).constructor, manifest={"LLM: Sort Topic":["Content Type?","sortRequest","Set Content Type"],"LLM: Pick Topic":["Build Candidates","request","Validate Topic Choice"],"LLM: Write Script":["Apply Show","request","Check Draft"],"LLM: Repair Script":["Check Draft","repairRequest","Parse Script"],"LLM: Fact-check":["Apply Beat Check","factRequest","Check Fact-check"],"LLM: Repair Fact-check":["Check Fact-check","repairRequest","Recheck?"],"LLM: Fact-check (2nd round)":["Recheck?","recheck","Pick Fact-check"],"LLM: Plan Topics":["Check Plan Length","request","Parse New Plan"],"LLM: Visual Plan":["Build Visual Request","visualRequest","Apply Visual Plan"],"LLM: Frame Review":["Prepare frame review","request","Apply Frame Review"],"LLM: Revised Frame Review":["Prepare revised review","request","Require clean revised frames"],"LLM: Story Plan":["Build Story Request","storyRequest","Apply Story Plan"],"LLM: Creative Director":["Build Director Request","directorRequest","Apply Show"],"LLM: Script Critic":["Build Critic Request","criticRequest","Apply Critic"],"LLM: Hook Patterns":["Find Outliers","request","Check Hook Patterns"],"LLM: Style Labels":["Find Outliers","styleRequest","Update Growth Tabs"],"LLM: Competitor Brief":["Build Brief Request","request","Apply Brief"],"LLM: Art Director":["Build Art Request","request","Apply Art Direction"],"LLM: Beat Check":["Build Beat Request","request","Apply Beat Check"],"LLM: Lesson Writer":["Lessons Due?","request","Apply Lessons"],"LLM: Reply Drafts":["Build Reply Request","request","Parse Drafts"],"LLM: Fix Text":["Plan Fix","request","Apply Fix"],"LLM: Final Editor":["Prepare final review","request","Require editorial pass"],"LLM: Final Editor after fix":["Prepare final review after fix","request","Require editorial pass after fix"]};
const memory={}, env={},fn={},tested=new Set(),passed=new Set();
let reject=0,ok=0,expr=0,paths=0,requests=0;
function check(a,m){assert.ok(a,m);ok++}
const nm=i=>typeof i==='string'?i:names[i],cache=(i,x)=>{env[nm(i)]=x;return x};
const $=k=>{if(!Object.hasOwn(env,k))throw Error('missing '+k);let raw=env[k],a=(Array.isArray(raw)?raw:[raw]).map(json=>({json}));return {first:()=>a[0],all:()=>a,isExecuted:true}};
const now={hour:12,minute:0,setZone(){return this},toFormat:f=>f==='ccc'?'Mon':f==='yyyy-MM-dd HH:mm'?'2026-12-21 12:00':'2026-12-21'};
const msg=o=>({type:'message',role:'assistant',stop_reason:'end_turn',content:[{type:'thinking',thinking:''},{type:'text',text:typeof o==='string'?o:JSON.stringify(o)}]});
const val=(n,x)=>Function('$','$json','return ('+by[nm(n)].parameters.output.slice(3,-2)+')')($,x);
async function run(i,x={},save=true){
 const n=nm(i),a=(Array.isArray(x)?x:[x]).map(json=>({json}));
 try{const items=await fn[n]($,{first:()=>a[0],all:()=>a},()=>memory,now,a[0]?.json);assert(Array.isArray(items));let ret=items.length===1?items[0].json:items.map(z=>z.json);if(save)cache(n,ret);return ret}
 catch(e){e.message=n+' => '+e.message;throw e}
}
async function fail(i,x,re=/STRICT/){try{await run(i,x,false)}catch(e){assert.match(e.message,re);reject++;return}throw Error('Should have failed: '+nm(i))}
async function ll(i,o){
 const n=nm(i),[p,k,g]=manifest[n],body=env[p][k],out=msg(o);
 assert(body?.system&&body.messages?.[0].content&&body.model&&body.max_tokens>1,n+' bad request');
 const sent=JSON.parse(Function('$','$json','return ('+by[n].parameters.jsonBody.slice(3,-2)+')')($,env[p]));
 assert.deepEqual(sent,body,n+' request mismatch');requests++;
 if(!tested.has(n)){
 for(const m of [{...out,stop_reason:'max_tokens'},{...out,stop_reason:'refusal'},{error:{message:'provider error'}},{...out,content:[]},msg('not json'),msg('{"x":1,"x":2}'),msg('{}'),msg({...o,unrequested:true}),msg('prefix '+JSON.stringify(o)),msg('{"__proto__":{}}')])await fail(g,m);
 tested.add(n);
 }
 const ret=await run(g,out);passed.add(n);return ret
}
const bad=(i,o)=>fail(manifest[nm(i)][2],msg(o));
async function badDraft(d){const r=await run('Check Draft',msg(d),false);check(r.ok===false&&r.problems.length>0&&r.repairRequest.messages.length===3&&r.repairRequest.messages[1].role==='assistant','repair requested');check(val('Script needs repair?',r)===1,'repair route');await fail('Parse Script',msg(d))}
async function factClean(o){await ll(11,o);const c=env['Check Fact-check'];check(c.ok===true&&c.repairRequest===null&&val('Fact-check needs repair?',c)===0,'clean fact-check');return run('Recheck?',c)}
async function rejectFC(o){let r;try{r=await run('Check Fact-check',msg(o),false)}catch(e){assert.match(e.message,/STRICT/);reject++;return}check(r.ok===false&&r.problems.length>0&&r.repairRequest.messages.length===3&&val('Fact-check needs repair?',r)===1,'fact repair requested');await fail('Recheck?',msg(o))}
async function cleanDraft(d,what){await ll(9,d);const c=env['Check Draft'];check(c.ok===true&&c.repairRequest===null&&val('Script needs repair?',c)===0,'clean draft '+what);return run('Parse Script',c)}
function base(){
 check(new Set(names).size===N.length,'duplicate names');check(new Set(N.map(n=>n.id)).size===N.length,'duplicate IDs');
 const targets=new Set();let nodes=0;
 for(const n of N){
 if(n.parameters.jsCode){fn[n.name]=new Async('$','$input','$getWorkflowStaticData','$now','$json',n.parameters.jsCode);nodes++}
 function parse(z){if(typeof z==='string'){
 for(const match of z.matchAll(/\$\((['"])([^'"]+)\1\)/g))check(by[match[2]],'unknown reference '+match[2]+' in '+n.name);
 if(z.startsWith('=')&&z.includes('{{')){if(z.startsWith('={{')&&z.endsWith('}}')){new Function('return ('+z.slice(3,-2)+')');expr++}else for(const e of z.matchAll(/\{\{([\s\S]+?)\}\}/g)){new Function('return ('+e[1]+')');expr++}}
 }else if(z&&typeof z==='object')Object.values(z).forEach(parse)}
 parse(n.parameters);
 if(n.name.startsWith('LLM:')){check(!n.onError&&manifest[n.name],'unbound LLM');check(C[n.name].main[0][0].node===manifest[n.name][2],'bypassed gate')}
 }
 for(const [n,edges] of Object.entries(C)){check(by[n],n);if(by[n].type.endsWith('.switch'))check(edges.main.length<=by[n].parameters.numberOutputs,n);for(const e of edges.main.flat()){check(by[e.node]&&e.index===0,n);targets.add(e.node)}}
 const walk=(n,ban,seen=new Set())=>{if(seen.has(n)||ban===n)return seen;seen.add(n);for(const e of C[n]?.main.flat()||[])walk(e.node,ban,seen);return seen};
 const roots=names.filter(n=>!targets.has(n)&&!by[n].type.endsWith('stickyNote'));
 const reachable=new Set(roots.flatMap(r=>[...walk(r)]));check(roots.length===6,'unexpected roots '+roots);check(N.every(n=>n.type.endsWith('.stickyNote')||reachable.has(n.name)),'unreachable nodes');
 for(const j of [10,'Check Draft','Check Fact-check',83,125,127,129,12,'Require editorial pass','Confirm final video',20,43]){
  check(!walk(nm(2),nm(j)).has(nm(16)),'upload path bypasses '+nm(j));paths++;
 }
 for(const j of ['Require editorial pass after fix','Require clean revised frames']){check(!walk(nm(158),j).has(nm(16)),'rerender bypass');paths++}
 console.log({compiledCodeNodes:nodes,parsedExpressions:expr,uploadPathChecks:paths});
}
const draft={title:'Can a double tap place two orders?',screenTitle:'How checkout handles retries',summary:'See how a checkout can recognize a retry and return the original order.',question:'What do you do when the pay button freezes?',cta:'Subscribe for more checkout design puzzles.',tags:['payments','design','distributed systems','checkout','backend'],hashtags:['Idempotency','Checkout'],
 hooks:[{type:'hook',heading:'Two taps, two orders?',narration:'You tapped twice. Did you pay twice?'},{type:'hook',heading:'The missing receipt',narration:'Your receipt vanished. Should you retry?'},{type:'hook',heading:'A double charge?',narration:'Can one order survive two clicks?'}],
 scenes:[
 {type:'text',heading:'The receipt goes missing',text:'The order saved but the reply vanished.',narration:'Picture ordering lunch. The shop saves your order, but the reply disappears. You see a spinning button and tap again.'},
 {type:'flow',heading:'Give each order a label',nodes:['Phone','Checkout','Order table'],narration:'Your phone sends a unique label to checkout. The order table accepts that label only once. Engineers call it an idempotency key.'},
 {type:'steps',heading:'Retry with the same label',steps:['Reuse the label','Find the order','Return the receipt'],narration:'Now retry with the same label. The shop can find your order and return the original receipt without creating another lunch order.'},
 {type:'text',heading:'When the label changes',text:'New label, new request.',narration:'Generate a fresh label on every tap and the shop can mistake your retry for a second order.'},
 {type:'outro',heading:'One order, one label',narration:'Keep the label until checkout finishes. Two taps, one lunch.'}
 ]};
const fc={issues:[],unresolved:[],summary:draft.summary,hooks:draft.hooks,scenes:draft.scenes,hookScores:[0,1,2].map((x)=>({true:x?10:8,stop:x===2?8:10,clear:9,payoff:10,why:'Directly resolves the checkout question.'}))};
const brief={promise:'Explain checkout retries',angle:'Repeat a payment',covers:['Retry'],gaps:['Show how the same label is reused'],visuals:'No thumbnails supplied',hookToBeat:'Will your lunch arrive twice?',edge:'Demonstrate a lost receipt with one concrete order.',avoid:'Do not reuse their example.'};
const crit={score:9,problems:[],edits:[],cut:[],presenter:false,presenterWhy:'The screen already shows the request path.'};
const frameInput={reviewRequest:{messages:[{role:'user',content:[{type:'text',text:'Frame 2 · text'},{type:'image',source:{type:'base64',media_type:'image/jpeg',data:'fixture'}}]}]}};
const clean={checked:1,issues:[],cover:'2 · text'};
const final={scores:Object.fromEntries('opening middle payoff ending clarity originality visualMatch engagement'.split(' ').map(k=>[k,9])),turn:{scene:2,quote:'Your phone sends a unique label'},payoff:{scene:3,quote:'return the original receipt'},openingReason:'A missing receipt makes retrying consequential.',middleReason:'The repeated label identifies the same order.',endingReason:'Two taps resolve to one lunch order.',audit:[0,1,2,3,4,5].map(scene=>({scene,basis:scene===0?'nonclaim':scene===2?'stable':'example',quote:'',why:'Illustrative checkout scenario.'})),topicOK:true,metadataOK:true,blockers:[]};
async function video(){
 const cfg=await run(2,{Topic:'Idempotent checkout',Show:'Explained in 40 Seconds'});
 check(cfg.approval&&cfg.privacy==='private','privacy');cache(29,{});cache(31,{});cache(111,{});cache(34,{});await run(35);const p=await run(66);
 check(val(67,p)===0,'manual route');const sort=await ll(68,{type:'tech',title:'Idempotent checkout',wiki:''});
 await bad(68,{type:'maps',title:'Idempotent checkout',wiki:''});check(val(70,sort)===0,'type');
 const tech=await run(71);await run(75,tech);const pool=await run(6);
 check(pool.candidates.length===1,'single requested topic');await bad(7,{index:2,pillar:'system',title:'Idempotent checkout'});
 const sel=await ll(7,{index:0,pillar:'system',title:'Idempotent checkout'});check(val('Source required?',sel)===2,'no source');await run(8,sel);await run(112);
 const top={items:[1,2].map(id=>({id:'v'+id,contentDetails:{duration:'PT30S'},snippet:{title:'Payment test '+id,channelTitle:'Someone else'},statistics:{viewCount:12}}))};
 await run(115,top);await ll(116,brief);await bad(116,{...brief,gaps:[]});
 await run(78);await bad(79,{show:'versus',why:'one reason',angle:'a valid angle here'});
 const ctx=await ll(79,{show:'explained',why:'A single useful example.',angle:'Explain one missed receipt using lunch.'});
 check(ctx.cfg.targetSeconds===40&&ctx.cfg.ctaPlacement==='spoken','timing or CTA');
 check(!ctx.request.system.includes('[SCENES]')&&!ctx.request.system.includes('[WORDS]'),'prompt placeholders');
 await cleanDraft(draft,'main');
 {const d=structuredClone(draft);d.scenes[1].nodes[2]='The very long order table';d.scenes[2].steps[0]='Reuse the exact same order label again';
  const r=await run('Check Draft',msg(d));check(!r.ok&&r.problems.length===2&&r.problems.some(p=>p.startsWith('scene 2 (flow) nodes item 3'))&&r.problems.some(p=>p.startsWith('scene 3 (steps) steps item 1')),'named fields '+JSON.stringify(r.problems));
  check(r.repairRequest.messages[2].content.includes('scene 2 (flow) nodes item 3'),'problems sent to Claude');
  const fixed=await ll('LLM: Repair Script',draft);check(fixed.script.scenes[2].nodes[2]==='Order table','repaired draft accepted');
  await bad('LLM: Repair Script',d);
  await cleanDraft(draft,'restore')}
 for(const f of [d=>d.hooks.pop(),d=>d.hooks[0].narration='Did you know this?',d=>d.scenes.pop(),d=>d.scenes[1].edges=[[0,99]],d=>d.scenes[1].nodes=[],d=>d.scenes[1].narration=d.scenes[0].narration,d=>d.cta='Like and subscribe for more.',d=>d.scenes[0].narration='This is basically a bad filler.',d=>d.scenes[1].type='text',d=>d.question='Go on',d=>d.scenes.forEach((s,j)=>s.narration='Just two '+j+'.'),d=>d.scenes[1].narration='Extra words '.repeat(28).trim(),d=>d.scenes[2].narration='Subscribe for more videos.',d=>d.hooks[2].narration='This is a very long opening of nine plus words.']){const d=structuredClone(draft);f(d);await badDraft(d)}
 await run(81);await ll(82,crit);await bad(82,{...crit,score:6});await bad(82,{...crit,cut:[2]});
 {// the critic only suggests: unusable edits are skipped, never a reason to stop
  const sc=env['Parse Script'].script.scenes,tweak=i=>({scene:i,narration:sc[i].narration.replace(/\.$/,' today.')}),low={...crit,score:6,problems:['The middle drags.']};
  let r=await run(83,msg({...low,edits:[]}),false);
  check(r.critic.edits===0&&r.critic.skipped.some(x=>/no usable edit/.test(x))&&JSON.stringify(r.script.scenes)===JSON.stringify(sc),'low score without edits keeps the checked draft');
  r=await run(83,msg({...low,edits:[4,1,3,2].map(tweak)}),false);
  check(r.critic.edits===3&&r.critic.skipped.length===1&&/^scene 4: over the 3-edit limit/.test(r.critic.skipped[0])&&r.script.scenes[1].narration.endsWith(' today.')&&r.script.scenes[4].narration===sc[4].narration,'first three edits in scene order');
  r=await run(83,msg({...low,edits:[tweak(1),{scene:2,narration:'Too short'},{scene:3,narration:sc[3].narration+' Subscribe now.'}]}),false);
  check(r.critic.edits===1&&r.critic.skipped.length===2&&r.critic.skipped.some(x=>/^scene 2: narration has 2 words/.test(x))&&r.critic.skipped.some(x=>/^scene 3: .*CTA/.test(x))&&r.script.scenes[3].narration===sc[3].narration,'bad edits skipped, good edit kept');
  r=await run(83,msg({...crit,edits:[tweak(1)]}),false);
  check(r.critic.edits===0&&/edits not needed/.test(r.critic.skipped[0])&&r.script.scenes[1].narration===sc[1].narration,'edits ignored for a high score');
 }
 await run(123);const beat={edge:true,gap:'Lost response',hook:'stronger',copy:[],verdict:'beats',edits:[]};await ll(124,beat);
 {const r=await run(125,msg({...beat,verdict:'behind'}),false);check(r.beat.edits===0&&r.beat.skipped.some(x=>/no usable edit/.test(x)),'behind without usable edits keeps the script')}await bad(124,{...beat,copy:['Copied text']});
 const first=await factClean(fc);check(!first.round2&&val('Run Fact-check (2nd round)?',first)===1,'clean FC');
 const chosen=await run(129,first);const output=await run(12,chosen);
 check(output.hook.chosen===1,'truth over raw score');check(output.script.scenes.at(-1).narration===draft.cta+' '+draft.scenes.at(-1).narration&&!output.description.includes(draft.cta),'CTA handling');
 {const r=await run(12,{fc:{...fc,hookScores:fc.hookScores.map(s=>({...s,stop:6}))}},false);check(/best fully true hook/.test(r.hook.note),'weak but true hooks: best one used and noted')}
 await fail(12,{fc:{...fc,hookScores:fc.hookScores.map(s=>({...s,true:8}))}});
 {const r=await run(12,{fc:{...fc,hookScores:fc.hookScores.map(s=>({...s,stop:7}))}},false);check(r.hook.chosen===1&&/used the best at 7/.test(r.hook.note),'hook fallback at 7 is noted')}
 for(const patch of [{unresolved:['needs evidence']},{scenes:[]},{hooks:[]},{hookScores:[]},{hookScores:fc.hookScores.map(s=>({...s,true:'9'}))}])await rejectFC({...fc,...patch});
 {const d=structuredClone(fc);d.scenes[1].nodes=['A','B','C','D','E','F','G'];const r=await run('Check Fact-check',msg(d));
  check(!r.ok&&r.problems.length===1&&r.problems[0].startsWith('scene 2 (flow) nodes has 7 entries, allowed 3–5')&&r.repairRequest.messages[2].content.includes('Keep every factual correction'),'fact layout named '+JSON.stringify(r.problems));
  const rf=await ll('LLM: Repair Fact-check',fc);check(rf.round2===false&&rf.first.scenes[1].nodes.length===3,'repaired fact-check accepted');
  await bad('LLM: Repair Fact-check',d);await factClean(fc)}
 const altered={...fc,summary:fc.summary+' A retry can reuse its label.'};const again=await factClean(altered);check(again.round2&&again.recheck.messages.length===1,'mandatory recheck');
 await bad(128,fc);await bad(128,{...altered,issues:['still wrong']});
 const fixed=await ll(128,altered);await run(12,fixed);
 {const T='How a delivery app picks your rider';const tf={...fc,fix:{title:T},issues:['title fixed']};const g=await factClean(tf);
  check(g.round2&&JSON.parse(g.recheck.messages[0].content).title===T&&/leave out fix/.test(g.recheck.system),'title fix goes to the second round');
  const conf={...tf,issues:[]};delete conf.fix;const p=await run('Pick Fact-check',msg(conf));check(p.fc.fix.title===T,'confirmed fix kept');
  const a=await run(12,p);check(a.title===T&&a.factCheck.fixed.join()==='title','fixed title used');
  await fail('Pick Fact-check',msg({...conf,fix:{title:'A different title for this video'}}));
  await rejectFC({...fc,fix:{title:Array(20).fill('word').join(' ')}});await rejectFC({...fc,fix:{screenTitle:'Like and subscribe now'}});
  await factClean(altered);await run(12,await ll(128,altered))}
 const visReq=await run(53,output);
 check(visReq.visualRequest.system.includes('sys.architecture'),'visual menu');
 const vis={visuals:[{scene:2,why:'Send label to checkout',visual:{component:'sys.architecture',camera:'push',props:{nodes:[{id:'phone',kind:'client',label:'Phone'},{id:'shop',kind:'service',label:'Checkout'}],links:[['phone','shop']],events:[{type:'req',from:'phone',to:'shop',on:'phone sends'}]},beats:[{on:'phone sends',do:'req'}]}}]};
 const v=await ll(54,vis);
 for(const f of [x=>x.visual.component='invented',x=>x.visual.props.events[0].to='unknown',x=>x.scene=0,x=>x.visual.beats[0].on='not spoken',x=>x.visual.beats[0].do='invalid']){const m=structuredClone(vis);f(m.visuals[0]);const r=await run(56,msg(m),false);check(r.visualPlan.used.length===0&&r.visualPlan.dropped.length===1&&!r.script.scenes.some(s=>s.visual),'invalid animation dropped, video goes on')}
 await run(64,v);const b=await run(119);
 const art={look:b.choices[0],cards:[],pace:'normal',mood:'focus',theme:'',why:'The request path is easy to follow.',presenter:false};
 await ll(120,art);{const r=await run('Apply Art Direction',msg({...art,cards:[0,1,2,3,4,5]}),false);check(r.art.cards.length===0,'cards on scenes without an app card are dropped')}await bad(120,{...art,cards:[2,2]});await ll(120,art);await bad(120,{...art,look:'notListed'});
 await run('Prepare final review');await ll('LLM: Final Editor',final);
 for(const patch of [{blockers:['wrong']},{scores:{...final.scores,middle:7}},{turn:{scene:2,quote:'This never happened'}},{metadataOK:false},{topicOK:false},{audit:[]},{audit:final.audit.map(x=>({...x,basis:'source',quote:'not supplied'}))}])await bad('LLM: Final Editor',{...final,...patch});
 const render=cache(14,{videoUrl:'http://renderer:3000/v.mp4',id:'abc',durationSec:38,srt:'original'});
 await run(57,render);await fail(57,{...render,durationSec:500});await fail('Prepare frame review',{});await run('Prepare frame review',frameInput);
 await bad(60,{...clean,checked:2});const fr=await ll(60,clean);const plan=await run(155,fr);check(!plan.fix,'clean route');check((await run('Confirm final video',plan)).id==='abc','approved original');
 await ll(60,{...clean,issues:['Unmapped frame is blank']});await fail(155,{});
 await ll(60,{...clean,issues:['Frame 2 · text: heading is cut off']});const x=await run(155);check(x.fix&&x.idx[0]===1,'repair index');
 await bad(157,{scenes:[{scene:1,narration:'rewrite'}]});await bad(157,{scenes:[{scene:1,heading:'Missing 200 receipts'}]});
 const repair=await ll(157,{scenes:[{scene:1,heading:'Receipt goes missing'}]});
 check(repair.rerender&&repair.script.scenes[1].narration===draft.scenes[0].narration,'voice unchanged');
 await run('Prepare final review after fix');await ll('LLM: Final Editor after fix',final);
 const rr=cache(160,{...render,id:'new',videoUrl:'http://renderer:3000/new.mp4',srt:'revised'});await run('Check revised render',rr);await run('Prepare revised review',frameInput);
 await bad('LLM: Revised Frame Review',{...clean,issues:['Still clipped']});await ll('LLM: Revised Frame Review',clean);const approved=await run('Confirm final video');check(approved.id==='new','revised file');
 cache(13,{items:[]});cache(16,{uploadId:'test'});for(const [i,k] of [[15,'url'],[21,'jsonBody'],[28,'body'],[14,'jsonBody'],[160,'jsonBody']]){
 const r=Function('$','$json','return ('+N[i].parameters[k].slice(3,-2)+')')($,approved);if(i===15)check(r===rr.videoUrl,'download');if(i===21)check(JSON.parse(r).job===rr.id,'approval');if(i===28)check(r.includes('revised'),'revised SRT');if(i===160)check(JSON.parse(r).script.scenes[1].heading==='Receipt goes missing','rerender text');if(i===14)check(JSON.parse(r).script.scenes[1].heading==='The receipt goes missing','original text')
 }
}


async function secondary(){
 const cfg=await run(2,{});const auto=await run(66);check(auto.sortRequest===null&&val(67,auto)===1,'auto topic');await run(69,auto);
 const sel=await run(75,await run(71));await run(6);const a=await ll(7,{index:0,reason:'A useful failure with a visual example.'});await run(8,a);
 const nos=await run(115,{});check(nos.request===null&&val('Run Competitor Brief?',nos)===1,'skip unused comparison');const br=await run(117,nos);check(!br.brief,'no brief');const noBeat=await run(123);check(noBeat.request===null,'skip beat');await run(125,noBeat);
 cfg.sheetId='sheet';cfg.planRefill={days:1,whenLeft:1};cfg.techRotation=['DSA','AI'];
 cache(31,{values:[['Date'],['2026-12-01','Mon','DSA','Bubble sort','Sort it']]});
 const plan=await run(38);check(plan.ask.length===2,'check plan');
 const items=[{slot:1,topic:'Two pointer search',angle:'A pair is difficult to find.'},{slot:2,topic:'Semantic document search',angle:'Search fails when words differ.'}];const rows=await ll(39,{items});check(rows.values.length===2,'added plan');await bad(39,{items:[items[0],items[0]]});await bad(39,{items:[items[0],{...items[1],topic:'Bubble sort'}]});
 cfg.techRotation=['News'];const news=await run(38);check(!news.request&&news.ask.length===0,'all news plan skips model');check((await run(40,news)).values.length===2,'preserve news');
 const date=new Date(Date.now()-864e6).toISOString();
 cache(98,{valueRanges:Array.from({length:6},()=>({values:[]}))});cache(101,[{ch:{id:'fixture',handle:'test'}}]);
 const stats={items:[10,10,10,100,80].map((n,i)=>({id:'vid'+i,snippet:{title:'Title '+i,channelTitle:'Competitor',publishedAt:date,...(i===4?{thumbnails:{high:{url:'https://i.ytimg.com/vi/test/hqdefault.jpg'}}}:{})},statistics:{viewCount:n},contentDetails:{duration:'PT12S'}}))};
 const r=await run(103,[stats]);check(r.fresh.length===2&&r.shownIds[0]===1,'thumbnail gap');
 const h={i:0,topic:'One algorithm',pillar:'DSA',pattern:'Why [X] works',angle:'A familiar example makes it clear.',fit:true};
 await ll(104,{items:[h,{...h,i:1,topic:'Second algorithm'}]});await bad(104,{items:[h,h]});
 const style={i:1,style:'flow-diagram',style2:'',kind:'concept',elements:'Two boxes and an arrow'};
 const updated=await ll(105,{items:[style]});check(updated.length===4,'growth update');await bad(105,{items:[{...style,i:0}]});await bad(105,{items:[{...style,kind:'other'}]});
 const z=await run(103,[{items:[]}]);check(z.request===null&&z.styleRequest===null,'skip empty research');await run('Check Hook Patterns',z);await run(106,{items:[]});
 cache(111,{valueRanges:Array.from({length:4},()=>({values:[]}))});
 cache(35,{videos:[10,10,10,10,10,50].map((views,i)=>({id:'abcdefghij'+i,date:'2026-12-01',category:'system',show:'explained',title:'Episode '+i,pct:70+i,views,likes:i,comments:i,subs:i}))});
 await run(131);const L={lesson:'Test a specific failure first.',evidence:'Two examples had 10 views each.',appliesTo:'hooks',keptFrom:'',videoIds:['abcdefghij0','abcdefghij1']},F={video:'abcdefghij5',topic:'Retry a payment',angle:'Why do retries create duplicate orders?',pillar:'System design'};
 const learned=await ll(132,{lessons:[L],followUps:[F]});check(learned.length===2,'lessons and followup');
 await bad(132,{lessons:[{...L,videoIds:['abcdefghij0','missing']}],followUps:[F]});await bad(132,{lessons:[L],followUps:[]});
 cache(148,{comments:[{commentId:'id0',videoId:'a',text:'Nice one.'},{commentId:'id1',videoId:'a',text:'Unclear.'}]});await run(150,{items:[]});
 const reply={i:0,kind:'praise',action:'reply',reply:'Thank you!'},skip={i:1,kind:'other',action:'skip',reply:''};
 const d=await ll(151,{items:[reply,skip]});check(d.items.length===1,'skip commenter');
 await bad(151,{items:[reply,reply]});await bad(151,{items:[{...reply,reply:'Please subscribe now!'},skip]});await bad(151,{items:[{...reply,reply:'Visit my website.com'},skip]});
}
async function formats(){
 const tech=await run(71);
 const top={topic:{title:'Test topic',key:'abc'},article:'Provided source with example facts',request:{system:'',model:'claude-sonnet-5-5',max_tokens:16000,messages:[{role:'user',content:'Example'}]},factModel:'claude-sonnet-5-5',category:'system'};
 for(const j of tech.shows){
  const cfg=await run(2,{});cfg.request={show:j.id};const s=await run(75,tech);cache(8,{...top,request:{...top.request,system:s.scriptPrompt+s.retention}});
  await run(78);const a=await ll(79,{show:j.id,why:'Fits a simple demonstration.',angle:'Follow a single viewer choice.'});
  check(a.cfg.targetSeconds===j.seconds&&a.request.system.includes(j.name)&&a.request.system.includes('Total scene count including one hook and the outro: '+j.scenes)&&!/\[(?:WORDS|SECONDS|SCENES)/.test(a.request.system),'show '+j.id);
  await arc(a);
  if(j.id==='disaster')check(a.cfg.ctaPlacement==='description','sensitive show CTA');
 }
 for(const index of [72,73,74]){
  const cfg=await run(2,{});const type=await run(index);cfg.request={topic:type.topics[0].title,type:type.type};await run(66);cache(69,{title:type.topics[0].title,wiki:type.topics[0].wiki});await run(75,type);
  await run(6);const selected=await ll(7,{index:0,reason:'A surprising everyday example.'});check(selected.needsWiki,'article path');
  const source='This sample extract describes a selected topic in the test. It is used solely to check the path from the article into the writing request. The sample is long enough to pass the minimum.';
  const a=await run(8,{data:JSON.stringify({query:{pages:[{title:'Test',extract:source}]}})});check(a.article.includes(source),'source parsed');await fail(8,{data:'{"query":{"pages":[{"missing":true}]}}'},/article/i);
  await run(112);await run(115,{});await run(117,{});const b=await run(78);
  check(b.directorRequest===null&&val('Run Creative Director?',b)===1,'no show for '+type.type);
  const applied=await run(80,b);check(applied.cfg.ctaPlacement==='description'&&applied.request.system.includes('FINAL WRITING CONTRACT')&&!applied.request.system.includes('[SCENES]'),'CTA '+type.type);await arc(applied);
 }
 const scenes=[draft.hooks[0],...draft.scenes], base={title:draft.title,script:{scenes,category:'business'}};cache(56,base);
 await run(62);
 const story={palette:'day',hook:{small:'A second order',big:'Did you pay twice?',object:'note'},cast:[{id:'a',name:'Clerk',skin:3,hair:'black',style:'short',top:'green'}],rooms:[{id:'shop',name:'Shop',kind:'shop',who:['a']},{id:'home',name:'Home',kind:'home',who:[]}],next:{title:'One order',object:'note'},scenes:scenes.slice(1,-1).map((s,i)=>{const toks=s.narration.split(' ');return {scene:i+1,view:'room',room:'shop',beats:[{do:'show',on:toks[0],object:'note',at:'table'},{do:'act',on:toks[2],who:'a',act:'point'},{do:'mood',on:toks[4],who:'a',mood:'happy'}]}})};
 const ans=await ll(63,story);check(ans.story.style==='story','full story');
 for(const f of [x=>x.scenes.pop(),x=>x.scenes[0].room='unknown',x=>x.scenes[0].beats[0].on='unheard',x=>x.scenes[0]={scene:1,view:'screen'},x=>x.rooms[0].who=[]]){const s=structuredClone(story);f(s);await bad(63,s)}
 const a=await run(119);check(a.request===null&&a.skip,'skip art for story');await run(121,a);
 const all=env[nm(80)].cfg;all.visualMode='off';cache(12,base);check(!(await run(53,base)).length,'no visuals');await run(56,base);
 const cfg=env.Config;cfg.frameReview=false;cfg.approval=false;const rr=env[nm(14)];check(!(await run(57,rr)).length,'frames disabled');await run(58,rr);await run(61,rr);await run(155);await run('Confirm final video');check(val(20,rr)===1,'direct route');
}
// Structural fixtures exercise every arc. They are generated for testing, not publication.
async function arc(ctx){
 const show=ctx.cfg.show?.id||ctx.cfg.type;
 const types={
 'guess-output':'code text terminal steps',
 'what-happens':'text flow steps compare text flow',
 'system-walkthrough':'text flow steps compare text flow steps',
 explained:'text flow steps text',
 'interview-trap':'text compare steps code text',
 versus:'text compare compare stat bullets',
 disaster:'text stat flow stat steps text',
 numbers:'stat compare flow stat text',
 myth:'text steps compare text',
 maps:'text compare steps stat',
 business:'text stat compare steps text',
 origins:'text stat steps compare text'
 }[show].split(' ');
 const fields={code:{code:'print(2)',lang:'python',focus:1},terminal:{command:'python demo.py',output:'2'},steps:{steps:['Start','Check','Finish']},stat:{value:'2',label:'Test items'},compare:{left:{title:'Local',points:['A','B']},right:{title:'Remote',points:['C','D']}},text:{text:'One possible example.'},flow:{nodes:['Start','Check','Finish']},bullets:{bullets:['A','B']}};
 const n=Math.round((ctx.cfg.targetSeconds-1.05*(types.length+2))*ctx.cfg.length.pace)-18-(ctx.cfg.ctaPlacement==='spoken'?6:0);
 const body=types.map((type,i)=>({type,...fields[type],heading:'Check the example '+i,narration:'Scene '+i+' '+Array.from({length:Math.round(n/types.length)-2},(_,j)=>'item'+j).join(' ')+'.',...(show==='system-walkthrough'?{node:'Node '+i,sub:'Routes this request'}:{})}));
 const d={...draft,scenes:[...body,draft.scenes.at(-1)]};
 const res=await cleanDraft(d,show);check(res.script.scenes.length===types.length+2,'arc '+show);
 await badDraft({...d,scenes:d.scenes.slice(1)});
 if(show==='system-walkthrough'){const b=structuredClone(d);b.scenes[0].node=b.scenes[1].node;await badDraft(b)}
 if(show==='guess-output'){const b=structuredClone(d);b.scenes[0].focus=8;await badDraft(b)}
 if(show==='versus'){const b=structuredClone(d);b.scenes[2]=b.scenes[3];await badDraft(b)}
 if(show==='maps'){
  const base=cache(12,{script:res.script});await run(53,base);
  const geo={visuals:[{scene:1,why:'See the shape',visual:{component:'geo.trueSize',props:{country:'Brazil'},camera:'push'}},{scene:2,why:'Compare the size',visual:{component:'geo.compare',props:{base:'Brazil',others:['France']},camera:'push'}}]};
  await ll(54,geo);await bad(54,{visuals:[]});
 }
}
async function routes(){
 const cfg=await run(2,{});
 check(val('Use topic sheet?',cfg)===1&&val('Use topic sheet?',{sheetId:'fixture'})===0,'optional history reads');
 check(val(89,{...cfg,run:'research'})===3&&val(89,{...cfg,run:'research',sheetId:'fixture'})===1,'research ON/OFF');
 check(val(89,{...cfg,run:'comments'})===2,'comment path');
 delete env[nm(29)];delete env[nm(31)];delete env[nm(111)];
 await run(35);const t=await run(66);await run(69,t);await run(75,await run(71));const p=await run(6);
 check(p.candidates.length>0,'no-sheet fallback');check(!(await run('History sheet enabled?',{})).length,'optional history writes');
 const c=await run(2,{Topic:'Payment retry',Link:'https://example.com/checkout',Show:'Explained in 40 Seconds'});await run(66);await ll(68,{type:'tech',title:'Payment retry',wiki:''});await run(75,await run(71));await run(6);
 const s=await ll(7,{index:0,pillar:'system',title:'Payment retry'});check(val('Source required?',s)===1,'article route');
 const a=await run(8,{data:'<article><p>'+('A readable test article with a labeled example. '.repeat(5))+'</p></article>'});check(a.article.includes('readable test article'),'HTML article path');await fail(8,{data:'<p>Unavailable</p>'},/too short/);
 const f=env[nm(80)];f.cfg.visualMode='auto';f.cfg.type='business';const pp=JSON.parse(env['Prepare final review'].request.messages[0].content);
 pp.source='In a controlled example, a shop received two messages.';env['Prepare final review'].request.messages[0].content=JSON.stringify(pp);
 const supported=structuredClone(final);supported.audit[2]={scene:2,basis:'source',quote:'a shop received two messages',why:'Exact source excerpt.'};
 await ll('LLM: Final Editor',supported);supported.audit[2].quote='a shop received three messages';await bad('LLM: Final Editor',supported);
}


(async()=>{base();await video();await secondary();await formats();await routes();check(passed.size===24&&tested.size===24,'all LLMs');console.log({positiveAssertions:ok,expectedRejections:reject,mockedCalls:requests,LLMnodes:passed.size});console.log([...passed]);})().catch(e=>{console.error(e);process.exitCode=1});

