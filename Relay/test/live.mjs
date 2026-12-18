// End-to-end transport check. Own room only. Never print a room code, token,
// network address, header dump or full frame to the console.
import WebSocket from 'ws';
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';
import assert from 'node:assert/strict';
import {listen} from '../local.mjs';
const local=process.env.BRRCADE_SOCKET?null:listen(0);
if(local)await once(local.server,'listening');
const url=process.env.BRRCADE_SOCKET??('ws://127.0.0.1:'+local.server.address().port+'/v1/play');
if(!local && !url.startsWith('wss://'))throw Error('Remote sessions require TLS');
const armed=process.argv.includes('--weapons');
const started=Date.now();
const sockets=new Set();
const log=(...a)=>console.log(((Date.now()-started)/1000).toFixed(2)+'s',...a);
async function until(condition,reason,timeout=8000){
  const stop=Date.now()+timeout;
  while(!condition()){
    if(Date.now()>=stop)throw Error('No '+reason);
    await delay(25);
  }
}
async function connect(seat,id='',resume=''){
  const w=new WebSocket(url,{headers:id?{'X-Brrcade-Room':id}:{},handshakeTimeout:15000,perMessageDeflate:false});
  const c={send:m=>{if(w.readyState===1)w.send(JSON.stringify(m));},wire:w,frames:new Map(),rules:[]};
  sockets.add(c);
  const start=Date.now();
  const pulse=setInterval(()=>c.send({t:'ping'}),1500);
  w.on('close',()=>{clearInterval(pulse);sockets.delete(c);});
  w.on('message',raw=>{
    const m=JSON.parse(raw.toString());
    if(m.t==='welcome')c.hello=m;
    if(m.t==='s'){c.state=m;if(m.phase===2)c.frames.set(m.a[0],m);}
    if(m.t==='rule')c.rules.push(m);
    if(m.t==='error')c.failed=m.reason;
  });
  w.on('error',err=>{c.failed=err.message;});
  await once(w,'open');
  c.send({t:'hello',v:armed?2:1,seat,hero:1,layout:[.55,.45,.2,.1,22],resume,...(armed?{gear:seat===0?1:0}:{})});
  await until(()=>c.failed||c.hello,'welcome');
  if(c.failed)throw Error('Connection failed: '+c.failed);
  assert.equal(c.hello.seat,seat);assert.equal(c.hello.control,seat!==2);
  assert.ok(c.hello.cedar.startsWith('4.'));
  log(resume?'Resumed':'Joined',seat,Date.now()-start+'ms','Cedar',c.hello.cedar,c.hello.rule);
  return c;
}
try{
  const a=await connect(0);
  const id=a.hello.code;
  let b=await connect(1,id);
  assert.deepEqual(b.hello.layout,a.hello.layout);
  if(armed){
    b.send({t:'ready',gear:0});
    await until(()=>a.state?.ready===3,'both decisions');
    a.send({t:'start'});
    await until(()=>a.rules.some(m=>m.action==='Start' && !m.allow),'different styles denied');
    b.send({t:'edit'});await until(()=>a.state.ready===1,'guest changing weapon');
    b.send({t:'ready',gear:3});
    await until(()=>a.state.ready===3 && a.state.g1===3 && a.state.g0===1,'loadouts');
    log('Cedar blocked mixed styles. Katana and spear agreed.');
  }else b.send({t:'ready'});
  await until(()=>a.state?.ready===3,'ready');
  a.send({t:'start'});
  await until(()=>a.state?.phase===2,'opening bell');
  const f=await connect(2,id);
  f.send({t:'input',x:1,z:0,b:4,q:1});f.send({t:'cheer'});
  await until(()=>a.state.cheers===1 && f.rules.some(m=>m.rule==='ringside-only' && !m.allow),'cheer and audience denial');
  assert.ok(f.rules.some(m=>m.rule==='crowd' && m.allow));
  log('Cedar denied spectator control, allowed a cheer');
  b.wire.close(1001,'test pause');
  await until(()=>a.state.paused===2,'pause');
  const frozen=a.state.a[0];await delay(720);assert.equal(a.state.a[0],frozen);
  b=await connect(1,id,b.hello.token);
  await until(()=>a.state.paused===0 && a.state.a[0]>frozen,'resume');
  if(armed)for(const c of [a,b,f])assert.deepEqual([c.state.g0,c.state.g1],[1,3]);
  log('Recovered after a paused seat');
  let q=0;
  const play=setInterval(()=>{
    const s=a.state.a;
    const dx=s[32]-s[8],dz=s[33]-s[9],d=Math.hypot(dx,dz);
    q++;
    const action=armed?q%10===1 && d<1.58?(q%30===21?2:1):0:q%22===1 && d<1.42?4:0;
    a.send({t:'input',q,x:dx/d,z:dz/d,b:action});
    b.send({t:'input',q,x:-dx/d,z:-dz/d,b:q%42===20?1:0});
  },50);
  try{await until(()=>[a,b,f].every(c=>c.state?.phase===3),'result',95000);}
  finally{clearInterval(play);}
  assert.ok(a.state.winner>0);
  for(const c of [b,f]){
    assert.equal(c.state.winner,a.state.winner);
    assert.deepEqual(c.state.a,a.state.a);
  }
  let checked=0;
  for(const [tick,frame] of b.frames){
    if(a.frames.has(tick) && f.frames.has(tick)){
      assert.deepEqual(frame.a,a.frames.get(tick).a);assert.deepEqual(frame.a,f.frames.get(tick).a);checked++;
    }
  }
  assert.ok(checked>20);
  log('Equal snapshots on all three clients',checked,'winner',a.state.winner,'at tick',a.state.a[0],'Cedar',a.state.yes,'allows',a.state.no,'denials');
  a.send({t:'again'});await until(()=>b.state.again===1,'one vote');b.send({t:'again'});
  await until(()=>[a,b,f].every(c=>c.state?.round===2 && c.state.phase===1),'second entrance');
  assert.equal(b.state.a[14],100);assert.equal(a.state.a[38],100);
  if(armed)for(const c of [a,b,f])assert.deepEqual([c.state.g0,c.state.g1],[1,3]);
  f.send({t:'leave'});await until(()=>a.state.fans===0,'audience departure');
  log('Both votes, full health and spectator departure confirmed');
}finally{
  for(const c of sockets){c.send({t:'leave'});c.wire.close();}
  local?.close();
}
