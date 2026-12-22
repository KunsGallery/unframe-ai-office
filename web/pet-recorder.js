// User-initiated recording fallback for iPad Safari / standalone web app.
export function createRecorder({win=window,sendAudio,onText,onState,onStatus,isActive}){
 let session=null;
 const report=(s,t)=>{onState(s);onStatus(t);};
 const tracks=s=>s?.stream?.getTracks().forEach(t=>t.stop());
 function abort(){
   const s=session;session=null;if(!s)return;
   clearTimeout(s.timer);s.controller.abort();
   if(s.rec?.state==='recording')try{s.rec.stop();}catch{}
   tracks(s);onState('idle');
 }
 function finish(){
   const s=session;if(!s||s.rec?.state!=='recording')return;
   clearTimeout(s.timer);try{s.rec.stop();report('processing','녹음을 글로 바꾸는 중…');}catch{abort();onStatus('녹음을 종료하지 못했어요.');}
 }
 async function start(){
   if(session){if(session.rec?.state==='recording')finish();return;}
   if(!isActive())return;
   if(!win.navigator?.mediaDevices?.getUserMedia||!win.MediaRecorder){onStatus('이 브라우저는 녹음을 지원하지 않아요. Safari에서 열어주세요.');return;}
   const s={controller:new AbortController(),stream:null,rec:null,chunks:[],timer:0};session=s;report('connecting','마이크 권한을 확인하고 있어요…');
   try{
     s.stream=await win.navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true},video:false});
     if(session!==s||!isActive()){tracks(s);return;}
     const preferred=['audio/mp4','audio/webm;codecs=opus','audio/webm','audio/ogg;codecs=opus'].find(type=>win.MediaRecorder.isTypeSupported?.(type));
     s.rec=new win.MediaRecorder(s.stream,preferred?{mimeType:preferred,audioBitsPerSecond:64000}:{audioBitsPerSecond:64000});
     s.rec.ondataavailable=e=>{if(session===s&&e.data?.size)s.chunks.push(e.data);};
     s.rec.onerror=()=>{if(session===s){abort();onStatus('녹음 중 오류가 났어요. 다시 시도해 주세요.');}};
     s.rec.onstop=async()=>{
       tracks(s);clearTimeout(s.timer);
       if(session!==s||!isActive())return;
       report('processing','ElevenLabs에서 음성을 글로 바꾸는 중…');
       const blob=new Blob(s.chunks,{type:s.rec.mimeType||s.chunks[0]?.type||'audio/mp4'});
       s.chunks=[];
       try{if(blob.size<100)throw Error('녹음된 말이 없어요.');if(blob.size>2*1024*1024)throw Error('녹음이 너무 길어요.');
         const result=await sendAudio(blob,s.controller.signal);
         if(session!==s||!isActive())return;
         session=null;report('idle','펫이 대답을 준비하고 있어요…');onText(result.text);
       }catch(e){if(session===s){session=null;report('idle',e.message||'음성 인식에 실패했어요.');}}
     };
     s.rec.start();report('recording','듣고 있어요. 말을 마치면 녹음 끝내기를 눌러주세요.');
     s.timer=setTimeout(finish,20000);
   }catch(e){if(session===s){abort();onStatus(e.name==='NotAllowedError'?'마이크 권한을 허용해 주세요.':'마이크에 연결할 수 없어요.');}else tracks(s);}
 }
 return {start,abort,finish};
}
