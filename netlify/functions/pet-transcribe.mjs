// Authenticated, opt-in audio transcription. Audio is only held in memory for
// this request and passed to ElevenLabs. Its account's retention terms apply.
import crypto from 'node:crypto';
import {verifyIdToken} from '../lib/verify-token.mjs';
import {MEMBERS} from '../../web/members.js';
import {firebaseConfig} from '../../web/firebase-config.js';
const json=(status,body)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}});
const emailHash=email=>crypto.createHash('sha256').update('claude-office:'+email).digest('hex');
const MAX=2*1024*1024;
export function audioFormat(type){const t=String(type||'').split(';')[0].trim().toLowerCase();return {'audio/mp4':'m4a','audio/webm':'webm','audio/ogg':'ogg','audio/wav':'wav','audio/mpeg':'mp3','audio/aac':'aac','video/mp4':'mp4','video/webm':'webm'}[t]||null;}
export default async function handler(req){
 if(!['GET','POST'].includes(req.method))return json(405,{error:'지원하지 않는 요청이에요'});
 let user;try{user=await verifyIdToken((req.headers.get('authorization')||'').replace(/^Bearer\s+/i,''),process.env.FIREBASE_PROJECT_ID||firebaseConfig.projectId);}catch{return json(401,{error:'다시 로그인해 주세요'});}
 if(!user.email_verified||!MEMBERS.some(m=>m.emailHash===emailHash(String(user.email||'').toLowerCase())))return json(403,{error:'멤버만 이용할 수 있어요'});
 const key=process.env.ELEVENLABS_API_KEY;
 if(req.method==='GET')return json(200,{available:!!key});
 if(!key)return json(503,{error:'ElevenLabs 서버 키가 아직 연결되지 않았어요'});
 const ext=audioFormat(req.headers.get('content-type'));if(!ext)return json(415,{error:'지원하지 않는 녹음 형식이에요'});
 const declared=Number(req.headers.get('content-length'));if(declared>MAX)return json(413,{error:'녹음은 20초 이내로 부탁해요'});
 let data;try{data=await req.arrayBuffer();}catch{return json(400,{error:'녹음을 읽지 못했어요'});}
 if(data.byteLength<100||data.byteLength>MAX)return json(400,{error:'녹음이 비어 있거나 너무 길어요'});
 const form=new FormData();form.append('file',new Blob([data],{type:req.headers.get('content-type').split(';')[0]}),'pet.'+ext);
 form.append('model_id','scribe_v2');form.append('language_code','kor');form.append('tag_audio_events','false');form.append('timestamps_granularity','none');
 try{
   const res=await fetch('https://api.elevenlabs.io/v1/speech-to-text',{method:'POST',headers:{'xi-api-key':key},body:form,signal:AbortSignal.timeout(22000)});
   if(!res.ok)return json(res.status===429?429:502,{error:res.status===429?'음성 인식 요청이 많아요. 잠시 후 다시 시도해 주세요':'음성 인식 서비스에 연결하지 못했어요'});
   const result=await res.json();
   const text=typeof result.text==='string'?result.text.trim().slice(0,1000):'';
   if(!text)return json(422,{error:'말소리를 찾지 못했어요. 다시 말해 주세요'});
   return json(200,{text});
 }catch{return json(502,{error:'음성 인식 응답을 받지 못했어요'});}
}
