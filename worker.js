const BUILD='2026-12-27-beta1-moon12';
const PROTO_VER=9,MIN_PROTO_VER=9; // proto5: gravity g=558/r^0.7+7exp(-(r-575)/420), upgrade costs, bot battle AI; old clients 426 reloadRequired, arena never killed
const MAX_REAL=999,SUN_R=1400,MAX_SLOTS=15,FAR_R=50000,FAR_RAMP=1500,FAR_DPS=100;
function farDps(d){let t=Math.max(0,Math.min(1,(d-FAR_R)/FAR_RAMP));return FAR_DPS*t*t*(3-2*t)} // parity client: smoothstep 0@6000 -> 50@6750 -> 100@7500+
const SLOT_MASS=[15625,22799,32812,46136,63244,84610,110706,142005,178981,222106,271854],ACTIVE_MS=15000,RESTORE_MS=120000,IDLE_MS=300000,BELT_R=11000,BELT_W=1600;
const MOMENTUM_INERTIA=4/3; // parity client escape-favored: gravity/I=0.75x accumulation, thruster full raw, thrust/(g/I)=1.333x old
function gravG(r){r=Math.max(1,r);return 470/Math.pow(r,.7)+50.6*Math.exp(-Math.max(0,r-575)/170)}
const SOLAR_BODIES=[{name:'Mercury',orbit:2800,r:260,density:1.4,phase:.7},{name:'Venus',orbit:4000,r:340,density:1.1,phase:2.4},{name:'Mars',orbit:9000,r:300,density:.9,phase:4.1},{name:'Jupiter',orbit:15000,r:900,density:.35,phase:1.2},{name:'Saturn',orbit:22000,r:800,density:.3,phase:5.3},{name:'Uranus',orbit:30000,r:620,density:.45,phase:3.0},{name:'Neptune',orbit:40000,r:600,density:.5,phase:.2}];
function bodyPosOf(b,t){let period=240*Math.pow(b.orbit/850,1.5);let a=b.phase+6.283185307*(t/period);return{x:Math.cos(a)*b.orbit,y:Math.sin(a)*b.orbit}}
const MOONS_OF=Array.from({length:6},(_,i)=>({orbit:6000+i*4800,r:48,density:1.1,phase:i*1.07,period:240*Math.pow((6000+i*4800)/850,1.5)}));
function planetGravOf(x,y,t){let gx=0,gy=0;for(let b of SOLAR_BODIES){let bp=bodyPosOf(b,t),dx=bp.x-x,dy=bp.y-y,dd=Math.hypot(dx,dy)||1,influence=b.r*7; // parity client planetGrav: mu=density*r^3*0.0125 tapered, influence r*7
 if(dd<influence){let mu=b.density*Math.pow(b.r,3)*.0125;let g=mu/(Math.max(dd,b.r)*Math.max(dd,b.r))*(1-dd/influence*.35);gx+=dx/dd*g;gy+=dy/dd*g}}
 for(let m of MOONS_OF){let a=m.phase+6.283185307*(t/m.period),dx=Math.cos(a)*m.orbit-x,dy=Math.sin(a)*m.orbit-y,dd=Math.hypot(dx,dy)||1,influence=m.r*7; // roaming moon gravity parity; owned moons client-side only
  if(dd<influence){let mu=m.density*Math.pow(m.r,3)*.0125;let g=mu/(Math.max(dd,m.r)*Math.max(dd,m.r))*(1-dd/influence*.35);gx+=dx/dd*g;gy+=dy/dd*g}}
 return[gx,gy]}
function circVel(r){return Math.sqrt(gravG(r)*r/MOMENTUM_INERTIA)}
function thrustAccel(x,y,count,mass){let r=Math.max(SUN_R+50,Math.hypot(x,y));
 let R=radiusOf({mass:mass||0}),inertia=Math.pow(Math.max(.6,R*R/2500),-.25);
 return 7.9*Math.min(2,Math.sqrt(Math.max(1,count)))*Math.max(.65,Math.min(1.65,Math.sqrt(1200/r)))*inertia} // parity client peak+inertia; spool at call site // idle/background tab remains in arena+leaderboard up to 30m // parity with client big map
const MAX_BODY=16384,EVENT_TTL_MS=30000,MAX_EVENTS=500,ROLLUP_MS=60000;
// Spawn crowding design: controlled annulus, multiple radius lanes scaled by
// population (not one narrow orbit), golden-angle candidate search maximising
// minimum distance to existing planets/bots, sun/belt clearance, matched
// circular velocity sqrt(g*r), g=gravG(r) tangential; lanes >=1250-60=1190 periapsis >> SUN_R+margin.
function spawnLanes(count){return count<=4?[5800,6400,7000]:count<=8?[5600,6130,6670,7200]:[5600,6000,6400,6800,7200]}
function spawnFor(index,others,seed=0){
 others=others||[];let lanes=spawnLanes(others.length+1),best=null;
 for(let k=0;k<144;k++){
  let a=seed+index*2.399963+k*2.399963; // golden angle: candidates never cluster
  let r=lanes[(index+k)%lanes.length]+Math.sin(seed*7+k*1.7)*60;
  let x=Math.cos(a)*r,y=Math.sin(a)*r;
  let minD=1e9;for(let o of others){let d=Math.hypot(x-(o.x||0),y-(o.y||0));if(d<minD)minD=d}
  if(!others.length)minD=9999;
  let beltPen=Math.max(0,350-Math.abs(r-BELT_R))*.5;
  let score=minD-beltPen;
  let cand={index,angle:a,radius:r,x,y,vx:-Math.sin(a)*circVel(r),vy:Math.cos(a)*circVel(r),minSeparation:minD,score};
  if(!best||score>best.score)best=cand;
  if(k>=lanes.length&&minD>=750&&beltPen===0)return cand; // tried every lane, well separated
 }
 return best;
}
const clamp=(v,a,b,d)=>{v=+v;return Number.isFinite(v)?Math.max(a,Math.min(b,v)):d};
const countId=(slots,id)=>(slots||[]).filter(x=>x===id).length;
const isMoonIdx=(moonSlots,i)=>Array.isArray(moonSlots)&&moonSlots.includes(i);
const countAt=(slots,moonSlots,id,moon)=>(slots||[]).filter((x,i)=>x===id&&isMoonIdx(moonSlots,i)===!!moon).length;
const mineralRateOf=(slots,moonSlots)=>countAt(slots,moonSlots,2,false)*2.8+countAt(slots,moonSlots,2,true)*4.2+countAt(slots,moonSlots,3,false)*7.5+countAt(slots,moonSlots,3,true)*11.25;
const gasRateOf=(slots,moonSlots,belt)=>countAt(slots,moonSlots,4,false)*(belt?2.1:1.05)+countAt(slots,moonSlots,4,true)*(belt?1.26:0.63);
const collectorFactorOf=(slots,moonSlots)=>countAt(slots,moonSlots,18,false)+countAt(slots,moonSlots,18,true)*1.5;
const batteryCapOf=(slots,moonSlots)=>(slots||[]).reduce((t,id,i)=>t+((id===14||id===34)?(id===34?12000:5000)*(isMoonIdx(moonSlots,i)?.8:1):0),0);
const batteryCountOf=slots=>countId(slots,14)+countId(slots,34);
const builtCount=slots=>(slots||[]).filter(Boolean).length;
function scoreOf(p){
 let econ=Math.sqrt(Math.max(0,p.min||0))*8+Math.sqrt(Math.max(0,p.gas||0))*12;
 let growth=Math.max(0,(p.slots||[]).length-5)*400+Math.log2(Math.max(1,(p.mass||15626)/15626))*300;
 return Math.floor(1000+econ+builtCount(p.slots)*150+((p.tech||[]).length)*250+growth+(p.discScore||0))}
function slotLevel(mass){mass=Math.max(0,mass||0);let lvl=0;while(lvl<SLOT_MASS.length-1&&mass>=SLOT_MASS[lvl+1])lvl++;let cur=SLOT_MASS[lvl],next=SLOT_MASS[lvl+1];return{slots:5+lvl,frac:next===undefined?1:Math.max(0,Math.min(1,(mass-cur)/(next-cur)))}}
function radiusOf(p){let m=Number.isFinite(p&&p.mass)?p.mass:15625;return Math.min(200,50*Math.pow(Math.max(15625,m)/15625,0.4853))}
function segCircleT(x1,y1,x2,y2,r){let dx=x2-x1,dy=y2-y1,l2=dx*dx+dy*dy,c=x1*x1+y1*y1-r*r;if(c<=0)return 0;if(l2<1e-9)return null;let bq=2*(x1*dx+y1*dy),disc=bq*bq-4*l2*c;if(disc<0)return null;let te=(-bq-Math.sqrt(disc))/(2*l2);return te>=0&&te<=1?te:null}
function sunTouch(p,px,py){let R=SUN_R+radiusOf(p);return Math.hypot(p.x,p.y)<=R||segCircleT(px,py,p.x,p.y,R)!==null} // visual SUN_R + planet radius: touching is death
function geoTotalOf(n){let t=0;for(let i=1;i<=n;i++)t+=180*Math.pow(.8,Math.pow(i-1,1.4));return t} // geothermal count decay parity client: marginal 180/144/100/64
function geoTotalSplitOf(slots,moonSlots){let pn=countAt(slots,moonSlots,21,false),mn=countAt(slots,moonSlots,21,true),t=0;for(let i=1;i<=pn;i++)t+=180*Math.pow(.8,Math.pow(i-1,1.4));for(let i=pn+1;i<=pn+mn;i++)t+=90*Math.pow(.8,Math.pow(i-1,1.4));return t}
function energyCapOf(slots,x,y,hp,moonSlots){let d=Math.hypot(x||0,y||0),solar=60+200*Math.max(0,Math.min(1,(3600-d)/2800));
 return countAt(slots,moonSlots,7,false)*75+countAt(slots,moonSlots,7,true)*25+countAt(slots,moonSlots,8,false)*100+countAt(slots,moonSlots,8,true)*35+countAt(slots,moonSlots,9,false)*125+countAt(slots,moonSlots,9,true)*45+countAt(slots,moonSlots,16,false)*solar+countAt(slots,moonSlots,16,true)*solar*1.5+geoTotalSplitOf(slots,moonSlots)}
function energyUseOf(slots){return countId(slots,1)*30+countId(slots,2)*30+countId(slots,3)*90+countId(slots,4)*40
 +countId(slots,5)*50+countId(slots,6)*100+countId(slots,10)*10+countId(slots,11)*20
 +countId(slots,12)*20+countId(slots,13)*20+countId(slots,15)*40+countId(slots,17)*20+countId(slots,18)*100+countId(slots,22)*60+countId(slots,28)*60+countId(slots,29)*40+countId(slots,30)*40+countId(slots,31)*30+countId(slots,32)*50}
const ROCKET_SPIKE=600; // parity client: rocket launch consumes 600mAs battery spike charge, Battery required
function rocketSpikeReady(b){return batteryCountOf(b.slots)>0&&(b.batteryCharge||0)>=ROCKET_SPIKE}
function energyEffOf(slots,x,y,hp,moonSlots){const cap=energyCapOf(slots,x,y,hp,moonSlots),use=energyUseOf(slots);
 return use<=0?1:Math.min(1,cap/use)}
