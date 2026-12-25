const MAX_REAL=12,MU=1152000,ACTIVE_MS=15000,RESTORE_MS=120000,BELT_R=1650,BELT_W=420;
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
const countId=(slots,id)=>(slots||[]).filter(x=>x===id).length;
const builtCount=slots=>(slots||[]).filter(Boolean).length;
// Server is the score authority: one formula from stored fields, never the
// client-reported score, so two tabs cannot disagree about a planet.
function scoreOf(p){return 400+(p.min||0)+(p.gas||0)*2+((p.tech||[]).length)*60+builtCount(p.slots)*25}
function energyEffOf(slots){
 const cap=countId(slots,7)*50+countId(slots,8)*100+countId(slots,9)*125+countId(slots,16)*20;
 const use=countId(slots,1)*30+countId(slots,2)*30+countId(slots,3)*90+countId(slots,4)*40
  +countId(slots,5)*50+countId(slots,6)*100+countId(slots,10)*10+countId(slots,11)*20
  +countId(slots,12)*20+countId(slots,13)*20+countId(slots,15)*40+countId(slots,17)*20+countId(slots,18)*100;
 return use<=0?1:Math.min(1,cap/use);
}
// Extrapolate stale players (idle/background tab, reload gap) along gravity
// AND economy, so other clients see position/resources/score keep advancing
// instead of freezing at the last sync. Stored state untouched; age capped
// at the active window. Session token never leaks.
function extrapolated(v,now){
 let age=Math.min(15,Math.max(0,(now-v.t)/1000));
 let {session,...pub}=v;
 if(age<.05){pub.score=scoreOf(pub);pub.age=age;return pub}
 let x=v.x,y=v.y,vx=v.vx,vy=v.vy,steps=Math.ceil(age/.25),h=age/steps;
 for(let i=0;i<steps;i++){let d2=x*x+y*y||1,d=Math.sqrt(d2),k=-MU/(d2*d);vx+=k*x*h;vy+=k*y*h;x+=vx*h;y+=vy*h}
 let out={...pub,x,y,vx,vy,age};
 let eff=energyEffOf(v.slots);
 out.min=(v.min||0)+(1+(countId(v.slots,2)*2.8+countId(v.slots,3)*7.5)*eff)*age;
 let belt=Math.abs(Math.hypot(x,y)-BELT_R)<BELT_W/2;
 out.gas=Math.max(0,(v.gas||0)+countId(v.slots,4)*(belt?2.1:1.05)*eff*age
  -((countId(v.slots,5)||countId(v.slots,6))?age*.05*eff:0));
 if(countId(v.slots,5)||countId(v.slots,6))
  out.hp=Math.min(1000,(v.hp||0)+age*6*eff);
 out.score=scoreOf(out);
 if(out.fuel!==undefined)out.fuel=Math.max(0,out.fuel-age);
 if(out.researchLeft!==undefined)out.researchLeft=Math.max(0,out.researchLeft-age);
 return out;
}
function cleanSlots(v){return Array.isArray(v)?v.slice(0,12).map(x=>{x=+x|0;return x>=0&&x<=20?x:0}):Array(5).fill(0)}
function cleanTech(v){return Array.isArray(v)?[...new Set(v.map(x=>+x|0).filter(x=>x>=1&&x<=16))].slice(0,16):[]}
// Server-authoritative bots: simulated in the Durable Object on every
// request, so bot state/scores are identical for every tab even when the
// old "host" tab is idle/backgrounded. Clients never publish bots.
const BOT_DEFS=[["Orbitalis",2.2,1050],["Kite",3.8,850],["Drifter",5.4,1250]];
const BLD_COST={1:[50,0,0],2:[50,0,0],4:[75,0,2],5:[75,0,1],7:[25,0,0],10:[125,0,3],17:[250,0,10]};
const TECH_COST={1:[50,0,[]],2:[75,0,[]],3:[100,25,[1]],4:[150,50,[2]],5:[100,50,[2]],16:[50,50,[2]],8:[100,50,[5]]};
function freshBot(name,a,r){
 let x=Math.cos(a)*r,y=Math.sin(a)*r;
 return{name,x,y,vx:-Math.sin(a)*Math.sqrt(MU/r),vy:Math.cos(a)*Math.sqrt(MU/r),
  hp:1000,slots:Array(5).fill(0),bldHp:Array(5).fill(100),min:130,gas:25,
  tech:[],mass:0,rot:Math.random()*6,fuel:1800,score:580};
}
export class Room{
 constructor(state){this.state=state;this.players=new Map();this.events=[];this.respawns=new Map();
  this.bots=BOT_DEFS.map(d=>freshBot(d[0],d[1],d[2]));this.botsT=0}
 advanceBots(now){
  if(!this.botsT){this.botsT=now;return}
  // Whole-second ticks: every tab snapshot inside the same second carries
  // byte-identical bot state/scores.
  let dt=Math.min(120,Math.floor((now-this.botsT)/1000));
  if(dt<=0)return;this.botsT+=dt*1000;
  let steps=Math.min(480,Math.ceil(dt/.25)),h=dt/steps;
  for(let s=0;s<steps;s++)for(let b of this.bots){
   let eff=energyEffOf(b.slots);
   b.rot=(b.rot||0)+h*.122;
   b.min+=(1+(countId(b.slots,2)*2.8+countId(b.slots,3)*7.5)*eff)*h;
   let empty=b.slots.indexOf(0);
   if(empty>=0){let order=[7,2,1,7,5,4,2,7,10,17];
    let want=order[Math.min(builtCount(b.slots),order.length-1)],wb=BLD_COST[want];
    if(wb&&(!wb[2]||b.tech.includes(wb[2]))&&b.min>=wb[0]&&b.gas>=wb[1]){
     b.min-=wb[0];b.gas-=wb[1];b.slots[empty]=want}}
   if(countId(b.slots,1)){for(let tid of[1,2,10,3,5,4,16,8]){
    if(b.tech.includes(tid))continue;let t=TECH_COST[tid];if(!t)continue;
    if(t[2].every(x=>b.tech.includes(x))&&b.min>=t[0]&&b.gas>=t[1]){
     b.min-=t[0];b.gas-=t[1];b.tech.push(tid)}break}}
   let belt=Math.abs(Math.hypot(b.x,b.y)-BELT_R)<BELT_W/2;
   b.gas+=countId(b.slots,4)*(belt?2.1:1.05)*eff*h;
   if((countId(b.slots,5)||countId(b.slots,6))&&b.gas>0){
    b.gas=Math.max(0,b.gas-h*.05*eff);b.hp=Math.min(1000,b.hp+h*6*eff);
    b.mass=(b.mass||0)+h*eff*(countId(b.slots,5)+countId(b.slots,6)*2)/30;
    let cap=countId(b.slots,6)?12:9,target=Math.min(cap,5+Math.floor(b.mass||0));
    while(b.slots.length<target){b.slots.push(0);b.bldHp.push(100)}}
   b.fuel-=h;
   let d2=b.x*b.x+b.y*b.y||1,d=Math.sqrt(d2),k=-MU/(d2*d);
   b.vx+=k*b.x*h;b.vy+=k*b.y*h;b.x+=b.vx*h;b.y+=b.vy*h;
   if(d<170)b.hp-=h*120;
   if(b.hp<=0||b.fuel<=0)Object.assign(b,freshBot(b.name,Math.random()*6.283,950));
   b.score=scoreOf(b);
  }
 }
 // Server-authoritative display names: a requested name held by another
 // player (active or in the 120s restore window) is incremented
 // (Commander 1 -> Commander 2) instead of duplicated on the leaderboard.
 uniqueName(requested,selfId,now){
  let base=String(requested||'Commander').replace(/[<>&"'\\]/g,'').trim().slice(0,32)||'Commander';
  let taken=new Set([...this.players.values()]
   .filter(v=>v.id!==selfId&&now-v.t<=RESTORE_MS).map(v=>v.name));
  if(!taken.has(base))return base;
  let m=base.match(/^(.*?)\s*(\d+)$/),stem=m?m[1]:base,n=m?+m[2]+1:2;
  while(taken.has(stem+' '+n))n++;
  return stem+' '+n;
 }
 async fetch(req){const cors={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'content-type'};
 if(req.method==='OPTIONS')return new Response(null,{headers:cors});
 let now=Date.now();
 // Keep a 120s restore tombstone so reload/rejoin recovers the same planet;
 // only players synced within 15s are listed/counted as present.
 for(let[k,v]of this.players)if(now-v.t>RESTORE_MS)this.players.delete(k);
 this.events=this.events.filter(e=>now-e.t<30000);
 this.advanceBots(now);
 let spawn=null,restore=null,myEvents=[],replaced=false,stale=false,selfId=null;
 const active=()=>[...this.players.values()].filter(v=>now-v.t<=ACTIVE_MS);
 const hostId=()=>{let a=active().sort((x,y)=>x.spawnIndex-y.spawnIndex);return a.length?a[0].id:null};
 if(this.respawns.size>64)for(let k of this.respawns.keys())if(!this.players.has(k))this.respawns.delete(k);
 if(req.method==='POST'){let p=await req.json();let id=String(p.id).slice(0,40);selfId=id;
  if(p.leave){let ex=this.players.get(id);
   if(ex&&ex.session===String(p.session||''))ex.t=Math.min(ex.t,now-ACTIVE_MS-1);
  }else{
  let existing=this.players.get(id);
  let seq=+p.seq||0;
  // A newer page load (reload / second tab, same persistent playerId) replaces
  // the old connection; the stale session must not keep overwriting state.
  if(existing&&!p.join&&existing.session&&p.session&&p.session!==existing.session){
   replaced=true;
  }else if(existing&&!p.join&&existing.session===String(p.session||'')&&seq&&existing.seq&&seq<=existing.seq){
   // Out-of-order / retried sync from the same session: never roll state
   // backwards; just return the current snapshot.
   stale=true;myEvents=this.events.filter(e=>e.target===id);
  }else if(!existing&&active().length>=MAX_REAL){
   return Response.json({full:true,cap:MAX_REAL,realCount:active().length,players:active().map(v=>extrapolated(v,now)),bots:this.bots,serverTime:now},{status:409,headers:cors});
  }else{
   let used=new Set([...this.players.values()].filter(v=>v.id!==id).map(v=>v.spawnIndex));
   let idx=existing&&existing.spawnIndex!==undefined?existing.spawnIndex:0;
   if(!existing||used.has(idx)){idx=0;while(used.has(idx))idx++}
   let others=[...this.players.values()].filter(v=>v.id!==id);
   if(existing&&p.join&&!p.respawn){
    // Rejoin: server state is authoritative. Ignore the fresh-reset state in
    // the join payload, hand back the stored planet, take over the session.
    // A name the user actually typed (nameDirty) wins if it is free; an
    // untyped shared input must not rename the restored planet.
    if(p.nameDirty&&p.name)existing.name=this.uniqueName(p.name,id,now);
    else existing.name=this.uniqueName(existing.name,id,now);
    restore={...extrapolated(existing,now),index:idx,name:existing.name};
    existing.t=now;existing.session=String(p.session||'').slice(0,40);existing.seq=seq;
   }else{
    if(!existing||p.respawn){
     let rc=(this.respawns.get(id)||0)+(p.respawn?1:0);this.respawns.set(id,rc);
     spawn=spawnFor(idx,others,rc*1.7);
     p.x=spawn.x;p.y=spawn.y;p.vx=spawn.vx;p.vy=spawn.vy;
    }
    for(let ev of (p.events||[]).slice(0,20)){
      if(ev&&ev.type==='damage'&&ev.target&&ev.target!==id)
       this.events.push({id:String(ev.id||'').slice(0,64),type:'damage',
        target:String(ev.target).slice(0,40),dmg:clamp(ev.dmg,0,120,0),
        src:String(ev.src||'').slice(0,24),hx:clamp(ev.hx,-4000,4000,0),
        hy:clamp(ev.hy,-4000,4000,0),from:id,t:now})}
    delete p.events;delete p.respawn;delete p.join;delete p.bots;delete p.nameDirty;
    p.id=id;p.t=now;p.spawnIndex=idx;p.session=String(p.session||'').slice(0,40);p.seq=seq;
    p.name=this.uniqueName(p.name,id,now);
    p.x=clamp(p.x,-4000,4000,0);p.y=clamp(p.y,-4000,4000,0);
    p.vx=clamp(p.vx,-200,200,0);p.vy=clamp(p.vy,-200,200,0);
    p.hp=clamp(p.hp,0,1000,1000);
    p.min=clamp(p.min,0,1e6,130);p.gas=clamp(p.gas,0,1e6,25);
    p.tech=cleanTech(p.tech);p.mass=clamp(p.mass,0,20,0);
    p.fuel=clamp(p.fuel,0,3600,1800);
    p.research=clamp(p.research,0,16,0)|0;p.researchLeft=clamp(p.researchLeft,0,3600,0);
    p.slots=cleanSlots(p.slots);
    p.bldHp=Array.isArray(p.bldHp)?p.bldHp.slice(0,12).map(v=>clamp(v,0,100,100)):p.slots.map(()=>100);
    p.score=scoreOf(p);
    this.players.set(id,p);
   }
   myEvents=this.events.filter(e=>e.target===id);
  }}
 }
 let players=active().map(v=>extrapolated(v,now));
 let self=selfId&&this.players.has(selfId)?extrapolated(this.players.get(selfId),now):null;
 return Response.json({cap:MAX_REAL,realCount:players.length,spawn,restore,replaced,stale,hostId:hostId(),
  you:self?{id:self.id,name:self.name,spawnIndex:self.spawnIndex,age:self.age||0,
   x:self.x,y:self.y,vx:self.vx,vy:self.vy,hp:self.hp,min:self.min,gas:self.gas,score:self.score}:null,
  bots:this.bots,events:myEvents,players,serverTime:now},{headers:cors})}}
export default{async fetch(req,env){const u=new URL(req.url);
let name=u.pathname==='/arena'?'ARENA':(u.pathname.match(/^\/room\/([A-Za-z0-9_-]{1,16})$/)||[])[1];
if(!name)return new Response('planetar api',{headers:{'access-control-allow-origin':'*'}});
let stub=env.ROOMS.get(env.ROOMS.idFromName(name.toUpperCase()));return stub.fetch(req)}}
