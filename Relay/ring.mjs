// No player-supplied state crosses this interface. Each room owns a separate
// WebAssembly memory and a fixed 60 Hz clock.
export class Ring {
  constructor(module,seed){
    this.wasm=new WebAssembly.Instance(module).exports;
    this.state=new Float32Array(this.wasm.memory.buffer,this.wasm.ak_data(),64);
    this.reset(seed);
  }
  reset(seed,a=0,b=0) {
    this.wasm.ak_init(seed>>>0);
    if(!Number.isInteger(a)||!Number.isInteger(b)||a<0||a>3||b<0||b>3||!this.wasm.ak_gear(a,b))
      throw new RangeError('Choose two fists or two legal weapons');
  }
  step(a,b,cpu=0) {this.wasm.ak_step(a.x,a.z,a.b,b.x,b.z,b.b,cpu);}
  snapshot() {
    return Array.from(this.state,x=>Math.round(x*1000)/1000);
  }
  get tick(){return this.state[0];}
  get winner(){return this.state[1];}
}
export const neutral=Object.freeze({x:0,z:0,b:0});
