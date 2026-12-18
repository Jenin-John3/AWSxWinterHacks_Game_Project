import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import cedar from '@cedar-policy/cedar-wasm/nodejs';
import {createReferee} from '../permissions.mjs';
import {Room} from '../room.mjs';
import {code,codePattern} from '../identity.mjs';
const mod=new WebAssembly.Module(readFileSync(new URL('../generated/akhada.wasm',import.meta.url)));
const ref=createReferee(cedar);
const layout=[.54,.65,.25,.04,127];
const context={live:true,attack:true,down:false,paused:false,escape:false,held:false,paired:true,waiting:false,done:false};
test('Cedar ownership, guardrails and match authority',()=>{
  assert.match(ref.version,/^4\./);
  for(let i=0;i<2;i++){
    assert.ok(ref.decide(i,'Drive',i,context).ok);
    assert.ok(!ref.decide(i,'Drive',1-i,context).ok);
    for(const change of [{paused:true},{down:true},{live:false},{held:true}]){
      assert.ok(!ref.decide(i,'Drive',i,{...context,...change}).ok);
    }
    assert.ok(ref.decide(i,'Drive',i,{...context,held:true,escape:true}).ok);
    assert.ok(!ref.decide(i,'Cheer',i,context).ok);
  }
  assert.ok(ref.decide(2,'Cheer',0,context).ok);
  for(const action of ['Drive','Rematch','Ready','Start','SetScore','unknown']){
    assert.ok(!ref.decide(2,action,0,context).ok);
  }
  const lobby={...context,waiting:true,live:false};
  assert.ok(ref.decide(0,'Start',0,lobby).ok);
  assert.ok(!ref.decide(1,'Start',1,lobby).ok);
  assert.ok(!ref.decide(0,'Start',0,{...lobby,paired:false}).ok);
});
test('invitation format is unambiguous',()=>{
  const codes=new Set();
  for(let i=0;i<500;i++){const c=code();assert.ok(codePattern.test(c));codes.add(c);}
  assert.ok(codes.size>498);
});
class Socket{
  readyState=1;
  sent=[];
  send(raw){this.sent.push(JSON.parse(raw));}
  close(_,reason){this.readyState=3;this.reason=reason;}
  last(t){return this.sent.findLast(m=>m.t===t);}
}
function rig(){
  let now=50000;
  const r=new Room(code(),mod,ref,now);
  function tell(s,m){r.message(s,JSON.stringify(m),now);}
  function join(seat,resume='',opening=seat===0&&!resume,overrides={}){
    const s=new Socket();
    if(r.attach(s,opening,now))tell(s,{t:'hello',v:1,seat,hero:0,resume,layout,...overrides});
    return s;
  }
  function advance(ms){
    for(let i=0;i<ms;i+=50){
      now+=50;
      if(now%1000===0)for(const s of r.members.keys())tell(s,{t:'ping'});
      r.pulse(now);
    }
  }
  function lose(s){r.detach(s,now);s.close(1001,'wire');}
  function battle(){
    const a=join(0),b=join(1),fan=join(2);
    tell(b,{t:'ready'});tell(a,{t:'start'});advance(3200);
    assert.equal(r.phase,2);return {a,b,fan};
  }
  return {r,join,advance,tell,lose,battle};
}
test('the host owns the layout, only a ready pair can start, seats cannot be stolen',()=>{
  const {r,join,tell,advance}=rig();
  assert.equal(join(1).reason,'missing');
  assert.equal(join(0,'',true,{layout:[30,-2,9,10,999]}).reason,'invalid');
  const a=join(0),b=join(1,'',false,{layout:[3.2,.75,-1,.03,21]});
  assert.deepEqual(b.last('welcome').layout,layout);
  assert.equal(join(1).reason,'occupied');
  assert.equal(join(0,'',false).reason,'invalid');
  tell(a,{t:'start'});advance(50);assert.equal(r.phase,0);
  tell(b,{t:'ready'});tell(b,{t:'start'});assert.equal(r.phase,0);
  tell(a,{t:'start'});assert.equal(r.phase,1);
  advance(3200);assert.equal(r.phase,2);
  assert.notEqual(a.last('welcome').token,b.last('welcome').token);
  assert.ok(!JSON.stringify(a.last('s')).includes(a.last('welcome').token));
});
test('the audience can cheer but cannot move, score or replace a player',()=>{
  const {r,battle,join,tell,advance}=rig();
  const {a,b,fan}=battle();
  assert.equal(fan.last('welcome').control,false);
  assert.equal(fan.last('welcome').token,'');
  assert.equal(fan.last('welcome').rule,'ringside-only');
  const before=r.ring.state.slice();
  tell(fan,{t:'input',x:1,z:0,b:3,q:1});
  assert.equal(fan.last('rule').allow,false);
  tell(fan,{t:'cheer'});tell(fan,{t:'cheer'});advance(250);
  assert.equal(r.cheers,1);assert.equal(r.ring.state[8],before[8]);
  assert.deepEqual(fan.last('s'),a.last('s'));assert.deepEqual(a.last('s'),b.last('s'));
  const late=join(2);
  assert.equal(late.last('s').a[0],r.ring.tick);
  tell(late,{t:'input',x:0,z:1,b:2,q:1,hp:999});
  assert.equal(late.reason,'invalid');assert.equal(r.fans,1);
  tell(fan,{t:'leave'});advance(50);assert.equal(r.fans,0);
});
test('sequence replay, stale movement and bad data are rejected',()=>{
  const {r,tell,battle,advance}=rig();
  const {a,b}=battle();
  tell(a,{t:'input',x:1,z:0,b:0,q:7});
  tell(a,{t:'input',x:-1,z:0,b:4,q:6});
  advance(150);assert.ok(r.ring.state[8]>-1.3);assert.equal(r.ring.state[16],0);
  advance(1000);assert.ok(Math.abs(r.ring.state[10])<.01);
  tell(b,{t:'input',x:1.2,z:0,b:4,q:2});assert.equal(b.reason,'invalid');
  tell(a,{t:'result',winner:1});assert.equal(a.reason,'invalid');assert.equal(r.winner,0);
});
test('transient loss pauses everyone, a valid return continues, a timeout forfeits',()=>{
  const {r,battle,join,lose,advance}=rig();
  const {a,b,fan}=battle();advance(2000);const mark=r.ring.tick;
  lose(b);advance(3000);assert.equal(r.ring.tick,mark);assert.equal(fan.last('s').paused,2);
  assert.equal(join(1,'0'.repeat(48)).reason,'expired');
  assert.equal(join(1).reason,'occupied');
  const restored=join(1,b.last('welcome').token);advance(1000);
  assert.equal(r.ring.tick,mark+60);assert.equal(restored.last('s').paused,0);
  lose(restored);advance(22100);
  assert.equal(r.winner,1);assert.equal(a.last('s').walk,true);
  assert.equal(join(1,b.last('welcome').token).reason,'expired');
});
test('equal idle players draw, both must agree to a clean rematch',()=>{
  const {r,battle,tell,advance}=rig();
  const {a,b,fan}=battle();advance(85100);
  assert.equal(r.phase,3);assert.equal(r.winner,3);
  tell(a,{t:'again'});tell(fan,{t:'again'});advance(400);
  assert.equal(r.round,1);assert.equal(b.last('s').again,1);
  tell(b,{t:'again'});advance(100);assert.equal(r.round,2);
  assert.equal(r.phase,1);assert.equal(r.ring.tick,0);assert.equal(r.winner,0);
  assert.equal(r.ring.state[14],100);assert.equal(r.ring.state[38],100);
});
test('simultaneous approaches, strikes and shared knockout by input alone',()=>{
  const {r,battle,tell,advance}=rig();
  const {a,b,fan}=battle();
  for(let q=1;q<=1450 && !r.winner;q++){
    const s=r.ring.state;
    const dx=s[32]-s[8],dz=s[33]-s[9],d=Math.hypot(dx,dz);
    tell(a,{t:'input',x:dx/d,z:dz/d,q,b:d<1.38 && q%22===1?4:0});
    tell(b,{t:'input',x:-dx/d,z:-dz/d,q,b:0});
    advance(50);
  }
  assert.equal(r.winner,1);assert.equal(r.ring.state[38],0);
  assert.deepEqual(fan.last('s'),a.last('s'));assert.deepEqual(a.last('s'),b.last('s'));
});
test('rate and size caps, room expiry and spectator capacity',()=>{
  const {r,battle,join,tell}=rig();
  const {fan}=battle();
  for(let i=0;i<11;i++)assert.equal(join(2).readyState,1);
  assert.equal(join(2).reason,'full');
  for(let i=0;i<80;i++)tell(fan,{t:'ping'});
  assert.equal(fan.reason,'rate');
  const huge=join(2);tell(huge,{t:'x'.repeat(700)});assert.equal(huge.reason,'invalid');
  r.pulse(r.created+1800001);assert.equal(r.ended,true);assert.equal(r.count,0);
});

