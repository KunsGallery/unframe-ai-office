// Foreground-only opt-in wake-phrase recognition. Native browser recognition may
// process audio on its speech service. Ambient transcripts never reach app AI,
// input fields, logs or storage. Only a final utterance beginning with the call
// phrase is dispatched; no open-ended follow-up capture.
export function wakeQuestion(value){
 const m=String(value||'').trim().match(/^(?:프링아|프링이야|프링이)(?=$|[\s,!.?~:，。])\s*[,!.?~:，。]*\s*(.*)$/s);
 return m?m[1].trim().slice(0,1000):null;
}
export function createDeskListen({button,onQuestion,onStatus,canListen,win=window,schedule=setTimeout,unschedule=clearTimeout,now=Date.now}){
 const Recognition=win.SpeechRecognition||win.webkitSpeechRecognition;
 let enabled=false,paused=false,rec=null,retry=null,watch=null,fastEnds=0,started=0;
 function view(state,message){
  button.setAttribute('aria-pressed',String(enabled));button.dataset.listen=state;
  button.textContent=enabled?'■ 항상 듣기 끄기':'🎙 항상 듣기 켜기';
  onStatus(state,message);
 }
 function clear(){if(retry!==null)unschedule(retry);if(watch!==null)unschedule(watch);retry=watch=null;}
 function close(){const r=rec;rec=null;clear();if(r)try{r.abort();}catch{}}
 function stop(message='항상 듣기 꺼짐'){enabled=false;paused=false;fastEnds=0;close();view('off',message);}
 function pause(){if(!enabled)return;paused=true;close();view('paused','답변 중 · 마이크 잠시 중지');}
 function resume(){if(!enabled)return;paused=false;if(!canListen()){stop();return;}if(!rec&&retry===null)restart(400);}
 function restart(ms){if(!enabled||paused||!canListen())return;retry=schedule(()=>{retry=null;if(enabled&&!paused&&canListen())start();else if(enabled&&!paused)stop();},ms);}
 function finish(r,error){
   if(rec!==r)return;rec=null;clear();
   try{r.abort();}catch{}
   if(!enabled||paused)return;if(!canListen()){stop();return;}
   if(error&&!['no-speech','aborted','network'].includes(error)){stop('항상 듣기 중단: '+error+' · 권한 또는 키보드 받아쓰기를 확인해 주세요.');return;}
   fastEnds=(now()-started<5000||error==='network')?fastEnds+1:0;
   if(fastEnds>=4){stop('음성 연결이 반복해 끊겼어요. 버튼을 다시 눌러 켜 주세요.');return;}
   view('connecting','연결 재시도 중 · 화면을 켜 두세요.');restart(Math.min(2400,500*(fastEnds+1)));
 }
 function start(){
   if(!enabled||paused||rec||!canListen())return;
   let r;try{r=new Recognition();}catch{stop('이 브라우저에서 항상 듣기를 시작하지 못했어요.');return;}
   rec=r;started=now();const seen=new Set();r.lang='ko-KR';r.continuous=true;r.interimResults=false;r.maxAlternatives=1;
   view('connecting','마이크 연결 중…');
   r.onstart=()=>{if(rec!==r)return;if(!canListen()){stop();return;}if(watch!==null)unschedule(watch);watch=null;view('listening','듣는 중 · “프링아, 오늘 일정 알려줘”라고 말해 보세요.');};
   r.onresult=e=>{
     if(rec!==r||!enabled||paused||!canListen())return;
     for(let i=e.resultIndex||0;i<(e.results?.length||0);i++){
       const result=e.results[i];if(!result.isFinal||seen.has(i))continue;seen.add(i);
       const question=wakeQuestion(result[0]?.transcript);
       if(question===null)continue;
       if(!question){view('listening','네! “프링아, 질문”을 한 문장으로 말해 주세요.');continue;}
       pause();onQuestion(question);return;
     }
   };
   r.onerror=e=>finish(r,String(e.error||'unknown'));r.onend=()=>finish(r);
   watch=schedule(()=>{if(rec===r)finish(r,'start-timeout');},8000);
   try{r.start();}catch{finish(r,'start-failed');}
 }
 function toggle(){
   if(enabled){stop();return false;}
   if(!Recognition||!canListen()){stop('항상 듣기는 브라우저 음성인식이 필요해요. 키보드 받아쓰기를 이용해 주세요.');return false;}
   enabled=true;paused=false;fastEnds=0;start();return enabled;
 }
 view('off','항상 듣기 꺼짐');
 return {toggle,stop,pause,resume,isEnabled:()=>enabled};
}
