import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
const P=Math.PI;
let sem=7;const rnd=()=>{sem=(sem*16807)%2147483647;return sem/2147483647};
const mats={};
export const mat=(c,r=.75,o={})=>mats[c+r+JSON.stringify(o)]??=new T.MeshStandardMaterial({color:c,roughness:r,metalness:0,...o});
const M=(g,c,x=0,y=0,z=0,o={})=>{const m=new T.Mesh(g,c.isMaterial?c:mat(c));m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;if(o.rx)m.rotation.x=o.rx;if(o.ry)m.rotation.y=o.ry;if(o.rz)m.rotation.z=o.rz;if(o.s)m.scale.set(...(Array.isArray(o.s)?o.s:[o.s,o.s,o.s]));return m};
export const caja=(w,h,d,c,x,y,z,o={})=>M(new RoundedBoxGeometry(w,h,d,3,Math.min(o.r??.08,w/2.1,h/2.1,d/2.1)),c,x,y,z,o);
export const cil=(a,b,h,c,x,y,z,o={})=>M(new T.CylinderGeometry(a,b,h,o.n??28),c,x,y,z,o);
export const bola=(r,c,x,y,z,o={})=>M(new T.SphereGeometry(r,28,20),c,x,y,z,o);
export const cono=(r,h,c,x,y,z,o={})=>M(new T.ConeGeometry(r,h,o.n??28),c,x,y,z,o);
const toro=(R,r,c,x,y,z,o={})=>M(new T.TorusGeometry(R,r,12,40,o.arc??2*P),c,x,y,z,o);
export const G=(...h)=>{const g=new T.Group();h.flat().forEach(x=>x&&g.add(x));return g};
export const en=(g,x,y,z,ry=0,s=1)=>{g.position.set(x,y,z);g.rotation.y=ry;g.scale.setScalar(s);return g};

/* ---- casas ---- */
const tejado=(w,d,h,c)=>{const s=new T.Shape();s.moveTo(-w/2,0);s.quadraticCurveTo(-w/4,h*.62,0,h);s.quadraticCurveTo(w/4,h*.62,w/2,0);s.closePath();const g=new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:true,bevelSize:.06,bevelThickness:.06,bevelSegments:2});g.translate(0,0,-d/2);return M(g,c)};
export function casa(w=2.2,h=2,d=2,{pared='#fff4df',teja='#d9623b',puerta='#2f7fb8',pisos=1}={}){
 const g=G(caja(w,h,d,pared,0,h/2,0,{r:.06}),caja(w+.08,.3,d+.08,'#e8b45c',0,.15,0));
 const t=tejado(w+.55,d+.45,w*.42,teja);t.position.y=h-.03;g.add(t);
 g.add(caja(.52,.95,.1,puerta,-w*.22,.5,d/2+.02),toro(.27,.05,'#e8b45c',-w*.22,.98,d/2+.03,{arc:P}),bola(.045,'#ffd45c',-w*.22+.16,.5,d/2+.1));
 const v=(x,y)=>{g.add(caja(.5,.56,.08,'#5b87a6',x,y,d/2+.01),caja(.17,.6,.1,puerta,x-.34,y,d/2+.04),caja(.17,.6,.1,puerta,x+.34,y,d/2+.04),caja(.66,.13,.2,'#a5532e',x,y-.38,d/2+.12));for(let i=0;i<4;i++)g.add(bola(.1,['#f0476b','#ff8fa8','#f0476b','#ffd45c'][i],x-.23+i*.155,y-.27,d/2+.15))};
 v(w*.22,1.05);if(h>2.5){v(-w*.22,2.15);v(w*.22,2.15)}
 // ventana lateral
 g.add(caja(.08,.56,.5,'#5b87a6',w/2+.01,h*.58,0),caja(.1,.6,.17,puerta,w/2+.04,h*.58,.34),caja(.1,.6,.17,puerta,w/2+.04,h*.58,-.34));
 g.add(caja(.34,.8,.34,pared,w*.25,h+w*.3,-d*.2),caja(.44,.12,.44,teja,w*.25,h+w*.3+.42,-d*.2));
 return g}