function publicPlayer(v){
 return{id:v.id,name:v.name,team:Number.isInteger(v.team)?v.team:-1,spawnIndex:v.spawnIndex,x:v.x,y:v.y,vx:v.vx,vy:v.vy,
  hp:v.hp,slots:v.slots,moonSlots:v.moonSlots||[],moonAng:v.moonAng??null,moonPhase:v.moonPhase??null,moonHp:v.moonHp??null,bldHp:(v.slots||[]).map(()=>100),min:v.min,gas:v.gas,shieldOn:!!v.shieldOn,tech:v.tech,upg:v.upg||[],mass:v.mass,
  fuel:v.fuel,sats:v.sats||[],discovered:v.discovered||[],specialRes:v.specialRes||{},battleScore:v.battleScore||0,discScore:v.discScore||0,aimAng:v.aimAng??null,aimPoint:v.aimPoint||null,joinedAt:v.joinedAt||v.t,research:v.research,researchLeft:v.researchLeft,upgFrom:v.upgFrom||0,upgTo:v.upgTo||0,upgChoice:v.upgChoice||{},upgLeft:v.upgLeft||0,idle:!!v.idle,respawnProg:v.respawnProg||{spent:0,milestones:0,pendingMass:0,pendingPreMass:0,pendingDeathSlots:5,pendingTech:[]},score:scoreOf(v)};
}
function extrapolated(v,now){
 let age=Math.min(IDLE_MS/1000,Math.max(0,(now-v.t)/1000));
 let pub=publicPlayer(v);
 if(age<.05){pub.age=age;return pub}
 let x=v.x,y=v.y,vx=v.vx,vy=v.vy,steps=Math.min(7200,Math.ceil(age/.25)),h=age/steps;
 let hp=v.hp||0,dead=hp<=0,aliveAge=0,sunHit=SUN_R+radiusOf(v);
 if(dead){pub.age=0;pub.hp=0;return pub} // DEAD: frozen position/economy/fuel/research/upgrade, leaderboard hp<=0 excluded client
 for(let i=0;i<steps;i++){let px0=x,py0=y,d=Math.hypot(x,y)||1,k=-gravG(d)/(d*MOMENTUM_INERTIA);
  vx+=k*x*h;vy+=k*y*h;x+=vx*h;y+=vy*h;aliveAge=(i+1)*h;
  if(Math.hypot(x,y)<=sunHit||segCircleT(px0,py0,x,y,sunHit)!==null){hp=0;dead=true;break} // surface touching sun (<=SUN_R+radius) dies, swept, no pass-through
  {let fd=farDps(Math.hypot(x,y));if(fd>0){hp=Math.max(0,hp-fd*h);if(hp<=0){dead=true;break}}}}
 let out={...pub,x,y,vx,vy,age};
 let eff=energyEffOf(v.slots,v.x,v.y,v.hp,v.moonSlots),ea=dead?aliveAge:age; // economy only while alive
 out.min=Math.max(0,(v.min||0)+(1+mineralRateOf(v.slots,v.moonSlots)*eff)*ea-((countId(v.slots,28)&&v.shieldOn)?4*ea:0));
 out.shieldOn=!!(countId(v.slots,28)&&(v.shieldOn?out.min>0:out.min>=20)); // hysteresis off0/on20, extractor cannot flicker shield
 let belt=Math.abs(Math.hypot(x,y)-BELT_R)<BELT_W/2;
 out.gas=Math.max(0,(v.gas||0)+gasRateOf(v.slots,v.moonSlots,belt)*eff*ea
  -((countId(v.slots,5)||countId(v.slots,6))?ea*.05*eff:0));
 out.hp=hp;
 if(!dead&&(countId(v.slots,5)||countId(v.slots,6))&&out.gas>0){
  out.hp=Math.min(1000+25*Math.max(0,Math.min(15,(out.slots||[]).length)-5),out.hp+ea*((out.slots||[]).includes(6)?22:15)*eff); // converter heal, never resurrects dead
  out.mass=Math.min(271854,(v.mass||15626)+ea*eff*(countId(v.slots,5)*250+countId(v.slots,6)*370));
  let target=slotLevel(out.mass).slots;
  out.slots=[...(v.slots||[])];
  while(out.slots.length<target)out.slots.push(0)}
 out.score=scoreOf(out);
 if(out.fuel!==undefined)out.fuel=Math.max(0,out.fuel-ea);
 if(out.researchLeft!==undefined)out.researchLeft=dead?0:Math.max(0,out.researchLeft-ea);
 if(out.upgLeft!==undefined)out.upgLeft=dead?0:Math.max(0,out.upgLeft-ea);
 return out;
}
function cleanSlots(v){return Array.isArray(v)?v.slice(0,MAX_SLOTS).map(x=>{x=+x|0;return x>=0&&x<=34?x:0}):Array(5).fill(0)}
function cleanMoonSlots(v,slots){return Array.isArray(v)?[...new Set(v.map(x=>+x|0).filter(x=>x>=0&&x<Math.min(MAX_SLOTS,(slots||[]).length)))].slice(0,3):[]} // 21=Geothermal Plant (was capped 20: sanitized to empty)
function cleanTech(v){return Array.isArray(v)?[...new Set(v.map(x=>+x|0).filter(x=>x>=1&&x<=20&&x!==18))].slice(0,20):[]}
function respawnFixedTech(deathSlots){deathSlots=deathSlots|0;return deathSlots>=13?[1,2,10,16]:deathSlots>=10?[1,2]:[]} // death >=10 Mass+Gas, >=13 +Thrusters+Fuel Collection; derived from death slots, client tech list ignored
function respawnSlotsFor(d){d=Math.max(5,Math.min(MAX_SLOTS,d|0||5));return d>=15?9:5+Math.round((d-5)/3)} // death5-15 -> 5,5,6,6,6,7,7,7,8,8,9
function respawnRetainedMass(pre,d){let rs=respawnSlotsFor(d),floor=SLOT_MASS[rs-5],cap=Math.max(floor,(SLOT_MASS[rs-4]??271854)-1);return Math.max(floor,Math.min(cap,(pre||0)*.45))} // vanilla mass retained, exactly formula slots
function isDefaultName(n){return /^Commander(\s+\d+)?$/i.test(cleanName(n))}
function cleanName(v){return String(v||'Commander').replace(/[<>&"'\\]/g,'').trim().slice(0,32)||'Commander'}
function stateFromPayload(p){
 const slots=cleanSlots(p.slots);
 return{x:clamp(p.x,-42000,42000,0),y:clamp(p.y,-42000,42000,0), // beyond far-damage 6000 so an ejected player can still thrust back, not clamped at the boundary
  vx:clamp(p.vx,-300,300,0),vy:clamp(p.vy,-300,300,0),hp:clamp(p.hp,0,1000,1000),
  min:clamp(p.min,0,1e6,130),gas:clamp(p.gas,0,1e6,25),shieldOn:!!p.shieldOn,discScore:clamp(p.discScore,0,25400,0),discovered:Array.isArray(p.discovered)?[...new Set(p.discovered.filter(x=>['Mercury','Venus','Mars','Jupiter','Saturn','Uranus','Neptune'].includes(x)))]:[],specialRes:(p.specialRes&&typeof p.specialRes==='object')?Object.fromEntries(Object.entries(p.specialRes).slice(0,12).map(([k,v])=>[String(k).slice(0,32),clamp(v,0,1e6,0)])):{},battleScore:clamp(p.battleScore,0,1e6,0),sats:Array.isArray(p.sats)?p.sats.slice(0,25).map(z=>({x:clamp(z.x,-42000,42000,0),y:clamp(z.y,-42000,42000,0),vx:clamp(z.vx,-400,400,0),vy:clamp(z.vy,-400,400,0),hp:clamp(z.hp,0,60,60),capName:['Mercury','Venus','Mars','Jupiter','Saturn','Uranus','Neptune'].includes(z.capName)?z.capName:null,capAng:clamp(z.capAng,-7,7,0)})):[],tech:cleanTech(p.tech),
  mass:clamp(p.mass,15625,271854,15626),aimAng:Number.isFinite(+p.aimAng)?clamp(p.aimAng,-Math.PI,Math.PI,0):null,aimPoint:(p.aimPoint&&Number.isFinite(+p.aimPoint.x)&&Number.isFinite(+p.aimPoint.y))?{x:clamp(p.aimPoint.x,-42000,42000,0),y:clamp(p.aimPoint.y,-42000,42000,0)}:null,fuel:clamp(p.fuel,0,3600,1800),
  research:clamp(p.research,0,20,0)|0,researchLeft:clamp(p.researchLeft,0,3600,0),upgFrom:[2,5,7,8,10,14].includes(p.upgFrom|0)?p.upgFrom|0:0,upgTo:[3,6,8,9,11,31,34].includes(p.upgTo|0)?p.upgTo|0:0,moonSlots:cleanMoonSlots(p.moonSlots,slots),moonAng:Number.isFinite(+p.moonAng)?clamp(p.moonAng,-3.2,3.2,0):null,moonPhase:Number.isFinite(+p.moonPhase)?clamp(p.moonPhase,-7,7,0):null,moonHp:Number.isFinite(+p.moonHp)?clamp(p.moonHp,0,750,750):null,upgChoice:(p.upgChoice&&[11,31].includes(p.upgChoice[10]|0))?{10:p.upgChoice[10]|0}:{},upgLeft:clamp(p.upgLeft,0,120,0),idle:!!p.idle,upg:Array.isArray(p.upg)?[...new Set(p.upg.map(x=>+x|0).filter(x=>[2,5,7,8,10,14].includes(x)))]:[],
  slots:slots.slice(0,MAX_SLOTS),respawnProg:(()=>{let pre=clamp(p.respawnProg&&p.respawnProg.pendingPreMass,0,120,0),ds=Math.max(5,Math.min(MAX_SLOTS,(p.respawnProg&&p.respawnProg.pendingDeathSlots)|0||5));return{spent:clamp(p.respawnProg&&p.respawnProg.spent,0,9,0)|0,milestones:clamp(p.respawnProg&&p.respawnProg.milestones,0,511,0)|0,pendingMass:respawnRetainedMass(pre,ds),pendingPreMass:pre,pendingDeathSlots:ds,pendingTech:respawnFixedTech(ds)}})()}; // respawn slots 5+round((death-5)/3), retained mass derived server-side grants exactly that
}
function b64url(bytes){let s='';for(let b of bytes)s+=String.fromCharCode(b);
 return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
function randomToken(){let b=new Uint8Array(32);crypto.getRandomValues(b);return b64url(b)}
function sessTag(session){let h=2166136261;for(let c of String(session||'')){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return (h>>>0).toString(16).padStart(8,'0')}
function randomId(){let b=new Uint8Array(9);crypto.getRandomValues(b);return 'p_'+b64url(b).replace(/[^A-Za-z0-9]/g,'').slice(0,12)}
async function sha256Hex(s){
 let d=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(String(s||'')));
 return[...new Uint8Array(d)].map(b=>b.toString(16).padStart(2,'0')).join('');
}
function constEq(a,b){a=String(a||'');b=String(b||'');let d=a.length^b.length;
 for(let i=0;i<Math.max(a.length,b.length);i++)d|=(a.charCodeAt(i)||0)^(b.charCodeAt(i)||0);return d===0}

const BOT_COUNT=9;const BOT_NAMES=["Orbitalis","Kite","Drifter","Vesper","Comet","Nebula","Zenith","Aurora","Pulsar","Quasar","Eclipse","Solstice","Perihelion","Aphelion","Umbra","Corona","Meteor","Aster","Lyra","Vega","Orion","Cygnus","Kepler","Halley"];
function pickBotDefs(){let p=[...BOT_NAMES];for(let i=p.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[p[i],p[j]]=[p[j],p[i]]}return p.slice(0,BOT_COUNT).map(nm=>[nm])} // 8 bots; spawnFor golden-angle lanes place them
const BLD_COST={1:[50,0,0],2:[50,0,0],3:[50,150,0],4:[75,0,2],5:[75,0,1],6:[150,100,0],7:[25,0,0],8:[50,0,0],9:[75,0,0],10:[125,0,3],11:[175,50,0],12:[200,75,7],13:[100,50,4],14:[100,50,5],15:[100,50,6],16:[250,0,8],17:[250,0,10],18:[250,0,16],19:[200,200,9],20:[200,200,11],21:[250,50,15],22:[250,100,17],28:[300,100,12],29:[200,100,13],30:[250,150,14],31:[200,50,0],32:[150,25,19],33:[150,50,20],34:[150,75,0]}; // upgraded tiers at normal base cost; 4.5x/1.5x is upgrade-job only (UPGRADE_COST)
const UPGRADE={2:3,5:6,7:8,8:9,10:11,14:34},UPGRADE_COST={2:[225,225],5:[675,150],7:[225,0],8:[340,0],10:[790,75],14:[450,100]}; // 4.5x mineral/1.5x gas, upgrade job ONLY
const TECH_COST={1:[50,0,[]],2:[75,0,[]],3:[100,25,[1]],4:[200,75,[2]],5:[150,75,[2]],6:[200,150,[4]],7:[400,200,[3,6]],8:[150,75,[5]],9:[300,250,[6,8,10]],10:[125,50,[1]],11:[300,400,[3,10]],12:[900,0,[7]],13:[500,500,[11,9]],14:[600,500,[7,13]],15:[200,100,[5]],16:[50,50,[2]],17:[600,300,[4,10]],19:[200,75,[2]],20:[250,100,[6]]};

const TURRET_ARC=80*Math.PI/180; // parity client: +-80deg from slot outward normal, outside = no fire
function wrapAng(a){return Math.atan2(Math.sin(a),Math.cos(a))}
function slotGeomOf(p,i){ // parity client slotGeom: planet ring, or moon surface (orbit radius+180, slot ring 62, 120deg apart)
 if(isMoonIdx(p.moonSlots,i)){let ma=p.moonAng||0,or=radiusOf(p)+180,mx=p.x+Math.cos(ma)*or,my=p.y+Math.sin(ma)*or,rank=p.moonSlots.indexOf(i),a=ma+rank*6.283185307179586/3;
  return{x:mx+Math.cos(a)*62,y:my+Math.sin(a)*62,angle:a,cx:mx,cy:my,ring:62,moon:true}}
 let idx=[];for(let k=0;k<(p.slots||[]).length;k++)if(!isMoonIdx(p.moonSlots,k))idx.push(k);
 let rank=Math.max(0,idx.indexOf(i)),nn=Math.max(1,idx.length),ring=radiusOf(p)*1.28,a=-Math.PI/2+rank*6.283185307179586/nn+(p.rot||0);
 return{x:p.x+Math.cos(a)*ring,y:p.y+Math.sin(a)*ring,angle:a,cx:p.x,cy:p.y,ring,moon:false}}
function slotAngleOf(p,i){return slotGeomOf(p,i).angle}
function turretSlotInArc(p,aim,ids){for(let i=0;i<(p.slots||[]).length;i++){let id=p.slots[i];
 if(!ids.includes(id))continue;
 if(Math.abs(wrapAng(aim-slotAngleOf(p,i)))<=TURRET_ARC)return i}return -1} // exact weapon slot or -1: recoil/shot/cooldown ONLY on >=0
function turretInArc(p,aim,ids=[10,11,12]){return turretSlotInArc(p,aim,ids)>=0}
function groundSinkOf(id,p,moon){let n=Math.max(1,(p.slots||[]).filter((v,i)=>!isMoonIdx(p.moonSlots,i)).length),ring=moon?62:radiusOf(p)*1.28,ss=Math.max(18,Math.min(30,6.283*radiusOf(p)*1.28/n-5)),sc=(ss/38)*(76/128);
 let tang=({10:24,11:23,12:24,20:30}[id]||30)*sc,surfR=moon?48:radiusOf(p),baseY=(id>=10&&id<=12)?52:50;
 let want=Math.sqrt(Math.max(120,surfR*surfR-tang*tang))-1.5;
 return Math.max(0,Math.min(24,(ring-baseY*sc)-want))} // parity client groundSink turret ids
function turretMuzzleOf(p,i,aim,advance){let n=Math.max(1,(p.slots||[]).filter((v,k)=>!isMoonIdx(p.moonSlots,k)).length),ss=Math.max(18,Math.min(30,6.283*radiusOf(p)*1.28/n-5)),sc=(ss/38)*(76/128);
 let g=slotGeomOf(p,i),a=g.angle,ring=g.ring,id=p.slots[i];
 // CALCULATED barrel MOUTH parity client: kinetic (0,-52), machine twin
 // mouths (-14,-46)/(+14,-46) alternate per shot, laser front (0,-84),
 // rocket nose (0,-56) in slot frame. Ball centre sprite (0,28).
 if(id===20){let rad=ring-groundSinkOf(20,p,g.moon)+56*sc;return{x:g.cx+Math.cos(a)*rad,y:g.cy+Math.sin(a)*rad}}
 let rad=ring-groundSinkOf(id,p,g.moon)-28*sc;
 let bx=g.cx+Math.cos(a)*rad,by=g.cy+Math.sin(a)*rad,tip=(id===12?84:id===11?46:52)*sc,lat=0;
 if(id===11){p._barrelSide=Array.isArray(p._barrelSide)?p._barrelSide:[];lat=(p._barrelSide[i]?14:-14)*sc;if(advance)p._barrelSide[i]=p._barrelSide[i]?0:1}
 return{x:bx+Math.cos(aim)*tip-Math.sin(aim)*lat,y:by+Math.sin(aim)*tip+Math.cos(aim)*lat,lat}}
function turretAimAngleOf(p,i,tx,ty){let n=Math.max(1,(p.slots||[]).filter((v,k)=>!isMoonIdx(p.moonSlots,k)).length),ss=Math.max(18,Math.min(30,6.283*radiusOf(p)*1.28/n-5)),sc=(ss/38)*(76/128);
 let g=slotGeomOf(p,i),a=g.angle,rad=g.ring-groundSinkOf(p.slots[i],p,g.moon)-28*sc,bx=g.cx+Math.cos(a)*rad,by=g.cy+Math.sin(a)*rad,aim=Math.atan2(ty-by,tx-bx);
 for(let k=0;k<4;k++){let m=turretMuzzleOf(p,i,aim,false);aim=Math.atan2(ty-m.y,tx-m.x)}return aim} // barrel mouth -> target point, parity client
function botWeaponInArc(b,aim){return ((countId(b.slots,10)||countId(b.slots,11))&&turretInArc(b,aim,[10,11]))||(countId(b.slots,12)&&turretInArc(b,aim,[12]))||(countId(b.slots,20)&&rocketSpikeReady(b)&&turretInArc(b,aim,[20]))} // owned weapon exact arc, never another turret's arc
function hitMomentumDv(p,dx,dy,dmg,cap=2.5){let l=Math.hypot(dx,dy)||1,R=radiusOf(p);
 let dv=Math.min(cap,dmg*.038/Math.pow(Math.max(.6,R*R/2500),1.15));let rr=Math.hypot(p.x,p.y)||1;if(p.bot&&(dx*p.x+dy*p.y)/(l*rr)<0&&rr<1350)dv*=Math.max(.12,Math.min(1,(rr-680)/670));return{dvx:dx/l*dv,dvy:dy/l*dv}} // bot sunward impact capped
function planetMassOf(p){let R=radiusOf(p);return R*R/2500}
// Planet-planet contact, parity with client collidePlanets. Worker bots had
// NO collision: snapshots reset client tx/ty into interpenetration every
// sync, so discs stayed visually overlapped after the elastic bounce.
// fixedA: human planets are client-authoritative, bot takes full correction.
function collidePair(a,b,h,fixedA,positionalOnly){
 let dx=b.x-a.x,dy=b.y-a.y,dd=Math.hypot(dx,dy),rr=radiusOf(a)+radiusOf(b);
 if(a.hp<=0||b.hp<=0)return 0;
 let pdx0=(Number.isFinite(b.px)?b.px:b.x)-(Number.isFinite(a.px)?a.px:a.x),
     pdy0=(Number.isFinite(b.py)?b.py:b.y)-(Number.isFinite(a.py)?a.py:a.y),pd0=Math.hypot(pdx0,pdy0);
 if(dd>=rr){ // swept relative segment crossed disc this sub-step: rewind to entry contact
  if(pd0<rr)return 0;let t=segCircleT(pdx0,pdy0,dx,dy,rr);if(t===null)return 0; // worker segCircleT centre-origin 5-arg; miss/graze = no contact, NEVER rewind/snap to rr
  let ax0=Number.isFinite(a.px)?a.px:a.x,ay0=Number.isFinite(a.py)?a.py:a.y,
      bx0=Number.isFinite(b.px)?b.px:b.x,by0=Number.isFinite(b.py)?b.py:b.y;
  a.x=ax0+(a.x-ax0)*t;a.y=ay0+(a.y-ay0)*t;b.x=bx0+(b.x-bx0)*t;b.y=by0+(b.y-by0)*t;
  dx=b.x-a.x;dy=b.y-a.y;dd=Math.hypot(dx,dy)}
 let nx,ny;
 if(dd<rr*.6&&pd0>0.001){nx=pdx0/pd0;ny=pdy0/pd0;dd=dx*nx+dy*ny} // signed: centre-crossed pen includes overshoot, deep/centre crossed: expel entry side, no normal flip-through
 else if(dd>0.001){nx=dx/dd;ny=dy/dd}
 else{let rvx0=b.vx-a.vx,rvy0=b.vy-a.vy,rl=Math.hypot(rvx0,rvy0);
  if(rl>0.001){nx=-rvx0/rl;ny=-rvy0/rl}else{nx=1;ny=0}dd=0}
 let invA=1/Math.sqrt(planetMassOf(a)),invB=1/Math.sqrt(planetMassOf(b)),invSum=invA+invB; // compressed sqrt collision mass max 3:1 parity client; impulse uses real shares even fixedA (was bot dv=(1+e)*impact regardless of mass)
 let posInvA=fixedA?0:invA,posSum=posInvA+invB;
 let corr=Math.min(rr+0.02-dd,Math.max(4,(positionalOnly?180:420)*(h||1/30)))/posSum; // deep separation rate-capped ~780px/s, no teleport
 a.x-=nx*corr*posInvA;a.y-=ny*corr*posInvA;b.x+=nx*corr*invB;b.y+=ny*corr*invB;
 let rvx=b.vx-a.vx,rvy=b.vy-a.vy,vn=rvx*nx+rvy*ny,impact=vn<0?-vn:0,jn=0;
 if(vn<0&&!(a.bumpCd>0)&&!(b.bumpCd>0)){let e=vn<-8?.22:vn<-2?.08:0; // softened restitution parity client
  jn=-(1+e)*vn/(fixedA?invB:invSum); // fixed human: bot alone must cancel+bounce (shared invSum left bot still closing vx=-11.7 at impact30)
  let dvCap=fixedA?Math.max(16,impact*1.25):Math.max(16,impact*.75),dvMax=fixedA?jn*invB:Math.max(jn*invA,jn*invB);if(dvMax>dvCap)jn*=dvCap/dvMax; // cap still cancels closing velocity, parity client
  let dax=-jn*invA*nx,day=-jn*invA*ny,dbx=jn*invB*nx,dby=jn*invB*ny;
  for(let[q,dx2,dy2]of[[a,dax,day],[b,dbx,dby]]){let r=Math.hypot(q.x,q.y)||1;if(r<1350){let ux=q.x/r,uy=q.y/r,c=dx2*ux+dy2*uy;
    if(c<0){let f=Math.max(.15,Math.min(1,(r-680)/670));dx2-=ux*c*(1-f);dy2-=uy*c*(1-f)}}if(q===b||!fixedA){q.vx+=dx2;q.vy+=dy2}} // instant bounce, sunward softened, human fixedA untouched
  a.bumpCd=b.bumpCd=.18}
 if(!positionalOnly){
  rvx=b.vx-a.vx;rvy=b.vy-a.vy;
  let txv=-ny,tyv=nx,vt=rvx*txv+rvy*tyv;
  if(Math.abs(vt)>0.001){
   let load=jn+(1/invSum)*6*Math.max(0,h||0);
   let jt=Math.max(-0.15*load,Math.min(0.15*load,-vt*0.12/(fixedA?invB:invSum)));
   let jtMax=Math.max(Math.abs(jt)*invA,Math.abs(jt)*invB);if(jtMax>6)jt*=6/jtMax;
   if(!fixedA){a.vx-=jt*invA*txv;a.vy-=jt*invA*tyv}b.vx+=jt*invB*txv;b.vy+=jt*invB*tyv}} // instant friction parity client
 return impact}
const COLLECTOR_RANGE=2150; // parity global buff, zero at r>=2050
function collectorGain(d){if(!Number.isFinite(d)||d>=COLLECTOR_RANGE)return 0;
 let taper=d<=1900?1:1-Math.pow((d-1900)/250,2)*(3-2*(d-1900)/250); // smoothstep to exactly 0 at 2150
 return 12.5*Math.exp(-Math.max(0,d-(SUN_R+125))/480)*taper} // global buff3 parity rate>range
function fuelDrainOf(p){return 1}function fuelCapSecondsOf(p){return (1800+180*Math.max(0,Math.min(15,(p.slots||[]).length||5)-5))}function fuelCapOf(p){return fuelCapSecondsOf(p)*fuelDrainOf(p)} // parity client 30min@5 slots -> 60min@15
function planetStrength(p){let tur=countId(p.slots,10)+countId(p.slots,11)*2+countId(p.slots,12)*2;return (p.hp||0)/1000+tur*.45+builtCount(p.slots)*.08+((p.tech||[]).length)*.04}
function sunOccludes(x1,y1,x2,y2){let dx=x2-x1,dy=y2-y1,l2=dx*dx+dy*dy||1,t=Math.max(0,Math.min(1,-(x1*dx+y1*dy)/l2));return Math.hypot(x1+t*dx,y1+t*dy)<SUN_R+20}

// ===== Bot minimum competence parity client: gun+thruster+collect+upgrade+tech
const BOT_WISH=[[7,1],[2,1],[1,1],[7,2],[5,1],[4,1],[10,1],[17,1],[4,2],[18,1],[14,1],[20,1],[13,1],[16,1],[12,1],[19,1],[30,1],[29,1],[22,1],[28,1],[32,1],[15,1],[21,1],[7,3],[2,2],[10,2],[18,2],[5,2],[12,2],[17,2],[14,2],[16,2],[7,4],[2,3],[10,3]]; // battery->rocket launcher early, fighter factory before mining: bots must field interceptable rockets/drones
const BOT_TECH_SEQ=[1,2,3,10,16,19,5,4,6,7,11,8,9,13,14,12,15,17]; // rockets right after lasers, mining/fighter before shields/geo/gravity
function botCountTier(b,id){let n=countId(b.slots,id),t=id;while(UPGRADE[t]){t=UPGRADE[t];n+=countId(b.slots,t)}return n}
function botUpgradeWant(b){b.upg=b.upg||[];if(b.upgFrom)return 0;
 for(let from of[7,10,2,8,5,14]){if(countId(b.slots,from)&&!b.upg.includes(from))return from}return 0}
function botEconomyTick(b,h,eff){
 b.researchCd=Math.max(0,(b.researchCd||0)-h);
 if(countId(b.slots,1)&&b.researchCd<=0){
  for(let tid of BOT_TECH_SEQ){
   if(b.tech.includes(tid))continue;
   let t=TECH_COST[tid];if(!t||!t[2].every(x=>b.tech.includes(x)))continue;
   if(b.min>=t[0]+30&&b.gas>=t[1]){b.min-=t[0];b.gas-=t[1];b.tech.push(tid);b.researchCd=18}
   break}}
 let empty=b.slots.indexOf(0),reserve=builtCount(b.slots)<5?10:40;
 let upFrom=botUpgradeWant(b),saving=upFrom&&b.min>UPGRADE_COST[upFrom][0]*.55&&(b.gas>=UPGRADE_COST[upFrom][1]*.5||countId(b.slots,4)>0);
 b.saveT=saving?(b.saveT||0)+h:0;if(b.saveT>240){saving=false;b.saveT=0}
 if(empty>=0){
  let r=Math.hypot(b.x,b.y);
  if(eff<.7&&(botCountTier(b,7)<4||eff<.45)){
   let eid=(b.tech.includes(8)&&r<1500&&countId(b.slots,16)<2)?16:7,tier=eid;
   while((b.upg||[]).includes(tier)&&UPGRADE[tier])tier=UPGRADE[tier];
   let bc=BLD_COST[tier];
   if(bc&&b.min>=bc[0]+10&&b.gas>=bc[1]){b.min-=bc[0];b.gas-=bc[1];b.slots[empty]=tier}
   return}
  for(let [id,n] of BOT_WISH){
   if(botCountTier(b,id)>=n)continue;
   let tier=id;while((b.upg||[]).includes(tier)&&UPGRADE[tier])tier=UPGRADE[tier];
   let wb=BLD_COST[tier];if(!wb)continue;
   if(wb[2]>0&&!b.tech.includes(wb[2])){if(id===4||id===5)return;continue}
   if(id===12&&!(b.tech.includes(3)&&b.tech.includes(6)&&b.tech.includes(7)))continue;
   if(id===18&&energyCapOf(b.slots,b.x,b.y,b.hp)-energyUseOf(b.slots)<40&&botCountTier(b,7)<3){
    let tt=7;while((b.upg||[]).includes(tt)&&UPGRADE[tt])tt=UPGRADE[tt];
    let bc=BLD_COST[tt];if(b.min>=bc[0]+reserve&&b.gas>=bc[1]){b.min-=bc[0];b.gas-=bc[1];b.slots[empty]=tt}
    return}
   if(saving&&![4,5,7,10,14,17,18,20,30].includes(id))return;
   let bc=BLD_COST[tier];
   if(b.min>=bc[0]+reserve&&b.gas>=bc[1]){b.min-=bc[0];b.gas-=bc[1];b.slots[empty]=tier}
   return}}}
function botPeriapsis(b){let x=b.x,y=b.y,vx=b.vx,vy=b.vy,min=Math.hypot(x,y);for(let i=0;i<56;i++){let r=Math.hypot(x,y)||1,k=-gravG(r)/(r*MOMENTUM_INERTIA);vx+=k*x*.25;vy+=k*y*.25;x+=vx*.25;y+=vy*.25;min=Math.min(min,Math.hypot(x,y));if(min<SUN_R+radiusOf(b))break}return min}
function bumpKick(p,dvx,dvy){let r=Math.hypot(p.x,p.y)||1;if(r<1350){let ux=p.x/r,uy=p.y/r,c=dvx*ux+dvy*uy;if(c<0){let f=Math.max(.15,Math.min(1,(r-680)/670));dvx-=ux*c*(1-f);dvy-=uy*c*(1-f)}}queueKick(p,dvx,dvy)} // collision shove sunward-softened near sun, smooth tau .18, parity client
function queueKick(p,dvx,dvy){if(!p||!Number.isFinite(dvx)||!Number.isFinite(dvy))return;p._kickX=(p._kickX||0)+dvx;p._kickY=(p._kickY||0)+dvy} // smooth impulse tau .18s, total dv preserved, no jump
function applyKick(p,dt){if(!p||(!p._kickX&&!p._kickY))return;let f=1-Math.exp(-dt/.18),ax=p._kickX*f,ay=p._kickY*f;p.vx+=ax;p.vy+=ay;p._kickX-=ax;p._kickY-=ay;if(Math.hypot(p._kickX,p._kickY)<.001){p._kickX=0;p._kickY=0}}
function botRecoil(b,ang,dv){let r=Math.hypot(b.x,b.y)||1,f=1;if((-Math.cos(ang)*b.x-Math.sin(ang)*b.y)/r<0&&r<1350)f=Math.max(.12,Math.min(1,(r-680)/670));let k=dv*.65/Math.pow(Math.max(.6,planetMassOf(b)),.8)*f;queueKick(b,-Math.cos(ang)*k,-Math.sin(ang)*k)} // only on actual spawned shot, smooth
function sunPeaceFire(b,aim,recoilDv){if(!recoilDv)return true;let r=Math.hypot(b.x,b.y);if(r>=1450)return true;if(r<1000)return false;
 let aimRadial=(Math.cos(aim)*b.x+Math.sin(aim)*b.y)/r,lim=recoilDv>=2?(r-1000)/450*.6:(r-1000)/300*.8;return aimRadial<=lim} // peaceful near sun parity client
function botNavWant(b,eff,battleWant,stance){
 if(!countId(b.slots,17)||b.gas<=0)return null;
 let r=Math.hypot(b.x,b.y)||1,ux=b.x/r,uy=b.y/r;
 let vr=b.vx*ux+b.vy*uy,vt=-b.vx*uy+b.vy*ux;
 let cap=fuelCapOf(b),frac=(b.fuel??cap)/cap;
 if(b.collect===1){if(frac>.85||b.hp<300||b.gas<8)b.collect=2}
 else if(b.collect===2){if(r>1350)b.collect=0}
 else if(countId(b.slots,18)&&b.tech.includes(16)&&frac<.55&&b.hp>350&&b.gas>30&&eff>=.65&&collectorGain(1100)*countId(b.slots,18)*eff>=fuelDrainOf(b)*.95)b.collect=1;
 let targetR=null;
 if(r<SUN_R+radiusOf(b)+160||(r<1000&&vr<-24)||botPeriapsis(b)<SUN_R+radiusOf(b)+(b.collect===1?55:190)){targetR=1500;if(b.collect===1)b.collect=2;b.stance='sun-escape'}
 else if(stance==='flee'&&battleWant)return battleWant;
 else if(b.collect===1){
  let need=fuelDrainOf(b)/(countId(b.slots,18)*Math.max(.3,eff))+.15;targetR=900;
  for(let rr=1450;rr>=900;rr-=10){if(collectorGain(rr)>=need){targetR=rr;break}}
  b.stance='collect'}
 else if(b.collect===2){targetR=1550;b.stance='collect-return'}
 else if(battleWant){if(r<1400){let inw=-(battleWant[0]*ux+battleWant[1]*uy);if(inw>0){battleWant=[battleWant[0]+ux*inw,battleWant[1]+uy*inw];if(Math.hypot(battleWant[0],battleWant[1])<.25)targetR=1500;else return battleWant}else return battleWant}else return battleWant}
 else if(r>2350)targetR=1750;
 else if(r<1080)targetR=1450;
 else if(Math.abs(vr)>22)targetR=r;
 if(targetR===null)return null;
 let dir=vt>=0?1:-1;
 let vc=circVel(r)*Math.sqrt(2*targetR/(r+targetR)); // Hohmann transfer, parity client
 let radial=Math.max(-18,Math.min(18,(targetR-r)*.12));
 let dvx=-uy*dir*vc+ux*radial-b.vx,dvy=ux*dir*vc+uy*radial-b.vy;
 let dl=Math.hypot(dvx,dvy);if(dl<(b._navOn?3.5:8)){b._navOn=false;return null}b._navOn=true; // deadband hysteresis parity client
 return[dvx/dl,dvy/dl,Math.min(1,dl/40)]}

function botNavSlew(b,want,dt){ // parity client: thrust direction slew <=1.5rad/s, no instant reversal at full spool
 if(!want){b._navPow=Math.max(0,(b._navPow||0)-dt*2);return null}
 let ang=Math.atan2(want[1],want[0]);
 if(b._navAng===undefined||(b._navPow||0)<=0)b._navAng=ang;
 let d=wrapAng(ang-b._navAng),maxTurn=1.5*dt;
 b._navAng+=Math.max(-maxTurn,Math.min(maxTurn,d));
 b._navPow=Math.min(1,(b._navPow||0)+dt*2);
 return[Math.cos(b._navAng),Math.sin(b._navAng),(want[2]||1)*b._navPow*Math.max(.35,Math.cos(d/2))]}
function freshBot(name,a,r,team=-1){
 let x=Math.cos(a)*r,y=Math.sin(a)*r;
 return{bot:true,name,x,y,vx:-Math.sin(a)*circVel(r),vy:Math.cos(a)*circVel(r),
  hp:1000,team,slots:Array(5).fill(0),min:110+((name.charCodeAt(0)*37)%90),gas:18+((name.charCodeAt(1)*29)%35),researchCd:(name.charCodeAt(0)*7)%61,
  tech:[],upg:[],mass:15626,batteryCharge:0,rot:Math.random()*6,fuel:1800,score:580,stance:'truce',fireCd:0,burst:0};
}
function freshBots(){let names=pickBotDefs().map(d=>d[0]),placed=[];
 return names.map((nm,i)=>{let sp=spawnFor(i,placed,i*2.1+1.3);let b=freshBot(nm,sp.angle,sp.radius,i%3);placed.push(b);return b})}
const EVENT_RULES={
 bullet:{cap:15,slots:[10,11],range:820},mg:{cap:15,slots:[11],range:820},
 laser:{cap:20,slots:[12],range:870},rocket:{cap:120,slots:[20],range:1800},
 sat:{cap:40,slots:[19],range:1600},drone:{cap:12,slots:null,range:1600},collision:{cap:120,slots:null,range:320}}; // collision range = sum of planet radii + margin, computed per pair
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
  this.respawns=new Map();this.closedSessions=new Map();
  this.bots=freshBots();this.botsT=0;this.projectiles=[];this.shotSeq=0;this.shotEvents=[];
  this.dirty=new Set();this.dirtyBots=false;this.lastFlush=0;this.lastRollup=0;
  this.alarmAt=0;this.persistedRoom='';
  this.stats={polls:0,wsMsgs:0,seqGaps:0,evOk:0,evDrop:0,dbWrites:0,authFail:0,ages:[]};
  this.rate=new Map();this.sql=null;this.room='?';
  try{
   if(state.setWebSocketAutoResponse&&typeof WebSocketRequestResponsePair!=='undefined')
    state.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping','pong'));
  }catch(e){}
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
     CREATE INDEX IF NOT EXISTS idx_events_target ON events(target_id,created_at);
     CREATE TABLE IF NOT EXISTS closed_sessions(
      key TEXT PRIMARY KEY,expires_at INTEGER NOT NULL);`);
    this.loadSql();
   }
  }catch(e){this.sql=null;this.log('sql_init_fail',{reason:String(e&&e.message||e).slice(0,160)})}
 }
 log(ev,fields={}){
  try{console.log(JSON.stringify({ev,room:this.room,build:BUILD,...fields}))}catch(e){}
 }
 loadSql(){
  let now=Date.now();
  for(let row of this.sql.exec("SELECT val FROM room_meta WHERE key='room'")){
   try{this.room=JSON.parse(row.val)||this.room;this.persistedRoom=this.room}catch(e){}
  }
  for(let row of this.sql.exec('SELECT * FROM players WHERE last_seen>?',now-IDLE_MS)){
   try{
    let s=JSON.parse(row.state_json);
    let p={...s,id:row.id,name:row.name,spawnIndex:row.spawn_idx,t:row.last_seen,
     session:row.session,seq:row.seq,tokenHash:row.token_hash,joinedAt:s.joinedAt||row.last_seen,
     leftAt:row.left_at||0,closedSession:row.left_at?row.session:''};
    p.score=scoreOf(p);this.players.set(p.id,p);
    this.respawns.set(p.id,row.respawn_cnt||0);
   }catch(e){}
  }
  for(let row of this.sql.exec("SELECT val FROM room_meta WHERE key='bots'")){
   try{let b=JSON.parse(row.val);if(Array.isArray(b.bots)&&b.bots.length===BOT_COUNT){
    if(b.build===BUILD&&Array.isArray(b.bots)){this.bots=b.bots;this.botsT=b.botsT||0}
     else{this.bots=freshBots();this.botsT=Date.now();
      this.log('bot_reset',{reason:'build_mismatch',from:String(b.build||'').slice(0,40)})}}}catch(e){}
  }
  for(let row of this.sql.exec('SELECT * FROM events WHERE created_at>? ORDER BY created_at',now-EVENT_TTL_MS)){
   try{let e=JSON.parse(row.payload_json);this.events.push(e);
    this.eventKeys.add(row.from_id+'\0'+row.ev_id)}catch(e){}
  }
  for(let row of this.sql.exec('SELECT * FROM closed_sessions WHERE expires_at>?',now)){
   this.closedSessions.set(row.key,row.expires_at);
  }
 }
 persistRoom(){
  if(!this.sql||!this.room||this.room==='?'||this.persistedRoom===this.room)return;
  try{
   this.sql.exec(`INSERT INTO room_meta(key,val,updated_at) VALUES('room',?,?)
    ON CONFLICT(key) DO UPDATE SET val=excluded.val,updated_at=excluded.updated_at`,
    JSON.stringify(this.room),Date.now());
   this.persistedRoom=this.room;this.stats.dbWrites++;
  }catch(e){this.log('sql_room_fail',{reason:String(e&&e.message||e).slice(0,160)})}
 }
 recordClosed(key,expires){
  this.closedSessions.set(key,expires);
  if(this.sql){try{
   this.sql.exec(`INSERT INTO closed_sessions(key,expires_at) VALUES(?,?)
    ON CONFLICT(key) DO UPDATE SET expires_at=excluded.expires_at`,key,expires);
   this.stats.dbWrites++;
  }catch(e){}}
 }
 flushSql(force=false){
  if(!this.sql)return;
  let now=Date.now();
  if(!force&&now-this.lastFlush<5000)return;
  if(!force&&!this.dirty.size&&!this.dirtyBots)return;
  let write=()=>{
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
      JSON.stringify({bots:this.bots,botsT:this.botsT,build:BUILD}),now);
    this.stats.dbWrites++;
   }
   this.sql.exec('DELETE FROM players WHERE last_seen<?',now-IDLE_MS);
   this.sql.exec('DELETE FROM events WHERE created_at<?',now-EVENT_TTL_MS);
   this.sql.exec('DELETE FROM closed_sessions WHERE expires_at<?',now);
  };
  try{
   // One transaction per checkpoint batch, never one write per player/event.
   if(this.sql.transactionSync)this.sql.transactionSync(write);else write();
   this.dirty.clear();this.dirtyBots=false;this.lastFlush=now;
  }catch(e){this.log('sql_flush_fail',{reason:String(e&&e.message||e).slice(0,160)})}
 }
 wsSockets(){
  try{return this.state.getWebSockets?this.state.getWebSockets():[]}catch(e){return[]}
 }
 async scheduleAlarm(now){
  try{
   if(!this.state.storage||!this.state.storage.setAlarm)return;
   let candidates=[];
   if(this.dirty.size||this.dirtyBots)candidates.push(now+5000); // checkpoint flush
   let hasActive=this.active(now).length>0||this.wsSockets().length>0;
   if(hasActive)candidates.push(Math.max(now+1000,(this.lastRollup||now)+ROLLUP_MS));
   let tomb=[...this.players.values()].map(v=>v.t+(v.leftAt?RESTORE_MS:IDLE_MS)).filter(t=>t>now).sort((a,b)=>a-b)[0];
   if(tomb)candidates.push(tomb);
   for(let exp of this.closedSessions.values())candidates.push(exp);
   if(!candidates.length){
    if(this.alarmAt&&this.state.storage.deleteAlarm){
     this.alarmAt=0;await this.state.storage.deleteAlarm();
    }
    return;
   }
   let target=Math.max(now+250,Math.min(...candidates));
   // setAlarm quota cache: an already-scheduled earlier alarm will fire and
   // reschedule; never rewrite the alarm on every sync/message.
   if(this.alarmAt&&this.alarmAt<=target+1000)return;
   this.alarmAt=target;
   await this.state.storage.setAlarm(target);
  }catch(e){}
 }
 async alarm(){
  this.alarmAt=0;
  let now=Date.now();this.cleanup(now);this.advanceBots(now);this.flushSql(true);
  this.maybeRollup(now); // rollup at most every 60s, alarm or not
  this.broadcastPresence('alarm');
  await this.scheduleAlarm(now);
 }
 cleanup(now){
  let sockIds=this.socketIds();
  for(let[k,v]of this.players){
   let limit=v.leftAt?RESTORE_MS:(v.idle||sockIds.has(k)?IDLE_MS:RESTORE_MS);
   if(now-v.t>limit){
    this.players.delete(k);this.dirty.add(k);this.log('expire',{id:k,idle:!!v.idle,activeN:this.active(now).length})}}
  this.events=this.events.filter(e=>now-e.t<EVENT_TTL_MS);
  if(this.events.length>MAX_EVENTS)this.events=this.events.slice(-MAX_EVENTS);
  this.eventKeys=new Set(this.events.map(e=>e.from+'\0'+e.id));
  for(let[k,v]of this.rate)if(now-v.t>60000)this.rate.delete(k);
  for(let[k,exp]of this.closedSessions)if(now>exp)this.closedSessions.delete(k);
 }
 socketIds(){let ids=new Set();for(let ws of this.wsSockets()){try{let a=ws.deserializeAttachment();if(a&&a.id)ids.add(a.id)}catch(e){}}return ids}
 active(now){let sockIds=this.socketIds();return[...this.players.values()].filter(v=>
  (v.leftAt?now-v.leftAt<=RESTORE_MS:(now-v.t<=ACTIVE_MS||sockIds.has(v.id)&&now-v.t<=IDLE_MS)))} // disconnected planet stays in arena+leaderboard 2m, reconnect restores; background/idle tab stays, 5m without update disconnects it
 maybeRollup(now){
  if(!this.lastRollup){this.lastRollup=now;return}
  if(now-this.lastRollup<ROLLUP_MS)return;
  this.lastRollup=now;
  let ages=this.stats.ages.slice(-500).sort((a,b)=>a-b);
  let q=p=>ages.length?ages[Math.min(ages.length-1,Math.floor(p*ages.length))]:0;
  this.log('rollup',{activeN:this.active(now).length,wsOpen:this.wsSockets().length,
   polls:this.stats.polls,wsMsgs:this.stats.wsMsgs,
   seqGaps:this.stats.seqGaps,ageP50:q(.5),ageP95:q(.95),ageMax:ages.length?ages[ages.length-1]:0,
   evOk:this.stats.evOk,evDrop:this.stats.evDrop,dbWrites:this.stats.dbWrites,
   authFail:this.stats.authFail,botLagMs:this.botsT?Math.max(0,now-this.botsT):0});
  this.stats={polls:0,wsMsgs:0,seqGaps:0,evOk:0,evDrop:0,dbWrites:0,authFail:0,ages:[]};
 }
 recordShot(sh){this.shotEvents=this.shotEvents||[];this.shotEvents.push(sh);
  if(this.shotEvents.length>160)this.shotEvents=this.shotEvents.slice(-160)}
 spawnProjectile(owner,slot,ang,speed,dmg,src,life,cap,target,now){
  let R=radiusOf(owner),mz=(slot>=0&&src!=='satellite')?turretMuzzleOf(owner,slot,ang,true):null;
  let mx=mz?mz.x:owner.x+Math.cos(ang)*(R+18),my=mz?mz.y:owner.y+Math.sin(ang)*(R+18); // bullet spawns at actual turret tip this instant
  if(src==='satellite'){mx=owner.x+Math.cos(ang)*(R+100);my=owner.y+Math.sin(ang)*(R+100)}
  let shotId='s'+(++this.shotSeq);
  this.projectiles=this.projectiles||[];
  let vx=(owner.vx||0)+Math.cos(ang)*speed,vy=(owner.vy||0)+Math.sin(ang)*speed;
  this.projectiles.push({x:mx,y:my,px:mx,py:my,vx,vy,
   life,age:0,dmg,src,cap,ownerName:owner.name,ownerVx:owner.vx||0,ownerVy:owner.vy||0,shotId,head:ang,
   targetId:target&&target.id||null,targetName:target&&target.name||null});
  // EVERY shot queued for snapshot: latest b.shotAt-only overwrote shots
  // fired between 250ms snapshots -> enemy bullets invisible client-side.
  this.recordShot({shotId,src,slot,ang,head:ang,x:mx,y:my,lat:mz?mz.lat||0:0,vx,vy,dmg,life,
   ownerName:owner.name,ownerId:null,ownerVx:owner.vx||0,ownerVy:owner.vy||0,
   targetName:target&&target.name||null,t:now||Date.now()});
  return shotId}
 stepProjectiles(h,humans,now){
  this.projectiles=(this.projectiles||[]).filter(q=>{
   q.px=q.x;q.py=q.y;q.age+=h;q.life-=h;
   if(q.src==='rocket'){let tgt=q.targetId?humans.find(v=>v.id===q.targetId):this.bots.find(v=>v.name===q.targetName);
    if(tgt&&tgt.hp>0){let want=Math.atan2(tgt.y-q.y,tgt.x-q.x),diff=wrapAng(want-q.head);
     q.head+=Math.max(-1.8*h,Math.min(1.8*h,diff))}}
   let d=Math.hypot(q.x,q.y)||1,k=-gravG(d)/d;let[pgx,pgy]=planetGravOf(q.x,q.y,(now||Date.now())/1000); // uniform planet gravity on projectiles
   let ax=k*q.x+pgx+(q.src==='rocket'?Math.cos(q.head)*55:0),ay=k*q.y+pgy+(q.src==='rocket'?Math.sin(q.head)*55:0);
   q.x+=q.vx*h+.5*ax*h*h;q.y+=q.vy*h+.5*ay*h*h;q.vx+=ax*h;q.vy+=ay*h;
   let best=null,bestP=null;
   for(let cand of[...humans,...this.bots]){if(!cand||cand.hp<=0)continue;
    if(cand.name===q.ownerName&&q.age<.18)continue;
    let R=radiusOf(cand)+((countId(cand.slots,28)&&cand.min>0&&cand.shieldOn!==false)?6:0);
    let cx0=Number.isFinite(cand.px)?cand.px:cand.x,cy0=Number.isFinite(cand.py)?cand.py:cand.y;
    let t=segCircleT(q.px-cx0,q.py-cy0,q.x-cand.x,q.y-cand.y,R+4);
    if(t!==null&&(!best||t<best.t)){let cx=cx0+(cand.x-cx0)*t,cy=cy0+(cand.y-cy0)*t;
     let bx=q.px+(q.x-q.px)*t,by=q.py+(q.y-q.py)*t,nl=Math.hypot(bx-cx,by-cy)||1;
     best={t,hx:cx+(bx-cx)/nl*R,hy:cy+(by-cy)/nl*R};bestP=cand}}
   if(best&&bestP){
    let targets=q.src==='rocket'?[...humans,...this.bots].filter(c=>c&&c.hp>0).map(c=>{let d=Math.max(0,Math.hypot(c.x-best.hx,c.y-best.hy)-radiusOf(c));return{c,d}}).filter(x=>x.d<=50):[{c:bestP,d:0}];
    for(let{c,d}of targets){let dmg=q.src==='rocket'?Math.round(q.dmg*(1-.75*d/50)):q.dmg;
     let mom=hitMomentumDv(c,q.vx-q.ownerVx,q.vy-q.ownerVy,dmg,q.cap);
     if(c.id){let ev={id:'bot'+now+'-'+q.shotId+'-'+c.id,shotId:q.shotId,type:'damage',target:c.id,dmg,src:q.src,hx:best.hx,hy:best.hy,dvx:mom.dvx,dvy:mom.dvy,from:'bot:'+q.ownerName,t:now};
      this.events.push(ev);this.eventKeys.add(ev.from+'\0'+ev.id)}
     else{let sd=countId(c.slots,28)&&c.min>0&&c.shieldOn!==false?dmg*.75:dmg;c.hp=Math.max(0,c.hp-sd);queueKick(c,mom.dvx,mom.dvy)}}
    return false}
   return q.life>0&&Math.hypot(q.x,q.y)>SUN_R})}
 advanceBots(now){
  if(!this.botsT){this.botsT=now;this.dirtyBots=true;return}
  // Continuous sub-second bot simulation: fractional dt, no whole-second
  // score/position steps for the client to twitch against.
  if(now-this.botsT>30000){this.botsT=now;this.dirtyBots=true;return} // long idle: botsT=now, no catch-up jump (client tx/ty smoothing)
  let dt=Math.min(120,(now-this.botsT)/1000);
  if(dt<0.01)return;
  this.botsT=now;this.dirtyBots=true;
  let steps=Math.min(1800,Math.ceil(dt*30)),h=dt/steps; // h<=1/30: coarse .25s sub-steps let bot centre cross human, normal flipped, pass-through
  // Humans extrapolated to now, bots simulated botsT->now: rewind human copy
  // by dt so both advance same interval, collision compares same-time positions.
  let humans=[...this.players.values()].filter(v=>!v.leftAt&&v.hp>0).map(v=>{let e=extrapolated(v,now);e.x-=(e.vx||0)*dt;e.y-=(e.vy||0)*dt;return e});
  for(let s=0;s<steps;s++){
   for(let b of this.bots){b.px=b.x;b.py=b.y;b.bumpCd=Math.max(0,(b.bumpCd||0)-h);applyKick(b,h);
   let capE=energyCapOf(b.slots,b.x,b.y,b.hp,b.moonSlots),useE=energyUseOf(b.slots),battMax=batteryCapOf(b.slots,b.moonSlots);
   b.batteryCharge=Math.min(battMax,b.batteryCharge||0);let eff;
   if(capE>=useE){b.batteryCharge=Math.min(battMax,b.batteryCharge+(capE-useE)*h);eff=1}
   else if(b.batteryCharge>0){let covered=Math.min(useE-capE,b.batteryCharge/Math.max(h,.001));b.batteryCharge-=covered*h;eff=(capE+covered)/useE}
   else eff=useE>0?capE/useE:1; // battery charge parity client: surplus stores, deficit drains, rocket spike draws
   b.rot=(b.rot||0)+h*.122;
   b.min+=(1+mineralRateOf(b.slots,b.moonSlots)*eff)*h;
   if(!countId(b.slots,28))b.shieldOn=false;else{if(b.shieldOn===undefined)b.shieldOn=b.min>0;if(!b.shieldOn&&b.min>=20)b.shieldOn=true;if(b.shieldOn){b.min=Math.max(0,b.min-4*h);if(b.min<=0)b.shieldOn=false}} // shield hysteresis off0/on20 parity
   // Abstract production parity: satellite 40m+10g/90s cap3/launcher; mining drone 30m/90s cap3 +0.8m/s; fighter drone 45m/90s cap3.
   b.satLife=(b.satLife||[]).map(x=>x-h).filter(x=>x>0);b.mineDrones=(b.mineDrones||[]).map(x=>x-h).filter(x=>x>0);b.fightDrones=(b.fightDrones||[]).map(x=>x-h).filter(x=>x>0);
   b.satProdT=Math.min(2,(b.satProdT||0)+h*eff);if(countId(b.slots,19)&&b.tech.includes(9)&&b.satProdT>=2&&b.satLife.length<countId(b.slots,19)*5&&b.min>=40&&b.gas>=10){b.satProdT=0;b.min-=40;b.gas-=10;b.satLife.push(1e9)}
   b.mineDroneT=Math.min(2,(b.mineDroneT||0)+h*eff);if(countId(b.slots,29)&&b.mineDroneT>=2&&b.mineDrones.length<3&&b.min>=30){b.mineDroneT=0;b.min-=30;b.mineDrones.push(90)}b.min+=b.mineDrones.length*.8*h;
   b.fightDroneT=Math.min(2,(b.fightDroneT||0)+h*eff);if(countId(b.slots,30)&&b.fightDroneT>=2&&b.fightDrones.length<3&&b.min>=45){b.fightDroneT=0;b.min-=45;b.fightDrones.push(90)}
   botEconomyTick(b,h,eff);
   let belt=Math.abs(Math.hypot(b.x,b.y)-BELT_R)<BELT_W/2;
   b.gas+=gasRateOf(b.slots,b.moonSlots,belt)*eff*h;{let en=countId(b.slots,32);if(en&&b.tech.includes(19)){let conv=Math.min(en*eff*h,b.min/2);b.min-=conv*2;b.gas+=conv*1.5}}
   if((countId(b.slots,5)||countId(b.slots,6))&&b.gas>0){
    b.gas=Math.max(0,b.gas-h*.05*eff);if(b.hp>0)b.hp=Math.min(1000+25*Math.max(0,Math.min(15,(b.slots||[]).length)-5),b.hp+h*(countId(b.slots,6)?22:15)*eff); // heal never resurrects hp<=0
    b.mass=Math.min(271854,(b.mass||15626)+h*eff*(countId(b.slots,5)*250+countId(b.slots,6)*370));
    let target=slotLevel(b.mass).slots;
    while(b.slots.length<target)b.slots.push(0)}
   // Bot upgrades: same 4.5x/1.5x costs, reserve kept, 40s job converts all placed.
   b.upg=b.upg||[];
   if(b.upgFrom){b.upgLeft=(b.upgLeft||0)-h*Math.max(.15,eff);if(b.upgLeft<=0){let from=b.upgFrom;b.slots=b.slots.map(id=>id===from?UPGRADE[from]:id);if(!b.upg.includes(from))b.upg.push(from);b.upgFrom=0}}
   else for(let from of[7,10,2,8,5,14]){if(!countId(b.slots,from)||b.upg.includes(from))continue;let c=UPGRADE_COST[from];if(b.min>=c[0]+120&&b.gas>=c[1]+20){b.min-=c[0];b.gas-=c[1];b.upgFrom=from;b.upgLeft=40;break}}
   b.fuel-=h*fuelDrainOf(b);if(countId(b.slots,18)&&b.tech.includes(16))b.fuel=Math.min(fuelCapOf(b),b.fuel+collectorFactorOf(b.slots,b.moonSlots)*eff*h*collectorGain(Math.hypot(b.x,b.y)));
   // Battle AI: fight/truce/flee by strength, health, range, energy, sun LOS.
   let tur=countId(b.slots,10)+countId(b.slots,11)*2+countId(b.slots,12)*2;
   b.fireCd=(b.fireCd||0)-h;b.laserCd=(b.laserCd||0)-h;b.rocketCd=(b.rocketCd||0)-h;b.satCd=(b.satCd||0)-h;b.hitCd=Math.max(0,(b.hitCd||0)-h);
   let cand=null,bd=1e18;
   for(let p of[...humans,...this.bots.filter(q=>q!==b)]){if(!p||p.hp<=0)continue;if(this.room.startsWith('ARENA')&&Number.isInteger(b.team)&&b.team===p.team)continue;let dd=Math.hypot(p.x-b.x,p.y-b.y);if(dd>=700||sunOccludes(b.x,b.y,p.x,p.y))continue;
    let tof=dd/340,la=Math.atan2(p.y+(p.vy||0)*tof-b.y,p.x+(p.vx||0)*tof-b.x);
    // Target ONLY if some owned weapon can hit (exact arc, or satellite
    // orbital no-arc). Out of every arc: no lock/aim/reposition at all.
    let hittable=botWeaponInArc(b,la)||(countId(b.slots,19)&&b.tech.includes(9));
    if(hittable&&dd<bd){bd=dd;cand=p}} // nearest hittable = retarget
   let moveX=0,moveY=0;
   if(cand){let mine=planetStrength(b),theirs=planetStrength(cand),aggr=.85+((b.name.charCodeAt(0)+b.name.length*7)%40)/100;
    let tof0=bd/340;b.aimAng=Math.atan2(cand.y+(cand.vy||0)*tof0-b.y,cand.x+(cand.vx||0)*tof0-b.x);b.aimPoint={x:cand.x+(cand.vx||0)*tof0,y:cand.y+(cand.vy||0)*tof0}; // barrel tracks target point
    let inArc=botWeaponInArc(b,b.aimAng);
    let fight=(tur>0||(countId(b.slots,20)&&rocketSpikeReady(b))||countId(b.slots,19))&&eff>.3&&bd<620&&(inArc||(countId(b.slots,19)&&b.tech.includes(9)))&&(mine*aggr>=theirs*.82||bd<300)&&(b.hp>360||mine>theirs*1.25);
    if(b.hp<300&&mine<theirs*1.1)fight=false;
    if(Math.hypot(b.x,b.y)<1100&&!(countId(b.slots,19)&&b.tech.includes(9)))fight=false; // peaceful close to sun
    b.stance=fight?'fight':(bd<520?'flee':'truce');b.targetName=cand.name;
    let dx=cand.x-b.x,dy=cand.y-b.y,dd=Math.hypot(dx,dy)||1,ux=dx/dd,uy=dy/dd;
    if(fight){b._turretCd=b._turretCd||[];let tof=dd/340,tx=cand.x+(cand.vx||0)*tof,ty=cand.y+(cand.vy||0)*tof;
     for(let i=0;i<b.slots.length;i++){let id=b.slots[i];if(![10,11].includes(id))continue;b._turretCd[i]=Math.max(0,(b._turretCd[i]||0)-h);if(b._turretCd[i]>0)continue;
      let bAng=turretAimAngleOf(b,i,tx,ty);
      if(Math.abs(wrapAng(bAng-slotAngleOf(b,i)))>TURRET_ARC)continue;
      if(!sunPeaceFire(b,bAng,.35))continue;
      b._turretCd[i]=(id===11?.12:.2)/Math.max(eff,.05);let dmg=id===11?12:15;
      b.shotAt=now;b.shotTx=tx;b.shotTy=ty;b.shotAng=bAng;b.shotSlot=i;b.shotKind='bullet';b.shotTarget=cand.name;b.shotDmg=dmg;
      b.shotId=this.spawnProjectile(b,i,bAng,340,dmg,'bullet',2.2,1.3,cand,now);if(!isMoonIdx(b.moonSlots,i))botRecoil(b,bAng,.35)}} // moon turret zero recoil
    // Higher weapons: laser (instant, arc), rocket (heavy, cd), satellite (orbit gun)
    let botHit=(dmg,src,hitP,arcIds,recoilDv)=>{let ang=Math.atan2(dy,dx),slot=arcIds?turretSlotInArc(b,ang,arcIds):-2;
     if(slot===-1)return false;
     if(slot>=0)ang=turretAimAngleOf(b,slot,cand.x,cand.y); // barrel mouth -> target centre
     if(!sunPeaceFire(b,ang,recoilDv))return false; // no recoilable fire sunward near sun; satellite recoil0 exempt
     if(recoilDv&&!(src==='laser'&&slot>=0&&isMoonIdx(b.moonSlots,slot)))botRecoil(b,ang,recoilDv); // moon laser zero recoil, rocket recoil unchanged
     let tr=radiusOf(cand),hx=cand.x-Math.cos(ang)*tr,hy=cand.y-Math.sin(ang)*tr;
     b.shotAt=now;b.shotTx=hx;b.shotTy=hy;b.shotAng=ang;b.shotSlot=slot;b.shotKind=src;b.shotTarget=cand.name;b.shotDmg=dmg;
     if(src==='rocket'){b.shotId=this.spawnProjectile(b,slot,ang,60,dmg,'rocket',12,2.6,cand,now);return true}
     if(src==='satellite'||src==='drone'){b.shotId=this.spawnProjectile(b,slot,ang,320,dmg,src,1.6,1.3,cand,now);return true}
     b.shotId='s'+(++this.shotSeq);
     this.recordShot({shotId:b.shotId,src,slot,ang,head:ang,
      x:turretMuzzleOf(b,slot,ang).x,y:turretMuzzleOf(b,slot,ang).y, // laser origin = actual turret lens, not centre line
      vx:0,vy:0,dmg,life:0,ownerName:b.name,ownerId:null,ownerVx:b.vx||0,ownerVy:b.vy||0,
      targetName:cand.name,hx,hy,t:now});
     let mom=hitMomentumDv(cand,dx,dy,dmg,1.3);
     if(cand.id){let ev={id:'bot'+now+'-'+b.shotId,shotId:b.shotId,type:'damage',target:cand.id,dmg,src,hx,hy,dvx:mom.dvx,dvy:mom.dvy,from:'bot:'+b.name,t:now};this.events.push(ev);this.eventKeys.add(ev.from+'\0'+ev.id)}
     else{let sd=countId(cand.slots,28)&&cand.min>0&&cand.shieldOn!==false?dmg*.75:dmg;cand.hp=Math.max(0,cand.hp-sd);queueKick(cand,mom.dvx,mom.dvy)}return true};
    if(fight&&countId(b.slots,12)&&b.tech.includes(7)&&b.laserCd<=0){let _n=countId(b.slots,12),_hit=false;for(let _k=0;_k<_n;_k++){if(b.gas<.1)break;if(botHit(5,'laser',.95,[12],.5)){b.gas-=.1;_hit=true}}if(_hit)b.laserCd=.1/Math.max(eff,.05);else{b.laserCd=.3}} // laser gas 1/s per laser // laser slot arc only, kinetic arc does not authorize
    if(fight&&countId(b.slots,20)&&b.tech.includes(11)&&b.rocketCd<=0&&dd<900){let _ri=turretSlotInArc(b,Math.atan2(dy,dx),[20]),_rc=isMoonIdx(b.moonSlots,_ri)?[18,9]:[30,15];if(b.min<_rc[0]||b.gas<_rc[1]||!rocketSpikeReady(b))b.rocketCd=.4;else if(botHit(100,'rocket',.7,[20],2.2)){b.min-=_rc[0];b.gas-=_rc[1];b.batteryCharge-=ROCKET_SPIKE;b.rocketCd=4}else{b.rocketCd=.4}} // rocket 30 minerals + 15 gas + 600mAs spike // spike consumed only on actual launch, not arc-blocked
    // satellites do not fight: vision/crash/discovery only
    b.droneCd=(b.droneCd||0)-h;if(countId(b.slots,30)&&(b.fightDrones||[]).length&&b.droneCd<=0&&dd<700&&eff>.3){b.droneCd=.8;botHit(12,'drone',.8,null,0)}
    let battleWant=null;
    let botR=Math.hypot(b.x,b.y),tgtR=Math.hypot(cand.x,cand.y);
    if(b.stance==='flee')battleWant=[-ux,-uy];
    else if(fight){let radial=dd>500?1:dd<360?-1:0;if(radial>0&&(botR<1050||tgtR<botR-160))radial=0;let strafe=inArc?.55:1.1;battleWant=[ux*radial-uy*strafe,uy*radial+ux*strafe]}
    else if(dd<520)battleWant=[-ux*.6-uy*.4,-uy*.6+ux*.4];
    else battleWant=null;
    let want=botNavSlew(b,botNavWant(b,eff,battleWant,b.stance),h);
    if(want){b.spool=Math.min(1,(b.spool||0)+.55*h);let wl=Math.hypot(want[0],want[1])||1,power=want[2]||1,od=(b.stance==='sun-escape'&&batteryCountOf(b.slots)&&(b.batteryCharge||0)>0)?1.5:1,ta=thrustAccel(b.x,b.y,countId(b.slots,17),b.mass)*.8*power*od*b.spool;moveX=want[0]/wl*ta;moveY=want[1]/wl*ta;if(od>1)b.batteryCharge=Math.max(0,b.batteryCharge-125*countId(b.slots,17)*b.spool*h);b.gas=Math.max(0,b.gas-h*1.1*b.spool*power*od)}
    else b.spool=Math.max(0,(b.spool||0)-.9*h)}
   else{b.stance='truce';b.targetName=null;b.aimAng=null;b.aimPoint=null; // no hittable target: drop lock, barrel idle sway (client)
    let want=botNavSlew(b,botNavWant(b,eff,null,'truce'),h);
    if(want){b.spool=Math.min(1,(b.spool||0)+.55*h);let wl=Math.hypot(want[0],want[1])||1,power=want[2]||1,od=(b.stance==='sun-escape'&&batteryCountOf(b.slots)&&(b.batteryCharge||0)>0)?1.5:1,ta=thrustAccel(b.x,b.y,countId(b.slots,17),b.mass)*.8*power*od*b.spool;moveX=want[0]/wl*ta;moveY=want[1]/wl*ta;if(od>1)b.batteryCharge=Math.max(0,b.batteryCharge-125*countId(b.slots,17)*b.spool*h);b.gas=Math.max(0,b.gas-h*1.1*b.spool*power*od)}
    else b.spool=Math.max(0,(b.spool||0)-.9*h)}
   let d=Math.hypot(b.x,b.y)||1,k=-gravG(d)/d,px0=b.x,py0=b.y;let[pgx,pgy]=planetGravOf(b.x,b.y,now/1000); // uniform planet gravity on Worker bots
   b.vx+=(k*b.x/MOMENTUM_INERTIA+pgx/MOMENTUM_INERTIA+moveX)*h;b.vy+=(k*b.y/MOMENTUM_INERTIA+pgy/MOMENTUM_INERTIA+moveY)*h; // gravity/I, thruster full raw
   {let sp=Math.hypot(b.vx,b.vy);if(sp>360){b.vx*=360/sp;b.vy*=360/sp}} // pathological speed sanity clamp (also repairs persisted pre-fix accumulated velocity)
   b.x+=b.vx*h;b.y+=b.vy*h; // position integration (was swallowed by comment: velocity accumulated unbounded at fixed point)
   if(sunTouch(b,px0,py0))b.hp=0;else b.hp=Math.max(0,b.hp-farDps(Math.hypot(b.x,b.y))*h); // sun surface touch lethal post-move swept; far smoothstep ramp
   if(b.hp<=0||b.fuel<=0){let sp=spawnFor((Math.random()*12)|0,[...this.players.values(),...this.bots.filter(q=>q!==b)],Math.random()*6.283);Object.assign(b,freshBot(b.name,sp.angle,sp.radius,b.team))}
   b.score=scoreOf(b);
  }
  // Contact resolution every sub-step: humans advance in local extrapolated
  // copy, bots separated from humans (human fixed, client-authoritative)
  // and each other, 3 passes for clusters. Damage to bots only here;
  // human collision damage stays client-side (no double). Cooldown gates
  // damage only, never separation.
  for(let p of humans){p.px=p.x;p.py=p.y;p.x+=(p.vx||0)*h;p.y+=(p.vy||0)*h}
  for(let iter=0;iter<3;iter++){
   for(let b of this.bots)for(let p of humans){
    let imp=collidePair(p,b,h,true,iter>0);
    if(iter===0&&imp>4&&(b.hitCd||0)<=0){let mu=1/(1/planetMassOf(p)+1/planetMassOf(b));
     b.hp=Math.max(0,b.hp-Math.min(90,mu*imp*imp*.11+imp*.35));b.hitCd=1.5}}
   for(let i=0;i<this.bots.length;i++)for(let j=i+1;j<this.bots.length;j++){
    let a=this.bots[i],b=this.bots[j],imp=collidePair(a,b,h,false,iter>0);
    if(iter===0&&imp>4){let mu=1/(1/planetMassOf(a)+1/planetMassOf(b));
     let dmg=Math.min(90,mu*imp*imp*.11+imp*.35);
     if((a.hitCd||0)<=0){a.hp=Math.max(0,a.hp-dmg);a.hitCd=1.5}
     if((b.hitCd||0)<=0){b.hp=Math.max(0,b.hp-dmg);b.hitCd=1.5}}}}
   this.stepProjectiles(h,humans,now);
  }
 }
 uniqueName(requested,selfId,now){
  let base=cleanName(requested);
  // Only ACTIVE connections reserve a name. A left/inactive restore tombstone
  // keeps its planet for 120s but must not force AKSFSW -> AKSFSW 2/3.
  let activeSet=new Set(this.active(now));
  let taken=new Set([...activeSet].filter(v=>v.id!==selfId).map(v=>v.name));
  if(!taken.has(base))return base;
  let m=base.match(/^(.*?)\s+(\d+)$/),stem=(m&&m[1])?m[1]:base,n=(m&&m[1])?+m[2]+1:2;
  while(true){let suffix=' '+n,cand=stem.slice(0,32-suffix.length).trimEnd()+suffix;
   if(!taken.has(cand))return cand;n++}
 }
 bucket(key,now,limit,amount){
  let b=this.rate.get(key);
  if(!b||now-b.t>=1000){b={t:now,n:0};this.rate.set(key,b)}
  if(b.n+amount>limit)return false;
  b.n+=amount;return true;
 }
 acceptShots(p,attacker,now){
  // Remote human shots relayed as projectile bodies: previously only the
  // damage event arrived, enemy human bullets were never rendered.
  let list=Array.isArray(p.shots)?p.shots.slice(0,40):[];
  const W={bullet:{slots:[10,11],dmg:15,life:2.2},laser:{slots:[12],dmg:5,life:0},
   rocket:{slots:[20],dmg:100,life:12},satellite:{slots:[19],dmg:6,life:1.6},drone:{slots:[],tech:14,dmg:12,life:1.6}};
  for(let sh of list){
   if(!sh||!W[sh.src]||!sh.uid)continue;
   let rule=W[sh.src];
   if(rule.tech?!attacker.tech.includes(rule.tech):!rule.slots.some(id=>attacker.slots.includes(id)))continue;
   let shotId=attacker.id+':'+String(sh.uid).slice(0,48);
   if((this.shotEvents||[]).some(q=>q.shotId===shotId))continue;
   if(!this.bucket('shots:'+attacker.id,now,40,1))continue;
   let x=clamp(sh.x,-12000,12000,attacker.x),y=clamp(sh.y,-12000,12000,attacker.y);
   if(Math.hypot(x-attacker.x,y-attacker.y)>600)continue; // muzzle near shooter
   this.recordShot({shotId,src:sh.src,slot:sh.slot|0,ang:clamp(sh.ang,-Math.PI,Math.PI,0),
    head:clamp(sh.ang,-Math.PI,Math.PI,0),x,y,
    vx:clamp(sh.vx,-700,700,0),vy:clamp(sh.vy,-700,700,0),
    dmg:clamp(sh.dmg,0,rule.dmg,rule.dmg),life:rule.life,
    ownerName:attacker.name,ownerId:attacker.id,ownerVx:attacker.vx||0,ownerVy:attacker.vy||0,
    targetName:sh.targetName?String(sh.targetName).slice(0,32):null,
    hx:Number.isFinite(+sh.hx)?clamp(sh.hx,-12000,12000,x):null,
    hy:Number.isFinite(+sh.hy)?clamp(sh.hy,-12000,12000,y):null,t:now});
  }
 }
 acceptEvents(p,attacker,now){
  let activeSet=new Set(this.active(now));
  let list=Array.isArray(p.events)?p.events.slice(0,20):[];
  let accepted=[];
  for(let ev of list){
   let drop=reason=>{this.stats.evDrop++;this.log('ev_drop',{id:attacker.id,reason})};
   if(!ev||ev.type!=='damage'||!ev.id||!ev.target){drop('shape');continue}
   let evId=String(ev.id).slice(0,64),targetId=String(ev.target).slice(0,40);
   let src=normalizeSrc(ev.src),rule=EVENT_RULES[src];
   let key=attacker.id+'\0'+evId;
   if(!rule){drop('src');continue}
   if(this.eventKeys.has(key)){drop('dup');continue}
   if(targetId===attacker.id){drop('self');continue}
   let targetBot=targetId.startsWith('bot:')?this.bots.find(b=>b.name===targetId.slice(4)):null;
   let target=targetBot||this.players.get(targetId);
   if(!target||(!targetBot&&!activeSet.has(target))){drop('target_inactive');continue}
   if(this.room.startsWith('ARENA')&&Number.isInteger(attacker.team)&&attacker.team===target.team){drop('friendly');continue}
   if(src==='drone'&&!countId(attacker.slots,30)){drop('no_weapon');continue}
   if(rule.slots&&!rule.slots.some(id=>attacker.slots.includes(id))){drop('no_weapon');continue}
   let dmg=clamp(ev.dmg,0,rule.cap,0);
   if(dmg<=0){drop('dmg');continue}
   let a=extrapolated(attacker,now),t=targetBot?target:extrapolated(target,now);
   let dist=Math.hypot(a.x-t.x,a.y-t.y);
   // Collision: planets must actually be touching (radii grow with mass).
   let range=src==='collision'?Math.max(rule.range,radiusOf(attacker)+radiusOf(target)+30):rule.range;
   if(dist>range){drop('range');continue}
   let hx=clamp(ev.hx,-42000,42000,t.x),hy=clamp(ev.hy,-42000,42000,t.y);
   let impactMax=src==='collision'?radiusOf(target)+70:200;
   if(Math.hypot(hx-t.x,hy-t.y)>impactMax){drop('impact');continue}
   if(!this.bucket('ev:'+attacker.id,now,30,1)){drop('rate_events');continue} // legit dual machine guns ~18 hits/s + laser/rocket
   if(!this.bucket('pair:'+attacker.id+'>'+targetId,now,600,dmg)){drop('rate_pair_dmg');continue} // was 120/s: legit dual kinetic 225dps mostly dropped, bot never died
   if(!this.bucket('recv:'+targetId,now,900,dmg)){drop('rate_recv_dmg');continue}
   let dvx=clamp(ev.dvx,-2.6,2.6,0),dvy=clamp(ev.dvy,-2.6,2.6,0);
   let dvl=Math.hypot(dvx,dvy);if(dvl>2.6){dvx*=2.6/dvl;dvy*=2.6/dvl} // momentum cap, no catapult via forged event
   this.eventKeys.add(key);this.stats.evOk++;
   if(targetBot){let sd=countId(targetBot.slots,28)&&targetBot.min>0&&targetBot.shieldOn!==false?dmg*.75:dmg;
    targetBot.hp=Math.max(0,targetBot.hp-sd);queueKick(targetBot,dvx,dvy);targetBot.flashAt=now;
   }else{let out={id:evId,type:'damage',target:targetId,dmg,src,hx,hy,dvx,dvy,from:attacker.id,t:now,shotId:ev.shotId?String(ev.shotId).slice(0,80):null};
    this.events.push(out);accepted.push(out)}
  }
  if(this.events.length>MAX_EVENTS)this.events=this.events.slice(-MAX_EVENTS);
  if(accepted.length&&this.sql){
   // Events batch: one transaction for the whole accepted batch.
   let write=()=>{for(let out of accepted){
    this.sql.exec(`INSERT OR IGNORE INTO events(ev_id,from_id,target_id,payload_json,created_at)
      VALUES(?,?,?,?,?)`,out.id,out.from,out.target,JSON.stringify(out),now);
    this.stats.dbWrites++;
   }};
   try{if(this.sql.transactionSync)this.sql.transactionSync(write);else write()}catch(e){}
  }
  return accepted;
 }
 snapshot(now,selfId=null,extra={}){
  let activeList=this.active(now);let players=activeList.map(v=>{let e=extrapolated(v,now);if(!this.room.startsWith('ARENA'))e.team=-1;return e});
  let self=selfId&&this.players.has(selfId)?extrapolated(this.players.get(selfId),now):null;
  let host=[...activeList].sort((a,b)=>(a.joinedAt||a.t)-(b.joinedAt||b.t)||a.id.localeCompare(b.id))[0];
  return{build:BUILD,cap:MAX_REAL,realCount:players.length,hostId:host?host.id:null,
   you:self?{...self}:null,bots:this.bots.map(b=>({...b,team:this.room.startsWith('ARENA')?b.team:-1,score:scoreOf(b)})),chats:(this.chats||[]).filter(c=>now-c.t<15000).slice(-20),
   // Shot queue (every enemy shot) + in-flight authoritative projectiles
   // fallback: client spawns each unseen shotId body exactly once.
   shots:(this.shotEvents||[]).filter(q=>now-q.t<(q.src==='rocket'?13000:3000)).slice(-96),
   projectiles:(this.projectiles||[]).map(q=>({shotId:q.shotId,src:q.src,ang:q.head,head:q.head,
    x:q.x,y:q.y,vx:q.vx,vy:q.vy,dmg:q.dmg,life:Math.max(0,q.life),current:true,
    ownerName:q.ownerName,ownerId:null,ownerVx:q.ownerVx,ownerVy:q.ownerVy,
    targetName:q.targetName,t:now})),
   players,serverTime:now,...extra};
 }
 eventsFor(id,now){return this.events.filter(e=>e.target===id&&now-e.t<EVENT_TTL_MS)}
 broadcastPresence(kind,exceptWs=null){
  let now=Date.now();
  for(let ws of this.wsSockets()){
   if(ws===exceptWs)continue;
   let att=null;try{att=ws.deserializeAttachment()}catch(e){}
   if(!att||!att.id)continue;
   try{ws.send(JSON.stringify(this.snapshot(now,att.id,
    {spawn:null,restore:null,replaced:false,stale:false,presence:kind,
     events:this.eventsFor(att.id,now)})))}catch(e){}
  }
 }
 broadcastDamage(accepted){
  if(!accepted||!accepted.length)return;
  let now=Date.now(),targets=new Set(accepted.map(e=>e.target));
  for(let ws of this.wsSockets()){
   let att=null;try{att=ws.deserializeAttachment()}catch(e){}
   if(!att||!targets.has(att.id))continue;
   try{ws.send(JSON.stringify(this.snapshot(now,att.id,
    {spawn:null,restore:null,replaced:false,stale:false,presence:'damage',
     events:this.eventsFor(att.id,now)})))}catch(e){}
  }
 }
 closeSocketsFor(id,session,code=1000){
  for(let ws of this.wsSockets()){
   let att=null;try{att=ws.deserializeAttachment()}catch(e){}
   if(att&&((id&&att.id===id)||(session&&att.session===session))){
    try{ws.close(code,'session closed')}catch(e){}}}}
 closeOldSockets(id,session){
  for(let ws of this.wsSockets()){
   let att=null;try{att=ws.deserializeAttachment()}catch(e){}
   if(att&&att.id===id&&att.session&&att.session!==session){
    try{ws.send(JSON.stringify({build:BUILD,replaced:true,stale:false,
     error:'replaced',players:[],bots:[],events:[]}))}catch(e){}
    try{ws.close(4001,'replaced')}catch(e){}
    this.log('replace',{id,reason:'old_socket_closed'});
   }
  }
 }
 // Core join/sync/leave logic shared by HTTP fallback and WebSocket hello/sync.
 // Returns {status,body,accepted,presence}.
 async handlePayload(p,now){
  let session=String(p.session||'').slice(0,64);
  let prevSession=String(p.prevSession||'').slice(0,64);
  // BUILD parity handshake: mismatched client build is rejected explicitly
  // (leave always allowed so old tabs can still terminate cleanly).
  let clientBuild=String(p.clientBuild||p.build||'').slice(0,64);
  let clientProto=p.proto===undefined?null:+p.proto;
  if(!p.leave&&clientProto!==null&&Number.isFinite(clientProto)&&clientProto<MIN_PROTO_VER){
   this.log('proto_mismatch',{clientProto,sessTag:sessTag(session)});
   return{status:426,body:{error:'upgrade_required',reloadRequired:true,build:BUILD,proto:PROTO_VER,minProto:MIN_PROTO_VER,players:[],bots:[],events:[]}};
  }
  let updateAvailable=!!clientBuild&&clientBuild!==BUILD;
  let seq=Math.max(0,Math.floor(+p.seq||0));
  if(!session){
   this.log('auth_fail',{reason:'missing_session'});
   return{status:400,body:{error:'missing_session',build:BUILD}};
  }
  let suppliedId=String(p.id||'').slice(0,40);
  if(!p.leave&&(this.closedSessions.has(suppliedId+'\0'+session)||this.closedSessions.has('\0'+session))){
   this.log('stale',{id:suppliedId,seq,reason:'terminated_session'});
   return{status:200,body:this.snapshot(now,null,{spawn:null,restore:null,replaced:true,
    stale:true,events:[]})};
  }
  let existing=suppliedId?this.players.get(suppliedId):null;
  let wakeAge=existing?Math.max(0,(now-existing.t)/1000):0;
  // prevSession atomic terminate: reconnect hello carries the previous
  // session; close it (all its sockets) in the same request that restores,
  // so no leave tombstone can reject the restore and no zombie socket lives.
  if(prevSession&&prevSession!==session&&!p.leave){
   this.recordClosed('\0'+prevSession,now+RESTORE_MS);
   if(suppliedId)this.recordClosed(suppliedId+'\0'+prevSession,now+RESTORE_MS);
   this.closeSocketsFor('',prevSession,4001);
   this.log('prev_session_terminate',{id:suppliedId,sessTag:sessTag(prevSession)});
   if(existing&&existing.session===prevSession)existing.closedSession='';
  }
  let token=String(p.token||'').slice(0,128);
  let issuedToken=null;

  // Session-only leave/terminate: join was still in flight, client never
  // learned its server id/token. The unguessable session id identifies the
  // zombie record (if the join landed first) and blocks it if it lands later.
  if(p.leave&&!suppliedId){
   this.recordClosed('\0'+session,now+RESTORE_MS);
   this.closeSocketsFor('',session,1000);
   let zombies=[...this.players.values()].filter(v=>v.session===session);
   for(let zombie of zombies){
    if(p.terminate){this.players.delete(zombie.id);this.respawns.delete(zombie.id);
     this.dirty.add(zombie.id);this.log('terminate',{id:zombie.id,seq,sessTag:sessTag(session),activeN:this.active(now).length})}
    else{zombie.leftAt=now;zombie.closedSession=session;
     zombie.t=Math.min(zombie.t,now-ACTIVE_MS-1);this.dirty.add(zombie.id);
     this.log('leave',{id:zombie.id,seq,sessTag:sessTag(session),activeN:this.active(now).length})}
    this.flushSql(true);await this.scheduleAlarm(now);
   }
   return{status:200,presence:'leave',body:this.snapshot(now,null,
    {spawn:null,restore:null,replaced:false,stale:false,events:[]})};
  }
  // Leave: authenticated, session-bound, and closed sessions cannot resurrect.
  if(p.leave){
   if(!existing||!token||!existing.tokenHash||
      !constEq(await sha256Hex(token),existing.tokenHash)||existing.session!==session){
    this.stats.authFail++;this.log('auth_fail',{id:suppliedId,reason:'leave'});
    return{status:403,body:{error:'auth_fail',authFail:true,reason:'leave',build:BUILD}};
   }
   this.recordClosed(existing.id+'\0'+session,now+RESTORE_MS);
   this.closeSocketsFor(existing.id,session,1000); // session leave closes ALL its sockets
   if(p.terminate){
    // Explicit termination (menu / mode switch): delete the record now so
    // name, spawn and leaderboard slot are freed immediately, not on expiry.
    let deadId=existing.id;
    this.players.delete(deadId);this.respawns.delete(deadId);
    this.dirty.add(deadId);this.flushSql(true);await this.scheduleAlarm(now);
    this.log('terminate',{id:deadId,seq,sessTag:sessTag(session),activeN:this.active(now).length});
   }else{
    existing.leftAt=now;existing.closedSession=session;
    existing.t=Math.min(existing.t,now-ACTIVE_MS-1);
    this.dirty.add(existing.id);this.flushSql(true);await this.scheduleAlarm(now);
    this.log('leave',{id:existing.id,seq,sessTag:sessTag(session),activeN:this.active(now).length});
   }
   return{status:200,presence:'leave',body:this.snapshot(now,null,
    {spawn:null,restore:null,replaced:false,stale:false,events:[]})};
  }

  // Authenticate an existing identity. Unknown / legacy identities are never
  // trusted from a client-chosen id: join issues a fresh server id + token.
  if(existing){
   if(!token||!existing.tokenHash||!constEq(await sha256Hex(token),existing.tokenHash)){
    this.stats.authFail++;this.log('auth_fail',{id:suppliedId,reason:existing.tokenHash?'token':'legacy_no_token'});
    return{status:403,body:{error:'auth_fail',authFail:true,reason:existing&&existing.tokenHash?'token':'legacy_no_token',resetIdentity:true,build:BUILD}};
   }
  }else if(!p.join){
   this.stats.authFail++;this.log('auth_fail',{id:suppliedId,reason:'unknown_nonjoin'});
   return{status:403,body:{error:'auth_fail',authFail:true,reason:'unknown_nonjoin',resetIdentity:true,build:BUILD}};
  }

  if(existing&&p.join&&existing.closedSession&&session===existing.closedSession){
   this.log('stale',{id:existing.id,seq,reason:'closed_session_join'});
   return{status:200,body:this.snapshot(now,existing.id,{spawn:null,restore:null,replaced:true,
    stale:true,events:[]})};
  }
  let isNew=!existing;
  let id=existing?existing.id:null;
  let activeNow=this.active(now);
  let existingActive=existing&&activeNow.includes(existing);
  if((isNew||(p.join&&!existingActive))&&activeNow.length>=MAX_REAL){
   // Keep 30m idle display normally; evict oldest idle only when room full.
   let idleVictim=activeNow.filter(v=>v.idle&&now-v.t>ACTIVE_MS).sort((a,b)=>a.t-b.t)[0];
   if(idleVictim){idleVictim.leftAt=now;idleVictim.idle=false;this.dirty.add(idleVictim.id);
    this.log('idle_evict_full',{id:idleVictim.id,ageMs:now-idleVictim.t,activeN:activeNow.length});
    activeNow=this.active(now)}
  }
  if((isNew||(p.join&&!existingActive))&&activeNow.length>=MAX_REAL){
   this.log('full',{id:id||'',activeN:activeNow.length});
   return{status:409,body:this.snapshot(now,id,{full:true,spawn:null,restore:null,
    replaced:false,stale:false,events:[]})};
  }

  if(existing&&!p.join){
   if(existing.closedSession&&session===existing.closedSession){
    this.log('stale',{id,seq,reason:'closed_session'});
    return{status:200,body:this.snapshot(now,id,{spawn:null,restore:null,replaced:true,
     stale:true,events:this.eventsFor(id,now)})};
   }
   if(session!==existing.session){
    this.log('replace',{id,seq,reason:'old_session_sync'});
    return{status:200,body:this.snapshot(now,id,{spawn:null,restore:null,replaced:true,
     stale:false,events:this.eventsFor(id,now)})};
   }
   if(seq&&existing.seq&&seq<=existing.seq){
    this.stats.seqGaps++;
    return{status:200,body:this.snapshot(now,id,{spawn:null,restore:null,replaced:false,
     stale:true,events:this.eventsFor(id,now)})};
   }
   if(existing.seq&&seq>existing.seq+1)this.stats.seqGaps+=seq-existing.seq-1;
  }

  // Active custom name reject: a typed custom name already active on another
  // player is rejected explicitly, never silently suffixed. Default
  // Commander names still allocate Commander 2/3... (uniqueName).
  let wantedName=cleanName(p.name||'');
  let isCustom=wantedName&&!/^Commander( \d+)?$/.test(wantedName);
  if(isCustom&&p.join){
   let holder=this.active(now).find(v=>v.id!==(existing?existing.id:'')&&v.name===wantedName);
   if(holder){
    this.log('name_taken',{id:existing?existing.id:'',sessTag:sessTag(session)});
    return{status:409,body:{build:BUILD,nameTaken:true,nameInUse:true,name:wantedName,players:[],bots:[],events:[]}};
   }
  }
  let spawn=null,restore=null,accepted=[],renamedFrom='';
  if(isNew){
   id=randomId();
   while(this.players.has(id))id=randomId();
   issuedToken=randomToken();
   existing={id,tokenHash:await sha256Hex(issuedToken),session,seq:0,spawnIndex:0,
    name:'Commander',t:now,joinedAt:now,leftAt:0,closedSession:'',...stateFromPayload(p),hp:1000,slots:[0,0,0,0,0],min:130,gas:25,tech:[],upg:[],mass:15626,fuel:1800,discScore:0,discovered:[],specialRes:{},battleScore:0,sats:[],research:0,researchLeft:0,upgFrom:0,upgLeft:0}; // new identity = fresh planet, client payload state never trusted (arena kill actually kills)
   this.players.set(id,existing);
  }

  let used=new Set(this.active(now).filter(v=>v.id!==id).map(v=>v.spawnIndex));
  let idx=existing.spawnIndex!==undefined?existing.spawnIndex:0;
  if(isNew||used.has(idx)){idx=0;while(used.has(idx))idx++}
  existing.spawnIndex=idx;
  let others=[...this.players.values()].filter(v=>v.id!==id);

  let _ex0=!isNew?extrapolated(existing,now):null;
  if(_ex0&&p.join&&(_ex0.hp<=0||sunTouch(_ex0)||Math.hypot(_ex0.x,_ex0.y)<2200))p.respawn=true; // dead/sun-crashed cached state: fresh spawn, never restore crash
  if(!isNew&&p.join&&!p.respawn){
   // Commit extrapolated restore state before responding: no snap-back.
   let ex=_ex0;
   Object.assign(existing,{x:ex.x,y:ex.y,vx:ex.vx,vy:ex.vy,hp:ex.hp,min:ex.min,
    gas:ex.gas,fuel:ex.fuel,researchLeft:ex.researchLeft,upgLeft:ex.upgLeft});
   let oldRestoreName=existing.name;
   if(p.nameDirty&&p.name)existing.name=this.uniqueName(p.name,id,now);
   else existing.name=this.uniqueName(existing.name,id,now);
   if(existing.name!==oldRestoreName){renamedFrom=oldRestoreName;
    this.log('rename',{id,seq,cause:p.nameDirty?'dirty_collision':'restore_collision'})}
   existing.t=now;existing.session=session;existing.seq=seq;existing.idle=!!p.idle;
   existing.leftAt=0;existing.closedSession='';
   restore={...extrapolated(existing,now),index:idx,name:existing.name};
   this.log('restore',{id,seq,sessTag:sessTag(session),activeN:this.active(now).length});
  }else{
   let st=stateFromPayload(p);if(isNew)Object.assign(st,{hp:1000,slots:[0,0,0,0,0],min:130,gas:25,tech:[],upg:[],mass:15626,fuel:1800,discScore:0,discovered:[],specialRes:{},battleScore:0,sats:[],research:0,researchLeft:0,upgFrom:0,upgLeft:0});
   if(isNew||p.respawn){
    let rc=(this.respawns.get(id)||0)+(p.respawn?1:0);this.respawns.set(id,rc);
    spawn=spawnFor(idx,[...others.map(v=>extrapolated(v,now)),...this.bots],rc*1.7+idx); // separation vs real planets AND bots, at current extrapolated positions
    st.x=spawn.x;st.y=spawn.y;st.vx=spawn.vx;st.vy=spawn.vy;
    if(p.respawn)this.log('respawn',{id,seq,activeN:this.active(now).length});
   }
   let oldName=existing.name;
   if(!isNew&&!p.respawn&&existing.upgChoice&&[11,31].includes(existing.upgChoice[10]|0)){let _lock=existing.upgChoice[10]|0;st.upgChoice={10:_lock};if(!st.upg.includes(10))st.upg.push(10);st.slots=st.slots.map(id=>(id===11||id===31)?_lock:id);if(st.upgFrom===10&&st.upgTo!==_lock){st.upgFrom=0;st.upgTo=0;st.upgLeft=0}} // fork lock-in permanent: server ignores later switch attempts, converts other path to chosen
   if(p.respawn){st.upgChoice={};st.upg=[];st.upgFrom=0;st.upgTo=0;st.upgLeft=0}
   if(existing.respawnProg&&st.respawnProg){st.respawnProg.spent=Math.max(existing.respawnProg.spent||0,st.respawnProg.spent||0);st.respawnProg.milestones=(existing.respawnProg.milestones||0)|(st.respawnProg.milestones||0)} // anti-farming: spent/milestones monotonic server-side
   Object.assign(existing,st,{id,t:now,session,seq,spawnIndex:idx,leftAt:0,closedSession:''});
   existing.name=this.uniqueName(p.name||existing.name,id,now);
   if(!isNew&&p.join&&oldName&&existing.name!==oldName)
    this.log('rename',{id,seq,activeN:this.active(now).length});
   if(isNew)this.log('join',{id,seq,sessTag:sessTag(session),activeN:this.active(now).length});
   this.acceptShots(p,existing,now);accepted=this.acceptEvents(p,existing,now);
  }
  if(this.room.startsWith('ARENA')&&!Number.isInteger(existing.team)){let counts=[0,0,0];
   for(let v of this.active(now))if(v.id!==id&&Number.isInteger(v.team))counts[v.team]++;
   for(let b of this.bots)if(Number.isInteger(b.team))counts[b.team]++;
   existing.team=counts.indexOf(Math.min(...counts))}
  if(!this.room.startsWith('ARENA'))existing.team=-1;
  if(Array.isArray(p.chats)){this.chats=this.chats||[];
   for(let c of p.chats.slice(0,5)){let text=String(c&&c.text||'').replace(/[<>&]/g,'').trim().slice(0,120);
    if(!text)continue;
    if(this.chats.filter(q=>q.from===id&&now-q.t<10000).length>=5)break;
    this.chats.push({id:String(c.id||now+Math.random()).slice(0,64),from:id,name:existing.name,team:existing.team,scope:c.scope==='team'?'team':'all',text,t:now})}
   this.chats=this.chats.filter(c=>now-c.t<30000).slice(-50)}
  if(p.terminate){this.players.delete(id);this.dirty.delete(id);this.log('terminate',{id});return{terminated:true,build:BUILD,proto:PROTO}}
  existing.score=scoreOf(existing);
  this.dirty.add(id);
  this.flushSql(!!(isNew||p.join||p.respawn));
  await this.scheduleAlarm(now);
  let out=this.snapshot(now,id,{spawn,restore,replaced:false,stale:false,
   events:this.eventsFor(id,now),updateAvailable,wakeAge,proto:PROTO_VER,
   ...(renamedFrom?{renamedFrom}:{}),...(issuedToken?{authToken:issuedToken}:{})});
  if(out.you)this.stats.ages.push(out.you.age||0);
  return{status:200,body:out,accepted,presence:(isNew||p.join)?'join':null};
 }
 async fetch(req){
  const cors={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS',
   'access-control-allow-headers':'content-type'};
  if(req.method==='OPTIONS')return new Response(null,{headers:cors});
  let url=new URL(req.url);
  let parts=url.pathname.split('/').filter(Boolean);
  if(parts[parts.length-1]==='ws')parts.pop();
  this.room=parts[0]==='arena'?'ARENA-20261226-2037':decodeURIComponent(parts[parts.length-1]||'?').toUpperCase();
  this.persistRoom();
  let now=Date.now();this.cleanup(now);this.advanceBots(now);this.maybeRollup(now);
  if((req.headers.get('Upgrade')||'').toLowerCase()==='websocket'){
   // WebSocket Hibernation: DO accepts and may hibernate between messages;
   // attachment survives hibernation, no timers keep it awake.
   let pair=new WebSocketPair();
   this.state.acceptWebSocket(pair[1]);
   try{pair[1].serializeAttachment({pending:true,room:this.room,connectedAt:now})}catch(e){}
   this.log('ws_open',{activeN:this.active(now).length,wsOpen:this.wsSockets().length});
   await this.scheduleAlarm(now);
   return new Response(null,{status:101,webSocket:pair[0]});
  }
  if(req.method!=='POST'){
   this.flushSql(false);await this.scheduleAlarm(now);
   return Response.json(this.snapshot(now,null,{spawn:null,restore:null,replaced:false,stale:false,events:[]}),{headers:cors});
  }
  this.stats.polls++;
  // MAX_BODY on the actual text bytes: content-length can be absent/chunked.
  let text=await req.text();
  if(new TextEncoder().encode(text).length>MAX_BODY)
   return Response.json({error:'body_too_large'},{status:413,headers:cors});
  let p;
  try{p=JSON.parse(text)}catch(e){
   return Response.json({error:'bad_json'},{status:400,headers:cors})}
  if(!p||typeof p!=='object'||Array.isArray(p))
   return Response.json({error:'bad_body'},{status:400,headers:cors});
  let res=await this.handlePayload(p,now);
  if(res.presence)this.broadcastPresence(res.presence);
  if(res.accepted)this.broadcastDamage(res.accepted);
  return Response.json(res.body,{status:res.status,headers:cors});
 }
 async webSocketMessage(ws,message){
  let now=Date.now();
  this.cleanup(now);this.advanceBots(now);this.maybeRollup(now);
  let text=typeof message==='string'?message:new TextDecoder().decode(message);
  if(text==='ping'){try{ws.send('pong')}catch(e){}return}
  if(new TextEncoder().encode(text).length>MAX_BODY){
   try{ws.send(JSON.stringify({error:'body_too_large'}));ws.close(1009,'too large')}catch(e){}
   return;
  }
  let p;
  try{p=JSON.parse(text)}catch(e){
   try{ws.send(JSON.stringify({error:'bad_json'}))}catch(err){}
   return;
  }
  if(!p||typeof p!=='object'||Array.isArray(p))return;
  this.stats.wsMsgs++;
  if(p.type==='hello')p.join=true;
  if(p.type==='leave')p.leave=true;
  if(p.type==='terminate'){p.leave=true;p.terminate=true}
  let att=null;try{att=ws.deserializeAttachment()}catch(e){}
  if(att&&att.room){this.room=att.room;this.persistRoom()}
  if((!att||att.pending)&&!p.join&&!p.leave){
   try{ws.send(JSON.stringify({error:'hello_required',authFail:true,resetIdentity:true}))}catch(e){}
   return;
  }
  let res=await this.handlePayload(p,now);
  let body={...res.body,ackSeq:Math.max(0,Math.floor(+p.seq||0)),ws:true};
  try{ws.send(JSON.stringify(body))}catch(e){}
  if(body.you&&body.you.id){
   try{ws.serializeAttachment({id:body.you.id,session:String(p.session||'').slice(0,64),
    room:this.room,joinedAt:now})}catch(e){}
   if(p.join)this.closeOldSockets(body.you.id,String(p.session||''));
  }
  if(res.presence)this.broadcastPresence(res.presence,ws);
  if(res.accepted)this.broadcastDamage(res.accepted);
  if(p.terminate&&res.status===200){try{ws.close(1000,'terminated')}catch(e){}}
  else if(body.replaced){try{ws.close(4001,'replaced')}catch(e){}}
  await this.scheduleAlarm(now);
 }
 async webSocketClose(ws,code,reason,wasClean){
  let now=Date.now();
  let att=null;try{att=ws.deserializeAttachment()}catch(e){}
  if(att&&att.room)this.room=att.room;
  this.log('ws_close',{id:att&&att.id||'',code,activeN:this.active(now).length,
   wsOpen:this.wsSockets().length});
  if(att&&att.id){
   let p=this.players.get(att.id);
   // Only the current session's socket closing marks the player left; a
   // replaced old socket must not kill the new connection.
   if(p&&p.session===att.session&&!p.leftAt&&p.idle){
    // Background/idle tab: Safari may suspend/kill the socket, but the
    // planet remains in the arena and on the leaderboard (IDLE_MS grace).
    // Explicit leave/terminate/pagehide-unload still removes it at once.
    this.dirty.add(p.id);this.flushSql(true);
    this.log('idle_socket_close',{id:p.id,code,activeN:this.active(now).length});
    this.broadcastPresence('idle',ws);
   }else if(p&&p.session===att.session&&!p.leftAt){
    p.leftAt=now;p.closedSession=att.session; // planet remains visible 2m for reconnect restore
    this.recordClosed(p.id+'\0'+att.session,now+RESTORE_MS);
    this.dirty.add(p.id);this.flushSql(true);
    this.log('leave',{id:p.id,reason:'ws_close',activeN:this.active(now).length});
    this.broadcastPresence('leave',ws);
   }
  }
  await this.scheduleAlarm(now);
 }
 async webSocketError(ws,error){
  let att=null;try{att=ws.deserializeAttachment()}catch(e){}
  this.log('ws_error',{id:att&&att.id||'',reason:String(error&&error.message||error).slice(0,120)});
 }
}
export default{async fetch(req,env){const u=new URL(req.url);
let name=u.pathname==='/arena'||u.pathname==='/arena/ws'?'ARENA':
 (u.pathname.match(/^\/room\/([A-Za-z0-9_-]{1,16})(\/ws)?$/)||[])[1];
if(!name)return Response.json({service:'planetar api',build:BUILD,proto:PROTO_VER,minProto:MIN_PROTO_VER},
 {headers:{'access-control-allow-origin':'*'}});
let stub=env.ROOMS.get(env.ROOMS.idFromName(name.toUpperCase()));return stub.fetch(req)}}
