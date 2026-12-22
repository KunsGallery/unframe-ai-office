import {readFile} from 'node:fs/promises';
import test from 'node:test';
import assert from 'node:assert/strict';
const speechSource=await readFile(new URL('../web/desk-speech.js',import.meta.url),'utf8');
const speechURL='data:text/javascript;base64,'+Buffer.from(speechSource).toString('base64');
const lifeSource=await readFile(new URL('../web/desk-life.js',import.meta.url),'utf8');
const lifeURL='data:text/javascript;base64,'+Buffer.from(lifeSource).toString('base64');
const motionURL='data:text/javascript;base64,'+Buffer.from(await readFile(new URL('../web/desk-motion.js',import.meta.url),'utf8')).toString('base64');
const listenURL='data:text/javascript;base64,'+Buffer.from(await readFile(new URL('../web/desk-listen.js',import.meta.url),'utf8')).toString('base64');
const source = (await readFile(new URL('../web/desk-pet.js',import.meta.url),'utf8')).replace('./desk-speech.js',speechURL).replace('./desk-life.js',lifeURL).replace('./desk-motion.js',motionURL).replace('./desk-listen.js',listenURL);
const {deskMessage,formatFocus} = await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
test('private file/command detail hidden by default',()=>{
 const state={mood:'work',say:'내부 파일 읽는 중'};
 assert.equal(deskMessage(state,false),'집중해서 일하는 중이에요.');
 assert.equal(deskMessage(state,true),state.say);
});
test('care reminder remains visible even with details hidden',()=>assert.equal(deskMessage({mood:'remind',say:'물 한 잔 마셔요!'},false),'물 한 잔 마셔요!'));
test('focus timer formats and clamps',()=>{
 assert.equal(formatFocus(25*60000),'25:00');
 assert.equal(formatFocus(58001),'00:59');
 assert.equal(formatFocus(-10),'00:00');
});

const {createDeskSpeech}=await import(speechURL);
test('desk speech sends a text question once, no voice output',()=>{
 let r,questions=[],status='',input={value:'',focus(){}},button={setAttribute(){},textContent:''};
 class Rec{constructor(){r=this;}start(){this.onstart?.();}stop(){this.onend?.();}abort(){this.onend?.();}}
 const s=createDeskSpeech({button,input,onText:q=>questions.push(q),onStatus:t=>status=t,canListen:()=>true,win:{SpeechRecognition:Rec}});
 s.start();const result=[{transcript:'오늘 일정 알려줘'}]; result.isFinal=true;r.onresult({results:[result]});r.onend();assert.deepEqual(questions,['오늘 일정 알려줘']);s.cancel();
});
test('closing the desk aborts microphone without sending',()=>{
 let r,questions=[],input={value:'',focus(){}},button={setAttribute(){},textContent:''};
 class Rec{constructor(){r=this;}start(){}stop(){}abort(){this.onend?.();}}
 const s=createDeskSpeech({button,input,onText:q=>questions.push(q),onStatus(){},canListen:()=>true,win:{SpeechRecognition:Rec}});
 s.start();s.cancel();r.onend();assert.deepEqual(questions,[]);
});

const {dayOf,clockOf,routine,normalize,visit,reward,createLife,DECOR,unlocked}=await import(lifeURL);
test('KST date, routine and manual state are deterministic',()=>{
 const now=new Date('2026-12-22T23:30:00+09:00');assert.equal(dayOf(now),'2026-12-22');assert.equal(clockOf(now),'23:30');assert.equal(routine({now}),'sleep');assert.equal(routine({now,mood:'wait'}),'wait');assert.equal(routine({now,focused:true}),'focus');assert.equal(routine({now,manual:'play'}),'play');
});
test('visits and affection count once per day; next-day streak increments',()=>{
 const s=normalize({});assert.equal(visit(s,'2026-12-22'),true);assert.equal(visit(s,'2026-12-22'),false);assert.equal(visit(s,'2026-12-23'),true);assert.equal(s.streak,2);assert.equal(reward(s,'pet','2026-12-23'),true);assert.equal(reward(s,'pet','2026-12-23'),false);assert.equal(reward(s,'play','2026-12-23'),true);assert.equal(s.affection,2);
});
test('local progress is owner scoped, decor unlock respects level and focus',()=>{
 const m=new Map(),storage={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};let owner='a';const life=createLife({storage,owner:()=>owner});life.load();
 assert.equal(life.setDecor('room','blue',1),false);life.focusDone();assert.equal(life.setDecor('room','blue',1),true);life.reward('pet',new Date());owner='b';life.load();assert.equal(life.current().affection,0);assert.equal(life.current().decor.room,'warm');owner='a';life.load();assert.equal(life.current().decor.room,'blue');assert.equal(life.current().focusCompleted,1);
});