export function iglesia(){const c='#ffe9bf',b='#e8a94c';
 const g=G(caja(4,2.9,5,c,0,1.45,-.4),caja(4.15,.35,5.15,b,0,.17,-.4));const t=tejado(4.6,5.3,1.7,'#d9623b');t.position.set(0,2.85,-.4);g.add(t);
 const tx=-2.5;g.add(caja(2,6,2,c,tx,3,1.3),caja(2.25,.28,2.25,b,tx,4.1,1.3),caja(2.3,.3,2.3,b,tx,6.05,1.3),caja(1.7,1.5,1.7,c,tx,6.9,1.3),caja(1.95,.22,1.95,b,tx,7.7,1.3),cono(1.25,1.6,'#2f8f9c',tx,8.6,1.3,{n:4,ry:P/4}),bola(.16,'#ffcf3f',tx,9.5,1.3));
 for(const[x,z,ry]of[[tx,2.18,0],[tx+.88,1.3,P/2]]){g.add(caja(.75,.95,.06,'#7a4a33',x,6.8,z,{ry}),cil(.375,.375,.06,'#7a4a33',x,7.25,z,{rx:P/2,rz:ry?P/2:0}))}
 g.add(cil(.55,.55,.1,'#fffdf4',tx,5.1,2.33,{rx:P/2}),caja(.06,.38,.05,'#3b2a2a',tx,5.25,2.4),caja(.3,.06,.05,'#3b2a2a',tx+.12,5.1,2.4),bola(.3,'#e8a520',tx,6.75,1.9));
 g.add(caja(1.2,1.7,.12,'#8a4a2c',.5,.85,2.13),cil(.6,.6,.12,'#8a4a2c',.5,1.7,2.13,{rx:P/2}),toro(.72,.12,b,.5,1.7,2.15,{arc:P}),caja(.22,1.75,.2,b,-.22,.85,2.15),caja(.22,1.75,.2,b,1.22,.85,2.15),cil(.42,.42,.1,'#4aa3c7',.5,3.35,2.17,{rx:P/2}),toro(.45,.08,b,.5,3.35,2.2));
 return g}
/* ---- plaza ---- */
export const fuente=()=>G(cil(1.5,1.65,.45,'#d8cbb8',0,.22,0),cil(1.28,1.28,.1,mat('#58c6e0',.15),0,.43,0),cil(.2,.3,1.1,'#d8cbb8',0,.9,0),cil(.75,.4,.25,'#d8cbb8',0,1.45,0),cil(.62,.62,.06,mat('#8fe0f0',.15),0,1.58,0),cil(.1,.16,.6,'#d8cbb8',0,1.85,0),bola(.2,'#ffcf3f',0,2.2,0),...[...Array(8)].map((_,i)=>{const a=i*P/4;return toro(.4,.035,mat('#c9f4fb',.2),Math.cos(a)*.8,1.45,Math.sin(a)*.8,{arc:P,ry:-a})}));
export function quiosco(){const g=G(cil(1.9,2.05,.5,'#f4d9a0',0,.25,0,{n:8}),cil(1.95,1.95,.08,'#c9744a',0,.52,0,{n:8}));for(let i=0;i<8;i++){const a=i*P/4+P/8;g.add(cil(.07,.07,2,'#fffdf4',Math.cos(a)*1.65,1.5,Math.sin(a)*1.65))}
 g.add(cil(1.95,1.95,.2,'#fffdf4',0,2.55,0,{n:8}));for(let i=0;i<8;i++){const q=new T.Mesh(new T.ConeGeometry(2.15,1.15,1,1,false,i*P/4,P/4),mat(i%2?'#f0476b':'#fffdf4',.7,{side:2}));q.position.y=3.2;q.castShadow=true;g.add(q)}g.add(bola(.2,'#ffcf3f',0,3.85,0));return g}
