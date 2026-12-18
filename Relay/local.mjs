// Loopback-only development server. Production uses the same Room, policies
// and Wasm, with TLS and rate limiting at the edge.
import http from 'node:http';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {WebSocketServer} from 'ws';
import cedar from '@cedar-policy/cedar-wasm/nodejs';
import {code,codePattern} from './identity.mjs';
import {Room} from './room.mjs';
import {createReferee} from './permissions.mjs';
const wasm=new WebAssembly.Module(readFileSync(new URL('./generated/akhada.wasm',import.meta.url)));
const referee=createReferee(cedar);

export function listen(port=8788){
  const rooms=new Map();
  const server=http.createServer((req,res)=>{
    if(req.url!=='/health'){res.writeHead(404);res.end();return;}
    res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});
    res.end(JSON.stringify({game:'Winter Akhada',cedar:referee.version,protocol:1}));
  });
  const ws=new WebSocketServer({noServer:true,maxPayload:1024,perMessageDeflate:false});
  server.on('upgrade',(req,socket,head)=>{
    const invite=req.headers['x-brrcade-room'];
    if(req.url!=='/v1/play'||req.headers.origin || (invite!==undefined&&!codePattern.test(invite))){
      socket.end('HTTP/1.1 400 Bad Request\r\n\r\n');return;
    }
    ws.handleUpgrade(req,socket,head,s=>{
      const id=invite??code();
      if(!invite && !rooms.has(id))rooms.set(id,new Room(id,wasm,referee,Date.now()));
      const room=rooms.get(id);
      if(!room){s.send(JSON.stringify({t:'error',reason:'missing'}));s.close(4001,'missing');return;}
      if(!room.attach(s,!invite,Date.now()))return;
      s.on('message',(buf,binary)=>room.message(s,binary?null:buf.toString(),Date.now()));
      s.on('error',()=>room.detach(s,Date.now()));
      s.on('close',()=>room.detach(s,Date.now()));
    });
  });
  const timer=setInterval(()=>{
    const now=Date.now();
    for(const [id,r] of rooms){
      r.pulse(now);
      if(r.ended||(!r.count && r.paused===0))rooms.delete(id);
    }
  },50);
  server.on('close',()=>clearInterval(timer));
  server.listen(port,'127.0.0.1');
  return {server,rooms,close(){clearInterval(timer);for(const r of rooms.values())r.close('ended');ws.close();server.close();}};
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const local=listen(Number(process.env.PORT??8788));
  local.server.on('listening',()=>console.log('Winter Akhada • loopback port',local.server.address().port,'• AWS Cedar',referee.version));
}
