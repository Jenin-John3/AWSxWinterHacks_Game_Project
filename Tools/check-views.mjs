// Compare the local outputs of independent XR Simulation clients.
// No camera textures, room codes or session credentials are used here.
import {readFileSync,readdirSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const path=process.argv[2];
if(!path)throw Error('Supply the shared BRRCADE_INSPECTION output folder');
const names=readdirSync(path).filter(name=>name.startsWith('xrroom') && existsSync(join(path,name,'anchor.tsv')));
const rows=(name,file)=>readFileSync(join(path,name,file),'utf8').trim().split(/\r?\n/).map(r=>r.split('\t').map(Number));
const clients=names.map(name=>{
  const [anchor]=rows(name,'anchor.tsv');
  assert.ok(existsSync(join(path,name,'pass.txt')),name+' did not finish');
  assert.ok(!existsSync(join(path,name,'failure.log')),name+' failed');
  assert.ok(anchor.length===6 && anchor.every(Number.isFinite),'Missing local pose');
  const samples=new Map();
  for(const [round,tick,...values] of rows(name,'states.tsv')){
    if(round!==1)continue;
    assert.ok(Number.isInteger(tick) && values.length===11 && values.every(Number.isFinite));
    samples.set(tick,values);
  }
  return {name,anchor,samples};
});
const host=clients.find(c=>c.name==='xrroomhost');
assert.ok(host && clients.length>=2,'Need at least two completed views including a host');
for(const c of clients){
  if(c===host)continue;
  const [x,y,z,dx,dz,w]=c.anchor,[x0,y0,z0,dx0,dz0,w0]=host.anchor;
  const distance=Math.hypot(x-x0,y-y0,z-z0);
  const turn=Math.abs(Math.atan2(dx*dz0-dz*dx0,dx*dx0+dz*dz0))*180/Math.PI;
  console.log(c.name,'relative to host', (distance*1000).toFixed(2),'mm',turn.toFixed(4),'degrees',c.samples.size,'samples');
  assert.ok(distance<.03 && turn<3.2 && w===w0,'Virtual ring registration differs between views');
}
let count=0;
for(const [t,state] of host.samples){
  if(!clients.every(c=>c.samples.has(t)))continue;
  for(const c of clients)assert.deepEqual(c.samples.get(t),state,c.name+' disagrees at tick '+t);
  count++;
}
assert.ok(count>60,'Not enough shared observations');
console.log('PASS',clients.length,'independent XR Simulation views,',count,'common ticks with equal HP, positions, actions, cheers and weapons');
