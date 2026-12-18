// No player-supplied state crosses this interface. Each room owns a separate
// WebAssembly memory and a fixed 60 Hz clock.
export class Ring {
  constructor(module,seed){
    this.wasm=new WebAssembly.Instance(module).exports;
    this.state=new Float32Array(this.wasm.memory.buffer,this.wasm.ak_data(),64);
    this.weather=new Float32Array(this.wasm.memory.buffer,this.wasm.ak_weather(),13);
    this.reset(seed);
  }
  reset(seed,a=0,b=0) {
    this.wasm.ak_init(seed>>>0);
    if(!Number.isInteger(a)||!Number.isInteger(b)||a<0||a>3||b<0||b>3||!this.wasm.ak_gear(a,b))
      throw new RangeError('Choose two fists or two legal weapons');
  }
  step(a,b,cpu=0) {this.wasm.ak_step(a.x,a.z,a.b,b.x,b.z,b.b,cpu);}
  // Weather is a compact, optional extension on v3 rooms only.
  snowState(){
    this.wasm.ak_weather();
    const [at,target,x,z,hit,r0,r1,charge,hot,radius,flight,size,life]=this.weather;
    const round=v=>Math.round(v*1000)/1000;
    return {at,target,x:round(x),z:round(z),hit,r0,r1,charge,hot,radius:round(radius),flight,size:round(size),life};
  }
  canThrow(target){
    if(target!==0 && target!==1)return false;
    const w=this.snowState();
    return !this.winner && this.tick>=(target===0?w.r0:w.r1) && this.tick<this.state[61]-w.flight;
  }
  throwSnow(target){return this.canThrow(target) && this.wasm.ak_snow(target)===1;}
  cheer(){this.wasm.ak_cheer();}
  snapshot() {
    return Array.from(this.state,x=>Math.round(x*1000)/1000);
  }
  get tick(){return this.state[0];}
  get winner(){return this.state[1];}
}
export const neutral=Object.freeze({x:0,z:0,b:0});
