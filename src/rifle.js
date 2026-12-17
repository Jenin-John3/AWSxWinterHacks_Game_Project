import * as T from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const steel=0x38414a, carbon=0x171c22, edge=0x596068, black=0x0e1114, oxide=0x252a30,
snow=0xa9b4b9, ember=0xeb6225, glove=0x313236, brass=0xdf9d44;
const TAU=Math.PI*2;
function batch(material,make){
 const parts=[];
 function put(g,c,x,y,z,rx=0,ry=0,rz=0){
  if(g.index)g=g.toNonIndexed();
  const color=new T.Color(c),colors=new Float32Array(g.attributes.position.count*3);
  for(let i=0;i<colors.length;i+=3)color.toArray(colors,i);
  g.setAttribute('color',new T.BufferAttribute(colors,3));
  g.rotateX(rx);g.rotateY(ry);g.rotateZ(rz);g.translate(x,y,z);
  parts.push(g);
 }
 function box(c,x,y,z,w,h,d,r=0,...rot){put(r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),c,x,y,z,...rot)}
 function barrel(c,x,y,z,r,l,n=16,rx=Math.PI/2,ry=0,rz=0){put(new T.CylinderGeometry(r,r,l,n),c,x,y,z,rx,ry,rz)}
 make(box,barrel,put);
 const mesh=new T.Mesh(mergeGeometries(parts),material);
 parts.forEach(g=>g.dispose());
 return mesh;
}
function material(){
 const m=new T.MeshPhongMaterial({vertexColors:true,specular:0x555b62,shininess:30});
 m.onBeforeCompile=s=>{
 s.vertexShader='varying vec3 localPt;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlocalPt=position;');
 s.fragmentShader='varying vec3 localPt;\n'+s.fragmentShader.replace('#include <color_fragment>',`
 #include <color_fragment>
 vec3 q=fract(localPt*vec3(124.3,371.7,428.6));
 q+=dot(q,q.yzx+33.33);
 float grain=fract((q.x+q.y)*q.z);
 diffuseColor.rgb*=0.80+grain*.38;
 diffuseColor.rgb+=vec3(.06)*step(.984,grain);
 `);
 };
 return m;
}
function rifleBody(m){
 return batch(m,(b,c,put)=>{
 // Barrel, brake and segmented handguard.
 c(steel,0,0,-.67,.018,.36);
 c(carbon,0,0,-.835,.031,.095,12);
 for(let i=0;i<4;i++)c(i===0?edge:oxide,0,0,-.87+i*.019,.033,.008,12);
 b(steel,0,0,-.415,.089,.108,.41,.025);
 for(const s of [-1,1]){
  b(carbon,s*.043,.002,-.426,.009,.058,.347,.004);
  for(let i=0;i<9;i++){
   b(black,s*.048,.008,-.58+i*.039,.005,.022,.028,.002);
   b(edge,s*.049,-.012,-.58+i*.039,.004,.004,.025);
  }
 }
 // Upper and lower receiver, buffer tube and stock.
 b(oxide,0,-.024,-.002,.116,.174,.462,.024);
 c(steel,0,.018,.01,.063,.46,8);
 b(carbon,0,-.082,.054,.125,.094,.29,.014);
 b(steel,0,-.075,-.152,.114,.107,.157,.01);
 c(black,0,.009,.31,.043,.24);
 b(carbon,0,.025,.346,.129,.136,.2,.024);
 b(oxide,0,.067,.1,.144,.025,.25,.006);
 b(edge,0,.067,.223,.19,.029,.033,.008);
 b(black,0,.068,.234,.157,.018,.018,.002);
 // Discrete rail teeth catch the light along the top.
 b(black,0,.072,-.231,.076,.019,.81,.004);
 for(let i=0;i<38;i++)b(i%7===0?steel:oxide,0,.09,.17-i*.0215,.09,.019,.014,.002);
 for(const s of [-1,1]){
  b(black,s*.06,.009,-.014,.012,.049,.178,.004);
  b(edge,s*.066,.012,-.019,.006,.025,.149,.002);
  b(oxide,s*.067,.014,-.03,.006,.018,.105);
  for(const z of [-.185,.106,.182]){
   c(black,s*.061,-.041,z,.011,.013,12,0,0,Math.PI/2);
   c(edge,s*.068,-.041,z,.006,.003,6,0,0,Math.PI/2);
  }
  b(ember,s*.064,-.024,.132,.007,.009,.034);
  for(let i=0;i<9;i++)b(steel,s*.074,.085,.206-i*.008,.011,.013,.004);
 }
 // Front sight ears and adjustment post.
 b(carbon,0,.108,-.593,.069,.025,.047,.003);
 for(const s of [-1,1])b(steel,s*.026,.13,-.596,.01,.047,.022,.003);
 b(black,0,.133,-.595,.005,.043,.012);
 // Reflex optic, open center, protective hood, knobs and bolted mount.
 b(carbon,0,.115,0,.133,.045,.182,.009);
 b(steel,0,.138,0,.138,.024,.142,.006);
 b(black,0,.149,.016,.119,.019,.137,.006);
 for(const s of [-1,1]){
  b(oxide,s*.061,.199,.012,.019,.106,.098,.006);
  b(steel,s*.061,.199,.057,.021,.103,.012,.004);
  b(black,s*.05,.202,.01,.006,.082,.092,.002);
  b(oxide,s*.051,.25,.012,.02,.042,.095,.005,0,0,s*.72);
  c(carbon,s*.078,.177,.011,.023,.024,20,0,0,Math.PI/2);
  c(edge,s*.092,.177,.011,.016,.006,16,0,0,Math.PI/2);
  c(black,s*.096,.177,.011,.01,.005,6,0,0,Math.PI/2);
  c(black,s*.049,.116,.094,.011,.006,12);
  c(edge,s*.049,.116,.098,.006,.003,6);
  b(ember,s*.064,.2,.065,.013,.004,.003);
 }
 b(oxide,0,.262,.012,.093,.018,.098,.007);
 b(steel,0,.263,.058,.092,.015,.012,.004);
 b(black,0,.253,.022,.083,.006,.077,.002);
 b(carbon,0,.118,.098,.061,.033,.015,.004);
 for(let i=-1;i<=1;i++)b(i===0?ember:edge,i*.014,.119,.106,.008,.009,.002);
 // White winter tape around the handguard.
 for(let i=0;i<3;i++)b(i===1?0x77848c:snow,0,-.005,-.51+i*.017,.11,.14,.018,.02);
 b(ember,0,-.005,-.529,.108,.136,.008,.02);
 });
}
function support(m){
 return batch(m,(b,c)=>{
 // Sleeve built along the forearm, separate cuff, curled support fingers and thumb.
 b(0x778689,-.23,-.219,-.232,.176,.21,.51,.075,.58,-.67,-.1);
 for(let i=0;i<4;i++)b(i===3?glove:0x62717a,-.161+i*.016,-.158+i*.012,-.303-i*.013,.18,.179,.041,.018,.58,-.67,-.1);
 b(glove,-.087,-.067,-.375,.15,.16,.176,.052,.44,-.5,.16);
 b(carbon,-.124,-.072,-.366,.092,.119,.137,.032,.44,-.45,.15);
 for(let i=0;i<4;i++){
  b(glove,-.013,-.075,-.438+i*.041,.165,.066,.039,.018,.05,-.08,-.11);
  b(oxide,.055,-.046,-.438+i*.041,.036,.08,.037,.016);
  b(0x4b5053,-.124,-.04,-.442+i*.033,.052,.053,.03,.012,0,0,-.1);
 }
 b(glove,-.064,.016,-.359,.066,.082,.166,.03,.42,.08,.15);
 b(oxide,-.059,.043,-.333,.068,.05,.079,.019,.39,.04,.15);
 });
}
export function createWeapon(canvas){
 const render=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});
 render.setClearColor(0,0);
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(53,1,.025,6);
 const m=material(),group=new T.Group(),hand=support(m);
 const mag=batch(m,(b)=>{
  b(oxide,0,-.205,-.147,.087,.232,.124,.009,.16);
  for(let i=0;i<6;i++)b(steel,0,-.15-i*.027,-.14-i*.004,.091,.008,.126,.002,.16);
 });
 const lens=new T.Mesh(new T.PlaneGeometry(.098,.099),new T.MeshBasicMaterial({color:0x48acc2,opacity:.14,transparent:true}));
 lens.position.set(0,.204,.024);
 group.add(rifleBody(m),hand,mag,lens);
 scene.add(group,new T.HemisphereLight(0xe3f2ff,0x657482,1.65));
 const sun=new T.DirectionalLight(0xffedd2,2.1);sun.position.set(-2,4,1);scene.add(sun);
 const rim=new T.DirectionalLight(0x9ecfff,3.1);rim.position.set(2,1,-2);scene.add(rim);
 const light=new T.PointLight(0xff8833,0,1.65);light.position.set(0,.14,-.87);group.add(light);
 const gleam=document.createElement('canvas');gleam.width=gleam.height=128;
 const ctx=gleam.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64);
 g.addColorStop(0,'#fff');g.addColorStop(.17,'#fff9ae');g.addColorStop(.4,'#ff831cbb');g.addColorStop(1,'#fa501000');
 ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
 const flash=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(gleam),blending:T.AdditiveBlending,transparent:true,depthWrite:false}));
 flash.position.set(0,.02,-.93);group.add(flash);
 const shell=batch(m,(_,c)=>{c(brass,0,0,0,.009,.056,9);c(oxide,0,0,.026,.01,.004,9)});
 scene.add(shell);
 let width,height;
 return function draw({w,h,t,ads,kick,shot,reload,down}){
  if(w!==width||h!==height){
   width=w;height=h;render.setPixelRatio(Math.min(1.35,devicePixelRatio));render.setSize(w,h,false);
   camera.aspect=w/h;camera.updateProjectionMatrix();
  }
  const hip=1-ads, dip=Math.sin(Math.PI*reload);
  const side=Math.min(1,w/h*.94),portrait=1-Math.min(1,w/h);
  const sway=Math.sin(t*.0023)*.003;
  group.position.set(hip*(.185*side+sway)+dip*.065,-.207+hip*(-.096-portrait*.116+sway)-dip*.119-down*.45,-.49-hip*(.085+portrait*.38)+kick*.045-dip*.048);
  group.rotation.set(hip*.112+kick*.044-dip*.12-down*.52,hip*.165*side+dip*.12,-.055*hip+dip*1.07+kick*.022);
  mag.position.y=-.32*Math.pow(dip,3);
  hand.position.set(.015*dip,-.22*dip,.24*dip);
  light.intensity=shot<58?1.25*(1-shot/58):0;
  flash.visible=shot<49;
  flash.scale.setScalar(.43+Math.random()*.24);
  shell.visible=shot<260;
  if(shell.visible){shell.position.set(.17+shot*.0029,-.21+shot*.0035-shot*shot*.000012,-.53+shot*.00075);shell.rotation.set(shot*.04,shot*.025,shot*.078)}
  render.render(scene,camera);
 }
}
