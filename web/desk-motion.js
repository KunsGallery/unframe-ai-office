// Small local animation director; existing 96x96 pet sheets remain the source of art.
// No sensor recording, network requests or AI calls.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const approach=(x,y,d)=>x<y?Math.min(y,x+d):Math.max(y,x-d);
const mix=(a,b,t)=>a+(b-a)*t;
export const PERSONALITIES={
 dog:{label:'다정한 산책가',speed:.21,energy:.8,curiosity:.7},
 golden:{label:'친화적인 낙천가',speed:.23,energy:.9,curiosity:.75},
 collie:{label:'총명한 탐험가',speed:.25,energy:.95,curiosity:1},
 husky:{label:'호기심 많은 모험가',speed:.24,energy:1,curiosity:.9},
 cat:{label:'느긋한 관찰가',speed:.16,energy:.48,curiosity:.6},
 rabbit:{label:'조심스러운 장난꾸러기',speed:.2,energy:.72,curiosity:.9}
};
const spots={winddown:.19,observe:.54,wake:.23,eat:.83,drink:.76,nap:.19,sleep:.19,focus:.61,wait:.50,rest:.47,play:.66,walk:.50,celebrate:.50};
export function feeling({activity='rest',affection=0,away=0,interaction=0}={}){
 if(activity==='celebrate'||activity==='greet'||activity==='pet'||interaction>0)return '기분 좋아요';
 if(activity==='nap'||activity==='sleep'||activity==='wake'||activity==='winddown')return '나른해요';
 if(activity==='focus')return '차분해요';
 if(activity==='walk'||activity==='play')return '궁금해요';
 if(away>600000)return '보고 싶었어요';
 return affection>4?'편안해요':'평온해요';
}
export function createMotion({random=Math.random}={}){
 const a={x:.50,y:.86,v:0,dir:1,activity:'rest',phase:'settled',goal:.50,until:0,arrival:0,changed:0,look:0,lookUntil:0,petUntil:0,blinkAt:0,moved:0,walkTime:0,squash:1};
 let last=0;
 const duration=()=>800+random()*1500;
 function reset(t=0){Object.assign(a,{x:.50,y:.86,v:0,dir:1,activity:'rest',phase:'settled',goal:.50,until:t,arrival:t,changed:t,look:0,lookUntil:0,petUntil:0,blinkAt:t+1200,moved:0,walkTime:0,squash:1});last=t;}
 function observe(x,t){a.look=clamp(x,0,1);a.lookUntil=t+2300;}
 function stroke(t){a.petUntil=t+1600;}
 function update(t,{activity='rest',kind='dog',reduced=false,affection=0,away=0}={}){
  const p=PERSONALITIES[kind]||PERSONALITIES.dog,dt=clamp((t-last)/1000,0,.12);last=t;
  if(a.activity!==activity){
    a.activity=activity;a.changed=t;a.goal=activity==='pet'?a.x:(spots[activity]??.52);a.phase='travel';a.until=t;
    if(activity==='walk')a.goal=a.x>.5?.31:.73;
  }
  if(a.phase==='settled'&&t>=a.until&&(activity==='walk'||activity==='play')){
    a.goal=activity==='walk'?(a.x>.50?.24+random()*.16:.67+random()*.11):clamp(.52+random()*.3,.32,.78);
    a.phase='travel';a.until=t+duration();
  }
  const dx=a.goal-a.x;
  if(reduced){a.x=a.goal;a.v=0;a.phase='settled';}
  else if(a.phase==='travel'){
    // Accelerate and brake instead of sliding in a sinusoidal loop.
    const target=Math.abs(dx)<.008?0:Math.sign(dx)*Math.min(p.speed*(activity==='greet'?1.35:1),Math.sqrt(Math.abs(dx)*.75));
    a.v=approach(a.v,target,dt*.85);
    if(Math.abs(dx)<=Math.max(.008,Math.abs(a.v*dt)+.003)){a.x=a.goal;a.v=0;a.phase='settled';a.arrival=t;a.until=t+duration()*(1.4-p.energy*.5);}
    else{a.x=clamp(a.x+a.v*dt,.15,.86);if(Math.abs(a.v)>.015)a.dir=Math.sign(a.v);}
  }
  const moving=a.phase==='travel'&&!reduced&&Math.abs(a.v)>.008;
  if(moving)a.walkTime+=dt*1000;
  const settled=!moving&&a.phase==='settled';
  const sleeping=settled&&(['sleep','nap'].includes(activity)||activity==='winddown'&&t-a.arrival>1600);
  const eating=settled&&['eat','drink'].includes(activity);
  const petting=settled&&t<a.petUntil;
  const focused=activity==='focus';
  const looking=settled&&!sleeping&&!eating&&!petting&&t<a.lookUntil&&Math.abs(a.look-a.x)>.04;
  if(looking)a.dir=Math.sign(a.look-a.x);
  const stretch=settled&&(activity==='wake'&&t-a.arrival<2100||activity==='winddown'&&!sleeping);
  const happy=petting||activity==='greet'&&t-a.changed<3500||activity==='celebrate'&&t-a.changed<3500;
  const idleWiggle=settled&&!focused&&!sleeping&&!eating&&!petting&&!looking;
  if(t-a.blinkAt>150)a.blinkAt=t+2500+random()*4200;
  const blink=!reduced&&(petting||sleeping||(t>=a.blinkAt&&t<a.blinkAt+150));
  const breath=reduced?0:Math.sin(t/(sleeping?650:510))*.034;
  const posture=sleeping?.65+breath:eating?.86+Math.sin(t/190)*.035:stretch?1.0+Math.sin((t-a.arrival)/400)*.12:1+breath;
  a.squash=reduced?posture:mix(a.squash,posture,Math.min(1,dt*7));
  a.y=reduced?(sleeping?.80:.86):mix(a.y,sleeping?.80:.86,Math.min(1,dt*3));
  const stride=([0,1,2,1][Math.floor(a.walkTime/(145+(1-p.energy)*60))%4]);
  const hop=reduced?0:happy?Math.max(0,Math.sin((t-(petting?a.petUntil-1600:a.changed))/150))*1.75:(activity==='play'&&moving?Math.abs(Math.sin(a.walkTime/125))*p.energy:0);
  const wag=!reduced&&settled&&!sleeping&&!eating&&!petting&&!focused&&['golden','collie','husky'].includes(kind)&&(activity==='pet'||happy||idleWiggle&&Math.floor(t/2000)%7===3);
  const side=moving||sleeping||eating||looking||wag||activity==='observe'&&!petting;
  const frame=side?(moving?stride:0):blink?4:idleWiggle&&Math.floor(t/2000)%7===3?5:3;
  return {x:a.x,y:a.y,dir:a.dir,moving,sleeping,eating,side,frame,reduced,petting,happy,stretch,wag,hop,scaleY:a.squash,scaleX:stretch?1.08:eating?1.04:1,feeling:feeling({activity,affection,away,interaction:petting?1:0}),personality:p.label};
 }
 return {reset,observe,stroke,update};
}
