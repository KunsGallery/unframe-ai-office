// Fullscreen companion UI. The pet routine, decor and timer are local; only
// user-submitted AI questions use the existing authenticated Office chat.
import {createDeskSpeech} from './desk-speech.js';
import {createDeskListen} from './desk-listen.js';
import {createMotion,feeling,PERSONALITIES} from './desk-motion.js';
import {ACTIVITY,DECOR,createLife,unlocked,routine,dayOf,clockOf} from './desk-life.js';
const fallback={idle:'오늘도 함께해요.',work:'집중해서 일하는 중이에요.',wait:'확인이 필요한 일이 있어요.',done:'작업 완료! 수고했어요.',remind:'잠시 쉬어갈까요?'};
const labels={idle:'휴식 / 대기',work:'작업 중',wait:'승인 기다리는 중',done:'작업 완료',remind:'환기 시간'};
export const deskMessage=(state,details)=>state.mood==='remind'?state.say||fallback.remind:details&&state.say?state.say:fallback[state.mood]||fallback.idle;
export const formatFocus=milliseconds=>{const seconds=Math.max(0,Math.ceil(milliseconds/1000));return String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');};
export function createDeskPet({root,getState,getSheet,getOwner,getGrowth,getBrief,onCare,onCareComplete,onFeed,onCompleteTask,onChat,onAsk,onExit,isDemo}){
 const $=id=>root.querySelector('#'+id),canvas=$('deskPetCanvas'),g=canvas.getContext('2d'),reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const life=createLife({storage:localStorage,owner:getOwner,demo:isDemo()}),motion=createMotion();
 let frame=0,interval=0,open=false,wake=null,wanted=false,fullOwned=false,touchUntil=0,previousFocus=null,priorInert=[],lastPaint=0,oldMood='',glowUntil=0;
 let alertTimer=0,asking=false,boardMode='status',generation=0,lastReply=null,manual=null,manualUntil=0,lastLife='rest',lastLifeCheck=0,feeding=false,hiddenAt=0;
 let growth={level:1,into:0,need:100,left:0},brief={agenda:[],tasks:[]},briefAt=0,rowsKey='',notified=new Set();
 const boardText=$('deskBoardText'),boardLabel=$('deskBoardLabel'),rows=$('deskBoardRows'),actions=$('deskBoardActions'),talkStatus=$('deskTalkStatus'),input=$('deskTalkInput'),settings=$('deskHouseSettings');
 const notify=msg=>{clearTimeout(alertTimer);$('deskAlert').textContent=msg;alertTimer=setTimeout(()=>$('deskAlert').textContent='',6500);};
 const resize=()=>{const scale=Math.min(window.devicePixelRatio||1,2),w=Math.round(canvas.clientWidth*scale),h=Math.round(canvas.clientHeight*scale);if(w>0&&h>0&&(w!==canvas.width||h!==canvas.height)){canvas.width=w;canvas.height=h;}};
 const setManual=(kind,seconds=24)=>{manual=kind;manualUntil=Date.now()+seconds*1000;lastLifeCheck=0;};
 const getActivity=()=>{let s=getState()||{},f=life.current().focus;return routine({mood:s.mood,kind:s.kind,away:life.current().lastTouch?Date.now()-life.current().lastTouch:0,focused:f.running&&f.minutes!==5,manual:Date.now()<manualUntil?manual:null});};
 function pixelHeart(x,y,unit){
   const pixels=['0110110','1111111','1111111','0111110','0011100','0001000'];g.fillStyle='#ffb4c3';pixels.forEach((row,iy)=>[...row].forEach((v,ix)=>{if(v==='1')g.fillRect(x+ix*unit,y+iy*unit,unit,unit);}));
 }
 const paint=t=>{
   if(!open)return;frame=requestAnimationFrame(paint);if(t-lastPaint<32)return;lastPaint=t;
   const st=getState();if(!st)return;
   if(st.mood!==oldMood){if(st.mood==='done')glowUntil=t+2500;oldMood=st.mood;}
   if(t-lastLifeCheck>250){lastLife=getActivity();lastLifeCheck=t;}
   const sheet=getSheet(st.kind);resize();const W=canvas.width,H=canvas.height;if(!sheet||!W||!H)return;
   g.clearRect(0,0,W,H);g.imageSmoothingEnabled=false;
   const local=life.current(),pose=motion.update(t,{activity:lastLife,kind:st.kind,reduced:reduce.matches,affection:local.affection,away:local.lastTouch?Date.now()-local.lastTouch:0});
   const S=Math.max(1,Math.floor(Math.min(W/68,H/60))),base=Math.round(H*pose.y),x=Math.round(Math.max(18*S,Math.min(W-18*S,pose.x*W))),hop=Math.round(pose.hop*S);
   g.fillStyle='rgba(0,0,0,.20)';g.beginPath();g.ellipse(x,base,Math.max(4*S,7*S-absForHop(hop)),1.6*S,0,0,Math.PI*2);g.fill();
   g.save();g.translate(x,base-hop);g.scale(pose.side?pose.scaleX*pose.dir:pose.scaleX,pose.scaleY);
   if(pose.wag){const fx=32*pose.frame;g.drawImage(sheet,fx+10,64,22,32,-6*S,-31*S,22*S,32*S);g.drawImage(sheet,fx,64,10,32,-16*S,(-31+Math.round(Math.sin(t/75)))*S,10*S,32*S);}
   else if(pose.side)g.drawImage(sheet,32*pose.frame,64,32,32,-16*S,-31*S,32*S,32*S);
   else g.drawImage(sheet,pose.frame*16,0,16,32,-8*S,-31*S,16*S,32*S);
   g.restore();
   if(pose.sleeping){g.fillStyle='#e1ebfa';g.font=Math.max(12,3*S)+'px monospace';g.fillText('Z z',Math.min(W-12*S,x+6*S),Math.max(5*S,base-17*S-(reduce.matches?0:Math.round(Math.sin(t/500)*S))));}
   if(pose.eating&&!reduce.matches){g.fillStyle=lastLife==='drink'?'#98d8f3':'#e9b97e';for(let i=0;i<2;i++)g.fillRect(x+pose.dir*(9+i*2)*S,base-(2+Math.floor((t/160+i)%3))*S,S,S);}
   if(touchUntil>t||glowUntil>t||pose.petting){const unit=Math.max(1,Math.floor(S*.85)),hx=Math.max(unit,Math.min(W-8*unit,x+7*S)),hy=Math.max(unit,Math.min(H-7*unit,base-24*S-hop));pixelHeart(hx,hy,unit);}
 };
 const absForHop=hop=>Math.abs(hop)*.6;
 function setBoardMode(mode){boardMode=mode;rowsKey='';for(const b of root.querySelectorAll('[data-desk-view]'))b.setAttribute('aria-pressed',String(b.dataset.deskView===mode));}
 function boardMessage(label,text,n=0){if(boardLabel.textContent!==label)boardLabel.textContent=label;boardText.hidden=false;if(boardText.textContent!==text)boardText.textContent=text;rows.hidden=true;actions.hidden=!n;actions.textContent=n?'제안 '+n+'개 · 대화 내역에서 확인 후 적용하세요.':'';}
 function clearBoard(){lastReply=null;setBoardMode('status');boardMessage('PET MESSAGE',$('deskSay').textContent||'오늘도 함께해요.');}
 function showRows(mode){
   const list=(mode==='agenda'?brief.agenda:brief.tasks)||[],key=JSON.stringify([mode,list]);if(rowsKey===key)return;rowsKey=key;
   boardLabel.textContent=mode==='agenda'?'TODAY AGENDA':'MY TASKS';boardText.hidden=list.length>0;boardText.textContent=mode==='agenda'?'오늘 일정이 없어요.':'남은 할 일이 없어요.';rows.hidden=!list.length;actions.hidden=true;
   rows.replaceChildren();
   for(const item of list.slice(0,20)){
     const line=document.createElement('div');line.className='desk-board-row';const time=document.createElement('small');time.textContent=item.when||'';const title=document.createElement('span');title.textContent=item.title||'';line.append(time,title);
     if(mode==='tasks'){const b=document.createElement('button');b.type='button';b.textContent='완료';b.onclick=async()=>{if(!open||b.disabled)return;b.disabled=true;try{await onCompleteTask(item.id);notify('할 일을 완료했어요!');setManual('celebrate',8);glowUntil=performance.now()+2500;briefAt=0;update();}catch(e){b.disabled=false;notify(e?.message||'완료하지 못했어요.');}};line.append(b);}
     rows.append(line);
   }
 }
 function refreshBoard(){
   if(boardMode==='status'){boardMessage('PET MESSAGE',$('deskSay').textContent);}
   else if(boardMode==='agenda'||boardMode==='tasks')showRows(boardMode);
 }
 function update(){
   const st=getState();if(!st){$('deskState').textContent='로그인이 필요해요';return;}
   const now=new Date(),s=life.load();life.visit(now);const f=s.focus;
   const time=clockOf(now),hour=Number(time.slice(0,2)),phase=hour>=22||hour<6?'night':hour>=18?'evening':'day';
   root.dataset.mood=st.connection===false&&st.mood!=='remind'?'idle':st.mood||'idle';root.dataset.phase=phase;
   for(const [key,value] of Object.entries(s.decor))root.dataset[key]=value;
   $('deskHomeTime').textContent=phase==='night'?'NIGHT':phase==='evening'?'EVENING':'DAY';
   $('deskClock').textContent=time;$('deskDate').textContent=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'long',day:'numeric',weekday:'long'}).format(now);
   const status=st.connection===false?'연결 확인 중':labels[st.mood]||labels.idle;
   $('deskState').textContent=isDemo()?'DEMO · '+status:status;$('deskName').textContent=st.name||'펫';
   const activityKey=getActivity(),activity=ACTIVITY[activityKey]||ACTIVITY.rest;$('deskLifeLabel').textContent='🐾 '+activity.label;
   const moodLabel=feeling({activity:activityKey,affection:s.affection,away:s.lastTouch?Date.now()-s.lastTouch:0,interaction:activityKey==='pet'?1:0});if($('deskFeeling').textContent!==moodLabel)$('deskFeeling').textContent=moodLabel;$('deskPersonality').textContent=PERSONALITIES[st.kind]?.label||PERSONALITIES.dog.label;
   $('deskSay').textContent=st.connection===false&&st.mood!=='remind'?'작업 상태가 연결되면 알려드릴게요.':st.mood==='idle'?activity.msg:deskMessage(st,$('deskDetails').getAttribute('aria-pressed')==='true');
   $('deskDetail').textContent=$('deskDetails').getAttribute('aria-pressed')==='true'&&st.connection!==false?st.line||'':'업무 세부 정보 숨김';
   if(f.running){f.remain=Math.max(0,f.deadline-Date.now());if(f.remain===0){f.running=false;const completed=f.minutes!==5;if(completed)life.focusDone();life.save();glowUntil=performance.now()+2500;setManual('celebrate',8);notify(completed?f.minutes+'분 집중 완료! 집 꾸미기 보상도 확인해 보세요.':'휴식 완료! 천천히 돌아와요.');}}
   $('deskTimer').textContent=formatFocus(f.remain);$('deskTimerBtn').textContent=f.running?'일시정지':!f.remain?'다시 시작':f.minutes===5?'휴식 시작':'집중 시작';$('deskFocusMinutes').value=String(f.minutes);$('deskFocusMinutes').disabled=f.running;
   if(Date.now()-briefAt>2200){briefAt=Date.now();try{growth=getGrowth()||growth;brief=getBrief()||brief;}catch{}}
   $('deskLevel').textContent='Lv.'+(growth.level||1);$('deskGrowth').max=growth.need||100;$('deskGrowth').value=growth.into||0;$('deskAffection').textContent=String(s.affection);$('deskVisit').textContent='연속 '+s.streak+'일 · 집중 '+s.focusCompleted+'회';$('deskFeed').disabled=feeding||!(growth.left>0);$('deskFeed').textContent='🍖 간식 '+(growth.left||0);
   $('deskAgendaCount').textContent=String(brief.agenda?.length||0);$('deskTaskCount').textContent=String(brief.tasks?.length||0);
   const day=dayOf(now);if(s.remindAt&&time>=s.remindAt&&s.remindDay!==day){let elapsed=(Number(time.slice(0,2))*60+Number(time.slice(3)))-(Number(s.remindAt.slice(0,2))*60+Number(s.remindAt.slice(3)));if(elapsed>=0&&elapsed<=20){s.remindDay=day;life.save();notify('오늘도 수고했어요. 퇴근 준비할 시간이에요!');setManual('winddown',25);}}
   for(const e of brief.agenda||[]){if(e.notice&&e.id&&!notified.has(day+e.id)){notified.add(day+e.id);notify('곧 일정이 시작돼요. 오늘 일정 탭을 확인해 주세요.');break;}}
   refreshBoard();
 }
 async function keepAwake(){if(!open||!wanted||document.hidden||wake)return;if(!navigator.wakeLock?.request){notify('이 브라우저는 화면 켜두기를 지원하지 않아요. 아이패드 자동 잠금 설정을 확인해 주세요.');wanted=false;$('deskWake').setAttribute('aria-pressed','false');return;}try{wake=await navigator.wakeLock.request('screen');if(!open||!wanted){await wake.release();wake=null;return;}wake.addEventListener('release',()=>{wake=null;});}catch{wanted=false;$('deskWake').setAttribute('aria-pressed','false');notify('화면 켜두기 권한을 사용할 수 없어요.');}}
 const release=()=>{if(wake){const w=wake;wake=null;w.release().catch(()=>{});}};
 $('deskWake').onclick=()=>{wanted=!wanted;$('deskWake').setAttribute('aria-pressed',String(wanted));if(wanted)keepAwake();else release();};
 const visible=()=>{if(!document.hidden){keepAwake();if(hiddenAt&&Date.now()-hiddenAt>60000){setManual('greet',5);life.current().lastTouch=Date.now();life.save();}hiddenAt=0;}else{hiddenAt=Date.now();life.seen(hiddenAt);speech.cancel();always.stop('화면이 숨겨져 항상 듣기가 꺼졌어요.');}};
 const pageHidden=()=>{life.seen();speech.cancel();always.stop();};
 $('deskFullscreen').onclick=async()=>{if(document.fullscreenElement){await document.exitFullscreen?.();fullOwned=false;return;}if(!document.documentElement.requestFullscreen){notify('Safari의 공유 메뉴에서 홈 화면에 추가하면 주소창 없이 사용할 수 있어요.');return;}try{await document.documentElement.requestFullscreen();fullOwned=true;}catch{notify('전체화면을 사용할 수 없어요. 홈 화면에 추가해 주세요.');}};
 $('deskExit').onclick=onExit;
 const busy=b=>{asking=b;$('deskSend').disabled=b;$('deskVoice').disabled=b||always.isEnabled();input.disabled=b;};
 async function ask(message){
   const text=String(message||'').trim().slice(0,1000);if(!open||asking||!text||!getState())return;
   speech.cancel();always.pause();input.value='';busy(true);const run=generation;setBoardMode('reply');
   boardMessage('PET IS THINKING','잠깐만요, 생각하고 있어요…');talkStatus.textContent='펫이 대답을 준비하고 있어요.';
   try{const r=await onAsk(text);if(!open||run!==generation)return;lastReply={reply:r?.reply||'다시 한 번 말해 줄래요?',actionsCount:r?.actionsCount||0};boardMessage('PET REPLY',lastReply.reply,lastReply.actionsCount);talkStatus.textContent='답변은 전광판에 표시돼요.';touchUntil=performance.now()+800;}
   catch(e){if(open&&run===generation){boardMessage('PET MESSAGE',e?.message||'다시 이야기해 주세요.');talkStatus.textContent='다시 시도해 주세요.';}}
   finally{if(open&&run===generation){busy(false);always.resume();}}
 }
 const canListen=()=>open&&!asking&&!document.hidden&&!settings.open&&!!getState();
 const speech=createDeskSpeech({button:$('deskVoice'),input,onText:ask,onStatus:text=>talkStatus.textContent=text,canListen});
 const always=createDeskListen({button:$('deskAlwaysListen'),onQuestion:ask,canListen,onStatus:(state,text)=>{const el=$('deskListenStatus');if(el.textContent!==text)el.textContent=text;$('deskVoice').disabled=state!=='off'||asking;}});
 $('deskAlwaysListen').onclick=()=>{speech.cancel();if(!always.isEnabled()&&!canListen())return;always.toggle();};
 $('deskChat').onclick=()=>{speech.cancel();always.stop();onChat();};$('deskVoice').onclick=()=>speech.start();$('deskDictation').onclick=()=>{always.stop();speech.dictation();};$('deskTalkForm').onsubmit=e=>{e.preventDefault();ask(input.value);};
 for(const b of root.querySelectorAll('[data-desk-view]'))b.onclick=()=>{if(asking)return;const mode=b.dataset.deskView;setBoardMode(mode);if(mode==='reply')boardMessage('PET REPLY',lastReply?.reply||'펫에게 말을 건네보세요.',lastReply?.actionsCount||0);else refreshBoard();};
 $('deskBoardClear').onclick=()=>{if(!asking)clearBoard();};
 const humanCare={water:'물 한 잔 기록했어요!',stretch:'스트레칭 완료!',eyes:'눈 휴식 완료!'};
 for(const [id,kind] of [['deskWater','water'],['deskStretch','stretch'],['deskEyes','eyes']])$(id).onclick=()=>{onCareComplete(kind);notify(humanCare[kind]);touchUntil=performance.now()+800;update();};
 $('deskDetails').onclick=()=>{const b=$('deskDetails');b.setAttribute('aria-pressed',String(b.getAttribute('aria-pressed')!=='true'));update();};
 $('deskFocusMinutes').onchange=e=>{const f=life.current().focus;if(f.running)return;f.minutes=Number(e.target.value);f.remain=f.minutes*60000;f.deadline=0;life.save();update();};
 $('deskTimerBtn').onclick=()=>{const f=life.current().focus;if(f.running){f.remain=Math.max(0,f.deadline-Date.now());f.running=false;}else{if(!f.remain)f.remain=f.minutes*60000;f.deadline=Date.now()+f.remain;f.running=true;}life.save();update();};
 $('deskTimerReset').onclick=()=>{const f=life.current().focus;f.running=false;f.remain=f.minutes*60000;f.deadline=0;life.save();update();};
 const touch=()=>{life.current().lastTouch=Date.now();life.save();};
 const tap=()=>{touchUntil=performance.now()+1800;motion.stroke(performance.now());setManual('pet',4);touch();onCare();life.reward('pet',new Date());notify('좋아요. 오늘도 함께해요!');update();};
 canvas.addEventListener('pointermove',e=>{const r=canvas.getBoundingClientRect();if(r.width)motion.observe((e.clientX-r.left)/r.width,performance.now());});canvas.addEventListener('click',tap);canvas.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();tap();}});
 for(const [id,kind,msg] of [['deskPlay','play','신나게 놀아요!'],['deskWalk','walk','집 안을 한 바퀴 걸어요.'],['deskRest','nap','잠깐 낮잠을 잘게요.']])$(id).onclick=()=>{setManual(kind,kind==='nap'?45:25);touch();life.reward(kind==='nap'?'rest':kind,new Date());touchUntil=performance.now()+800;notify(msg);update();};
 $('deskFeed').onclick=async()=>{if(feeding||growth.left<=0)return;feeding=true;update();const run=generation;try{const ok=await onFeed();if(ok&&open&&run===generation){touch();life.reward('feed',new Date());setManual('eat',18);notify('냠냠! 간식을 먹었어요.');glowUntil=performance.now()+2500;}}catch(e){if(open)notify(e?.message||'간식을 주지 못했어요.');}finally{feeding=false;briefAt=0;if(open)update();}};
 const names={room:'벽지·지붕',rug:'러그',lamp:'스탠드 조명',toy:'장난감'};
 function renderDecor(){
   const host=$('deskDecorOptions'),s=life.current();host.replaceChildren();
   for(const [key,choices] of Object.entries(DECOR)){const row=document.createElement('div');row.className='desk-decor-row';const title=document.createElement('strong');title.textContent=names[key];const opts=document.createElement('div');opts.className='desk-decor-options';
     for(const item of choices){const b=document.createElement('button');b.type='button';const ok=unlocked(item,growth.level||1,s.focusCompleted);b.disabled=!ok;b.setAttribute('aria-pressed',String(s.decor[key]===item.id));b.textContent=(ok?'':'🔒 ')+item.name;if(!ok){const small=document.createElement('small');small.textContent='Lv.'+item.level+' 또는 집중 '+item.focus+'회';b.append(small);}b.onclick=()=>{life.setDecor(key,item.id,growth.level||1);renderDecor();update();};opts.append(b);}row.append(title,opts);host.append(row);}
   $('deskEndTime').value=s.remindAt;
 }
 $('deskCustomize').onclick=()=>{speech.cancel();always.stop();renderDecor();settings.showModal();};$('deskCustomizeClose').onclick=$('deskSettingsDone').onclick=()=>settings.close();
 $('deskEndTime').onchange=e=>{life.current().remindAt=e.target.value;life.current().remindDay='';life.save();};
 $('deskEndDisable').onclick=()=>{life.current().remindAt='';life.current().remindDay='';life.save();$('deskEndTime').value='';};
 const key=e=>{if(e.key==='Escape'&&!document.querySelector('dialog[open]')&&open){e.preventDefault();onExit();}};
 return {
   show(){if(open)return;open=true;generation++;busy(false);const saved=life.load();briefAt=0;manual=null;manualUntil=0;lastLifeCheck=0;motion.reset(performance.now());hiddenAt=0;always.stop();if(saved.lastSeen&&Date.now()-saved.lastSeen>600000){setManual('greet',7);saved.lastTouch=Date.now();}saved.lastSeen=Date.now();if(!saved.lastTouch)saved.lastTouch=Date.now();life.save();input.value='';clearBoard();talkStatus.textContent='말로 또는 글로 이야기해요. 답변은 전광판에 보여요.';previousFocus=document.activeElement;priorInert=[...document.querySelectorAll('header.topbar,.pane')].map(n=>[n,n.inert]);priorInert.forEach(([n])=>n.inert=true);root.hidden=false;document.body.classList.add('pet-desk-open');document.documentElement.classList.add('pet-desk-open');$('deskDetails').setAttribute('aria-pressed','false');document.addEventListener('visibilitychange',visible);window.addEventListener('pagehide',pageHidden);document.addEventListener('keydown',key);resize();update();frame=requestAnimationFrame(paint);interval=setInterval(update,500);$('deskExit').focus({preventScroll:true});},
   hide(){if(!open)return;open=false;generation++;speech.cancel();always.stop();busy(false);if(settings.open)settings.close();life.current().lastSeen=Date.now();life.save();input.value='';boardText.textContent='';rows.replaceChildren();actions.textContent='';lastReply=null;clearTimeout(alertTimer);$('deskAlert').textContent='';cancelAnimationFrame(frame);clearInterval(interval);root.hidden=true;document.body.classList.remove('pet-desk-open');document.documentElement.classList.remove('pet-desk-open');priorInert.forEach(([n,b])=>n.inert=b);priorInert=[];document.removeEventListener('visibilitychange',visible);window.removeEventListener('pagehide',pageHidden);document.removeEventListener('keydown',key);wanted=false;$('deskWake').setAttribute('aria-pressed','false');release();if(fullOwned&&document.fullscreenElement){document.exitFullscreen?.().catch(()=>{});}fullOwned=false;if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true});},isOpen:()=>open
 };
}
