// Compare the same seeded CPU bouts with no audience, repeated targeting
// and a crowd that alternates sides and warms chai. A diagnostic, not human data.
import {readFileSync} from 'node:fs';
import {Ring,neutral} from '../ring.mjs';
import assert from 'node:assert/strict';
const module=new WebAssembly.Module(readFileSync(new URL('../generated/akhada.wasm',import.meta.url)));
const ring=new Ring(module,1);
const n=Number(process.argv[2]||500),offset=Number(process.argv[3]||73511);
if(!Number.isInteger(n)||n<1||n>10000||!Number.isInteger(offset))throw Error('Expect 1–10000 paired seeds and optional seed offset');
const kits=['Fists','Katana','Scythe','Spear'];
const modes=['quiet','focus first','focus second','alternating with cheers'];
const samples=modes.map(()=>({bouts:0,throws:0,outcomes:[0,0,0,0,0],ticks:0,hot:0}));
for(let a=0;a<4;a++)for(let b=a;b<4;b++){
  if(!a && b)continue;
  const score=[];
  for(const [mode,stats] of samples.entries()){
    let wins=0;
    for(let i=1;i<=n;i++)for(const seat of [0,1]){
      ring.reset((i+offset)>>>0,seat?b:a,seat?a:b);
      let next=60,aim=mode===2?1-seat:mode===3?i%2:seat,land=-1;
      while(!ring.winner && ring.tick<5100){
        if(mode===3 && ring.tick%80===0)ring.cheer();
        if(mode!==0 && ring.tick===next && next<4446){
          assert.equal(ring.throwSnow(aim),true);
          land=next+ring.snowState().flight;
          stats.throws++;
          if(mode===3)aim=1-aim;
          next=mode===3?next+420:next+720;
        }
        ring.step(neutral,neutral,3);
        if(ring.tick===land)stats.outcomes[ring.snowState().hit]++;
        if(mode===3 && ring.tick%60===0 && ring.snowState().hot>ring.tick)stats.hot++;
      }
      assert.ok(ring.winner>0 && ring.tick<=5100);
      stats.bouts++;stats.ticks+=ring.tick;
      wins+=ring.winner===3?.5:ring.winner===seat+1?1:0;
    }
    score.push((wins*50/n).toFixed(2));
  }
  console.log(kits[a],kits[b],'first kit score % (draw = half) :',score.join(' / '));
}
for(const [i,row] of samples.entries())console.log(modes[i],row.bouts,'bouts,',row.throws,'throws,',row.outcomes.slice(1).join('/'),'landed/dodged/protected/melted, mean',(row.ticks/(row.bouts*60)).toFixed(2),'s');
