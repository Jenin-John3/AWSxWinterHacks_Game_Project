import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Ring,neutral} from '../ring.mjs';
const core=new WebAssembly.Module(readFileSync(new URL('../generated/akhada.wasm',import.meta.url)));
const x=(value,button=0)=>({x:value,z:0,b:button});
function match(gear=0){
  const ring=new Ring(core,7);
  ring.reset(7,gear,gear);
  function run(ticks,left=neutral,right=neutral){
    while(ticks-->0)ring.step(left,right);
  }
  return {run,s:ring.state};
}
test('dry movement starts on the very first simulation tick and brakes on release',()=>{
  const {s,run}=match();
  run(1,x(1));assert.ok(s[10]>1.9 && s[8]>-1.5);
  run(6,x(1));assert.ok(s[10]>4.1);
  const before=s[8];
  run(3);assert.ok(s[10]<.35 && s[8]-before<.06);
  run(1,x(-1));assert.ok(s[10]<-.9);
});
test('two aligned flicks buy a brief burst, with stamina cost, no immunity and cooldown',()=>{
  const {s,run}=match();
  run(2,x(1));run(4);run(1,x(1));
  assert.equal(s[20],10);assert.ok(s[10]>6 && s[15]===88);
  assert.equal(s[28],0);
  const stamp=s[21];
  run(7,x(1));run(3);run(1,x(1));
  assert.equal(s[21],stamp);assert.ok(s[10]<4.3);
  run(68);run(1,x(-1));run(3);run(1,x(-1));
  assert.equal(s[21],stamp+1);assert.ok(s[10]<-6);
});
test('sustained movement, tiny stick oscillations and direction reversals do not double-flick',()=>{
  for(const [steps,stop,again] of [[15,0,1],[4,3,-1],[2,20,1],[2,3,.72]]){
    const {run,s}=match();
    run(steps,x(1));run(stop);run(1,x(again));assert.notEqual(s[20],10);
  }
});
test('only a well-timed guard opens the counter window, consumed on the first quick hit',()=>{
  for(const gear of [0,1,2,3]){
    const {s,run}=match(gear);
    run(20,x(1),x(-1));run(12);
    run(1,x(0,1),x(1));
    run([8,7,11,10][gear],neutral,x(1));
    assert.equal(s[38],100);
    assert.equal(s[51],5);
    run(1,neutral,x(0,1)); // buffered as the defender finishes their block
    run(19);
    assert.equal(s[20],11);assert.ok(s[14]<94);assert.equal(s[51],0);
  }
  const {s,run}=match();
  run(20,x(1),x(-1));run(12);
  run(6,x(.25),x(.5));run(1,x(0,1),x(.5));run(8,neutral,x(.5));
  assert.equal(s[44],7);assert.equal(s[51],0);
});
test('waiting out a successful parry forfeits the counter',()=>{
  const {s,run}=match();
  run(20,x(1),x(-1));run(12);
  run(1,x(0,1),x(1));run(8,neutral,x(1));
  assert.equal(s[51],5);run(37);
  assert.equal(s[51],0);
});
