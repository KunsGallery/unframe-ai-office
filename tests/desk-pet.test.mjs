import {readFile} from 'node:fs/promises';
import test from 'node:test';
import assert from 'node:assert/strict';
const speechSource=await readFile(new URL('../web/desk-speech.js',import.meta.url),'utf8');
const speechURL='data:text/javascript;base64,'+Buffer.from(speechSource).toString('base64');
const lifeSource=await readFile(new URL('../web/desk-life.js',import.meta.url),'utf8');
const lifeURL='data:text/javascript;base64,'+Buffer.from(lifeSource).toString('base64');
const source = (await readFile(new URL('../web/desk-pet.js',import.meta.url),'utf8')).replace('./desk-speech.js',speechURL).replace('./desk-life.js',lifeURL);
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