export function banderines(a,b,n=12,caida=.8){const g=new T.Group(),c=['#f0476b','#ffcf3f','#34b3c9','#fffdf4','#7cc653','#ff8a3c'];const pts=[];for(let i=0;i<=24;i++){const t=i/24,p=new T.Vector3().lerpVectors(a,b,t);p.y-=Math.sin(t*P)*caida;pts.push(p)}
 const cu=new T.CatmullRomCurve3(pts);g.add(M(new T.TubeGeometry(cu,24,.025,5),'#fffdf4'));const s=new T.Shape();s.moveTo(-.2,0);s.lineTo(.2,0);s.lineTo(0,-.46);const ge=new T.ShapeGeometry(s);const ry=Math.atan2(-(b.z-a.z),b.x-a.x);
 for(let i=0;i<n;i++){const p=cu.getPointAt((i+.5)/n);const m=M(ge,mat(c[i%6],.8,{side:2}),p.x,p.y,p.z);m.rotation.y=ry;g.add(m)}return g}
export const poste=(h=3.4)=>G(cil(.08,.1,h,'#8a5a3a',0,h/2,0),bola(.15,'#ffcf3f',0,h+.08,0));
export const farol=()=>G(cil(.16,.22,.25,'#37474f',0,.12,0),cil(.05,.06,1.9,'#37474f',0,1.05,0),caja(.3,.4,.3,mat('#ffe9a0',.4,{emissive:'#ffcf60',emissiveIntensity:.6}),0,2.1,0),cono(.28,.24,'#37474f',0,2.4,0,{n:4,ry:P/4}));
/* ---- feria ---- */
export function noria(){const g=new T.Group(),R=3.1,y=4;g.add(toro(R,.1,'#f0476b',0,y,.35),toro(R,.1,'#f0476b',0,y,-.35),toro(R*.62,.06,'#ffcf3f',0,y,.35),toro(R*.62,.06,'#ffcf3f',0,y,-.35),cil(.4,.4,1.1,'#ffcf3f',0,y,0,{rx:P/2}));
 const cs=['#34b3c9','#ffcf3f','#ff8a3c','#7cc653','#f0476b','#a56ad6'];for(let i=0;i<12;i++){const a=i*P/6;for(const z of[.35,-.35])g.add(M(new T.CylinderGeometry(.045,.045,R,8),'#fffdf4',Math.cos(a)*R/2,y+Math.sin(a)*R/2,z,{rz:a-P/2}));if(i%2==0||1){const x=Math.cos(a)*R,yy=y+Math.sin(a)*R;if(i%2==0)g.add(cil(.06,.06,.95,'#fffdf4',x,yy,0,{rx:P/2}),caja(.75,.42,.62,cs[i/2],x,yy-.55,0,{r:.14}),cono(.55,.3,'#fffdf4',x,yy-.02,0,{n:16}),cil(.03,.03,.5,'#fffdf4',x-.3,yy-.25,0),cil(.03,.03,.5,'#fffdf4',x+.3,yy-.25,0));else g.add(bola(.13,mat('#fff3b0',.4,{emissive:'#ffdf70',emissiveIntensity:.7}),x,yy,.42))}}
 for(const z of[.75,-.75])for(const s of[1,-1])g.add(M(new T.CylinderGeometry(.11,.14,4.4,10),'#2f7fb8',s*.95,2,z,{rz:s*.45}));g.add(caja(3.6,.25,2.2,'#e8b45c',0,.12,0));return g}
