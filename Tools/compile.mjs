// Rebuild the one native combat source in the formats used outside Android.
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {mkdirSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url));
const cpp=join(root,'Game','Assets','Plugins','Android','Akhada.cpp');
const gen=join(root,'Relay','generated');
const out=join(gen,'akhada.wasm');
const compiler=process.env.CXX||'clang++';
const flags=['-std=c++17','-O3','-Wall','-Wextra','-Werror','-ffp-contract=off','-fno-math-errno','-fno-exceptions','-fno-rtti'];
function build(...params) {
  const r=spawnSync(compiler,[...flags,cpp,...params],{stdio:'inherit'});
  if(r.error || r.status!==0) throw r.error||Error('Combat build failed');
}
mkdirSync(gen,{recursive:true});
build('--target=wasm32','-nostdlib','-Wl,--no-entry,--export=ak_init,--export=ak_gear,--export=ak_step,--export=ak_data,--export=ak_weather,--export=ak_cheer,--export=ak_snow,--strip-all','-mbulk-memory','-o',out);
const mod=new WebAssembly.Module(readFileSync(out));
if(WebAssembly.Module.imports(mod).length)throw Error('Unexpected WebAssembly imports');
console.log('WebAssembly ring',readFileSync(out).length,'bytes');
if(process.argv.includes('--desktop')){
  const win=process.platform==='win32', mac=process.platform==='darwin';
  const dir=join(root,'Game','Assets','Plugins',mac?'macOS':'x86_64');
  const plugin=join(dir,win?'Akhada.dll':mac?'libAkhada.dylib':'libAkhada.so');
  mkdirSync(dir,{recursive:true});
  build('-shared',...(win?['-static','-s']:['-fPIC']),'-o',plugin);
  console.log('Desktop practice library',plugin);
}
