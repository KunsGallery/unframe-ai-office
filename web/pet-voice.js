// Optional browser speech plus separately opt-in recorder fallback.
import {createRecorder} from './pet-recorder.js';
export const tones = [
 {id:'natural',label:'기본 · 자연스럽게',rate:1,pitch:1},
 {id:'calm',label:'차분하게',rate:.88,pitch:.85},
 {id:'bright',label:'밝고 경쾌하게',rate:1.1,pitch:1.3},
 {id:'warm',label:'다정하게',rate:.96,pitch:1.13}
];
export const koreanVoices = (list=[]) => list.filter(v=>/^ko(?:[-_]|$)/i.test(v.lang||'')).sort((a,b)=>Number(!!b.localService)-Number(!!a.localService)||Number(!!b.default)-Number(!!a.default)||a.name.localeCompare(b.name));
export function createPetVoice({dialog,onSend,isBusy,lastReply,transcribe,win=window,doc=document}){
 const $=id=>dialog.querySelector('#'+id), synth=win.speechSynthesis, Recognition=win.SpeechRecognition||win.webkitSpeechRecognition;
 const mic=$('pcMic'), status=$('pcVoiceStatus'), select=$('pcVoiceChoice'), style=$('pcVoiceStyle'), auto=$('pcAutoVoice'), replay=$('pcReplay'), sample=$('pcVoiceSample'), input=$('petChatIn');
 const record=$('pcRecord'),dictation=$('pcDictation'),serverInfo=$('pcServerInfo');
 const key='unframe-pet-voice-v1';let saved={};try{saved=JSON.parse(win.localStorage.getItem(key)||'{}')||{};}catch{}
 let rec=null, timer=0, utterance=null, speechTimer=0, active=true;
 const tell=t=>{status.textContent=t;};
 function fill(){const all=koreanVoices(synth?.getVoices?.()||[]), current=select.value||saved.voice||'';
   select.replaceChildren(new Option('기기 기본 한국어',''));
   for(const v of all)select.add(new Option(v.name+(v.localService?'':' · 온라인'),v.voiceURI));
   if(all.some(v=>v.voiceURI===current))select.value=current;
 }
 style.replaceChildren(...tones.map(t=>new Option(t.label,t.id)));
 if(tones.some(t=>t.id===saved.style))style.value=saved.style;
 fill();synth?.addEventListener?.('voiceschanged',fill);
 select.onchange=style.onchange=()=>{saved={voice:select.value,style:style.value};try{win.localStorage.setItem(key,JSON.stringify(saved));}catch{}};
 function micState(on){mic.setAttribute('aria-pressed',String(on));mic.textContent=on?'■ 듣기 종료':'🎙 말하기';}
 function abort(){const r=rec;rec=null;clearTimeout(timer);micState(false);if(r)try{r.abort();}catch{}}
 function stop(){clearTimeout(speechTimer);utterance=null;if(synth?.speaking||synth?.pending)synth.cancel();replay.textContent='🔊 답변 듣기';}
 function speak(text){
   if(!active||!dialog.open||!text)return;
   if(!synth||!win.SpeechSynthesisUtterance){tell('이 브라우저는 음성 읽기를 지원하지 않아요.');return;}
   recorder.abort();abort();stop();const u=new win.SpeechSynthesisUtterance(String(text).slice(0,4000));
   const vs=koreanVoices(synth.getVoices()),v=vs.find(v=>v.voiceURI===select.value)||vs[0],t=tones.find(t=>t.id===style.value)||tones[0];
   u.lang='ko-KR';if(v)u.voice=v;u.rate=t.rate;u.pitch=t.pitch;utterance=u;
   replay.textContent='■ 음성 중지';tell('답변을 읽는 중이에요…');
   u.onstart=()=>{if(utterance===u)clearTimeout(speechTimer);};
   u.onend=()=>{if(utterance!==u)return;stop();tell('다시 말하려면 마이크를 눌러주세요.');};
   u.onerror=()=>{if(utterance!==u)return;stop();tell('재생이 되지 않으면 답변 듣기를 눌러주세요.');};
   speechTimer=setTimeout(()=>{if(utterance===u){stop();tell('자동 재생이 차단되었을 수 있어요. 답변 듣기를 눌러주세요.');}},5000);
   try{synth.speak(u);}catch{stop();tell('음성을 재생하지 못했어요.');}
 }
 function start(){
   if(!active||!dialog.open||isBusy())return;
   recorder.abort();
   if(rec){try{rec.stop();}catch{abort();}return;}
   stop();auto.checked=true;
   if(!Recognition){tell('Safari에서 열거나 키보드의 받아쓰기 마이크를 이용해 주세요.');input.focus();return;}
   let r;try{r=new Recognition();}catch{tell('마이크를 사용할 수 없어요. 키보드 받아쓰기를 이용해 주세요.');return;}
   rec=r;let final='',partial='';const draft=input.value;
   r.lang='ko-KR';r.interimResults=true;r.continuous=false;r.maxAlternatives=1;
   micState(true);tell('마이크 연결 중…');
   r.onstart=()=>{if(rec===r)tell('듣고 있어요. 말을 마치면 자동으로 보내요.');};
   r.onresult=e=>{if(rec!==r||!active||!dialog.open)return;final='';partial='';for(let i=0;i<e.results.length;i++){const s=e.results[i][0]?.transcript||'';if(e.results[i].isFinal)final+=s;else partial+=s;}input.value=(final+partial).slice(0,1000);if(final.trim()&&!partial.trim()){try{r.stop();}catch{}}};
   r.onerror=e=>{if(rec!==r)return;abort();if(!input.value)input.value=draft;tell(e.error==='not-allowed'?'마이크 권한과 Siri·받아쓰기 설정을 확인해 주세요. 서버 마이크 또는 키보드 받아쓰기 사용 가능.':'기기 음성인식 실패 ('+String(e.error||'unknown')+'). 서버 마이크 또는 키보드 받아쓰기를 이용해 주세요.');};
   r.onend=()=>{if(rec!==r)return;rec=null;clearTimeout(timer);micState(false);if(!active||!dialog.open)return;
     if(final.trim()&&!isBusy()){input.value='';tell('펫이 대답을 준비하고 있어요…');onSend(final.trim().slice(0,1000));}
     else{input.value=(final+partial).trim()||draft;tell('인식된 문장을 확인하고 보내거나 다시 말해 주세요.');}};
   try{r.start();timer=setTimeout(()=>{if(rec!==r)return;try{r.stop();}catch{abort();}setTimeout(()=>{if(rec===r){abort();tell('음성 연결 시간이 지났어요. 키보드 받아쓰기를 이용해 주세요.');}},2500);},18000);}catch{abort();tell('마이크에 연결할 수 없어요. Safari 또는 키보드 받아쓰기를 이용해 주세요.');}
 }
 let rs='idle',serverReady=false;
 const recorder=createRecorder({win,isActive:()=>active&&dialog.open&&!isBusy(),sendAudio:(blob,signal)=>transcribe(blob,signal),onText:t=>{if(t&&active&&dialog.open&&!isBusy()){input.value='';onSend(t);}},onState:s=>{rs=s;record.textContent=s==='recording'?'■ 녹음 끝내기':s==='processing'?'변환 중…':s==='connecting'?'연결 중…':'🎙 서버 마이크';record.disabled=!serverReady||s==='connecting'||s==='processing';mic.disabled=s!=='idle';},onStatus:tell});
 if(typeof transcribe==='function')Promise.resolve(transcribe()).then(r=>{if(!active)return;serverReady=!!r.available;record.disabled=!serverReady;record.textContent=serverReady?'🎙 서버 마이크':'서버 마이크 미연결';}).catch(()=>{if(active){record.disabled=true;record.textContent='서버 마이크 미연결';}});
 else {record.disabled=true;record.textContent='서버 마이크 미연결';}
 record.onclick=()=>{if(!serverReady||isBusy()||!dialog.open)return;if(rs==='recording'){recorder.finish();return;}abort();stop();auto.checked=true;recorder.start();};
 dictation.onclick=()=>{recorder.abort();abort();stop();auto.checked=true;input.focus();tell('키보드의 마이크 아이콘을 눌러 말한 다음 보내기를 눌러주세요.');};
 mic.onclick=start;replay.onclick=()=>{if(utterance){stop();tell('음성 재생을 멈췄어요.');}else if(lastReply())speak(lastReply());else tell('대화 후 답변을 들을 수 있어요.');};
 sample.onclick=()=>speak('안녕하세요. 오늘도 곁에서 도와드릴게요.');
 auto.onchange=()=>{if(!auto.checked)stop();tell(auto.checked?'음성 답변이 켜졌어요.':'음성 답변이 꺼졌어요.');};
 const hidden=()=>{if(doc.hidden){recorder.abort();abort();stop();tell('화면을 벗어나 음성을 중지했어요.');}};doc.addEventListener('visibilitychange',hidden);
 if(!synth||!win.SpeechSynthesisUtterance){style.disabled=select.disabled=auto.disabled=replay.disabled=sample.disabled=true;}
 return {start,prepareManual(){recorder.abort();abort();stop();},reply(text){if(active&&dialog.open&&auto.checked)speak(text);},dispose(){active=false;recorder.abort();abort();stop();doc.removeEventListener('visibilitychange',hidden);synth?.removeEventListener?.('voiceschanged',fill);}};
}
