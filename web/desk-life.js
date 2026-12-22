// Local, per-member desk companion routine. No model calls or background audio.
export const dayOf=(now=new Date())=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day;};
export const clockOf=(now=new Date())=>new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Seoul',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(now);
const priorDay=d=>{const x=new Date(d+'T12:00:00+09:00');x.setUTCDate(x.getUTCDate()-1);return dayOf(x);};
export const DECOR={
 room:[{id:'warm',name:'따뜻한 원목',level:1,focus:0},{id:'blue',name:'언프레임 블루',level:2,focus:1},{id:'forest',name:'숲속 오두막',level:3,focus:3}],
 rug:[{id:'blue',name:'블루 러그',level:1,focus:0},{id:'rose',name:'로즈 러그',level:2,focus:1},{id:'olive',name:'올리브 러그',level:3,focus:3}],
 lamp:[{id:'none',name:'없음',level:1,focus:0},{id:'left',name:'조명 왼쪽',level:2,focus:2},{id:'right',name:'조명 오른쪽',level:2,focus:2}],
 toy:[{id:'none',name:'없음',level:1,focus:0},{id:'left',name:'장난감 왼쪽',level:2,focus:1},{id:'right',name:'장난감 오른쪽',level:2,focus:1}],
};
export function unlocked(item,level,focus){return level>=item.level||focus>=item.focus;}
const defaults=()=>({version:1,lastSeen:0,lastTouch:0,visitDay:'',streak:0,days:0,affection:0,focusCompleted:0,careDay:'',careActions:{},decor:{room:'warm',rug:'blue',lamp:'none',toy:'none'},remindAt:'',remindDay:'',focus:{minutes:25,remain:1500000,deadline:0,running:false}});
function num(n,max=1000000){return Number.isFinite(+n)?Math.max(0,Math.min(max,Math.floor(+n))):0;}
export function normalize(raw){const d=defaults(),r=raw&&typeof raw==='object'?raw:{};for(const k of ['streak','days','affection','focusCompleted'])d[k]=num(r[k]);
 for(const k of ['lastSeen','lastTouch'])d[k]=num(r[k],Date.now());
 for(const k of ['visitDay','careDay','remindDay'])if(/^\d{4}-\d{2}-\d{2}$/.test(r[k]||''))d[k]=r[k];
 if(/^([01]\d|2[0-3]):[0-5]\d$/.test(r.remindAt||''))d.remindAt=r.remindAt;
 for(const k of Object.keys(DECOR))if(DECOR[k].some(o=>o.id===r.decor?.[k]))d.decor[k]=r.decor[k];
 for(const k of ['pet','play','walk','rest','feed'])if(r.careActions?.[k])d.careActions[k]=true;
 const f=r.focus||{};d.focus.minutes=[15,25,50,5].includes(+f.minutes)?+f.minutes:25;d.focus.remain=Number.isFinite(f.remain)?num(f.remain,3000000):d.focus.minutes*60000;d.focus.deadline=num(f.deadline,Date.now()+86400000);d.focus.running=!!f.running&&d.focus.deadline>0;return d;}
export function visit(s,today){if(s.visitDay===today)return false;s.streak=s.visitDay===priorDay(today)?s.streak+1:1;s.visitDay=today;s.days++;return true;}
export function reward(s,kind,today){if(s.careDay!==today){s.careDay=today;s.careActions={};}if(s.careActions[kind])return false;s.careActions[kind]=true;s.affection++;return true;}
export const ACTIVITY={
 winddown:{label:'잠자리 준비',msg:'기지개 켜고 잠자리로 가요. 오늘도 수고했어요!',x:.19},observe:{label:'주변 살피는 중',msg:'조용히 곁에서 기다리고 있어요.',x:.54},greet:{label:'반갑게 인사 중',msg:'왔군요! 반가워요.',x:.50,move:true},pet:{label:'쓰다듬기',msg:'기분이 좋아요.',x:.50},wake:{label:'일어나는 중',msg:'좋은 아침이에요!',x:.28},eat:{label:'밥 먹는 중',msg:'밥 먹고 힘내요.',x:.82},drink:{label:'물 마시는 중',msg:'물 한 잔 마셔요.',x:.75},play:{label:'장난감 놀이',msg:'잠깐 놀고 있어요!',x:.52,move:true},walk:{label:'산책 중',msg:'집 안을 한 바퀴 도는 중!',x:.50,move:true},nap:{label:'낮잠',msg:'잠깐 눈을 붙여요.',x:.19,sleep:true},sleep:{label:'취침 중',msg:'좋은 꿈 꿔요.',x:.19,sleep:true},focus:{label:'같이 집중 중',msg:'조용히 곁에 있을게요.',x:.61},wait:{label:'기다리는 중',msg:'확인이 필요한 일이 있어요.',x:.50},rest:{label:'휴식 중',msg:'오늘도 함께해요.',x:.48},celebrate:{label:'축하 중',msg:'해냈어요! 수고했어요!',x:.50,move:true}
};
export function routine({now=new Date(),mood='idle',focused=false,manual=null,kind='dog',away=0}={}){if(manual&&ACTIVITY[manual])return manual;if(mood==='wait'||mood==='remind')return 'wait';if(mood==='done')return 'celebrate';if(focused)return 'focus';const h=Number(clockOf(now).slice(0,2)),m=Number(clockOf(now).slice(3,5));
 if(mood==='work')return ['focus','focus','rest'][Math.floor(now.getTime()/60000)%3];
 if(h>=22||h<6)return 'sleep';if(h>=6&&h<8&&m<15)return 'wake';if((h===8||h===12||h===18)&&m<20)return 'eat';if(h>=13&&h<15&&m<25)return 'nap';
 const calm=kind==='cat',lonely=away>600000,sequence=lonely?['observe','rest','walk','observe','drink','rest']:calm?['rest','nap','drink','rest','walk','play']:['rest','walk','drink','play','rest','walk'];return sequence[Math.floor(now.getTime()/(calm?50000:36000))%sequence.length];}
export function createLife({storage,owner,demo=false}){let s=defaults(),key='';const current=()=>s;
 function save(){try{if(key)storage.setItem(key,JSON.stringify(s));}catch{}}
 function load(){const id=String(owner()||'');const next=id?'unframe-desk-life-v1-'+(demo?'demo-':'')+id:'';if(next!==key){key=next;try{s=normalize(JSON.parse(key?storage.getItem(key)||'{}':'{}'));}catch{s=defaults();}}return s;}
 function seen(now=Date.now()){s.lastSeen=now;try{if(key){const raw=JSON.parse(storage.getItem(key)||'null');if(raw&&typeof raw==='object')storage.setItem(key,JSON.stringify({...raw,lastSeen:now}));else save();}}catch{}}
 return {load,current,save,seen,visit(now){const d=dayOf(now);if(visit(s,d))save();},reward(kind,now){if(reward(s,kind,dayOf(now)))save();},focusDone(){s.focusCompleted++;save();},setDecor(k,id,level){const item=DECOR[k]?.find(i=>i.id===id);if(!item||!unlocked(item,level,s.focusCompleted))return false;s.decor[k]=id;save();return true;}};
}
