import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Ring,neutral} from '../ring.mjs';
const wasm=new WebAssembly.Module(readFileSync(new URL('../generated/akhada.wasm',import.meta.url)));
function setup(a,b,steps=0){
  const r=new Ring(wasm,7);r.reset(7,a,b);
  for(let i=0;i<steps;i++)r.step({x:1,z:0,b:0},{x:-1,z:0,b:0});
  for(let i=0;i<11;i++)r.step(neutral,neutral);
  return r;
}
function strike(a,attack,steps=20){
  const r=setup(a,a,steps);
  const distance=r.state[32]-r.state[8];
  r.step({x:0,z:0,b:attack},neutral);
  const cost=100-r.state[15],duration=r.state[18];
  for(let age=1;age<=duration;age++){
    r.step(neutral,neutral);
    if(r.state[38]<100)return {age,damage:100-r.state[38],cost,duration,distance};
  }
  return {damage:0,cost,duration,distance};
}
test('gear must match the type of bout and lock at the bell',()=>{
  const r=new Ring(wasm,22);
  for(const pair of [[0,1],[2,0],[-1,2],[4,2],[1.2,1],[NaN,2]])assert.throws(()=>r.reset(3,...pair));
  r.reset(9,1,2);r.step(neutral,neutral);assert.equal(r.wasm.ak_gear(3,3),0);
});
test('katana is quickest, scythe has the longest commitment, spear loses power inside',()=>{
  const blade=strike(1,1),hook=strike(2,1),tip=strike(3,1);
  assert.ok(blade.age<hook.age && blade.age<tip.age);
  assert.ok(blade.duration<hook.duration && blade.duration<tip.duration);
  const sweep=strike(2,2),thrust=strike(3,2);
  assert.ok(sweep.duration>thrust.duration && sweep.duration>strike(1,2).duration);
  assert.ok(sweep.cost>thrust.cost && sweep.cost>strike(1,2).cost);
  // Pick starting distances from the measured positions. Changing the
  // footwork must not silently turn a reach test into a close-range test.
  function between(gear,min,max){
    for(let steps=1;steps<=20;steps++){
      const sample=strike(gear,2,steps);
      if(sample.distance>min && sample.distance<max)return sample;
    }
    assert.fail('Could not set up a strike between '+min+' and '+max);
  }
  const outside=between(3,2.17,2.32);
  assert.ok(outside.damage>thrust.damage);
  assert.equal(between(1,2.17,2.32).damage,0);
  assert.equal(between(2,2.17,2.32).damage,0);
  assert.ok(between(2,1.87,2).damage>0);
  assert.equal(strike(2,2,0).damage,0);
});
test('blocking and close grapples work against every weapon',()=>{
  for(const gear of [1,2,3]){
    const r=setup(gear,gear,24);
    r.step({x:0,z:0,b:1},{x:1,z:0,b:0});
    for(let i=0;i<11;i++)r.step(neutral,{x:1,z:0,b:0});
    assert.equal(r.state[38],100);
    assert.equal(r.state[44],7);
    const g=setup(gear,gear,24);
    g.step({x:0,z:0,b:3},neutral);
    for(let i=0;i<13;i++)g.step(neutral,neutral);
    assert.equal(g.state[16],5);assert.equal(g.state[40],6);
    for(let i=0;i<8;i++)g.step(neutral,neutral);
    g.step(neutral,{x:0,z:0,b:3});
    assert.equal(g.state[40],14);
  }
});
test('holding forward and mashing one button is unreliable for every kit',()=>{
  for(let gear=0;gear<=3;gear++)for(let button=1;button<=4;button++){
    let wins=0;
    const r=new Ring(wasm,1);
    for(let i=0;i<26;i++){
      r.reset(3511+i,gear,gear);
      while(!r.winner && r.tick<5100){
        const x=r.state[32]-r.state[8],z=r.state[33]-r.state[9],d=Math.hypot(x,z)||1;
        r.step({x:x/d,z:z/d,b:r.tick%6===0?button:0},neutral,2);
      }
      assert.ok(r.winner);
      if(r.winner===1)wins++;
    }
    assert.ok(wins<12,'kit '+gear+', button '+button);
  }
});