test('both players must agree on the fight, with independent gear and no mid-bout changes',()=>{
  const {r,join,tell,advance,lose}=rig();
  const a=join(0,'',true,{v:2,gear:1});
  assert.equal(join(1).reason,'version');
  const b=join(1,'',false,{v:2,gear:0}),fan=join(2,'',false,{v:2,gear:0});
  assert.equal(fan.last('s').g0,1);
  tell(fan,{t:'ready',gear:3});tell(fan,{t:'edit'});
  assert.equal(fan.last('rule').allow,false);assert.deepEqual(r.gear,[1,0]);
  tell(b,{t:'ready',gear:0});tell(a,{t:'start'});assert.equal(r.phase,0);
  assert.equal(a.last('rule').allow,false);assert.equal(r.paired,false);
  tell(b,{t:'ready',gear:3});assert.ok(r.paired);
  tell(a,{t:'edit'});tell(a,{t:'start'});assert.equal(r.phase,0);
  tell(a,{t:'ready',gear:2});tell(a,{t:'start'});advance(3250);
  assert.equal(r.phase,2);assert.deepEqual(r.gear,[2,3]);
  assert.equal(fan.last('s').g0,2);assert.equal(fan.last('s').g1,3);
  tell(b,{t:'ready',gear:1});tell(a,{t:'edit'});assert.ok(!b.last('rule').allow && !a.last('rule').allow);
  assert.deepEqual(r.gear,[2,3]);
  const token=a.last('welcome').token;
  lose(a);advance(200);
  const recovered=join(0,token,false,{v:2,gear:1});
  assert.equal(recovered.last('s').g0,2);
  assert.equal(recovered.last('s').g1,3);
  assert.ok(!ref.decide(1,'Edit',0,{...context,waiting:true}).ok);
});
test('invalid gear, mixed protocol and bonus fields cannot change damage or opponent gear',()=>{
  const {r,join,tell}=rig();
  for(const gear of [-1,4,1.25,'1',null,256]){
    assert.equal(join(0,'',true,{v:2,gear}).reason,'version');
  }
  const a=join(0,'',true,{v:2,gear:0});
  const b=join(1,'',false,{v:2,gear:0});
  tell(b,{t:'ready',gear:1,damage:56});assert.equal(b.reason,'invalid');
  assert.deepEqual(r.gear,[0,0]);
  tell(a,{t:'ready',gear:-1});assert.equal(a.reason,'invalid');
  const room=rig();room.join(0);
  assert.equal(room.join(1,'',false,{v:2,gear:0}).reason,'version');
});

