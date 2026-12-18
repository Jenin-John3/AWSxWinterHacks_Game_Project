import {Ring} from './ring.mjs';
import {seed,token} from './identity.mjs';

const HELLO_MS=7000, HEARTBEAT_MS=8000, GRACE_MS=25000, LIFETIME=30*60*1000;
const MAX_FANS=12;
const exact=(x,keys)=>Object.keys(x).every(k=>keys.includes(k));
const bounded=(n,lo,hi)=>Number.isFinite(n) && n>=lo && n<=hi;
const validGear=g=>Number.isInteger(g) && g>=0 && g<=3;
const empty=()=>({x:0,z:0,b:0,updated:-1e8});
function validLayout(a){
  return Array.isArray(a) && a.length===5 && bounded(a[0],.24,3.6)
    && (a[1]===0 || bounded(a[1],.12,4.5))
    && bounded(a[2],-5,5) && bounded(a[3],-5,5) && bounded(a[4],-360,360)
    && (a[1]!==0 || a.slice(2).every(v=>v===0));
}
function send(s,payload) {
  if(!s || s.readyState!==1)return;
  try { s.send(typeof payload==='string'?payload:JSON.stringify(payload)); } catch {/* close event handles recovery */}
}
function drop(s,why) {
  send(s,{t:'error',reason:why});
  try{s.close(4001,why);}catch{/* already closed */}
}