const lona=(w,d,c)=>{const g=new T.Group(),n=7;for(let i=0;i<n;i++)g.add(caja(w/n,.08,d,i%2?'#fffdf4':c,-w/2+w/n*(i+.5),0,0,{r:.02}),cil(w/n/2,w/n/2,.08,i%2?'#fffdf4':c,-w/2+w/n*(i+.5),-.03,d/2,{rx:P/2}));return g};
export function puesto(c='#f0476b',cosa='#ffcf3f'){const l=lona(2.3,1.5,c);l.position.set(0,2,.15);l.rotation.x=.3;const g=G(caja(2.1,.9,1,'#c98a52',0,.45,.2),caja(2.25,.12,1.15,'#fff4df',0,.95,.2),l);for(const x of[-1,1])g.add(cil(.05,.05,2.2,'#fffdf4',x,1.1,-.4),cil(.05,.05,1.75,'#fffdf4',x,.9,.68));for(let i=0;i<6;i++)g.add(bola(.15,i%2?cosa:'#fffdf4',-.8+i*.32,1.14,.3));return g}
export function tiovivo(){const g=G(cil(2,2.1,.3,'#f4d9a0',0,.15,0),cil(.35,.4,2.3,'#fffdf4',0,1.4,0));for(let i=0;i<6;i++){const a=i*P/3,x=Math.cos(a)*1.45,z=Math.sin(a)*1.45;g.add(cil(.04,.04,2.1,'#ffcf3f',x,1.35,z));const c=['#fffdf4','#ff8fa8','#8fd8e8'][i%3];const k=G(bola(.3,c,0,0,0,{s:[1.35,.85,.75]}),bola(.17,c,.42,.28,0,{s:[1.2,.9,.8]}),cil(.1,.13,.35,c,.3,.14,0,{rz:-.6}));k.position.set(x,.95,z);k.rotation.y=-a-P/2;g.add(k)}
 for(let i=0;i<12;i++){const q=new T.Mesh(new T.ConeGeometry(2.3,1.2,1,1,false,i*P/6,P/6),mat(['#34b3c9','#fffdf4'][i%2],.7,{side:2}));q.position.y=3;q.castShadow=true;g.add(q)}g.add(cil(2.3,2.3,.22,'#f0476b',0,2.42,0),bola(.2,'#ffcf3f',0,3.68,0));return g}
