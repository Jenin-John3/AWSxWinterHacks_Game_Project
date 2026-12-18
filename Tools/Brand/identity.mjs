// Original block lettering, trade dress and interface pictograms for Brrcade.
// The APK only needs the rasterized resources. No runtime SVG dependency.
import {Resvg} from '@resvg/resvg-js';
import {writeFileSync,mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const base=fileURLToPath(new URL('../../Game/Assets/Resources/Ink/',import.meta.url));
const studio=fileURLToPath(new URL('../../Builds/Studio/',import.meta.url));
mkdirSync(base,{recursive:true});mkdirSync(studio,{recursive:true});
function render(name,width,height,paths,scale=2){
  const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+width+' '+height+'" width="'+width*scale+'" height="'+height*scale+'">'+paths+'</svg>';
  writeFileSync(base+name+'.png',new Resvg(svg).render().asPng());
  if(width>110)writeFileSync(studio+name+'.svg',svg);
}
const glyph={
 A:[90,'M0 100 17 0H73L90 100H62L59 82H31L28 100ZM35 59H55L49 24H41Z'],
 B:[82,'M2 100V0H66L78 12V41L69 49L81 58V86L67 100ZM30 21V39H50L53 36V24L50 21ZM30 60V79H51L54 76V63L51 60Z'],
 C:[79,'M1 85V15L16 0H66L78 12V39H50V26L47 23H32L29 26V74L32 77H47L50 74V61H78V88L66 100H16Z'],
 D:[83,'M2 0H64L81 17V83L64 100H2ZM31 24V76H48L53 71V29L48 24Z'],
 E:[71,'M2 0H70V23H30V39H62V60H30V77H70V100H2Z'],
 H:[84,'M2 0H30V37H54V0H82V100H54V61H30V100H2Z'],
 I:[36,'M3 0H33V100H3Z'],
 K:[88,'M2 0H30V39H37L55 0H86L60 49L88 100H56L36 61H30V100H2Z'],
 N:[85,'M2 100V0H30L56 50V0H83V100H55L29 51V100Z'],
 R:[85,'M2 0H68L81 13V53L67 65L85 100H53L39 69H30V100H2ZM30 22V46H49L53 42V26L49 22Z'],
 T:[76,'M0 0H76V25H52V100H23V25H0Z'],
 W:[114,'M0 0H28L34 57L44 17H70L80 57L86 0H114L100 100H69L57 58L45 100H14Z']
};
const stroke=(d,c,w,extra='')=>'<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="'+w+'" stroke-linejoin="round" stroke-linecap="round" '+extra+'/>';
const solid=(d,c)=>'<path d="'+d+'" fill="'+c+'" fill-rule="evenodd"/>';
const group=(inside,transform)=>'<g transform="'+transform+'">'+inside+'</g>';
const spark=(x,y,r,c)=>group(solid('M0 -1Q.08 -.08 1 0Q.08 .08 0 1Q-.08 .08 -1 0Q-.08 -.08 0 -1Z',c),'translate('+x+' '+y+') scale('+r+')');
const grad=(id,a,b)=>'<linearGradient id="'+id+'" x1="0%" x2="0%" y1="0%" y2="100%"><stop stop-color="'+a+'"/><stop offset="1" stop-color="'+b+'"/></linearGradient>';
let defs='<defs>'+grad('ice','#ffffff','#c4f8ff')+grad('sun','#ffde60','#ff9c22')+grad('dawn','#081938','#0a697f')+'</defs>';
const navy='#0c233d';
function word(label,x,y,width,height,fill,shade,edge=10){
  const list=[];let cursor=0;
  for(const letter of label){let [w,p]=glyph[letter];list.push({x:cursor,p});cursor+=w+5;}
  const lay=(dy,draw)=>list.map(a=>group(draw(a.p),'translate('+a.x+' '+dy+')')).join('');
  let blocks=lay(13,p=>stroke(p,navy,edge*2+6))+lay(0,p=>stroke(p,navy,edge*2+6))+
    lay(8,p=>stroke(p,shade,5)+solid(p,shade))+lay(0,p=>stroke(p,navy,5))+
    lay(0,p=>solid(p,fill))+lay(-1,p=>stroke(p,'#ffffff',1.8,'opacity=".42"'));
  return group(blocks,'translate('+x+' '+y+') scale('+width/(cursor-5)+' '+height/100+') skewX(-8)');
}
let title=word('WINTER',109,34,437,86,'url(#ice)','#398db0',11)+word('AKHADA',60,129,536,99,'url(#sun)','#cd3828',10);
const frost='M0 1 Q5 -8 13 -5 Q19 -13 32 -8 Q46 -16 56 -6 Q72 -12 78 1 L75 7Q56 5 50 9Q43 15 31 8Q23 5 16 9Q8 12 0 7Z';
for(const [x,y,w] of [[106,31,.91],[238,31,.74],[354,31,.68],[465,32,.93]]){
  title+=group(stroke(frost,navy,5)+solid(frost,'#fffef3'),'translate('+x+' '+y+') scale('+w+' .85)');
}
title+=spark(70,69,21,'#ffcf55')+spark(554,92,13,'#efffff')+spark(36,110,9,'#eeffff')+spark(590,128,16,'#ffd548');
title+=solid('M32 124 95 94 93 113 27 138ZM544 114 588 87 560 118Z','#fb5a3c');
title+=solid('M114 249Q320 272 528 248Q320 293 114 249Z','#f85535');
render('Title',638,320,defs+group(title,'translate(4 10) rotate(-4 310 162)'));
const flake=Array.from({length:6},(_,i)=>group(stroke('M0 0V-28M-8 -20 0 -13 8 -20','#fff',5),'rotate('+60*i+')')).join('');
const badge=solid('M50 1 92 20V55Q91 83 50 99Q9 82 8 55V20Z','#ffbc39')+
 solid('M50 8 85 24V55Q84 77 50 92Q16 77 15 55V24Z','#15304e')+
 solid('M23 45Q24 33 35 33H65Q76 33 77 45L82 68Q80 80 70 75L59 62H41L30 75Q19 79 18 68Z','#ffbe38')+
 stroke('M31 47H46M38.5 39.5V54.5',navy,5.5)+'<g fill="#15304e"><circle cx="60" cy="51" r="3.9"/><circle cx="68" cy="43" r="3.9"/></g>'+
 group(flake,'translate(50 23) scale(.35)');
render('Badge',100,100,badge,5);
render('Wordmark',510,108,defs+group(badge,'translate(2 2) scale(1.04)')+word('BRRCADE',124,16,367,66,'url(#ice)','#2986a5',7));
const icon=(name,d,fill='',weight=6)=>{
  render(name,72,72,stroke(d,'white',weight)+(fill?solid(fill,'white'):''),3);
};
icon('Create','M7 23 36 9 65 23 36 37Z M7 25V49L36 64 65 49V25 M36 38V61 M46 14V29 M38.5 21.5H53.5');
icon('Door','M32 16V10H60V62H32V56 M7 36H45 M31 22 45 36 31 50',null,7);
icon('Practice','M30 10H42M36 10V17M22 23Q22 17 30 17H42Q50 17 50 23V54Q50 62 42 62H30Q22 62 22 54ZM22 31H50M22 49H50 M11 32 6 39 12 46 M61 32 66 39 60 46');
icon('Eye','M5 36Q36 -7 67 36Q36 79 5 36ZM47 36A11 11 0 1 1 25 36A11 11 0 0 1 47 36Z');
icon('Arrow','M23 13 47 36 23 59',null,9);
icon('Back','M36 15 13 36 36 57 M14 36H61',null,7);
icon('Close','M16 16 56 56M16 56 56 16',null,8);
icon('Check','M12 37 28 53 60 18',null,9);
icon('Help','M63 36A27 27 0 1 1 9 36A27 27 0 0 1 63 36Z M26 29C26 15 47 16 47 28Q47 35 36 39V43 M36 52V53');
icon('Settings','M9 19H21M39 19H63M9 36H41M58 36H63M9 53H15M32 53H63 M38 19A8 8 0 1 1 22 19A8 8 0 0 1 38 19ZM57 36A8 8 0 1 1 41 36A8 8 0 0 1 57 36ZM32 53A8 8 0 1 1 16 53A8 8 0 0 1 32 53Z',null,5);
icon('Camera','M6 26Q6 20 12 20H22L27 12H45L50 20H60Q66 20 66 26V52Q66 59 60 59H12Q6 59 6 52ZM49 39A13 13 0 1 1 23 39A13 13 0 0 1 49 39Z');
icon('Lock','M21 30V23C21 1 51 1 51 23V30M14 30H58V62H14ZM36 43V50');
icon('Orbit','M16 22Q-14 44 35 47C67 48 76 33 55 23 M27 39 36 47 27 56 M22 25 36 17 50 25 36 33Z');
icon('Flame','M35 64C8 64 5 36 25 20Q23 33 32 29Q40 20 35 6Q65 24 58 48Q55 63 35 64Z','M38 60Q20 58 35 38Q53 56 38 60Z',5);
render('Frost',72,72,group(flake,'translate(36 36)'),3);
icon('Katana','M14 38 34 58M20 46 9 57 15 63 26 52M20 43C37 30 48 19 55 8L65 6C60 23 50 36 29 51Z M12 58 16 62',null,4.9);
icon('Scythe','M51 8 11 61M38 7C55 14 67 34 60 62 58 43 49 29 32 20M41 9 33 19 40 23 47 14 M8 58 15 64',null,5);
icon('Spear','M9 63 44 28M37 25 48 36 60 21 65 7 49 13Z M44 28 59 13M31 31 42 42M8 55 17 64',null,5.1);
icon('Heavy','M12 41 43 10 60 27 29 58M11 35 36 60M22 49 9 62 M17 60 12 65M51 51 62 40 M50 63 66 47',null,5);
icon('Punch','M10 32V21Q11 13 21 18Q22 6 34 12Q42 5 48 16Q58 12 60 23V35L53 50H20L10 37V30M21 18V28M34 12V25M48 16V25M17 33 34 30Q44 32 39 40H29M19 56H54V63H19Z','',5.5);
icon('Kick','M19 10 52 19 44 34 53 40Q67 42 65 53L60 61 34 53 7 45 13 30Z M14 29 44 37M12 39 61 54M20 20 45 27','',5.6);
icon('Grab','M8 46Q3 37 14 28L27 15 36 23 22 37Q17 46 32 50L23 59Z M64 26Q69 35 58 44L45 57 36 49 50 35Q55 26 40 22L49 13Z M25 45 47 23','',7);
icon('Slam','M23 8V30H13L36 51 59 30H49V8 M7 47 17 55 9 62 24 60 M65 47 55 55 63 62 48 60','M29 8H43V34H46L36 43 26 34H29Z',5.5);
icon('Cheer','M15 27H32L56 12V57L32 43H15Q4 35 15 27Z M20 44 25 61H35L30 44M64 28V41M32 27V43');
icon('Sound','M9 26H21L37 12V60L21 46H9ZM47 24Q60 36 47 48M55 14Q76 36 55 58');
icon('Mute','M9 26H21L37 12V60L21 46H9ZM47 27 65 45M65 27 47 45');
icon('Pause','M23 15V57M49 15V57','',12);
icon('Play','M20 12 59 36 20 60Z','M20 12 59 36 20 60Z');
icon('Spark','M36 7 44 26 65 28 49 43 54 64 36 52 18 64 23 43 7 28 28 26Z','M36 7 44 26 65 28 49 43 54 64 36 52 18 64 23 43 7 28 28 26Z',4);
icon('Again','M12 28A25 25 0 1 1 14 49M10 10 11 29 28 26','',7);
icon('Clear','M25 14H64V58H25L6 36ZM35 27 52 45M52 27 35 45');
icon('Cup','M19 12H53V27C53 54 19 54 19 27Z M18 17H7Q5 36 22 36M54 17H65Q67 36 50 36M36 49V59M23 62H49');
icon('Cedar','M36 7 55 29H48L63 48H9L24 29H17ZM36 49V63');
icon('Minus','M14 36H58');
icon('Plus','M14 36H58M36 14V58');

const brand=fileURLToPath(new URL('../../Game/Assets/Brand/',import.meta.url));
mkdirSync(brand,{recursive:true});
const spokes=Array.from({length:16},(_,i)=>group(solid('M-2 -26 -60 -110 4 -110 5 -26Z','#33a1bb'),'rotate('+(i*22.5)+')')).join('');
const emblem=defs+'<rect width="256" height="256" fill="url(#dawn)"/>'+group('<g opacity=".2">'+spokes+'</g>','translate(128 128) scale(2.4)')+group(badge,'translate(30 28) scale(1.96)')+spark(41,58,13,'#fff')+spark(210,194,10,'#c4f8ff')+spark(200,42,9,'#fff');
const tile='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="1024" height="1024">'+emblem+'</svg>';
writeFileSync(brand+'AppIcon.png',new Resvg(tile).render().asPng());
writeFileSync(studio+'AppIcon.svg',tile);