test('an unused handshake cannot claim a seat, evict a fighter or pause a match',()=>{
  const {r,join,tell,advance,lose}=rig();
  const host=join(0);
  const primary=new Socket();
  assert.equal(r.attach(primary,false,50000),true);
  const second=join(1);
  assert.ok(second.last('welcome').token);
  assert.equal(primary.sent.length,0);
  tell(second,{t:'ready'});tell(host,{t:'start'});advance(3200);
  assert.equal(r.phase,2);
  lose(primary);
  assert.equal(r.paused,0);
  assert.equal(r.members.size,2);
  assert.equal(r.pending.size,0);
  const extra=new Socket();
  assert.equal(r.attach(extra,false,53200),true);
  const key=second.last('welcome').token;
  lose(second);advance(1250);
  assert.equal(r.paused,2);
  const resumed=join(1,key);
  assert.ok(resumed.last('welcome').control);
  advance(7300);
  assert.equal(r.paused,0);
  assert.equal(r.pending.size,0);
  assert.equal(r.members.size,2);
  assert.equal(r.fans,0);
  assert.equal(r.phase,2);
  assert.ok(!extra.last('welcome'));
});

test('intentional lobby exit immediately frees the corner and revokes its old recovery token',()=>{
  const {r,join,tell,advance}=rig();
  const host=join(0),guest=join(1);
  const key=guest.last('welcome').token;
  tell(guest,{t:'ready'});tell(guest,{t:'leave'});advance(50);
  assert.equal(host.last('s').paused,0);
  assert.equal(host.last('s').online,1);
  assert.equal(host.last('s').ready,1);
  const next=join(1);
  assert.ok(next.last('welcome').control);
  assert.notEqual(key,next.last('welcome').token);
  assert.equal(join(1,key).reason,'expired');
  assert.equal(r.members.size,2);
  assert.equal(r.paused,0);
});

