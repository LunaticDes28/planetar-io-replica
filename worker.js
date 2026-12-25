const BUILD='2026-12-25-connection-termination-converter';
const MAX_REAL=12,MU=1152000,ACTIVE_MS=15000,RESTORE_MS=120000,BELT_R=1650,BELT_W=420;
const MAX_BODY=16384,EVENT_TTL_MS=30000,MAX_EVENTS=500;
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
function scoreOf(p){return 400+(p.min||0)+(p.gas||0)*2+((p.tech||[]).length)*60+builtCount(p.slots)*25}
function energyEffOf(slots){
 // USER OVERRIDE: Wind Turbine +50/s (vanilla decompile +75/s).
 const cap=countId(slots,7)*50+countId(slots,8)*100+countId(slots,9)*125+countId(slots,16)*20;
 const use=countId(slots,1)*30+countId(slots,2)*30+countId(slots,3)*90+countId(slots,4)*40
  +countId(slots,5)*50+countId(slots,6)*100+countId(slots,10)*10+countId(slots,11)*20
  +countId(slots,12)*20+countId(slots,13)*20+countId(slots,15)*40+countId(slots,17)*20+countId(slots,18)*100;
 return use<=0?1:Math.min(1,cap/use);
}
function publicPlayer(v){
 return{id:v.id,name:v.name,spawnIndex:v.spawnIndex,x:v.x,y:v.y,vx:v.vx,vy:v.vy,
  hp:v.hp,slots:v.slots,bldHp:v.bldHp,min:v.min,gas:v.gas,tech:v.tech,mass:v.mass,
  fuel:v.fuel,research:v.research,researchLeft:v.researchLeft,score:scoreOf(v)};
}
function extrapolated(v,now){
 let age=Math.min(15,Math.max(0,(now-v.t)/1000));
 let pub=publicPlayer(v);
 if(age<.05){pub.age=age;return pub}
 let x=v.x,y=v.y,vx=v.vx,vy=v.vy,steps=Math.ceil(age/.25),h=age/steps;
 for(let i=0;i<steps;i++){let d2=x*x+y*y||1,d=Math.sqrt(d2),k=-MU/(d2*d);vx+=k*x*h;vy+=k*y*h;x+=vx*h;y+=vy*h}
 let out={...pub,x,y,vx,vy,age};
 let eff=energyEffOf(v.slots);
 out.min=(v.min||0)+(1+(countId(v.slots,2)*2.8+countId(v.slots,3)*7.5)*eff)*age;
 let belt=Math.abs(Math.hypot(x,y)-BELT_R)<BELT_W/2;
 // USER OVERRIDE / replica rule: converter gas drain 0.05/s (not vanilla).
 out.gas=Math.max(0,(v.gas||0)+countId(v.slots,4)*(belt?2.1:1.05)*eff*age
  -((countId(v.slots,5)||countId(v.slots,6))?age*.05*eff:0));
 if(countId(v.slots,5)||countId(v.slots,6))out.hp=Math.min(1000,(v.hp||0)+age*6*eff);
 out.score=scoreOf(out);
 if(out.fuel!==undefined)out.fuel=Math.max(0,out.fuel-age);
 if(out.researchLeft!==undefined)out.researchLeft=Math.max(0,out.researchLeft-age);
 return out;
}
function cleanSlots(v){return Array.isArray(v)?v.slice(0,12).map(x=>{x=+x|0;return x>=0&&x<=20?x:0}):Array(5).fill(0)}
function cleanTech(v){return Array.isArray(v)?[...new Set(v.map(x=>+x|0).filter(x=>x>=1&&x<=16))].slice(0,16):[]}
function cleanName(v){return String(v||'Commander').replace(/[<>&"'\\]/g,'').trim().slice(0,32)||'Commander'}
function stateFromPayload(p){
 const slots=cleanSlots(p.slots);
 return{x:clamp(p.x,-4000,4000,0),y:clamp(p.y,-4000,4000,0),
  vx:clamp(p.vx,-200,200,0),vy:clamp(p.vy,-200,200,0),hp:clamp(p.hp,0,1000,1000),
  min:clamp(p.min,0,1e6,130),gas:clamp(p.gas,0,1e6,25),tech:cleanTech(p.tech),
  mass:clamp(p.mass,0,20,0),fuel:clamp(p.fuel,0,3600,1800),
  research:clamp(p.research,0,16,0)|0,researchLeft:clamp(p.researchLeft,0,3600,0),
  slots,bldHp:Array.isArray(p.bldHp)?p.bldHp.slice(0,12).map(v=>clamp(v,0,100,100)):slots.map(()=>100)};
}
function b64url(bytes){let s='';for(let b of bytes)s+=String.fromCharCode(b);
 return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
function randomToken(){let b=new Uint8Array(32);crypto.getRandomValues(b);return b64url(b)}
function randomId(){let b=new Uint8Array(9);crypto.getRandomValues(b);return 'p_'+b64url(b).replace(/[^A-Za-z0-9]/g,'').slice(0,12)}
async function sha256Hex(s){
 let d=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(String(s||'')));
 return[...new Uint8Array(d)].map(b=>b.toString(16).padStart(2,'0')).join('');
}
function constEq(a,b){a=String(a||'');b=String(b||'');let d=a.length^b.length;
 for(let i=0;i<Math.max(a.length,b.length);i++)d|=(a.charCodeAt(i)||0)^(b.charCodeAt(i)||0);return d===0}

const BOT_DEFS=[["Orbitalis",2.2,1050],["Kite",3.8,850],["Drifter",5.4,1250]];
const BLD_COST={1:[50,0,0],2:[50,0,0],4:[75,0,2],5:[75,0,1],7:[25,0,0],10:[125,0,3],17:[250,0,10]};
const TECH_COST={1:[50,0,[]],2:[75,0,[]],3:[100,25,[1]],4:[150,50,[2]],5:[100,50,[2]],16:[50,50,[2]],8:[100,50,[5]],10:[125,50,[1]]};
function freshBot(name,a,r){
 let x=Math.cos(a)*r,y=Math.sin(a)*r;
 return{name,x,y,vx:-Math.sin(a)*Math.sqrt(MU/r),vy:Math.cos(a)*Math.sqrt(MU/r),
  hp:1000,slots:Array(5).fill(0),bldHp:Array(5).fill(100),min:130,gas:25,
  tech:[],mass:0,rot:Math.random()*6,fuel:1800,score:580};
}
const EVENT_RULES={
 bullet:{cap:25,slots:[10,11],range:820},mg:{cap:15,slots:[11],range:820},
 laser:{cap:35,slots:[12],range:870},rocket:{cap:120,slots:[20],range:1350},
 sat:{cap:80,slots:[19],range:1600},collision:{cap:120,slots:null,range:250}};
function normalizeSrc(src){
 src=String(src||'').toLowerCase();
 if(src.includes('collision'))return'collision';
 if(src.includes('machine'))return'mg';
 if(src.includes('sat'))return'sat';
 return src;
}

export class Room{
 constructor(state){
  this.state=state;this.players=new Map();this.events=[];this.eventKeys=new Set();
  this.respawns=new Map();this.closedSessions=new Map();this.bots=BOT_DEFS.map(d=>freshBot(d[0],d[1],d[2]));this.botsT=0;
  this.dirty=new Set();this.dirtyBots=false;this.lastFlush=0;this.lastRollup=0;
  this.stats={polls:0,seqGaps:0,evOk:0,evDrop:0,dbWrites:0,authFail:0,ages:[]};
  this.rate=new Map();this.sql=null;this.room='?';
  try{
   if(state.storage&&state.storage.sql){
    this.sql=state.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS room_meta(
      key TEXT PRIMARY KEY,val TEXT NOT NULL,updated_at INTEGER NOT NULL);
     CREATE TABLE IF NOT EXISTS players(
      id TEXT PRIMARY KEY,token_hash TEXT NOT NULL,session TEXT NOT NULL,
      seq INTEGER NOT NULL,spawn_idx INTEGER NOT NULL,
      respawn_cnt INTEGER NOT NULL DEFAULT 0,name TEXT NOT NULL,
      state_json TEXT NOT NULL,last_seen INTEGER NOT NULL,left_at INTEGER);
     CREATE TABLE IF NOT EXISTS events(
      ev_id TEXT NOT NULL,from_id TEXT NOT NULL,target_id TEXT NOT NULL,
      payload_json TEXT NOT NULL,created_at INTEGER NOT NULL,
      PRIMARY KEY(from_id,ev_id));
     CREATE INDEX IF NOT EXISTS idx_events_target ON events(target_id,created_at);`);
    this.loadSql();
   }
  }catch(e){this.sql=null;this.log('sql_init_fail',{reason:String(e&&e.message||e).slice(0,160)})}
 }
 log(ev,fields={}){
  try{console.log(JSON.stringify({ev,room:this.room,build:BUILD,...fields}))}catch(e){}
 }
 loadSql(){
  let now=Date.now();
  for(let row of this.sql.exec('SELECT * FROM players WHERE last_seen>?',now-RESTORE_MS)){
   try{
    let s=JSON.parse(row.state_json);
    let p={...s,id:row.id,name:row.name,spawnIndex:row.spawn_idx,t:row.last_seen,
     session:row.session,seq:row.seq,tokenHash:row.token_hash,
     leftAt:row.left_at||0,closedSession:row.left_at?row.session:''};
    p.score=scoreOf(p);this.players.set(p.id,p);
    this.respawns.set(p.id,row.respawn_cnt||0);
   }catch(e){}
  }
  for(let row of this.sql.exec("SELECT val FROM room_meta WHERE key='bots'")){
   try{let b=JSON.parse(row.val);if(Array.isArray(b.bots)&&b.bots.length===3){
    this.bots=b.bots;this.botsT=b.botsT||0}}catch(e){}
  }
  for(let row of this.sql.exec('SELECT * FROM events WHERE created_at>? ORDER BY created_at',now-EVENT_TTL_MS)){
   try{let e=JSON.parse(row.payload_json);this.events.push(e);
    this.eventKeys.add(row.from_id+'\0'+row.ev_id)}catch(e){}
  }
 }
 flushSql(force=false){
  if(!this.sql)return;
  let now=Date.now();
  if(!force&&now-this.lastFlush<5000)return;
  if(!force&&!this.dirty.size&&!this.dirtyBots)return;
  try{
   for(let id of this.dirty){
    let p=this.players.get(id);
    if(!p){this.sql.exec('DELETE FROM players WHERE id=?',id);this.stats.dbWrites++;continue}
    let s=publicPlayer(p);delete s.id;delete s.name;delete s.spawnIndex;delete s.score;
    this.sql.exec(`INSERT INTO players(id,token_hash,session,seq,spawn_idx,respawn_cnt,name,state_json,last_seen,left_at)
      VALUES(?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET token_hash=excluded.token_hash,session=excluded.session,
      seq=excluded.seq,spawn_idx=excluded.spawn_idx,respawn_cnt=excluded.respawn_cnt,
      name=excluded.name,state_json=excluded.state_json,last_seen=excluded.last_seen,left_at=excluded.left_at`,
      p.id,p.tokenHash||'',p.session||'',p.seq||0,p.spawnIndex||0,this.respawns.get(p.id)||0,
      p.name,JSON.stringify(s),p.t,p.leftAt||null);
    this.stats.dbWrites++;
   }
   if(this.dirtyBots){
    this.sql.exec(`INSERT INTO room_meta(key,val,updated_at) VALUES('bots',?,?)
      ON CONFLICT(key) DO UPDATE SET val=excluded.val,updated_at=excluded.updated_at`,
      JSON.stringify({bots:this.bots,botsT:this.botsT}),now);
    this.stats.dbWrites++;
   }
   this.sql.exec('DELETE FROM players WHERE last_seen<?',now-RESTORE_MS);
   this.sql.exec('DELETE FROM events WHERE created_at<?',now-EVENT_TTL_MS);
   this.dirty.clear();this.dirtyBots=false;this.lastFlush=now;
  }catch(e){this.log('sql_flush_fail',{reason:String(e&&e.message||e).slice(0,160)})}
 }
 async scheduleAlarm(now){
  try{
   if(!this.state.storage||!this.state.storage.setAlarm)return;
   let hasActive=[...this.players.values()].some(v=>now-v.t<=ACTIVE_MS);
   let tomb=[...this.players.values()].filter(v=>now-v.t>ACTIVE_MS&&now-v.t<=RESTORE_MS)
    .sort((a,b)=>a.t-b.t)[0];
   if(hasActive)await this.state.storage.setAlarm(now+15000);
   else if(tomb)await this.state.storage.setAlarm(Math.min(now+120000,tomb.t+RESTORE_MS));
  }catch(e){}
 }
 async alarm(){
  let now=Date.now();this.cleanup(now);this.advanceBots(now);this.flushSql(true);
  this.maybeRollup(now,true);await this.scheduleAlarm(now);
 }
 cleanup(now){
  for(let[k,v]of this.players)if(now-v.t>RESTORE_MS){
   this.players.delete(k);this.dirty.add(k);this.log('expire',{id:k,activeN:this.active(now).length})}
  this.events=this.events.filter(e=>now-e.t<EVENT_TTL_MS);
  if(this.events.length>MAX_EVENTS)this.events=this.events.slice(-MAX_EVENTS);
  this.eventKeys=new Set(this.events.map(e=>e.from+'\0'+e.id));
  for(let[k,v]of this.rate)if(now-v.t>60000)this.rate.delete(k);
  for(let[k,exp]of this.closedSessions)if(now>exp)this.closedSessions.delete(k);
 }
 active(now){return[...this.players.values()].filter(v=>now-v.t<=ACTIVE_MS&&!v.leftAt)}
 maybeRollup(now,force=false){
  if(!force&&now-this.lastRollup<60000)return;
  if(!this.lastRollup&&!force){this.lastRollup=now;return}
  this.lastRollup=now;
  let ages=this.stats.ages.slice(-500).sort((a,b)=>a-b);
  let q=p=>ages.length?ages[Math.min(ages.length-1,Math.floor(p*ages.length))]:0;
  this.log('rollup',{activeN:this.active(now).length,wsOpen:0,polls:this.stats.polls,
   seqGaps:this.stats.seqGaps,ageP50:q(.5),ageP95:q(.95),ageMax:ages.length?ages[ages.length-1]:0,
   evOk:this.stats.evOk,evDrop:this.stats.evDrop,dbWrites:this.stats.dbWrites,
   authFail:this.stats.authFail,botLagMs:this.botsT?Math.max(0,now-this.botsT):0});
  this.stats={polls:0,seqGaps:0,evOk:0,evDrop:0,dbWrites:0,authFail:0,ages:[]};
 }
 advanceBots(now){
  if(!this.botsT){this.botsT=now;this.dirtyBots=true;return}
  let dt=Math.min(120,Math.floor((now-this.botsT)/1000));
  if(dt<=0)return;this.botsT+=dt*1000;this.dirtyBots=true;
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
 uniqueName(requested,selfId,now){
  let base=cleanName(requested);
  // Only ACTIVE connections reserve a name. A left/inactive restore tombstone
  // keeps its planet for 120s but must not force AKSFSW -> AKSFSW 2/3.
  let taken=new Set([...this.players.values()]
   .filter(v=>v.id!==selfId&&now-v.t<=ACTIVE_MS&&!v.leftAt).map(v=>v.name));
  if(!taken.has(base))return base;
  let m=base.match(/^(.*?)\s*(\d+)$/),stem=m?m[1]:base,n=m?+m[2]+1:2;
  while(taken.has(stem+' '+n))n++;
  return stem+' '+n;
 }
 bucket(key,now,limit,amount){
  let b=this.rate.get(key);
  if(!b||now-b.t>=1000){b={t:now,n:0};this.rate.set(key,b)}
  if(b.n+amount>limit)return false;
  b.n+=amount;return true;
 }
 acceptEvents(p,attacker,now){
  let list=Array.isArray(p.events)?p.events.slice(0,20):[];
  for(let ev of list){
   let drop=reason=>{this.stats.evDrop++;this.log('ev_drop',{id:attacker.id,reason})};
   if(!ev||ev.type!=='damage'||!ev.id||!ev.target){drop('shape');continue}
   let evId=String(ev.id).slice(0,64),targetId=String(ev.target).slice(0,40);
   let src=normalizeSrc(ev.src),rule=EVENT_RULES[src];
   let key=attacker.id+'\0'+evId;
   if(!rule){drop('src');continue}
   if(this.eventKeys.has(key)){drop('dup');continue}
   if(targetId===attacker.id){drop('self');continue}
   let target=this.players.get(targetId);
   if(!target||now-target.t>ACTIVE_MS||target.leftAt){drop('target_inactive');continue}
   if(rule.slots&&!rule.slots.some(id=>attacker.slots.includes(id))){drop('no_weapon');continue}
   let dmg=clamp(ev.dmg,0,rule.cap,0);
   if(dmg<=0){drop('dmg');continue}
   let a=extrapolated(attacker,now),t=extrapolated(target,now);
   let dist=Math.hypot(a.x-t.x,a.y-t.y);
   if(dist>rule.range){drop('range');continue}
   let hx=clamp(ev.hx,-4000,4000,t.x),hy=clamp(ev.hy,-4000,4000,t.y);
   if(Math.hypot(hx-t.x,hy-t.y)>200){drop('impact');continue}
   if(!this.bucket('ev:'+attacker.id,now,8,1)){drop('rate_events');continue}
   if(!this.bucket('pair:'+attacker.id+'>'+targetId,now,120,dmg)){drop('rate_pair_dmg');continue}
   if(!this.bucket('recv:'+targetId,now,300,dmg)){drop('rate_recv_dmg');continue}
   let out={id:evId,type:'damage',target:targetId,dmg,src,hx,hy,from:attacker.id,t:now};
   this.events.push(out);this.eventKeys.add(key);this.stats.evOk++;
   if(this.events.length>MAX_EVENTS)this.events=this.events.slice(-MAX_EVENTS);
   if(this.sql){try{
    this.sql.exec(`INSERT OR IGNORE INTO events(ev_id,from_id,target_id,payload_json,created_at)
      VALUES(?,?,?,?,?)`,evId,attacker.id,targetId,JSON.stringify(out),now);
    this.stats.dbWrites++;
   }catch(e){}}
  }
 }
 snapshot(now,selfId=null,extra={}){
  let players=this.active(now).map(v=>extrapolated(v,now));
  let self=selfId&&this.players.has(selfId)?extrapolated(this.players.get(selfId),now):null;
  let host=this.active(now).sort((a,b)=>a.spawnIndex-b.spawnIndex)[0];
  return{build:BUILD,cap:MAX_REAL,realCount:players.length,hostId:host?host.id:null,
   you:self?{...self}:null,bots:this.bots,players,serverTime:now,...extra};
 }
 async fetch(req){
  const cors={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS',
   'access-control-allow-headers':'content-type'};
  if(req.method==='OPTIONS')return new Response(null,{headers:cors});
  let url=new URL(req.url);
  this.room=url.pathname==='/arena'?'ARENA':decodeURIComponent(url.pathname.split('/').pop()||'?').toUpperCase();
  let now=Date.now();this.cleanup(now);this.advanceBots(now);this.maybeRollup(now);
  if(req.method!=='POST'){
   this.flushSql(false);
   return Response.json(this.snapshot(now,null,{spawn:null,restore:null,replaced:false,stale:false,events:[]}),{headers:cors});
  }
  this.stats.polls++;
  let len=+req.headers.get('content-length')||0;
  if(len>MAX_BODY)return Response.json({error:'body_too_large'},{status:413,headers:cors});
  let p;
  try{p=await req.json()}catch(e){
   return Response.json({error:'bad_json'},{status:400,headers:cors})}
  if(!p||typeof p!=='object'||Array.isArray(p))
   return Response.json({error:'bad_body'},{status:400,headers:cors});
  let session=String(p.session||'').slice(0,64);
  let seq=Math.max(0,Math.floor(+p.seq||0));
  if(!session){
   this.log('auth_fail',{reason:'missing_session'});
   return Response.json({error:'missing_session',authFail:true},{status:400,headers:cors});
  }
  let suppliedId=String(p.id||'').slice(0,40);
  if(!p.leave&&(this.closedSessions.has(suppliedId+'\0'+session)||this.closedSessions.has('\0'+session))){
   this.log('stale',{id:suppliedId,sess:session,seq,reason:'terminated_session'});
   return Response.json(this.snapshot(now,null,{spawn:null,restore:null,replaced:true,
    stale:true,events:[]}),{headers:cors});
  }
  let existing=suppliedId?this.players.get(suppliedId):null;
  let token=String(p.token||'').slice(0,128);
  let issuedToken=null;

  // Session-only leave/terminate: join was still in flight, client never
  // learned its server id/token. The unguessable session id identifies the
  // zombie record (if the join landed first) and blocks it if it lands later.
  if(p.leave&&!suppliedId){
   this.closedSessions.set('\0'+session,now+RESTORE_MS);
   let zombie=[...this.players.values()].find(v=>v.session===session);
   if(zombie){
    if(p.terminate){this.players.delete(zombie.id);this.respawns.delete(zombie.id);
     this.dirty.add(zombie.id);this.log('terminate',{id:zombie.id,seq,activeN:this.active(now).length})}
    else{zombie.leftAt=now;zombie.closedSession=session;
     zombie.t=Math.min(zombie.t,now-ACTIVE_MS-1);this.dirty.add(zombie.id);
     this.log('leave',{id:zombie.id,seq,activeN:this.active(now).length})}
    this.flushSql(true);await this.scheduleAlarm(now);
   }
   return Response.json(this.snapshot(now,null,{spawn:null,restore:null,replaced:false,stale:false,events:[]}),{headers:cors});
  }
  // Leave: authenticated, session-bound, and closed sessions cannot resurrect.
  if(p.leave){
   if(!existing||!token||!existing.tokenHash||
      !constEq(await sha256Hex(token),existing.tokenHash)||existing.session!==session){
    this.stats.authFail++;this.log('auth_fail',{id:suppliedId,reason:'leave'});
    return Response.json({error:'auth_fail',authFail:true},{status:403,headers:cors});
   }
   this.closedSessions.set(existing.id+'\0'+session,now+RESTORE_MS);
   if(p.terminate){
    // Explicit termination (menu / mode switch): delete the record now so
    // name, spawn and leaderboard slot are freed immediately, not on expiry.
    // closedSessions stops an in-flight join/sync resurrecting it.
    let deadId=existing.id;
    this.players.delete(deadId);this.respawns.delete(deadId);
    this.dirty.add(deadId);this.flushSql(true);await this.scheduleAlarm(now);
    this.log('terminate',{id:deadId,sess:session,seq,activeN:this.active(now).length});
   }else{
    existing.leftAt=now;existing.closedSession=session;
    existing.t=Math.min(existing.t,now-ACTIVE_MS-1);
    this.dirty.add(existing.id);this.flushSql(true);await this.scheduleAlarm(now);
    this.log('leave',{id:existing.id,sess:session,seq,activeN:this.active(now).length});
   }
   return Response.json(this.snapshot(now,null,{spawn:null,restore:null,replaced:false,stale:false,events:[]}),{headers:cors});
  }

  // Authenticate an existing identity. Unknown / legacy identities are never
  // trusted from a client-chosen id: join issues a fresh server id + token.
  if(existing){
   if(!token||!existing.tokenHash||!constEq(await sha256Hex(token),existing.tokenHash)){
    this.stats.authFail++;this.log('auth_fail',{id:suppliedId,reason:existing.tokenHash?'token':'legacy_no_token'});
    return Response.json({error:'auth_fail',authFail:true,resetIdentity:true},
     {status:403,headers:cors});
   }
  }else if(!p.join){
   this.stats.authFail++;this.log('auth_fail',{id:suppliedId,reason:'unknown_nonjoin'});
   return Response.json({error:'auth_fail',authFail:true,resetIdentity:true},
    {status:403,headers:cors});
  }

  if(existing&&p.join&&existing.closedSession&&session===existing.closedSession){
   this.log('stale',{id:existing.id,sess:session,seq,reason:'closed_session_join'});
   return Response.json(this.snapshot(now,existing.id,{spawn:null,restore:null,replaced:true,
    stale:true,events:[]}),{headers:cors});
  }
  let isNew=!existing;
  let id=existing?existing.id:null;
  let activeNow=this.active(now);
  let existingActive=existing&&now-existing.t<=ACTIVE_MS&&!existing.leftAt;
  if((isNew||(p.join&&!existingActive))&&activeNow.length>=MAX_REAL){
   this.log('full',{id:id||'',activeN:activeNow.length});
   return Response.json(this.snapshot(now,id,{full:true,spawn:null,restore:null,
    replaced:false,stale:false,events:[]}),{status:409,headers:cors});
  }

  if(existing&&!p.join){
   if(existing.closedSession&&session===existing.closedSession){
    this.log('stale',{id,sess:session,seq,reason:'closed_session'});
    return Response.json(this.snapshot(now,id,{spawn:null,restore:null,replaced:true,
     stale:true,events:this.events.filter(e=>e.target===id)}),{headers:cors});
   }
   if(session!==existing.session){
    this.log('replace',{id,sess:session,seq,reason:'old_session_sync'});
    return Response.json(this.snapshot(now,id,{spawn:null,restore:null,replaced:true,
     stale:false,events:this.events.filter(e=>e.target===id)}),{headers:cors});
   }
   if(seq&&existing.seq&&seq<=existing.seq){
    this.stats.seqGaps++;
    return Response.json(this.snapshot(now,id,{spawn:null,restore:null,replaced:false,
     stale:true,events:this.events.filter(e=>e.target===id)}),{headers:cors});
   }
   if(existing.seq&&seq>existing.seq+1)this.stats.seqGaps+=seq-existing.seq-1;
  }

  let spawn=null,restore=null;
  if(isNew){
   id=randomId();
   while(this.players.has(id))id=randomId();
   issuedToken=randomToken();
   existing={id,tokenHash:await sha256Hex(issuedToken),session,seq:0,spawnIndex:0,
    name:'Commander',t:now,leftAt:0,closedSession:'',...stateFromPayload(p)};
   this.players.set(id,existing);
  }

  let used=new Set(this.active(now).filter(v=>v.id!==id).map(v=>v.spawnIndex));
  let idx=existing.spawnIndex!==undefined?existing.spawnIndex:0;
  if(isNew||used.has(idx)){idx=0;while(used.has(idx))idx++}
  existing.spawnIndex=idx;
  let others=[...this.players.values()].filter(v=>v.id!==id);

  if(!isNew&&p.join&&!p.respawn){
   // Commit extrapolated restore state before responding: no snap-back for
   // other tabs polling before this client's next sync.
   let ex=extrapolated(existing,now);
   Object.assign(existing,{x:ex.x,y:ex.y,vx:ex.vx,vy:ex.vy,hp:ex.hp,min:ex.min,
    gas:ex.gas,fuel:ex.fuel,researchLeft:ex.researchLeft});
   if(p.nameDirty&&p.name)existing.name=this.uniqueName(p.name,id,now);
   else existing.name=this.uniqueName(existing.name,id,now);
   existing.t=now;existing.session=session;existing.seq=seq;
   existing.leftAt=0;existing.closedSession='';
   restore={...extrapolated(existing,now),index:idx,name:existing.name};
   this.log('restore',{id,sess:session,seq,activeN:this.active(now).length});
  }else{
   let st=stateFromPayload(p);
   if(isNew||p.respawn){
    let rc=(this.respawns.get(id)||0)+(p.respawn?1:0);this.respawns.set(id,rc);
    spawn=spawnFor(idx,others,rc*1.7);
    st.x=spawn.x;st.y=spawn.y;st.vx=spawn.vx;st.vy=spawn.vy;
    if(p.respawn)this.log('respawn',{id,sess:session,seq,activeN:this.active(now).length});
   }
   let oldName=existing.name;
   Object.assign(existing,st,{id,t:now,session,seq,spawnIndex:idx,leftAt:0,closedSession:''});
   existing.name=this.uniqueName(p.name||existing.name,id,now);
   if(!isNew&&p.join&&oldName&&existing.name!==oldName)
    this.log('rename',{id,sess:session,seq,activeN:this.active(now).length});
   if(isNew)this.log('join',{id,sess:session,seq,activeN:this.active(now).length});
   this.acceptEvents(p,existing,now);
  }
  existing.score=scoreOf(existing);
  this.dirty.add(id);
  this.flushSql(!!(isNew||p.join||p.respawn));
  await this.scheduleAlarm(now);
  let selfAge=0;
  let out=this.snapshot(now,id,{spawn,restore,replaced:false,stale:false,
   events:this.events.filter(e=>e.target===id),
   ...(issuedToken?{authToken:issuedToken}:{})});
  if(out.you)selfAge=out.you.age||0;
  this.stats.ages.push(selfAge);
  return Response.json(out,{headers:cors});
 }
}
export default{async fetch(req,env){const u=new URL(req.url);
let name=u.pathname==='/arena'?'ARENA':(u.pathname.match(/^\/room\/([A-Za-z0-9_-]{1,16})$/)||[])[1];
if(!name)return Response.json({service:'planetar api',build:BUILD},
 {headers:{'access-control-allow-origin':'*'}});
let stub=env.ROOMS.get(env.ROOMS.idFromName(name.toUpperCase()));return stub.fetch(req)}}
