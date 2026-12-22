import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const recorder=await readFile(new URL('../web/pet-recorder.js',import.meta.url),'utf8');
const recorderURL='data:text/javascript;base64,'+Buffer.from(recorder).toString('base64');
const source=(await readFile(new URL('../web/pet-voice.js',import.meta.url),'utf8')).replace('./pet-recorder.js',recorderURL);
const {createPetVoice,koreanVoices,tones}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
test('Korean voices and four speech styles',()=>{assert.equal(tones.length,4);assert.deepEqual(koreanVoices([{lang:'en-US',name:'A'},{lang:'ko-KR',name:'B',localService:true},{lang:'ko-KR',name:'C'}]).map(v=>v.name),['B','C']);});
function harness(){
 globalThis.Option=class{constructor(label,value){this.label=label;this.value=value;}};
 const els=new Map(), element=id=>{if(!els.has(id))els.set(id,{value:'',checked:false,textContent:'',setAttribute(){},replaceChildren(...o){this.options=o;this.value=o[0]?.value||'';},add(o){this.options.push(o);},focus(){}});return els.get(id);};
 const dialog={open:true,querySelector:id=>element(id.slice(1))}, doc={hidden:false,addEventListener(){},removeEventListener(){}};
 let rec,spoke,aborted=false,cancelled=false, sent=[];
 class Rec{constructor(){rec=this;}start(){this.onstart?.();}stop(){this.onend?.();}abort(){aborted=true;this.onend?.();}}
 const win={SpeechRecognition:Rec, SpeechSynthesisUtterance:class{constructor(s){this.text=s;}},speechSynthesis:{getVoices:()=>[{lang:'ko-KR',name:'한국어',voiceURI:'ko'}],speak(u){spoke=u;u.onstart?.();},cancel(){cancelled=true;},speaking:true,addEventListener(){},removeEventListener(){}},localStorage:{getItem:()=>null,setItem(){}}};
 const voice=createPetVoice({dialog,win,doc,onSend:s=>sent.push(s),isBusy:()=>false,lastReply:()=> '답변'});
 return {voice,element,dialog,sent,get rec(){return rec;},get spoke(){return spoke;},get aborted(){return aborted;},get cancelled(){return cancelled;}};
}
test('one final speech result sends once, then reply speaks in chosen tone',()=>{const h=harness();h.voice.start();assert.equal(h.rec.lang,'ko-KR');const result=[{transcript:'오늘 일정 알려줘'}];result.isFinal=true;h.rec.onresult({results:[result]});h.rec.onend();h.rec.onend();assert.deepEqual(h.sent,['오늘 일정 알려줘']);h.element('pcVoiceStyle').value='bright';h.voice.reply('오늘 일정이에요');assert.equal(h.spoke.text,'오늘 일정이에요');assert.equal(h.spoke.pitch,1.3);h.voice.dispose();assert.ok(h.cancelled);});
test('closing aborts recognition without sending; denied mic stays usable',()=>{const h=harness();h.voice.start();h.voice.dispose();assert.ok(h.aborted);assert.equal(h.sent.length,0);h.voice.reply('never');assert.equal(h.spoke,undefined);const k=harness();k.voice.start();k.rec.onerror({error:'not-allowed'});assert.match(k.element('pcVoiceStatus').textContent,/권한/);assert.equal(k.sent.length,0);k.voice.dispose();});

const {createRecorder}=await import(recorderURL);
test('recorded audio ends and transcribes once, closing shuts off tracks',async()=>{
 let mr,stopped=0,called=0,msg;
 class MR{static isTypeSupported(t){return t==='audio/mp4';}constructor(s,o){mr=this;this.mimeType=o.mimeType;this.state='inactive';}start(){this.state='recording';}stop(){this.state='inactive';this.ondataavailable({data:new Blob([new Uint8Array(300)],{type:'audio/mp4'})});this.onstop();}}
 const stream={getTracks:()=>[{stop(){stopped++;}}]};
 const win={navigator:{mediaDevices:{getUserMedia:async()=>stream}},MediaRecorder:MR};
 const r=createRecorder({win,onState(){},onStatus(){},isActive:()=>true,sendAudio:async b=>{called++;assert.equal(b.type,'audio/mp4');return {text:'안녕'}},onText:t=>msg=t});
 await r.start();r.finish();await Promise.resolve();await Promise.resolve();assert.equal(msg,'안녕');assert.equal(called,1);assert.ok(stopped);
 await r.start();r.abort();await Promise.resolve();assert.equal(called,1);assert.ok(stopped>=2);
});
test('close during permission prompt releases stream without transmitting',async()=>{
 let resolve,stopped=0;
 const stream={getTracks:()=>[{stop(){stopped++;}}]};
 const r=createRecorder({win:{navigator:{mediaDevices:{getUserMedia:()=>new Promise(r=>resolve=r)}},MediaRecorder:class{}},onState(){},onStatus(){},isActive:()=>true,sendAudio:()=>assert.fail('sent after close'),onText:()=>assert.fail('text after close')});
 const pending=r.start();r.abort();resolve(stream);await pending;assert.equal(stopped,1);
});