function winter(){
  const t=rig();
  const add=(seat,resume='')=>t.join(seat,resume,seat===0&&!resume,{v:3,gear:0});
  const a=add(0),b=add(1),fan=add(2);
  const start=()=>{t.tell(b,{t:'ready',gear:0});t.tell(a,{t:'start'});t.advance(4200);};
  return {...t,add,a,b,fan,start};
}
test('Cedar limits Snowball to active spectators with a server-ready target',()=>{
  const {a,b,fan,tell,advance,start,r,add}=winter(),offer={t:'snow',target:0};
  const second=add(2);
  tell(fan,offer);
  assert.equal(fan.last('rule').allow,false);
  start();
  for(const player of [a,b]){
    tell(player,offer);assert.equal(player.last('rule').allow,false);
    assert.equal(r.ring.snowState().at,0);
  }
  tell(fan,offer);
  assert.deepEqual(fan.last('rule'),{t:'rule',action:'Snowball',allow:true,rule:'crowd-throw'});
  tell(second,{t:'snow',target:1});
  assert.equal(second.last('rule').allow,false);
  advance(950);
  for(const s of [a,b,fan,second])assert.equal(s.last('s').snow.hit,1);
  assert.equal(a.last('s').a[15],94);
  tell(fan,{t:'leave'});
  const newFan=add(2);
  tell(newFan,offer);assert.equal(newFan.last('rule').allow,false);
  advance(6100);
  tell(newFan,offer);assert.equal(newFan.last('rule').allow,false);
  tell(newFan,{...offer,target:1});assert.equal(newFan.last('rule').allow,true);
});
test('weather and a flying ball pause with a missing fighter, resume in sync and clear on rematch',()=>{
  const {a,b,fan,tell,advance,start,r,add,lose}=winter();
  start();
  for(let i=0;i<3;i++){
    tell(fan,{t:'cheer'});tell(fan,{t:'cheer'});
    if(i!==2)advance(1350);
  }
  assert.equal(r.cheers,3);
  assert.equal(r.ring.snowState().radius,1.12);
  tell(fan,{t:'snow',target:1});
  advance(300);
  const frozen=r.ring.snowState();
  lose(b);
  tell(fan,{t:'snow',target:0});assert.equal(fan.last('rule').allow,false);
  advance(3200);assert.deepEqual(r.ring.snowState(),frozen);
  const other=add(1,b.last('welcome').token);
  assert.deepEqual(other.last('s').snow,frozen);
  advance(650);
  assert.equal(r.ring.snowState().hit,1);
  assert.deepEqual(a.last('s').snow,other.last('s').snow);
  advance(86000);assert.equal(r.phase,3);
  tell(fan,{t:'snow',target:0});assert.equal(fan.last('rule').allow,false);
  tell(a,{t:'again'});tell(other,{t:'again'});advance(100);
  assert.equal(r.round,2);assert.equal(r.cheers,0);
  assert.equal(fan.last('s').snow.at,0);
  assert.equal(fan.last('s').snow.hot,0);
});
test('a crowd of twelve cannot stack throws, spoof aim or use invisible weather in a legacy room',()=>{
  const {r,add,join,tell,fan,start}=winter();
  assert.equal(join(2,'',false,{v:2,gear:0}).reason,'version');
  start();
  const fans=[fan,...Array.from({length:11},()=>add(2))];
  for(const [n,s] of fans.entries())tell(s,{t:'snow',target:n%2});
  assert.equal(fans.filter(s=>s.last('rule').allow).length,1);
  for(const [index,m] of [{target:2},{target:1.01},{target:0,x:50},{target:1,damage:90},
    {target:null},{},{target:0,q:1},{target:'0'},{target:false},{target:1,hot:300}].entries()){
    const s=fans[index];
    tell(s,{t:'snow',...m});assert.equal(s.reason,'invalid');
  }
  assert.equal(r.ring.snowState().at,60);
  const old=rig();
  old.join(0,'',true,{v:2,gear:1});
  const o=old.join(2,'',false,{v:2,gear:0});
  assert.equal(o.last('s').snow,undefined);
  old.tell(o,{t:'snow',target:0});assert.equal(o.reason,'invalid');
});
