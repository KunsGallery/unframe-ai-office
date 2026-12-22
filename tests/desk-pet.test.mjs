import {readFile} from 'node:fs/promises';
import test from 'node:test';
import assert from 'node:assert/strict';
const speechSource=await readFile(new URL('../web/desk-speech.js',import.meta.url),'utf8');
const speechURL='data:text/javascript;base64,'+Buffer.from(speechSource).toString('base64');
const source = (await readFile(new URL('../web/desk-pet.js',import.meta.url),'utf8')).replace('./desk-speech.js',speechURL);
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