/* ---- huerta ---- */
export function naranjo(s=1,f='#ff9a2e'){const g=G(cil(.13,.2,1,'#8a5a3a',0,.5,0),bola(.8,'#4fae4a',0,1.45,0),bola(.55,'#5fc057',.45,1.25,.25),bola(.55,'#45a044',-.45,1.3,-.1),bola(.5,'#6acb5f',.05,1.95,.1));for(let i=0;i<11;i++){const a=i*2.4,y=1.05+(i%5)*.22;g.add(bola(.12,f,Math.cos(a)*.78,y,Math.sin(a)*.78))}g.scale.setScalar(s);return g}
export const cipres=(h=3)=>G(cil(.1,.14,.5,'#8a5a3a',0,.25,0),bola(.5,'#2f8a4e',0,h*.5+.2,0,{s:[1,h*.95,1]}));
export function molino(){const g=G(cil(1.05,1.35,3.2,'#fffaf0',0,1.6,0),cil(1.38,1.42,.35,'#2f7fb8',0,.17,0),cono(1.3,1.25,'#5a4038',0,3.8,0),caja(.6,1.1,.12,'#2f7fb8',0,.75,1.28,{rx:-.08}),caja(.34,.4,.1,'#5b87a6',0,2.3,1.16,{rx:-.08}));const a=new T.Group();for(let i=0;i<4;i++){const b=new T.Group();b.add(caja(.09,2.5,.09,'#8a5a3a',0,1.3,0),caja(.62,1.75,.04,'#fff4df',.3,1.55,0));for(let k=0;k<5;k++)b.add(caja(.66,.05,.07,'#8a5a3a',.3,.8+k*.38,0));b.rotation.z=i*P/2+.4;a.add(b)}a.add(cil(.17,.17,.35,'#8a5a3a',0,0,0,{rx:P/2}));a.position.set(0,3.35,1.35);g.add(a);return g}
export function bancal(c1,c2,w=3,d=2){const g=new T.Group();for(let r=0;r<3;r++){const z=-d/2+d/3*(r+.5);g.add(caja(w,.28,d/3*.72,'#8d5a3b',0,.1,z,{r:.12}));for(let i=0;i<5;i++){const x=-w/2+w/5*(i+.5);g.add(bola(.22,c1,x,.36,z,{s:[1,.75,1]}));if(c2)g.add(bola(.1,c2,x+.1,.52,z+.08))}}return g}
export function valla(n=5){const g=new T.Group();for(let i=0;i<n;i++)g.add(caja(.12,.7,.1,'#fffaf0',i*.55,.35,0),cono(.09,.14,'#fffaf0',i*.55,.76,0,{n:4,ry:P/4}));g.add(caja(n*.55,.09,.06,'#fffaf0',(n-1)*.275,.25,-.04),caja(n*.55,.09,.06,'#fffaf0',(n-1)*.275,.5,-.04));return g}
/* ---- playa ---- */
export function sombrilla(c='#f0476b'){const g=G(cil(.05,.05,2,'#fffdf4',0,1,0));for(let i=0;i<8;i++){const q=new T.Mesh(new T.ConeGeometry(1.05,.55,2,1,true,i*P/4,P/4),mat(i%2?c:'#fffdf4',.8,{side:2}));q.position.y=1.95;q.castShadow=true;g.add(q)}g.add(bola(.08,c,0,2.26,0));g.rotation.z=.12;return G(g,caja(.75,.06,1.6,c,1.05,.04,.1),caja(.75,.07,.22,'#fffdf4',1.05,.045,.3),caja(.55,.14,.3,'#fffdf4',1.05,.1,-.5))}
export function faro(){const g=new T.Group();for(let i=0;i<5;i++)g.add(cil(.95-i*.11-.11,.95-i*.11,.95,i%2?'#fffdf4':'#f0476b',0,.47+i*.95,0));g.add(cil(.75,.75,.15,'#37474f',0,4.85,0),cil(.34,.34,.7,mat('#fff3b0',.3,{emissive:'#ffdf70',emissiveIntensity:.9}),0,5.25,0),cono(.58,.6,'#f0476b',0,5.9,0),bola(.1,'#ffcf3f',0,6.25,0));for(let i=0;i<10;i++)g.add(cil(.02,.02,.35,'#fffdf4',Math.cos(i*P/5)*.68,5.1,Math.sin(i*P/5)*.68));for(let i=0;i<9;i++)g.add(bola(.45+rnd()*.3,'#a99a8c',Math.cos(i*.7)*1.15,0,Math.sin(i*.7)*1.15,{s:[1,.7,1]}));return g}
export function barca(c='#2f7fb8'){const s=new T.Shape();s.moveTo(-1.3,0);s.quadraticCurveTo(0,1,1.5,0);s.quadraticCurveTo(0,-1,-1.3,0);const e=new T.ExtrudeGeometry(s,{depth:.45,bevelEnabled:true,bevelSize:.1,bevelThickness:.1,bevelSegments:3});e.rotateX(-P/2);const v=new T.Shape();v.moveTo(0,0);v.quadraticCurveTo(1.25,.5,.1,2.1);v.lineTo(0,2.1);
 return G(M(e,c),caja(2.1,.08,.55,'#e8b45c',0,.5,0),cil(.05,.05,2.5,'#8a5a3a',0,1.6,0),M(new T.ExtrudeGeometry(v,{depth:.04,bevelEnabled:false}),'#fffdf4',.05,.65,0))}
export function palmera(){const g=new T.Group();for(let i=0;i<7;i++)g.add(cil(.13,.18,.42,'#b07a4a',Math.sin(i*.16)*.5,.2+i*.38,0,{rz:-i*.05}));const x=.42,y=2.75;for(let i=0;i<8;i++){const h=new T.Group();for(let k=0;k<4;k++)h.add(bola(.3,k%2?'#4fae4a':'#45a044',.35+k*.33,.12-k*k*.085,0,{s:[.9,.28,.62-k*.1]}));h.rotation.y=i*P/4;h.position.set(x,y,0);g.add(h)}g.add(bola(.13,'#7a4a2c',x+.15,y-.15,.12),bola(.13,'#7a4a2c',x-.15,y-.15,.1));return g}