// Transport-neutral room. Only pulse() advances the 60 Hz simulation.
// Phase 0 = waiting, 1 = entrance, 2 = live, 3 = result.
export class Room {
  constructor(code,module,referee,now) {
    this.code=code;this.referee=referee;this.created=now;this.at=now;this.published=-1e6;
    this.ring=new Ring(module,seed());
    this.pending=new Map();this.members=new Map();this.slots=[null,null];
    this.phase=0;this.intro=0;this.round=1;this.cheers=0;this.leftover=0;
    this.winner=0;this.walkover=false;this.ended=false;this.dirty=true;
    this.allowed=0;this.denied=0;this.version=0;this.gear=[0,0];
  }
  get count(){return this.members.size+this.pending.size;}
  get fans(){return this.members.size-this.slots.filter(p=>p?.socket).length;}
  get paired(){
    return this.slots.every(p=>p?.ready && !!p.socket) && (this.gear[0]===0)===(this.gear[1]===0);
  }
  get paused(){return this.slots.findIndex(p=>p && !p.socket)+1;}
  attach(socket,creating,now) {
    if(this.ended || (!creating && !this.slots[0])) {drop(socket,'missing');return false;}
    if(creating && (this.slots[0] || this.pending.size)){drop(socket,'collision');return false;}
    if(this.count>=MAX_FANS+5){drop(socket,'full');return false;}
    this.pending.set(socket,{creating,now});
    return true;
  }
  detach(socket,now,explicit=false) {
    this.pending.delete(socket);
    const p=this.members.get(socket);
    if(!p)return;
    this.members.delete(socket);p.socket=null;p.input=empty();p.away=now;
    this.dirty=true;
    if(p.seat===2)return;
    for(const member of this.slots)if(member)member.input=empty();
    if(explicit)this.expire(p,now);
  }
  expire(p,now){
    const i=p.seat;
    if(this.slots[i]!==p || p.socket)return;
    if(this.phase===1 || this.phase===2){
      if(!this.slots[1-i]?.socket){this.close('ended');return;}
      this.winner=2-i;this.walkover=true;this.phase=3;
    }
    if(this.phase===0 && i===0){this.close('host-left');return;}
    this.slots[i]=null;this.dirty=true;
    if(this.phase===0)this.gear[i]=0;
    if(this.phase===3 && !this.slots.some(x=>x?.socket))this.close('ended');
    this.at=now;
  }
  close(why){
    this.ended=true;
    for(const s of [...this.members.keys(),...this.pending.keys()])drop(s,why);
    this.members.clear();this.pending.clear();this.slots=[null,null];
  }
  hello(s,m,now){
    const pending=this.pending.get(s);
    if(!pending)return;
    this.pending.delete(s);
    // Separate versions so no one can be hit by an invisible snowball.
    // v1 used fists, v2 added weapons and v3 adds spectator weather.
    const fields=['t','v','seat','hero','layout','resume'];
    if(m.v>=2)fields.push('gear');
    if(!exact(m,fields) || m.t!=='hello' || ![1,2,3].includes(m.v) ||
        (this.version!==0 && m.v!==this.version) ||
        (m.v>=2 && (!validGear(m.gear) || (m.seat!==0 && m.gear!==0))) ||
        ![0,1,2].includes(m.seat)||![0,1].includes(m.hero) ||
        (m.resume!=null && (typeof m.resume!=='string'||(m.resume!==''&&!/^[0-9a-f]{48}$/.test(m.resume)))))return drop(s,'version');
    const i=m.seat;
    let p;
    if(m.resume){
      p=this.slots[i];
      if(pending.creating || !p || p.token!==m.resume || (!p.socket && now-p.away>=p.grace))return drop(s,'expired');
      if(p.socket){const old=p.socket;this.members.delete(old);drop(old,'replaced');}
      else p.grace=Math.max(0,p.grace-Math.max(0,now-p.away));
      p.input=empty();p.seq=-1;
    }else{
      if(i===0){
        if(!pending.creating || this.slots[0] || !validLayout(m.layout))return drop(s,'invalid');
        this.layout=m.layout;this.hero=m.hero;this.version=m.v;this.gear[0]=m.gear??0;
      }else{
        if(pending.creating || !this.slots[0])return drop(s,'missing');
        if(i===1 && (this.slots[1] || this.phase!==0))return drop(s,'occupied');
        if(i===2 && this.fans>=MAX_FANS)return drop(s,'full');
      }
      p={seat:i,ready:i===0,token:i===2?'':token(),input:empty(),seq:-1,grace:GRACE_MS,away:0,
        cheerAt:-1e8,attackAt:-1e8,rematch:false,flags:0};
      if(i!==2)this.slots[i]=p;
    }
    p.socket=s;p.seen=now;p.budget=55;p.budgetAt=now;
    this.members.set(s,p);
    this.dirty=true;
    // Perform real per-member capability decisions. The same ownership
    // policy gates every movement/strike packet again with live context.
    const access=this.referee.decide(i,'Drive',i===2?0:i,
      {live:true,attack:false,paused:false,down:false,held:false,escape:false,waiting:false,done:false,paired:true});
    send(s,{t:'welcome',code:this.code,seat:i,token:p.token,hero:this.hero,layout:this.layout,
      cedar:this.referee.version,control:access.ok,rule:access.rule});
    send(s,this.frame(now));
  }
  reject(s,now,why){
    this.detach(s,now);
    drop(s,why);
  }
  message(s,raw,now){
    if(this.ended)return;
    if(typeof raw!=='string' || raw.length>640)return this.reject(s,now,'invalid');
    const p=this.members.get(s);
    if(p){
      p.budget=Math.min(55,p.budget+Math.max(0,now-p.budgetAt)*.035)-1;p.budgetAt=now;
      if(p.budget<0)return this.reject(s,now,'rate');
    }
    let m;
    try{m=JSON.parse(raw);}catch{return this.reject(s,now,'invalid');}
    if(!m || typeof m!=='object'||Array.isArray(m))return this.reject(s,now,'invalid');
    if(!p)return this.hello(s,m,now);
    p.seen=now;
    if(m.t==='ping' && exact(m,['t']))return send(s,{t:'pong'});
    if(m.t==='leave' && exact(m,['t'])){
      this.detach(s,now,true);try{s.close(1000,'left');}catch{}return;
    }
    const action=new Map([['input','Drive'],['ready','Ready'],['edit','Edit'],['start','Start'],['again','Rematch'],['cheer','Cheer'],['snow','Snowball']]).get(m.t);
    if(!action)return this.reject(s,now,'invalid');
    if(action==='Drive'){
      if(!exact(m,['t','x','z','b','q'])||!bounded(m.x,-1,1)||!bounded(m.z,-1,1)||
         !Number.isInteger(m.b)||!bounded(m.b,0,4)||!Number.isSafeInteger(m.q)||!bounded(m.q,0,2147483647))
        return this.reject(s,now,'invalid');
      if(m.q<=p.seq)return;
      p.seq=m.q;
    }else if(action==='Snowball'){
      // No world coordinates, power, timing, outcome or weather from clients.
      if(this.version!==3 || !exact(m,['t','target']) || (m.target!==0 && m.target!==1))
        return this.reject(s,now,'invalid');
    }else if(action==='Ready' && this.version>=2){
      if(!exact(m,['t','gear']) || !validGear(m.gear))return this.reject(s,now,'invalid');
    }else if(!exact(m,['t']) || (action==='Edit' && this.version<2))return this.reject(s,now,'invalid');
    const i=p.seat;
    const mode=i===2?-1:this.ring.state[16+i*24];
    const context={live:this.phase===2,waiting:this.phase===0,done:this.phase===3,paused:this.paused>0,
      paired:this.paired,attack:!!m.b,held:mode===6,escape:m.b===3,down:[8,10,11,16].includes(mode)};
    if(action==='Snowball')context.snowReady=this.ring.canThrow(m.target);
    const decision=this.referee.decide(i,action,action==='Snowball'?m.target:(i===2?0:i),context);
    if(decision.ok)this.allowed++;else this.denied++;
    // A visible decision trail, without session IDs, room codes or private input.
    if(m.b || !decision.ok || action!=='Drive'){
      send(s,{t:'rule',action,allow:decision.ok,rule:decision.rule});
    }
    if(!decision.ok)return;
    switch(action){
      case 'Drive':
        p.input.x=m.x;p.input.z=m.z;p.input.updated=now;
        if(m.b && now-p.attackAt>=70 && !p.input.b){p.input.b=m.b;p.attackAt=now;}
        return;
      case 'Cheer':
        if(now-p.cheerAt<1300)return;
        p.cheerAt=now;this.cheers++;
        if(this.version===3)this.ring.cheer();
        break;
      case 'Snowball':
        this.ring.throwSnow(m.target);
        break;
      case 'Edit':p.ready=false;break;
      case 'Ready':this.gear[i]=m.gear??0;p.ready=true;break;
      case 'Start':this.start(now);break;
      case 'Rematch':
        if(this.walkover || !this.paired)return;
        p.rematch=true;
        if(this.slots.every(x=>x.rematch)){this.round++;this.start(now);}
        break;
    }
    this.dirty=true;
  }
  start(now) {
    this.at=now;this.phase=1;this.intro=3200;this.leftover=0;
    this.winner=0;this.walkover=false;this.cheers=0;this.ring.reset(seed(),...this.gear);
    for(const p of this.slots){p.rematch=false;p.input=empty();p.grace=GRACE_MS;p.attackAt=-1e8;}
  }
  frame(now){
    const mask=key=>this.slots.reduce((v,p,i)=>v+(p?.[key]?1<<i:0),0);
    const paused=this.paused;
    const absent=paused?this.slots[paused-1]:null;
    return {t:'s',phase:this.phase,round:this.round,ms:Math.ceil(this.intro),winner:this.winner,
      g0:this.gear[0],g1:this.gear[1],
      paused,grace:absent?Math.max(0,Math.ceil((absent.grace+absent.away-now)/1000)):0,
      walk:this.walkover,online:mask('socket'),ready:mask('ready'),again:mask('rematch'),
      fans:this.fans,cheers:this.cheers,yes:this.allowed,no:this.denied,a:this.ring.snapshot(),
      ...(this.version===3?{snow:this.ring.snowState()}:{})};
  }
  pulse(now){
    if(this.ended)return;
    if(now-this.created>LIFETIME)return this.close('expired');
    for(const [s,h] of this.pending)if(now-h.now>HELLO_MS)this.reject(s,now,'timeout');
    for(const [s,p] of this.members)if(now-p.seen>HEARTBEAT_MS)this.reject(s,now,'timeout');
    for(const p of this.slots)if(p && !p.socket && now-p.away>=p.grace)this.expire(p,now);
    if(this.ended)return;
    const elapsed=Math.min(250,Math.max(0,now-this.at));
    this.at=now;
    const active=!this.paused && this.paired;
    if(active && this.phase===1){
      this.intro=Math.max(0,this.intro-elapsed);
      if(!this.intro)this.phase=2;
      this.dirty=true;
    } else if(active && this.phase===2){
      this.leftover+=elapsed*60;
      const [a,b]=this.slots.map(p=>p.input);
      for(const cmd of [a,b])if(now-cmd.updated>300)cmd.x=cmd.z=cmd.b=0;
      while(this.leftover>=1000 && !this.ring.winner){
        this.ring.step(a,b);a.b=b.b=0;this.leftover-=1000;
      }
      if(this.ring.winner){this.winner=this.ring.winner;this.phase=3;}
      this.dirty=true;
    }
    if(this.dirty || now-this.published>=500){
      this.published=now;this.dirty=false;
      const raw=JSON.stringify(this.frame(now));
      for(const s of this.members.keys()){
        if(s.bufferedAmount>128*1024){this.reject(s,now,'slow');continue;}
        send(s,raw);
      }
    }
  }
}
