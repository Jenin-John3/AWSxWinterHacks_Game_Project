import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {Ring,neutral} from '../ring.mjs';
const mod=new WebAssembly.Module(readFileSync(new URL('../generated/akhada.wasm',import.meta.url)));
const ring=()=>new Ring(mod,809);
function advance(r,n,a=neutral,b=neutral){
  for(let i=0;i<n;i++)r.step(a,b);
}
test('a spectator hits only the named corner after the warning and never scores damage',()=>{
  for(const i of [0,1]){
    const r=ring();
    assert.equal(r.throwSnow(i),false);
    advance(r,60);
    assert.ok(r.throwSnow(i));
    const w=r.snowState();
    assert.deepEqual([w.at,w.target,w.flight,w.size,w.life],[60,i,54,.94,120]);
    assert.deepEqual([w.x,w.z],[i?1.52:-1.52,0]);
    advance(r,53);
    assert.equal(r.snowState().hit,0);
    assert.equal(r.state[15+24*i],100);
    advance(r,1);
    assert.equal(r.snowState().hit,1);
    assert.equal(r.state[15+24*i],94);
    assert.equal(r.state[15+24*(1-i)],100);
    assert.equal(r.state[24+24*i],1);
    for(const n of [0,1]){
      assert.equal(r.state[14+24*n],100);
      for(const at of [16,20,21,25,26])assert.equal(r.state[at+24*n],0);
    }
    advance(r,119);
    assert.equal(r.state[24+24*i],1);
    advance(r,1);
    assert.equal(r.state[24+24*i],0);
    assert.equal(r.winner,0);
  }
});
test('snow is fixed to the mat, a sidestep dodges it and guarding protects stamina',()=>{
  const away=ring(),block=ring();
  for(const r of [away,block]){advance(r,60);assert.ok(r.throwSnow(0));}
  advance(away,54,{x:0,z:.75,b:0});
  assert.equal(away.snowState().hit,2);
  assert.equal(away.snowState().z,0);
  assert.ok(away.state[9]>1.4);
  assert.equal(away.state[15],100);
  assert.equal(away.state[24],0);
  advance(block,47);
  advance(block,7,{x:-.6,z:0,b:0});
  assert.equal(block.snowState().hit,3);
  assert.equal(block.state[15],100);
  assert.equal(block.state[16],12);
});
test('three cheers widen the same chai zone for four seconds and warmth overrides a snow patch',()=>{
  const r=ring();
  // Walk under normal input to a point in the expanded part of the hot zone.
  const z=r.state[5],destX=-1.02;
  for(let j=0;j<120;j++){
    const dx=destX-r.state[8],dz=z-r.state[9];
    r.step({x:dx*2,z:dz*2,b:0},neutral);
  }
  assert.ok(Math.abs(r.state[8]-destX)<.03);
  assert.equal(r.state[23],0);
  r.cheer();r.cheer();
  assert.equal(r.snowState().charge,2);
  assert.equal(r.snowState().radius,.84);
  assert.ok(r.throwSnow(0));
  r.cheer();
  const heated=r.snowState();
  assert.equal(heated.charge,0);
  assert.equal(heated.hot,360);
  assert.equal(heated.radius,1.12);
  advance(r,54);
  assert.equal(r.snowState().hit,4);
  assert.equal(r.state[23],1);
  assert.equal(r.state[24],0);
  assert.equal(r.state[15],100);
  for(let k=0;k<20;k++)r.cheer();
  assert.deepEqual([r.snowState().charge,r.snowState().hot],[0,360]);
  advance(r,186);
  assert.deepEqual([r.snowState().radius,r.state[23]],[.84,0]);
});
test('the audience shares a seven-second clock with twelve seconds of protection on a repeated target',()=>{
  const r=ring();
  advance(r,60);
  for(const bad of [-1,2,1.1,'1',null,NaN])assert.equal(r.throwSnow(bad),false);
  assert.ok(r.throwSnow(0));
  advance(r,419);
  assert.ok(!r.throwSnow(1) && !r.throwSnow(0));
  advance(r,1);
  assert.ok(!r.throwSnow(0) && r.throwSnow(1));
  assert.equal(r.snowState().r0,r.tick+420);
  advance(r,420);
  assert.ok(r.throwSnow(0));
  advance(r,719);
  assert.ok(!r.throwSnow(0));
  advance(r,1);assert.ok(r.throwSnow(0));
  advance(r,4446-r.tick);
  assert.ok(!r.throwSnow(0) && !r.throwSnow(1));
  advance(r,54);assert.equal(r.state[3],1);
  assert.ok(!r.throwSnow(0));
  r.reset(495,2,1);
  const w=r.snowState();
  assert.deepEqual([w.at,w.charge,w.hot,w.r0,w.r1,w.hit],[0,0,0,60,60,0]);
});
test('a full crowd cannot knock out an idle player even in a full-length bout',()=>{
  const r=ring();let count=0;
  for(let n=0;n<5100;n++){
    if(r.throwSnow(count%2))count++;
    r.step(neutral,neutral);
  }
  assert.equal(count,11);
  assert.deepEqual([r.state[14],r.state[38],r.winner],[100,100,3]);
});
