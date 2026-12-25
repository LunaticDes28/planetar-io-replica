const MAX_REAL=12,MU=1152000,ACTIVE_MS=15000,RESTORE_MS=120000;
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
const clamp=(v,a,b,d)=>{v=+v;return Number.isFinite(v)?Math.max(a,Math.min(b,v)):d};
// Extrapolate stale players (background tab / reload gap) along gravity so
// other clients see them keep orbiting instead of freezing. Stored state
// is untouched; age capped at the active window. Session token never leaks.
function extrapolated(v,now){
 let age=Math.min(15,Math.max(0,(now-v.t)/1000));
 let {session,...pub}=v;
 if(age<.05)return pub;
 let x=v.x,y=v.y,vx=v.vx,vy=v.vy,steps=Math.ceil(age/.25),h=age/steps;
 for(let i=0;i<steps;i++){let d2=x*x+y*y||1,d=Math.sqrt(d2),k=-MU/(d2*d);vx+=k*x*h;vy+=k*y*h;x+=vx*h;y+=vy*h}
 let out={...pub,x,y,vx,vy,age};
 if(out.fuel!==undefined)out.fuel=Math.max(0,out.fuel-age);
 if(out.researchLeft!==undefined)out.researchLeft=Math.max(0,out.researchLeft-age);
 return out;
}
function cleanSlots(v){return Array.isArray(v)?v.slice(0,12).map(x=>{x=+x|0;return x>=0&&x<=20?x:0}):Array(5).fill(0)}
function cleanTech(v){return Array.isArray(v)?[...new Set(v.map(x=>+x|0).filter(x=>x>=1&&x<=16))].slice(0,16):[]}
function cleanBots(v){
 if(!Array.isArray(v))return null;
 return v.slice(0,6).map(b=>({name:String(b.name||'Bot').slice(0,32),
  x:clamp(b.x,-4000,4000,0),y:clamp(b.y,-4000,4000,0),
  vx:clamp(b.vx,-200,200,0),vy:clamp(b.vy,-200,200,0),
  hp:clamp(b.hp,0,1000,1000),slots:cleanSlots(b.slots),
  bldHp:Array.isArray(b.bldHp)?b.bldHp.slice(0,12).map(x=>clamp(x,0,100,100)):cleanSlots(b.slots).map(()=>100),
  score:clamp(b.score,0,1e7,0),min:clamp(b.min,0,1e6,130),gas:clamp(b.gas,0,1e6,25),
  tech:cleanTech(b.tech),mass:clamp(b.mass,0,20,0),rot:clamp(b.rot,-1e4,1e4,0)}));
}
export class Room{
 constructor(state){this.state=state;this.players=new Map();this.events=[];this.respawns=new Map();this.bots=null;this.botsT=0}
 async fetch(req){const cors={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'content-type'};
 if(req.method==='OPTIONS')return new Response(null,{headers:cors});
 let now=Date.now();
 // Keep a 120s restore tombstone so reload/rejoin recovers the same planet;
 // only players synced within 15s are listed/counted as present.
 for(let[k,v]of this.players)if(now-v.t>RESTORE_MS)this.players.delete(k);
 this.events=this.events.filter(e=>now-e.t<30000);
 let spawn=null,restore=null,myEvents=[],replaced=false;
 const active=()=>[...this.players.values()].filter(v=>now-v.t<=ACTIVE_MS);
 const hostId=()=>{let a=active().sort((x,y)=>x.spawnIndex-y.spawnIndex);return a.length?a[0].id:null};
 if(req.method==='POST'){let p=await req.json();let id=String(p.id).slice(0,40);
  let existing=this.players.get(id);
  // A newer page load (reload / second tab, same persistent playerId) replaces
  // the old connection; the stale session must not keep overwriting state.
  if(existing&&!p.join&&existing.session&&p.session&&p.session!==existing.session){
   replaced=true;
  }else if(!existing&&active().length>=MAX_REAL){
   return Response.json({full:true,cap:MAX_REAL,realCount:active().length,players:active().map(v=>extrapolated(v,now))},{status:409,headers:cors});
  }else{
   let used=new Set([...this.players.values()].filter(v=>v.id!==id).map(v=>v.spawnIndex));
   let idx=existing&&existing.spawnIndex!==undefined?existing.spawnIndex:0;
   if(!existing||used.has(idx)){idx=0;while(used.has(idx))idx++}
   let others=[...this.players.values()].filter(v=>v.id!==id);
   if(existing&&p.join&&!p.respawn){
    // Rejoin: server state is authoritative. Ignore the fresh-reset state in
    // the join payload, hand back the stored planet, take over the session.
    restore={...extrapolated(existing,now),index:idx};
    existing.t=now;existing.session=String(p.session||'').slice(0,40);
    if(p.name)existing.name=String(p.name).slice(0,32);
    restore.name=existing.name;
   }else{
    if(!existing||p.respawn){
     let rc=(this.respawns.get(id)||0)+(p.respawn?1:0);this.respawns.set(id,rc);
     spawn=spawnFor(idx,others,rc*1.7);
     p.x=spawn.x;p.y=spawn.y;p.vx=spawn.vx;p.vy=spawn.vy;
    }
    for(let ev of (p.events||[]).slice(0,20)){if(ev&&ev.target&&ev.target!==id)this.events.push({...ev,t:now})}
    delete p.events;delete p.respawn;delete p.join;
    // Host-authoritative bots: only the host (lowest spawn slot present)
    // publishes bot state; everyone else adopts it, so bot scores agree.
    let bots=cleanBots(p.bots);delete p.bots;
    let hid=hostId();
    if(bots&&(!hid||hid===id||idx===0)){this.bots=bots;this.botsT=now}
    p.id=id;p.t=now;p.spawnIndex=idx;p.session=String(p.session||'').slice(0,40);
    p.name=String(p.name||'Commander').slice(0,32);
    p.x=clamp(p.x,-4000,4000,0);p.y=clamp(p.y,-4000,4000,0);
    p.vx=clamp(p.vx,-200,200,0);p.vy=clamp(p.vy,-200,200,0);
    p.hp=clamp(p.hp,0,1000,1000);p.score=clamp(p.score,0,1e7,0);
    p.min=clamp(p.min,0,1e6,130);p.gas=clamp(p.gas,0,1e6,25);
    p.tech=cleanTech(p.tech);p.mass=clamp(p.mass,0,20,0);
    p.fuel=clamp(p.fuel,0,3600,1800);
    p.research=clamp(p.research,0,16,0)|0;p.researchLeft=clamp(p.researchLeft,0,3600,0);
    p.slots=cleanSlots(p.slots);
    p.bldHp=Array.isArray(p.bldHp)?p.bldHp.slice(0,12).map(v=>clamp(v,0,100,100)):p.slots.map(()=>100);
    this.players.set(id,p);
   }
   myEvents=this.events.filter(e=>e.target===id);
  }
 }
 let players=active().map(v=>extrapolated(v,now));
 return Response.json({cap:MAX_REAL,realCount:players.length,spawn,restore,replaced,hostId:hostId(),
  bots:this.bots,events:myEvents,players},{headers:cors})}}
export default{async fetch(req,env){const u=new URL(req.url);
let name=u.pathname==='/arena'?'ARENA':(u.pathname.match(/^\/room\/([A-Za-z0-9_-]{1,16})$/)||[])[1];
if(!name)return new Response('planetar api',{headers:{'access-control-allow-origin':'*'}});
let stub=env.ROOMS.get(env.ROOMS.idFromName(name.toUpperCase()));return stub.fetch(req)}}
