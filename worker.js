const MAX_REAL=12,MU=1152000;
function spawnFor(index,others,seed=0){
 let best=null;
 for(let k=0;k<48;k++){
  let a=(index/MAX_REAL)*Math.PI*2+seed+k*(Math.PI*2/48);
  let r=850+((index+k)%3)*200;
  let x=Math.cos(a)*r,y=Math.sin(a)*r;
  let minD=1e9;for(let o of others){let d=Math.hypot(x-(o.x||0),y-(o.y||0));if(d<minD)minD=d}
  if(!others.length)minD=9999;
  let cand={index,angle:a,radius:r,x,y,vx:-Math.sin(a)*Math.sqrt(MU/r),vy:Math.cos(a)*Math.sqrt(MU/r),minSeparation:minD};
  if(!best||cand.minSeparation>best.minSeparation)best=cand;
  if(k===0&&minD>500)return cand;
 }
 return best;
}
export class Room{
 constructor(state){this.state=state;this.players=new Map();this.events=[];this.respawns=new Map()}
 async fetch(req){const cors={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'content-type'};
 if(req.method==='OPTIONS')return new Response(null,{headers:cors});
 let now=Date.now();for(let[k,v]of this.players)if(now-v.t>15000)this.players.delete(k);
 this.events=this.events.filter(e=>now-e.t<30000);
 let spawn=null,myEvents=[];
 if(req.method==='POST'){let p=await req.json();let id=String(p.id).slice(0,40);
  if(!this.players.has(id)&&this.players.size>=MAX_REAL)return Response.json({full:true,cap:MAX_REAL,realCount:this.players.size,players:[...this.players.values()]},{status:409,headers:cors});
  let existing=this.players.get(id);
  let used=new Set([...this.players.values()].filter(v=>v.id!==id).map(v=>v.spawnIndex));
  let idx=existing&&existing.spawnIndex!==undefined?existing.spawnIndex:0;
  if(!existing||used.has(idx)){idx=0;while(used.has(idx))idx++}
  let others=[...this.players.values()].filter(v=>v.id!==id);
  if(!existing||p.respawn){
   let rc=(this.respawns.get(id)||0)+(p.respawn?1:0);this.respawns.set(id,rc);
   spawn=spawnFor(idx,others,rc*1.7);
   p.x=spawn.x;p.y=spawn.y;p.vx=spawn.vx;p.vy=spawn.vy;
  }
  for(let ev of (p.events||[]).slice(0,20)){if(ev&&ev.target&&ev.target!==id)this.events.push({...ev,t:now})}
  myEvents=this.events.filter(e=>e.target===id);
  delete p.events;delete p.respawn;
  p.id=id;p.t=now;p.spawnIndex=idx;
  const clamp=(v,a,b,d)=>{v=+v;return Number.isFinite(v)?Math.max(a,Math.min(b,v)):d};
  p.name=String(p.name||'Commander').slice(0,32);
  p.x=clamp(p.x,-4000,4000,0);p.y=clamp(p.y,-4000,4000,0);
  p.vx=clamp(p.vx,-200,200,0);p.vy=clamp(p.vy,-200,200,0);
  p.hp=clamp(p.hp,0,1000,1000);p.score=clamp(p.score,0,1e7,0);
  p.slots=Array.isArray(p.slots)?p.slots.slice(0,12).map(v=>{v=+v|0;return v>=0&&v<=20?v:0}):Array(5).fill(0);
  p.bldHp=Array.isArray(p.bldHp)?p.bldHp.slice(0,12).map(v=>clamp(v,0,100,100)):p.slots.map(()=>100);
  this.players.set(id,p)}
 // Extrapolate stale players (e.g. background tab between syncs) along gravity
 // so other clients see them keep orbiting instead of freezing. Stored state
 // is untouched; age capped at the 15s expiry window.
 let players=[...this.players.values()].map(v=>{let age=Math.min(15,Math.max(0,(now-v.t)/1000));
  if(age<.05)return v;let x=v.x,y=v.y,vx=v.vx,vy=v.vy,steps=Math.ceil(age/.25),h=age/steps;
  for(let i=0;i<steps;i++){let d2=x*x+y*y||1,d=Math.sqrt(d2),k=-MU/(d2*d);vx+=k*x*h;vy+=k*y*h;x+=vx*h;y+=vy*h}
  return{...v,x,y,vx,vy,age}});
 return Response.json({cap:MAX_REAL,realCount:this.players.size,spawn,events:myEvents,players},{headers:cors})}}
export default{async fetch(req,env){const u=new URL(req.url);
let name=u.pathname==='/arena'?'ARENA':(u.pathname.match(/^\/room\/([A-Za-z0-9_-]{1,16})$/)||[])[1];
if(!name)return new Response('planetar api',{headers:{'access-control-allow-origin':'*'}});
let stub=env.ROOMS.get(env.ROOMS.idFromName(name.toUpperCase()));return stub.fetch(req)}}
