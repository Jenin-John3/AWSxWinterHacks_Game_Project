import {DurableObject} from 'cloudflare:workers';
import * as cedar from '@cedar-policy/cedar-wasm/web';
import cedarModule from '@cedar-policy/cedar-wasm/web/cedar_wasm_bg.wasm';
import ringModule from './generated/akhada.wasm';
import {Room} from './room.mjs';
import {createReferee} from './permissions.mjs';
import {code,codePattern} from './identity.mjs';

cedar.initSync({module:cedarModule});
const referee=createReferee(cedar);
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
const status=n=>new Response(null,{status:n,headers});
export default {
  async fetch(req,env,ctx){
    const u=new URL(req.url);
    if(req.method!=='GET'||u.search)return status(400);
    if(u.pathname==='/health'){
      return Response.json({game:'Winter Akhada',team:'Heisenet',cedar:referee.version,protocol:3,compatible:[1,2,3]},{headers});
    }
    if(u.pathname!=='/v1/play')return status(404);
    if(req.headers.get('Upgrade')?.toLowerCase()!=='websocket')return status(426);
    if(req.headers.has('Origin'))return status(403);
    const invite=req.headers.get('X-Brrcade-Room');
    if(invite!==null&&!codePattern.test(invite))return status(400);
    const gate=await env.DOOR.limit({key:req.headers.get('CF-Connecting-IP')??'unknown'});
    if(!gate.success)return status(429);
    // Route using a random server-assigned code. No room or bearer credential
    // appears in a request URL. Ignore client-supplied internal routing headers.
    const id=invite??code();
    const upstream=new Request(req);
    upstream.headers.set('X-Verified-Arena',id);
    upstream.headers.set('X-Verified-New',invite===null?'1':'0');
    return ctx.exports.Bout.getByName(id).fetch(upstream);
  }
};
export class Bout extends DurableObject {
  fetch(req){
    const id=req.headers.get('X-Verified-Arena');
    const opening=req.headers.get('X-Verified-New')==='1';
    const now=Date.now();
    const pair=new WebSocketPair(),client=pair[0],s=pair[1];
    s.accept();
    if((!this.room || this.room.ended) && opening)this.room=new Room(id,ringModule,referee,now);
    const r=this.room;
    if(!r){s.send('{"t":"error","reason":"missing"}');s.close(4001,'missing');}
    else if(r.attach(s,opening,now)){
      s.addEventListener('message',event=>r.message(s,event.data,Date.now()));
      const lost=()=>r.detach(s,Date.now());
      s.addEventListener('close',lost);
      s.addEventListener('error',lost);
      if(!this.timer)this.timer=setInterval(()=>this.pulse(),50);
    }
    return new Response(null,{status:101,webSocket:client,headers});
  }
  pulse(){
    const r=this.room;
    r.pulse(Date.now());
    if(r.ended || (!r.count && r.paused===0)){
      clearInterval(this.timer);this.timer=null;this.room=null;
    }
  }
}
