// Fullscreen companion UI, using the existing Office member session & sprite assets.
import {createDeskSpeech} from './desk-speech.js';
const fallback = { idle:'오늘도 함께해요.',work:'집중해서 일하는 중이에요.',wait:'확인이 필요한 일이 있어요.',done:'작업 완료! 수고했어요.',remind:'잠시 쉬어갈까요?' };
const labels = {idle:'휴식 / 대기',work:'작업 중',wait:'승인 기다리는 중',done:'작업 완료',remind:'환기 시간'};
export const deskMessage = (state, details) => state.mood === 'remind' ? state.say || fallback.remind : details && state.say ? state.say : fallback[state.mood] || fallback.idle;
export const formatFocus = (milliseconds) => { const seconds=Math.max(0,Math.ceil(milliseconds/1000));return String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0'); };
export function createDeskPet({ root, getState, getSheet, onCare, onWater, onChat, onAsk, onExit, isDemo }) {
  const $ = id => root.querySelector('#'+id), canvas=$('deskPetCanvas'), g=canvas.getContext('2d');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let frame=0,interval=0,open=false,wake=null,wanted=false,fullOwned=false,touchUntil=0,previousFocus=null, priorInert=[], lastPaint=0,oldMood='',glowUntil=0;
  let alertTimer=0, asking=false, boardMode='status', generation=0;
  const notify=msg=>{clearTimeout(alertTimer);$('deskAlert').textContent=msg;alertTimer=setTimeout(()=>$('deskAlert').textContent='',5000);};
  let remain=25*60000,deadline=0,running=false;
  const resize=()=>{ const scale=Math.min(window.devicePixelRatio||1,2);const w=Math.round(canvas.clientWidth*scale),h=Math.round(canvas.clientHeight*scale);if(w>0&&h>0&&(w!==canvas.width||h!==canvas.height)){canvas.width=w;canvas.height=h;} };
  const paint=(t)=>{
    if(!open)return;frame=requestAnimationFrame(paint);if(t-lastPaint<65)return;lastPaint=t;
    const st=getState();if(!st)return;
    if(st.mood!==oldMood){if(st.mood==='done')glowUntil=t+2500;oldMood=st.mood;}
    const sheet=getSheet(st.kind);resize();const W=canvas.width,H=canvas.height;if(!sheet||!W||!H)return;
    g.clearRect(0,0,W,H);g.imageSmoothingEnabled=false;
    const move=st.mood==='work'&&!reduce.matches, jumping=(st.mood==='wait'||st.mood==='remind')&&!reduce.matches;
    const S=Math.max(1,Math.floor(Math.min(W/64,H/58)));const base=H*.86, travel=Math.min(W*.19,Math.max(0,W*.5-20*S)), x=W*.5+(move?Math.sin(t/2100)*travel:0);
    const hop=reduce.matches?0:jumping?Math.abs(Math.sin(t/210))*2.4*S:touchUntil>t?Math.sin((touchUntil-t)/800*Math.PI)*2.8*S:0;
    g.fillStyle='rgba(0,0,0,.24)';g.beginPath();g.ellipse(x,base,7*S,1.6*S,0,0,Math.PI*2);g.fill();
    const f=reduce.matches?0:Math.floor(t/(move?150:300))%3;
    if(move){g.save();g.translate(x,base);if(Math.cos(t/2100)<0)g.scale(-1,1);g.drawImage(sheet,32*f,64,32,32,-16*S,-32*S+S-hop,32*S,32*S);g.restore();}
    else g.drawImage(sheet,(3+f)*16,0,16,32,x-8*S,base-32*S+S-hop,16*S,32*S);
    if(touchUntil>t||glowUntil>t){
      const unit=Math.max(1,Math.floor(S*.85)), hx=Math.max(unit,Math.min(W-8*unit,x+7*S)), hy=Math.max(unit,Math.min(H-7*unit,base-24*S-hop));
      const pixels=['0110110','1111111','1111111','0111110','0011100','0001000'];g.fillStyle='#ffb4c3';pixels.forEach((row,iy)=>[...row].forEach((v,ix)=>{if(v==='1')g.fillRect(hx+ix*unit,hy+iy*unit,unit,unit);}));
    }
  };
  const update=()=>{
    const s=getState();if(!s){$('deskState').textContent='로그인이 필요해요';return;}
    const now=new Date();root.dataset.mood=s.connection===false&&s.mood!=='remind'?'idle':s.mood||'idle';
    $('deskClock').textContent=new Intl.DateTimeFormat('ko-KR',{hour:'2-digit',minute:'2-digit',hour12:false}).format(now);
    $('deskDate').textContent=new Intl.DateTimeFormat('ko-KR',{month:'long',day:'numeric',weekday:'long'}).format(now);
    const status=s.connection===false?'연결 확인 중':labels[s.mood]||labels.idle;
    $('deskState').textContent=isDemo()?'DEMO · '+status:status;
    $('deskName').textContent=s.name||'펫';
    $('deskSay').textContent=s.connection===false&&s.mood!=='remind'?'작업 상태가 연결되면 알려드릴게요.':deskMessage(s,$('deskDetails').getAttribute('aria-pressed')==='true');
    if(boardMode==='status')$('deskBoardText').textContent=$('deskSay').textContent;
    $('deskDetail').textContent=$('deskDetails').getAttribute('aria-pressed')==='true'&&s.connection!==false?s.line||'':'업무 세부 정보 숨김';
    if(running){remain=Math.max(0,deadline-Date.now());if(remain===0){running=false;glowUntil=performance.now()+2500;notify('25분 집중 완료! 눈과 어깨를 잠시 쉬어주세요.');}}
    $('deskTimer').textContent=formatFocus(remain);$('deskTimerBtn').textContent=running?'일시정지':remain===0?'다시 시작':'집중 시작';
  };
  async function keepAwake(){if(!open||!wanted||document.hidden||wake)return;if(!navigator.wakeLock?.request){notify('이 브라우저는 화면 켜두기를 지원하지 않아요. 아이패드 자동 잠금 설정을 확인해 주세요.');wanted=false;$('deskWake').setAttribute('aria-pressed','false');return;}try{wake=await navigator.wakeLock.request('screen');if(!open||!wanted){await wake.release();wake=null;return;}wake.addEventListener('release',()=>{wake=null;});}catch{wanted=false;$('deskWake').setAttribute('aria-pressed','false');notify('화면 켜두기 권한을 사용할 수 없어요.');}}
  const release=()=>{if(wake){const w=wake;wake=null;w.release().catch(()=>{});}};
  $('deskWake').onclick=()=>{wanted=!wanted;$('deskWake').setAttribute('aria-pressed',String(wanted));if(wanted)keepAwake();else release();};
  const visible=()=>{if(!document.hidden)keepAwake();else speech.cancel();};
  $('deskFullscreen').onclick=async()=>{if(document.fullscreenElement){await document.exitFullscreen?.();fullOwned=false;return;}if(!document.documentElement.requestFullscreen){notify('Safari의 공유 메뉴에서 홈 화면에 추가하면 주소창 없이 사용할 수 있어요.');return;}try{await document.documentElement.requestFullscreen();fullOwned=true;}catch{notify('전체화면을 사용할 수 없어요. 홈 화면에 추가해 주세요.');}};
  $('deskExit').onclick=onExit;
  const boardText=$('deskBoardText'), boardLabel=$('deskBoardLabel'), actions=$('deskBoardActions'), talkStatus=$('deskTalkStatus'), input=$('deskTalkInput');
  const clearBoard=()=>{boardMode='status';boardLabel.textContent='PET MESSAGE';boardText.textContent=$('deskSay').textContent||'오늘도 함께해요.';actions.hidden=true;actions.textContent='';};
  const busy=b=>{asking=b;$('deskSend').disabled=b;$('deskVoice').disabled=b;input.disabled=b;};
  async function ask(message){
    const text=String(message||'').trim().slice(0,1000);
    if(!open||asking||!text||!getState())return;
    speech.cancel();input.value='';busy(true);const run=generation;boardMode='reply';
    boardLabel.textContent='PET IS THINKING';boardText.textContent='잠깐만요, 생각하고 있어요…';actions.hidden=true;actions.textContent='';talkStatus.textContent='펫이 대답을 준비하고 있어요.';
    try{
      const r=await onAsk(text);
      if(!open||run!==generation)return;
      boardLabel.textContent='PET REPLY';boardText.textContent=r?.reply||'다시 한 번 말해 줄래요?';
      if(r?.actionsCount){actions.textContent='제안 '+r.actionsCount+'개 · 대화 내역에서 확인 후 적용하세요.';actions.hidden=false;}
      talkStatus.textContent='답변은 전광판에 표시돼요.';touchUntil=performance.now()+800;
    }catch(e){if(open&&run===generation){boardLabel.textContent='PET MESSAGE';boardText.textContent=e?.message||'다시 이야기해 주세요.';talkStatus.textContent='다시 시도해 주세요.';}}
    finally{if(open&&run===generation)busy(false);}
  }
  const speech=createDeskSpeech({button:$('deskVoice'),input,onText:ask,onStatus:text=>talkStatus.textContent=text,canListen:()=>open&&!asking&&!!getState()});
  $('deskChat').onclick=()=>{speech.cancel();onChat();};
  $('deskVoice').onclick=()=>speech.start();
  $('deskDictation').onclick=()=>speech.dictation();
  $('deskTalkForm').onsubmit=e=>{e.preventDefault();ask(input.value);};
  $('deskBoardClear').onclick=()=>{if(!asking)clearBoard();};
  $('deskWater').onclick=()=>{onWater();notify('물 한 잔 기록했어요!');touchUntil=performance.now()+800;update();};
  $('deskDetails').onclick=()=>{const b=$('deskDetails');b.setAttribute('aria-pressed',String(b.getAttribute('aria-pressed')!=='true'));update();};
  $('deskTimerBtn').onclick=()=>{if(running){remain=Math.max(0,deadline-Date.now());running=false;}else{if(!remain)remain=25*60000;deadline=Date.now()+remain;running=true;}update();};
  $('deskTimerReset').onclick=()=>{running=false;remain=25*60000;update();};
  const tap=()=>{touchUntil=performance.now()+800;onCare();notify('좋아요. 오늘도 함께해요!');update();};
  canvas.addEventListener('click',tap);canvas.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();tap();}});
  const key=e=>{if(e.key==='Escape'&&!document.querySelector('dialog[open]')&&open){e.preventDefault();onExit();}};
  return {
    show(){if(open)return;open=true;generation++;busy(false);input.value='';clearBoard();talkStatus.textContent='말로 또는 글로 이야기해요. 답변은 전광판에 보여요.';previousFocus=document.activeElement;priorInert=[...document.querySelectorAll('header.topbar,.pane')].map(n=>[n,n.inert]);priorInert.forEach(([n])=>n.inert=true);root.hidden=false;document.body.classList.add('pet-desk-open');document.documentElement.classList.add('pet-desk-open');$('deskDetails').setAttribute('aria-pressed','false');document.addEventListener('visibilitychange',visible);document.addEventListener('keydown',key);resize();update();frame=requestAnimationFrame(paint);interval=setInterval(update,500);$('deskExit').focus({preventScroll:true});},
    hide(){if(!open)return;open=false;generation++;speech.cancel();busy(false);input.value='';boardText.textContent='';actions.textContent='';clearTimeout(alertTimer);$('deskAlert').textContent='';cancelAnimationFrame(frame);clearInterval(interval);root.hidden=true;document.body.classList.remove('pet-desk-open');document.documentElement.classList.remove('pet-desk-open');priorInert.forEach(([n,b])=>n.inert=b);priorInert=[];document.removeEventListener('visibilitychange',visible);document.removeEventListener('keydown',key);wanted=false;$('deskWake').setAttribute('aria-pressed','false');release();if(fullOwned&&document.fullscreenElement){document.exitFullscreen?.().catch(()=>{});}fullOwned=false;if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true});},
    isOpen:()=>open
  };
}
