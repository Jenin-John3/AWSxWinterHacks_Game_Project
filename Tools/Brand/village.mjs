// Original illustrated night backdrop for the camera-free diorama. The arena,
// fighters, snowfall and crowd are rendered separately in the Unity scene.
import {Resvg} from '@resvg/resvg-js';
import {writeFileSync,mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const base=fileURLToPath(new URL('../../Game/Assets/Resources/Ink/',import.meta.url));
mkdirSync(base,{recursive:true});
let seed=6226;
const r=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2048 1152" width="2048" height="1152">';
const defs='<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#092040"/><stop offset=".27" stop-color="#165379"/><stop offset=".48" stop-color="#58a6bc"/><stop offset=".62" stop-color="#f7af90"/><stop offset="1" stop-color="#f5b5a0"/></linearGradient>'+
 '<linearGradient id="snow" x2="0" y2="1"><stop stop-color="#84c9d7"/><stop offset="1" stop-color="#2d6386"/></linearGradient>'+
 '<linearGradient id="ground" x2="0" y2="1"><stop stop-color="#3d849d"/><stop offset="1" stop-color="#0d3049"/></linearGradient>'+
 '<radialGradient id="glow"><stop stop-color="#ffe898" stop-opacity=".7"/><stop offset="1" stop-color="#ffb454" stop-opacity="0"/></radialGradient>'+
 '<radialGradient id="dusk"><stop stop-color="#8ce9eb" stop-opacity=".68"/><stop offset="1" stop-color="#9cecef" stop-opacity="0"/></radialGradient></defs>';
function path(d,c,o=1){svg+='<path fill="'+c+'" opacity="'+o+'" d="'+d+'"/>';}
function line(d,c,w){svg+='<path stroke="'+c+'" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round" fill="none" d="'+d+'"/>';}
function dot(x,y,d,c,o=1){svg+='<circle cx="'+x+'" cy="'+y+'" r="'+d+'" opacity="'+o+'" fill="'+c+'"/>';}
function group(x,y,s){svg+='<g transform="translate('+x+' '+y+') scale('+s+')">';}
function end(){svg+='</g>';}
svg+=defs;
path('M0 0H2048V1152H0Z','url(#sky)');
dot(1460,244,550,'url(#dusk)',.35);
for(let i=0;i<335;i++){
  let x=r()*2048,y=r()*497,z=r();
  if(z>.95){
    group(x,y,5+r()*7);path('M0 -1Q.03 -.05 .8 0Q.04 .1 0 1Q-.08 .05 -.78 0Q-.06 -.02 0 -1Z','#c7ffff',.87);end();
  }else dot(x,y,.6+2.2*r(),'#cdfaff',.29+.52*r());
}
dot(1530,225,244,'url(#dusk)');
dot(1530,225,85,'#fff4cf');
for(let i=0;i<6;i++)dot(1488+r()*87,185+r()*92,r()*13+4,'#fbe5ba',.49);
for (let i=0;i<8;i++){
  group(r()*2250-200,270+r()*200,.44+r()*.74);
  path('M0 1Q39 -11 69 -10C110 -52 153 -12 170 -11L256 0Z','#c3eae8',.23);end();
}
function crest(x,y,size,lit,shade,snow,accent){
  group(x,y,size);
  path('M-468 390 -255 178 -221 176 -147 91 -109 89 -11 1 12 0 87 70 103 69 220 183 242 170 468 390Z',lit);
  path('M3 2 99 68 223 182 242 170 461 390 40 390 92 257 51 233 74 204 17 139 53 146 6 83 15 65 -13 44Z',shade);
  path('M-224 176 -147 90 -109 89 -11 0 12 0 87 70 103 69 199 162 121 122 136 146 89 111 45 90 6 45 -9 73 -38 65 -108 149 -96 113 -161 157 -147 132Z',snow);
  path('M-11 0 12 0 87 70 103 69 199 162 121 122 136 146 89 111 45 90 6 45Z',accent);
  path('M-64 110 -120 206 -111 172 -181 220Z',snow,.58);
  end();
}
for(const [x,y,k] of [[0,253,1.28],[407,348,1.1],[736,266,1.52],[1119,307,1.25],[1456,354,1.45],[1819,236,1.49],[2069,271,1.5]])
  crest(x,y,k,'#46839f','#366387','#abdcdf','#76b5c9');
for(const [x,y,k] of [[152,340,1.43],[600,434,1.3],[976,381,1.41],[1343,468,1.2],[1689,386,1.4],[2128,338,1.52]])
  crest(x,y,k,'#266081','#1c496d','#79b8c9','#508cae');
path('M0 539 Q418 484 807 586T1564 544T2180 519V1152H0Z','#27607c');
function tree(x,y,h,c,snow){
  group(x,y,h/200);
  path('M-6 -98H6L9 6H-9Z',c);
  for (let j=0;j<4;j++){
    const yy=-205+36*j,d=27+10*j;
    path('M0 '+yy+'l-'+d+' 77q'+d+' -10 '+2*d+' 0Z',c);
    if(snow)path('M0 '+yy+'l-'+d*.77+' 53q'+d*.4+' -5 '+d*.59+' -14q'+d*.14+' 14 '+d*.41+' 16l-'+d*.04+' -10l'+d*.61+' 11Z',snow);
  }
  end();
}
for(let i=0;i<154;i++){let x=r()*2150-30;tree(x,605+29*Math.cos(x/126),36+96*r(),'#174866',false);}
path('M0 577 Q285 534 590 632 Q1007 731 1504 601Q1850 518 2048 543V1152H0Z','#1c4a64');
for(let i=0;i<62;i++){const x=r()*2170-61;tree(x,656+67*Math.sin(x/425),54+126*r(),'#113850','#488ca4');}
path('M0 627C440 617 610 767 1183 709S1613 574 2048 609V1152H0Z','url(#snow)');
function chalet(x,y,k,c){
  group(x,y,k);
  path('M-89 -74 0 -141 112 -92V2H-89Z','#19314d');
  path('M0 -143 119 -101 183 -67 189 0H81V-78Z',c);
  path('M-76 -69 0 -126 77 -69V-58L0 -107 -76 -58Z',c);
  path('M15 -118H53V-173H15Z','#192f47');line('M13 -172H53','#dbeef3',9);
  path('M-113 -75 -1 -156 106 -144 206 -62 82 -71 0 -133 -96 -61Z','#153652');
  path('M-114 -74 -4 -165 110 -154 213 -67 83 -79 0 -147 -114 -64Z','#8ec7d6');
  line('M-114 -74 -4 -165 110 -154 213 -67','#d1eef1',9);
  for(let i=0;i<5;i++){
    let wx=-56+i*50,wy=i===1?-71:-41;
    dot(wx,wy,52,'url(#glow)',.49);
    svg+='<rect x="'+(wx-12)+'" y="'+(wy-17)+'" width="24" height="34" fill="#ffd66a"/>';
    line('M'+wx+' '+(wy-17)+'v34M'+(wx-12)+' '+wy+'h24','#a96134',3);
  }
  for(let j=0;j<15;j++)dot(-93+j*14,-63-68*(1-Math.abs(j-7)/7),3,j%2?'#ffd675':'#f96b51');
  end();
}
for(const [x,y,k] of [[404,685,.65],[521,682,.4],[785,691,.72],[1110,658,.57],[1514,633,.64],[1724,621,.41],[1817,635,.79],[142,631,.55]])chalet(x,y,k,'#653e46');
path('M0 595Q301 641 685 711T1581 670T2048 596V1152H0Z','url(#ground)');
path('M0 696 Q369 635 743 767 Q389 671 0 738Z','#8ed0dd',.3);
path('M1218 842Q1571 684 2048 683V711 Q1649 692 1218 842Z','#83c3d5',.28);
for(let j=0;j<220;j++){
  const x=r()*2048,y=698+r()*454;
  dot(x,y,r()*3,'#bdeaf4',.12+r()*.4);
}
for(const flip of [false,true]){
  svg+=flip?'<g transform="translate(2048) scale(-1 1)">':'<g>';
  for(const [x,y,h] of [[226,670,169],[127,753,387],[16,784,561],[301,714,115],[-64,853,470],[180,841,189],[65,948,385]])
    tree(x,y,h,'#0c2c48','#286b8a');
  for(const [x,y,h] of [[-2,944,387],[122,981,216],[212,979,139]])
    tree(x,y,h,'#071f39','#194760');
  path('M0 827Q317 910 465 1152H0Z','#0a223b');
  path('M0 829Q286 920 342 1017Q295 955 0 887Z','#32668a');
  end();
}
function festoon(a,b,start,sag){
  const y=u=>start+4*u*(1-u)*sag+48*u;
  line('M'+a+' '+start+' Q'+(a+b)/2+' '+(start+2*sag+24)+' '+b+' '+(start+48),'#0c2541',5);
  let count=Math.floor((b-a)/64);
  for(let i=0;i<count;i++){
    const u=(i+.5)/count,x=a+u*(b-a),h=y(u),w=7+3*r();
    line('M'+x+' '+h+'v10','#0b2542',7);
    dot(x,h+17,44,'url(#glow)',.44);
    dot(x,h+17,w,i%4===0?'#f5775a':i%4===1?'#9cf6de':'#ffdb7a');
    dot(x-1,h+15,3.1,'#fffadd');
  }
}
festoon(-126,798,-84,191);festoon(694,1566,-114,142);festoon(1460,2184,-99,189);
svg+='</svg>';
writeFileSync(base+'Village.png',new Resvg(svg).render().asPng());