const {createMotion,feeling}=await import(motionURL);
test('pet walks to bed before settling; motion starts slowly and does not teleport',()=>{
 const m=createMotion({random:()=>.5});m.reset(0);let p=m.update(100,{activity:'nap',kind:'golden'});
 assert.ok(p.x>.19&&p.x<.50);assert.equal(p.sleeping,false);
 for(let t=200;t<=3500;t+=100)p=m.update(t,{activity:'nap',kind:'golden'});
 assert.equal(p.x,.19);assert.equal(p.sleeping,true);assert.ok(p.scaleY<.8);
 p=m.update(3600,{activity:'wake',kind:'golden'});assert.equal(p.sleeping,false);assert.ok(p.x<.24);
});
test('resting pet looks toward pointer, petting uses eyes-closed sprite, reduced motion is static',()=>{
 const m=createMotion({random:()=>.5});m.reset(0);m.observe(.15,100);
 let p=m.update(200,{activity:'rest',kind:'golden'});assert.equal(p.dir,-1);assert.equal(p.side,true);
 m.stroke(250);p=m.update(300,{activity:'pet',kind:'golden'});assert.equal(p.petting,true);assert.equal(p.frame,4);
 p=m.update(400,{activity:'nap',kind:'cat',reduced:true});assert.equal(p.x,.19);assert.equal(p.hop,0);assert.equal(p.sleeping,true);
 assert.notEqual(p.personality,'친화적인 낙천가');assert.equal(feeling({activity:'focus'}),'차분해요');
});
const {wakeQuestion,createDeskListen}=await import(listenURL);
test('wake phrase is required at the beginning and omitted from submitted question',()=>{
 assert.equal(wakeQuestion('오늘 일정 알려줘'),null);
 assert.equal(wakeQuestion('옆에서 프링아 라고 했어요'),null);
 assert.equal(wakeQuestion('프링이웃'),null);
 assert.equal(wakeQuestion('프링아'), '');
 assert.equal(wakeQuestion('프링아, 오늘 일정 알려줘'),'오늘 일정 알려줘');
 assert.equal(wakeQuestion('프링이야 지금 몇 시야?'),'지금 몇 시야?');
});
function listenHarness(){
 let t=0,serial=0,queue=new Map(),r=null,allowed=true,questions=[],status=[],starts=0,aborts=0;
 const button={dataset:{},setAttribute(k,v){this[k]=v;}};
 const schedule=(fn,ms)=>{const id=++serial;queue.set(id,{at:t+ms,fn});return id;};
 const unschedule=id=>queue.delete(id);
 function tick(ms){const end=t+ms;while(true){const item=[...queue].sort((a,b)=>a[1].at-b[1].at)[0];if(!item||item[1].at>end)break;queue.delete(item[0]);t=item[1].at;item[1].fn();}t=end;}
 class Rec{constructor(){r=this;this.results=[];}start(){starts++;this.onstart?.();}abort(){aborts++;this.onend?.();}emit(transcript,isFinal=true){const result=[{transcript}];result.isFinal=isFinal;this.results.push(result);this.onresult?.({resultIndex:this.results.length-1,results:this.results});}}
 const listen=createDeskListen({button,onQuestion:q=>questions.push(q),onStatus:(s,m)=>status.push([s,m]),canListen:()=>allowed,win:{SpeechRecognition:Rec},schedule,unschedule,now:()=>t});
 return {listen,button,tick,questions,status,rec:()=>r,starts:()=>starts,aborts:()=>aborts,allow:v=>allowed=v};
}
test('continuous listening requires opt in, ignores ambient/interims, pauses for exactly one question then resumes',()=>{
 const h=listenHarness();assert.equal(h.starts(),0);h.listen.toggle();assert.equal(h.button.dataset.listen,'listening');
 h.rec().emit('지금 업무는 뭐예요');h.rec().emit('프링아, 중간 발화',false);h.rec().emit('프링아');assert.deepEqual(h.questions,[]);
 const old=h.rec();old.emit('프링아, 오늘 일정 알려줘');assert.deepEqual(h.questions,['오늘 일정 알려줘']);assert.equal(h.button.dataset.listen,'paused');
 old.emit('프링아, 중복');assert.equal(h.questions.length,1);
 h.listen.resume();h.tick(500);assert.equal(h.starts(),2);h.listen.stop();h.rec().emit('프링아, 안 들려');h.tick(10000);assert.equal(h.starts(),2);assert.equal(h.questions.length,1);assert.equal(h.button['aria-pressed'],'false');
});
test('restart after normal end, stop after repeated quick interruption or permission refusal',()=>{
 const h=listenHarness();h.listen.toggle();h.tick(6000);h.rec().onend();h.tick(1000);assert.equal(h.starts(),2);
 for(let i=0;i<4;i++){h.rec().onend();h.tick(3000);}
 assert.equal(h.listen.isEnabled(),false);const before=h.starts();h.tick(10000);assert.equal(h.starts(),before);
 h.listen.toggle();h.rec().onerror({error:'not-allowed'});assert.equal(h.listen.isEnabled(),false);
});
test('loss of foreground blocks pending restart and final result',()=>{
 const h=listenHarness();h.listen.toggle();h.allow(false);h.rec().emit('프링아, 주변 음성');assert.equal(h.questions.length,0);h.rec().onend();assert.equal(h.listen.isEnabled(),false);const before=h.starts();h.tick(10000);assert.equal(h.starts(),before);
});

test('wind-down reaches bed and settles after stretching; quiet days use observe',()=>{
 const m=createMotion({random:()=>.5});m.reset(0);let p;for(let t=100;t<=6000;t+=100)p=m.update(t,{activity:'winddown',kind:'collie'});assert.equal(p.sleeping,true);assert.equal(p.x,.19);
 const daytime=new Date('2026-12-22T10:00:00+09:00');assert.ok(['observe','rest','walk','drink'].includes(routine({now:daytime,away:700000,kind:'collie'})));
});

test('foreground exit last-seen stamp does not overwrite timer from another tab',()=>{
 const map=new Map(),storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};const life=createLife({storage,owner:()=> 'a'});life.load();life.save();const k=[...map.keys()][0],raw=JSON.parse(map.get(k));raw.focus={minutes:15,remain:2,deadline:Date.now()+10,running:true};map.set(k,JSON.stringify(raw));life.seen();assert.equal(JSON.parse(map.get(k)).focus.minutes,15);assert.equal(JSON.parse(map.get(k)).focus.running,true);
});
