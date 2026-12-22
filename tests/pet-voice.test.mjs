import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../web/pet-voice.js',import.meta.url),'utf8');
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

test('dictation is explicit, enables auto reply, and never starts the browser microphone',()=>{const h=harness();h.element('pcDictation').onclick();assert.equal(h.rec,undefined);assert.equal(h.element('pcAutoVoice').checked,true);assert.match(h.element('pcVoiceStatus').textContent,/키보드/);h.voice.dispose();});