/* ---- casillas ---- */
export const CAS={salida:['#ffffff','#f0476b'],monedas:['#ffcf3f','#e39a12'],pierde:['#e5484d','#a82a35'],batalla:['#8b4fd0','#5f2f9c'],avanza:['#55c35a','#2f8f3c'],retrocede:['#ff8a3c','#c95c14'],sorpresa:['#2fb4d6','#177f9e'],nada:['#fff4df','#d9bf94']};
function dibujo(t){const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');x.translate(128,128);x.lineCap=x.lineJoin='round';x.strokeStyle=x.fillStyle='#fff';x.lineWidth=24;
 const li=(...p)=>{x.beginPath();p.forEach(([a,b],i)=>i?x.lineTo(a,b):x.moveTo(a,b));x.stroke()};
 if(t=='monedas'||t=='pierde'){x.beginPath();x.arc(0,0,70,0,7);x.fillStyle=t=='monedas'?'#fff3b8':'#fff';x.fill();x.strokeStyle=t=='monedas'?'#d98b0a':'#a82a35';x.lineWidth=13;x.stroke();x.lineWidth=20;li([-32,0],[32,0]);if(t=='monedas')li([0,-32],[0,32])}
 if(t=='batalla'){for(const s of[1,-1]){x.save();x.rotate(s*.72);x.beginPath();x.moveTo(-13,38);x.lineTo(-13,-70);x.lineTo(0,-94);x.lineTo(13,-70);x.lineTo(13,38);x.fill();x.fillStyle='#ffcf3f';x.fillRect(-38,34,76,17);x.fillRect(-9,50,18,38);x.fillStyle='#fff';x.restore()}}
 if(t=='avanza'){li([-50,15],[0,-45],[50,15]);li([-50,70],[0,10],[50,70])}
 if(t=='retrocede'){li([-50,-15],[0,45],[50,-15]);li([-50,-70],[0,-10],[50,-70])}
 if(t=='sorpresa'){x.lineWidth=30;x.beginPath();x.arc(0,-34,42,Math.PI*1.02,Math.PI*2.35);x.quadraticCurveTo(0,8,0,32);x.stroke();x.beginPath();x.arc(0,78,19,0,7);x.fill()}
 if(t=='salida'){x.fillStyle='#f0476b';x.fillRect(-112,-90,224,26);x.fillRect(-112,64,224,26);x.font='400 62px "Titan One"';x.textAlign='center';x.textBaseline='middle';x.fillText('SALIDA',0,4)}
 if(t=='nada'){x.fillStyle='#e9d3aa';x.beginPath();x.arc(0,0,34,0,7);x.fill()}
 const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=8;return tx}
const TX={};
export function casilla(t,s=1.5,ang=0){const[ c,b]=CAS[t];TX[t]??=new T.MeshStandardMaterial({map:dibujo(t),roughness:.55,transparent:true});
 const top=new T.Mesh(new T.PlaneGeometry(s*.86,s*.86),TX[t]);top.rotation.x=-P/2;top.rotation.z=t=='salida'?0:(t=='avanza'||t=='retrocede')?-P/2:-ang;top.position.y=.345;top.receiveShadow=true;
 return G(caja(s+.14,.26,s+.14,'#fffaf0',0,.08,0,{r:.13}),caja(s,.3,s,c,0,.19,0,{r:.14}),top)}
