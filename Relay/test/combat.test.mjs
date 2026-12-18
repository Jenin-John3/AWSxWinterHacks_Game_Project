import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Ring,neutral as rest} from '../ring.mjs';

const module=new WebAssembly.Module(readFileSync(new URL('../generated/akhada.wasm',import.meta.url)));
const go=(x=0,b=0,z=0)=>({x,z,b});
function play(r,n,a=rest,b=rest) { for(let i=0;i<n;i++) r.step(a,b); }
function advance(){
  const r=new Ring(module,13);
  play(r,25,go(1),go(-1));
  play(r,8);return r;
}
test('walk, collide, hold the edge and finish a tied 75 s bout in overtime',()=>{
  const r=advance();
  assert.ok(Math.abs(r.state[8]-r.state[32])>=1.009);
  play(r,170,go(1),go(1));
  assert.ok(r.state[32]<=3);
  play(r,4500-r.tick);
  assert.equal(r.winner,0);assert.equal(r.state[3],1);
  play(r,600);
  assert.equal(r.winner,3);
  assert.equal(r.tick,5100);
  const done=r.snapshot();play(r,100,go(-1,4));assert.deepEqual(r.snapshot(),done);
});
test('a whiff cannot deal damage and range matters',()=>{
  let r=new Ring(module,1);r.step(go(0,4),rest);play(r,30);
  assert.equal(r.state[38],100);assert.equal(r.state[20],8);
  r=advance();r.step(go(0,1),rest);play(r,7);
  assert.equal(r.state[38],100);play(r,1);assert.equal(r.state[38],95);
});
test('guard, timed parry and equal contacts work from either side',()=>{
  const r=advance();r.step(go(0,1),go(0,1));play(r,8);
  assert.equal(r.state[14],95);assert.equal(r.state[38],95);
  const g=advance();g.step(go(0,1),go(.5));play(g,8,rest,go(.5));
  assert.equal(g.state[38],100);assert.equal(g.state[44],7);assert.equal(g.state[16],14);
});
test('within a clinch, either a counter or a slam is possible',()=>{
  for (const escape of [false,true]){
    const r=advance();r.step(go(0,3),rest);play(r,12);
    assert.equal(r.state[16],5);assert.equal(r.state[40],6);
    play(r,7);r.step(go(0,4),escape?go(0,3):rest);play(r,40);
    assert.equal(r.state[38],escape?100:79);assert.equal(r.state[44],escape?6:4);
  }
});
test('two jabs unlock the knockdown kick',()=>{
  const r=advance();
  for(let k=0;k<2;k++){r.step(go(.4,1),rest);play(r,23,go(.6),go(-.6));}
  r.step(go(.5,2),rest);play(r,15);
  assert.equal(r.state[38],72);assert.equal(r.state[40],10);
});
test('AI seats attack independently and both can win',()=>{
  const wins=[0,0,0,0],times=[];
  for(let seed=1;seed<=500;seed++){
    const r=new Ring(module,seed);
    while(!r.winner) r.step(rest,rest,3);
    wins[r.winner]++;times.push(r.tick/60);
  }
  times.sort((a,b)=>a-b);
  console.log('500 bot bouts, wins by side and draws',wins.slice(1),'median seconds',times[250]);
  for(let i=1;i<3;i++)assert.ok(wins[i]>180 && wins[i]<320);
  assert.ok(times[250]>18 && times[250]<60);
});
test('random legal input never violates health, stamina, separation, arena or time bounds',()=>{
  let rng=34012;
  const next=()=>((rng=Math.imul(rng,1664525)+1013904223>>>0)/4294967296);
  function input(){return go(next()*2-1,next()<.14?1+Math.floor(next()*4):0,next()*2-1);}
  for(let n=0;n<100;n++){
    const r=new Ring(module,n+1),s=r.state;
    while(!r.winner){
      const a=input(),b=input();
      r.step(a,b);
      assert.ok(r.tick<=5100);
      for(const off of [8,32]){
        assert.ok(Math.hypot(s[off],s[off+1])<=3.0001);
        assert.ok(s[off+6]>=0 && s[off+6]<=100);
        assert.ok(s[off+7]>=0 && s[off+7]<=100);
        assert.equal(s[off+6]+s[(off===8?32:8)+18],100);
      }
      assert.ok(Math.hypot(s[8]-s[32],s[9]-s[33])>=1.0099);
    }
  }
});
