// A short, explicitly initiated speech recognition turn. No audio synthesis or
// upload is performed by this code. Keyboard dictation remains an alternative.
export function createDeskSpeech({button,input,onText,onStatus,canListen,win=window}){
 const Recognition=win.SpeechRecognition||win.webkitSpeechRecognition;
 let rec=null,timeout=0,finalTimer=0,stopTimer=0;
 const set=on=>{button.setAttribute('aria-pressed',String(on));button.textContent=on?'■ 듣기 종료':'🎙 말하기';};
 function cancel(){const r=rec;rec=null;clearTimeout(timeout);clearTimeout(finalTimer);clearTimeout(stopTimer);set(false);if(r)try{r.abort();}catch{}}
 function start(){
   if(!canListen())return;
   if(rec){try{rec.stop();}catch{cancel();}return;}
   if(!Recognition){input.focus();onStatus('이 기기에서는 키보드 받아쓰기를 이용해 주세요.');return;}
   let r;try{r=new Recognition();}catch{onStatus('키보드 받아쓰기로 말해 주세요.');return;}
   rec=r;let final='',partial='';const before=input.value;
   r.lang='ko-KR';r.interimResults=true;r.continuous=false;r.maxAlternatives=1;
   set(true);onStatus('마이크 연결 중…');
   function finish(force=false){
     if(rec!==r)return;
     rec=null;clearTimeout(timeout);clearTimeout(finalTimer);clearTimeout(stopTimer);set(false);
     if(force)try{r.abort();}catch{}
     if(!canListen())return;
     const question=final.trim().slice(0,1000);
     if(question){input.value='';onText(question);}
     else{input.value=(partial.trim()||before).slice(0,1000);onStatus('말을 다시 하거나 인식된 글을 보내주세요.');}
   }
   r.onstart=()=>{if(rec===r)onStatus('듣고 있어요. 말을 마치면 전광판에 답해요.');};
   r.onresult=e=>{if(rec!==r||!canListen())return;final='';partial='';for(const result of Array.from(e.results||[])){const text=result[0]?.transcript||'';if(result.isFinal)final+=text;else partial+=text;}input.value=(final+partial).slice(0,1000);if(final.trim()&&!partial.trim()){clearTimeout(finalTimer);finalTimer=setTimeout(()=>finish(true),1200);try{r.stop();}catch{finish(true);}}};
   r.onerror=e=>{if(rec!==r)return;if(final.trim()&&e.error==='aborted'){finish(true);return;}cancel();if(!input.value)input.value=before;onStatus(e.error==='not-allowed'?'마이크 권한·Siri 설정을 확인하거나 키보드 받아쓰기를 이용해 주세요.':'음성인식 오류 ('+String(e.error||'unknown')+'). 키보드 받아쓰기를 이용해 주세요.');};
   r.onend=()=>finish();r.onspeechend=()=>{if(rec===r)try{r.stop();}catch{finish(true);}};
   try{r.start();if(rec===r)timeout=setTimeout(()=>{if(rec!==r)return;try{r.stop();}catch{finish(true);}if(rec===r)stopTimer=setTimeout(()=>{if(rec===r){cancel();onStatus('인식 시간이 지났어요. 키보드 받아쓰기를 이용해 주세요.');}},1800);},15000);}catch{cancel();onStatus('마이크 연결이 안 돼요. 키보드 받아쓰기를 이용해 주세요.');}
 }
 return {start,cancel,dictation(){cancel();if(canListen()){input.focus();onStatus('키보드의 마이크를 눌러 말한 후 보내기를 누르세요.');}}};
}