/* ---- el pueblo entero ---- */
const blob=(pts,h,c,y,bi=.0)=>{const cu=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(p[0],0,p[1])),true,'catmullrom',.6);const s=new T.Shape(cu.getPoints(90).map(p=>new T.Vector2(p.x,-p.z)));const g=new T.ExtrudeGeometry(s,{depth:h,bevelEnabled:!!bi,bevelSize:bi,bevelThickness:bi,bevelSegments:4,curveSegments:60});g.rotateX(-P/2);const m=M(g,c,0,y,0);return m};
export const ORDEN=[...Array(30)].map((_,i)=>i?['nada','monedas','batalla','pierde','monedas','avanza','retrocede','batalla','monedas','sorpresa'][i%10]:'salida');
const camino=new T.CatmullRomCurve3([[-11,6.9],[-5.5,7.5],[-1,6],[4,7.2],[10,6.6],[13.2,2.9],[10.8,-.6],[12.2,-4.4],[7.5,-6.2],[2.6,-4.3],[-2.6,-5.9],[-8,-4.6],[-12.3,-5],[-13.6,-1],[-10.6,2.1],[-13.9,4.6]].map(p=>new T.Vector3(p[0],0,p[1])),true,'catmullrom',.5);camino.arcLengthDivisions=800;
const ini=.985;
export const sitio=i=>{const u=(ini+i/30)%1,p=camino.getPointAt(u),t=camino.getTangentAt(u);return{p:new T.Vector3(p.x,.5,p.z),a:Math.atan2(-t.z,t.x)}};
export function pueblo(){const g=new T.Group(),pon=(o,x,z,ry=0,s=1,y=.5)=>{g.add(en(o,x,y,z,ry,s));return o};
 const mar=new T.Mesh(new T.PlaneGeometry(240,240),mat('#35bcd6',.35));mar.rotation.x=-P/2;mar.position.y=-.9;mar.receiveShadow=true;g.add(mar);
 const isla=[[-18.5,8],[-12,11],[-3,10.6],[4,11.6],[12,11.2],[17.6,7],[17,1],[18.2,-6],[14,-11.5],[5,-11.6],[-4,-12.2],[-13,-11.6],[-18.4,-6],[-17.6,1]];
 const esc=(k,d=0)=>isla.map(([x,z])=>[x*k,z*k+d]);
 g.add(blob(esc(1.085),.05,mat('#8fe3ea',.4),-.86),blob(esc(1.045),.06,mat('#e6fbf7',.5),-.84),blob(esc(1),1,'#c98a52',-1,.25),blob(esc(.985),.32,'#7cc956',.05,.16));
 // suelos de cada zona
 g.add(blob([[-17,-1.5],[-16.6,-7.5],[-11,-11],[-3,-11.2],[-.4,-7],[-1.5,-2.6],[-8,-1.5]],.06,'#f2d9a6',.48),
  blob([[.8,-10.8],[8,-11],[14.6,-9.4],[16,-4],[13.5,-.4],[8,-1.6],[2,-2.2]],.06,'#f7c98f',.48),
  blob([[3.4,11],[11.5,10.9],[17,7],[16.6,1.6],[11,.8],[7,3.6],[3,5.6]],.06,'#ffe7ae',.48),
  blob([[-4.6,-2.1],[0,-3],[4.8,-1.8],[6,1.4],[3,4.3],[-2,4.2],[-6.4,2.6]],.06,'#f7e6c6',.48));
 // losetas de la plaza central
 for(let i=0;i<46;i++){const a=i*2.4,r=.55*Math.sqrt(i)*1.02;g.add(cil(.26,.26,.05,i%3?'#ecd2a4':'#e2c08a',Math.cos(a)*r*1.35,.55,.6+Math.sin(a)*r*.85,{n:7}))}
 // borde del camino
 const cinta=camino.getSpacedPoints(300),anc=1.2,s=new Float32Array(301*6),ix=[];cinta.forEach((p,i)=>{const t=camino.getTangentAt(Math.min(i/300,1)),nx=-t.z*anc,nz=t.x*anc;s.set([p.x+nx,.575,p.z+nz,p.x-nx,.575,p.z-nz],i*6);if(i<300)ix.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2)});const cg=new T.BufferGeometry();cg.setAttribute('position',new T.BufferAttribute(s,3));cg.setIndex(ix);cg.computeVertexNormals();const cm=new T.Mesh(cg,mat('#fff0cf',.9,{side:2}));cm.receiveShadow=true;g.add(cm);
 ORDEN.forEach((t,i)=>{const q=sitio(i);pon(casilla(t,1.5,q.a),q.p.x,q.p.z,q.a,1,.55)});
 // plaza
 pon(iglesia(),-8.6,-8.9,.12,1);pon(casa(2.3,3.1,2,{puerta:'#2f7fb8'}),-14.7,-8,.45);pon(casa(2.2,2.2,2,{pared:'#ffd9c2',puerta:'#3f9a5a'}),-16,-3.9,1);pon(casa(2.2,3,2,{pared:'#fff4df',puerta:'#c9486a'}),-2.9,-9.4,-.05);
 // centro
 pon(quiosco(),.2,.5,0,.9);pon(fuente(),-4.6,.3);pon(casa(2,1.9,1.8,{pared:'#ffe2b0',puerta:'#f0476b'}),-7.9,-.2,.35,.86);pon(puesto('#ff8a3c','#7cc653'),4.9,.2,-.35);
 // feria
 pon(noria(),12.2,-9.2,-.12,1.02);pon(tiovivo(),5.6,-9.1);pon(puesto('#f0476b'),8,-1.9,-.1,.9);pon(puesto('#34b3c9','#ff8fa8'),1.5,-8.6,.15);pon(casa(2,2,2,{pared:'#ffd9c2',puerta:'#8b4fd0'}),16.2,-4.6,-.8,.9);
 // huerta
 pon(molino(),-16.6,1,.75,.9);pon(bancal('#5fc057','#f0476b',3.1,2.1),-7.6,4.9,.12);pon(bancal('#8ed16a',null,2.4,2),-3.4,8.9,-.05);pon(bancal('#4fae4a','#ffcf3f',2.6,1.9),-8.6,9.5,.1);
 [[-16,7.2],[-13.6,9.6],[-11.6,9.9],[-5.6,4],[-15.9,-.9]].forEach(([x,z],i)=>pon(naranjo(.95+i%2*.15),x,z,i));pon(valla(5),-6.9,10.3,.05);
 // playa
 pon(faro(),16.2,8.4,0,.95,.1);pon(sombrilla(),7.4,10.3,.2,.9);pon(sombrilla('#34b3c9'),12,9.9,-.2,.9);pon(sombrilla('#ffcf3f'),9.3,3.4,.3,.9);pon(palmera(),16.3,3.9,1.2);pon(palmera(),3.9,11,-.6,.85);pon(palmera(),7.2,2.1,2,.9);pon(barca(),20.5,2.6,.5,1.1,-.85);pon(barca('#f0476b'),8.5,15,-.3,1,-.85);pon(barca('#ff8a3c'),-21.5,-1,1.1,.95,-.85);
 // verdes y faroles
 [[-12,-9.9],[-5.6,-10.9],[-.2,-10.9],[3.1,-11],[15.4,-10],[17,-7.3]].forEach(([x,z],i)=>pon(cipres(2.4+i%3*.5),x,z));
 [[-10.9,-2.6],[-5.3,-3.5],[2.9,-1.8],[2.4,3.8],[-2.5,3.3],[14.8,1.2]].forEach(([x,z])=>pon(farol(),x,z));
 for(let i=0;i<70;i++){const a=rnd()*2*P,r=.86+rnd()*.1,k=Math.floor(rnd()*14),A=isla[k],B=isla[(k+1)%14],t=rnd(),x=(A[0]+(B[0]-A[0])*t)*r,z=(A[1]+(B[1]-A[1])*t)*r;if(z>1&&x>3)continue;pon(G(bola(.16+rnd()*.12,rnd()>.5?'#5fb848':'#6ec653',0,.05,0),rnd()>.5&&bola(.08,['#fffdf4','#ffcf3f','#ff8fa8'][i%3],.1,.2,.08)),x,z)}
 // banderines sobre la plaza
 const V=(x,y,z)=>new T.Vector3(x,y,z),ps=[[-6.6,-2.9],[-5.9,2.7],[5.6,-2],[4.6,3.4]];ps.forEach(([x,z])=>pon(poste(3.5),x,z));
 const c=V(.2,4.1,.5);ps.forEach(([x,z])=>g.add(banderines(V(x,4.1,z),c,11,.55)));
 return g}
export function luces(sc,r=26){sc.add(new T.HemisphereLight('#e8f6ff','#e6b87a',1.5));const s=new T.DirectionalLight('#fff0d2',3);s.position.set(-15,27,25);s.castShadow=true;s.shadow.mapSize.set(4096,4096);Object.assign(s.shadow.camera,{left:-r,right:r,top:r,bottom:-r,near:1,far:90});s.shadow.radius=4;s.shadow.bias=-.0004;s.shadow.normalBias=.03;sc.add(s);const f=new T.DirectionalLight('#bfe4ff',.5);f.position.set(18,14,10);sc.add(f)}
export {T};
