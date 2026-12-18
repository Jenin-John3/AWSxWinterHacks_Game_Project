// Reproducible coarse tuning signal. A bot is not a substitute for human matches.
import {readFileSync} from 'node:fs';
import {Ring,neutral} from '../ring.mjs';
const mod=new WebAssembly.Module(readFileSync(new URL('../generated/akhada.wasm',import.meta.url)));
const n=Number(process.argv[2]||500),seedOffset=Number(process.argv[3]||0);
if(!Number.isInteger(n)||n<1||n>20000||!Number.isInteger(seedOffset))throw Error('Specify bouts per seat [1..20000], then optional seed offset');
const names=['Fists','Katana','Scythe','Spear'];
const ring=new Ring(mod,1);
let runs=0;
for(let a=0;a<4;a++)for(let b=a;b<4;b++){
  if(!a && b)continue;
  const ticks=[];let draws=0,wins=0,hits=0,hp=0;
  for(let i=1;i<=n;i++)for(const side of [0,1]){
    ring.reset((seedOffset+i)>>>0,side?b:a,side?a:b);
    while(!ring.winner && ring.tick<5100)ring.step(neutral,neutral,3);
    if(!ring.winner)throw Error('Bout did not finish');
    const xa=side?32:8,xb=side?8:32;
    hp+=ring.state[xa+6]-ring.state[xb+6];hits+=ring.state[xa+17]+ring.state[xb+17];
    ticks.push(ring.tick);runs++;
    if(ring.winner===3)draws++;else if(ring.winner===1+side)wins++;
  }
  ticks.sort((x,y)=>x-y);
  console.log(names[a].padEnd(8),names[b].padEnd(8),'W/D/L',wins,draws,n*2-wins-draws,
    ((wins+draws*.5)*50/n).toFixed(2)+'%','net HP',(hp/(2*n)).toFixed(2),'hits',(hits/(2*n)).toFixed(1),
    'median',(ticks[n]/60).toFixed(2)+'s');
}
console.log(runs,'bouts. CPU v CPU with mirrored gear and paired seeds.');
