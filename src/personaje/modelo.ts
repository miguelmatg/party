/* El muñeco en 3D y el estudio que lo pinta. Pesa (lleva three): solo se carga con import() al personalizar.
   Es el mismo dibujo que arte/pers.js, con tipos: si se cambia uno, se cambia el otro. */
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Rasgos } from './tipos.ts';

/* Sin los tipos de three, sus objetos van como any. */
type Obj = any;
type Op = { r?: number; rx?: number; ry?: number; rz?: number; s?: number[]; arc?: number };
export interface Pose { arriba?: number; paso?: number }
const P=Math.PI,mats:Record<string,Obj>={},mat=(c:string,r=.7,o:object={}):Obj=>mats[c+r+JSON.stringify(o)]??=new T.MeshStandardMaterial({color:c,roughness:r,...o});
const M=(g:Obj,c:Obj,x=0,y=0,z=0,o:Op={}):Obj=>{const m=new T.Mesh(g,c.isMaterial?c:mat(c));m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;m.rotation.set(o.rx||0,o.ry||0,o.rz||0);if(o.s)m.scale.set(...o.s);return m};
const caja=(w:number,h:number,d:number,c:Obj,x:number,y:number,z:number,o:Op={})=>M(new RoundedBoxGeometry(w,h,d,3,Math.min(o.r??.08,w/2.1,h/2.1,d/2.1)),c,x,y,z,o),cil=(a:number,b:number,h:number,c:Obj,x:number,y:number,z:number,o:Op={})=>M(new T.CylinderGeometry(a,b,h,28),c,x,y,z,o),bola=(r:number,c:Obj,x:number,y:number,z:number,o:Op={})=>M(new T.SphereGeometry(r,24,18),c,x,y,z,o),cono=(r:number,h:number,c:Obj,x:number,y:number,z:number,o:Op={})=>M(new T.ConeGeometry(r,h,28),c,x,y,z,o),toro=(R:number,r:number,c:Obj,x:number,y:number,z:number,o:Op={})=>M(new T.TorusGeometry(R,r,10,32,o.arc??2*P),c,x,y,z,o);
const medio=(r:number,g:number,c:Obj,x:number,y:number,z:number)=>{const s=new T.Shape();s.moveTo(-r,0);s.lineTo(r,0);s.absarc(0,0,r,0,-P,true);return M(new T.ExtrudeGeometry(s,{depth:g,bevelEnabled:true,bevelSize:.02,bevelThickness:.02,bevelSegments:2}),c,x,y,z)};
const torno=(p:number[][],c:Obj,y:number)=>M(new T.LatheGeometry(p.map(q=>new T.Vector2(q[0],q[1])),28),c,0,y,0);
export const PIEL=['#fbd9bd','#f7c9a4','#e6ad7c','#c98658','#a9683f','#74452c','#a9d67c','#ef5a4a'],PELO=['#2b1a16','#5a3322','#8a4a2c','#c9772f','#f0c04e','#f2f2ee','#f0476b','#34b3c9'],ROPA=['#f0476b','#ff8a3c','#ffcf3f','#55b04e','#34b3c9','#2f7fb8','#8b4fd0','#fffdf4','#2f3550'];
export const OP:Record<'ojos'|'nariz'|'boca'|'pelo'|'barba'|'gorro'|'extra'|'ropa',string[]>={ojos:['redondos','pestañas','dormidos','contentos','enfadados'],nariz:['redonda','pequeña','ancha','larga','respingona','puntiaguda'],boca:['sonrisa','abierta','pícara','diente'],pelo:['corto','flequillo','melena','moños','trenzas','rizado','coleta','cresta','calvo'],barba:['sin barba','bigote','barba','perilla','barba larga'],gorro:['nada','corona','pañuelo','cocina','bruja','marinero','paja','cuernos','mago','gorra'],extra:['nada','gafas','gafas de sol','parche','pecas','pendientes'],ropa:['camiseta','rayas','vestido','delantal','peto','capa']};
type Hecho=[string,number,number,number,string,string,string,string,string,string,string];
const NARIZ:Record<string,string>={Bruja:'puntiaguda',Mago:'ancha',Cocinera:'pequeña',Pirata:'larga'};
export const PRE:{n:string;a:Rasgos}[]=([['Reina',1,2,0,'pestañas','sonrisa','moños','sin barba','corona','nada','vestido'],['Pirata',2,0,5,'enfadados','pícara','corto','barba','pañuelo','parche','rayas'],['Cocinera',3,0,7,'redondos','abierta','moños','sin barba','cocina','nada','delantal'],['Bruja',6,3,6,'pestañas','diente','melena','sin barba','bruja','nada','vestido'],['Marinero',1,5,4,'redondos','sonrisa','corto','barba','marinero','nada','rayas'],['Hortelana',4,0,3,'redondos','sonrisa','trenzas','sin barba','paja','nada','peto'],['Diablo',7,0,0,'enfadados','pícara','corto','perilla','cuernos','nada','capa'],['Mago',2,5,5,'dormidos','sonrisa','corto','barba larga','mago','nada','capa']] as Hecho[]).map(([n,piel,colorPelo,colorRopa,ojos,boca,pelo,barba,gorro,extra,ropa])=>({n,a:{piel,colorPelo,colorRopa,ojos,boca,pelo,barba,gorro,extra,ropa,nariz:NARIZ[n]||'redonda'}}));
export const BASE:Rasgos={piel:1,colorPelo:2,colorRopa:7,ojos:'redondos',nariz:'redonda',boca:'sonrisa',pelo:'calvo',barba:'sin barba',gorro:'nada',extra:'nada',ropa:'camiseta'};
export const azar=():Rasgos=>{const a={} as Record<keyof typeof OP,string>,z=(n:number)=>Math.floor(Math.random()*n);for(const k of Object.keys(OP) as (keyof typeof OP)[])a[k]=OP[k][z(OP[k].length)];if(Math.random()<.5)a.barba='sin barba';if(Math.random()<.4)a.extra='nada';return{...a,piel:z(6),colorPelo:z(8),colorRopa:z(9)}};
export function persona(a:Rasgos,pose:Pose={}):Obj{const pi=mat(PIEL[a.piel],.5),pe=mat(PELO[a.colorPelo]),rc=ROPA[a.colorRopa],claro=a.colorRopa==7,otro=claro?'#f0476b':'#fffdf4',g=new T.Group(),h=new T.Group(),ad=(...x:Obj[])=>g.add(...x),hd=(...x:Obj[])=>h.add(...x);
 const falda=a.ropa=='vestido'||a.ropa=='delantal';
 ad(falda?torno([[0,0],[.5,0],[.52,.06],[.3,.62],[.24,.85],[0,.9]],rc,.14):caja(.56,.55,.4,rc,0,.66,0,{r:.17}));
 const pa=pose.paso?.35:0;for(const s of[1,-1]){if(!falda)ad(cil(.11,.12,.42,a.ropa=='peto'?'#3b6ea5':'#3a3f5c',s*.15,.28,s*pa*.35,{rx:-s*pa}));ad(bola(.15,'#4a2f28',s*.16,.1,.06+s*pa*.55,{s:[.9,.65,1.35]}));const b=new T.Group();b.add(M(new T.CapsuleGeometry(.095,.3,5,12),rc,0,-.2,0),bola(.115,pi,0,-.44,0));b.position.set(s*.27,.9,0);b.rotation.z=s*(pose.arriba?1.85:.45);ad(b)}
 if(a.ropa=='rayas')for(let i=0;i<2;i++)ad(caja(.575,.075,.415,otro,0,.58+i*.17,0,{r:.03}));
 if(a.ropa=='vestido')ad(toro(.25,.07,otro,0,.97,0,{rx:P/2}),torno([[.505,0],[.53,.04],[.5,.1]],otro,.15));
 if(a.ropa=='delantal'){ad(caja(.44,.46,.05,otro,0,.47,.4,{rx:-.37,r:.02}),caja(.3,.24,.05,otro,0,.8,.265,{rx:-.2,r:.02}),caja(.2,.12,.05,rc,0,.44,.44,{rx:-.37,r:.02}))}
 if(a.ropa=='peto'){ad(caja(.585,.26,.425,'#3b6ea5',0,.5,0,{r:.1}),caja(.36,.28,.06,'#3b6ea5',0,.72,.19,{r:.03}));for(const s of[1,-1])ad(bola(.035,'#ffcf3f',s*.13,.82,.225))}
 if(a.ropa=='capa'){ad(torno([[.3,.95],[.5,.1]],mat(rc,.7,{side:2}),.05));const c=g.children[g.children.length-1];c.geometry.dispose();c.geometry=new T.CylinderGeometry(.27,.56,.86,24,1,true,P*.38,P*1.24);c.position.set(0,.56,-.03);c.material=mat(a.colorRopa==0||a.colorRopa==8?'#2f3550':'#283a7a',.7,{side:2});ad(toro(.25,.06,'#ffcf3f',0,.97,0,{rx:P/2}))}
 h.position.y=1.68;hd(bola(.78,pi,0,0,0,{s:[1,1.02,.94]}));{const n=a.nariz;if(n=='redonda')hd(bola(.14,pi,0,-.05,.77,{s:[1,.9,.9]}));if(n=='pequeña')hd(bola(.08,pi,0,-.04,.76));if(n=='ancha')hd(bola(.15,pi,0,-.06,.76,{s:[1.45,.85,.85]}));if(n=='larga')hd(bola(.13,pi,0,-.06,.86,{s:[.85,.85,1.75]}));if(n=='respingona')hd(bola(.12,pi,0,-.01,.83,{s:[.95,.9,1.2],rx:-.6}),bola(.07,pi,0,.05,.78));if(n=='puntiaguda')hd(cono(.13,.46,pi,0,-.07,.93,{rx:P/2+.2}))}
 for(const s of[1,-1]){hd(bola(.16,pi,s*.77,-.02,0,{s:[.55,1,.8]}),bola(.14,mat(a.piel==6?'#7fb552':a.piel==7?'#d23b30':a.piel>4?'#a8503c':'#f58f80',.6),s*.47,-.17,.53,{s:[1,.75,.4]}));
  if(a.ojos=='contentos')hd(toro(.13,.035,'#2b1f2a',s*.28,.04,.7,{arc:P,ry:s*.35}));else{hd(bola(.17,'#ffffff',s*.28,.1,.63,{s:[.85,1.15,.5]}),bola(.1,'#2b1f2a',s*.265,.08,.71,{s:[.85,1.15,.5]}),bola(.035,'#ffffff',s*.235,.14,.765));if(a.ojos=='dormidos')hd(M(new T.SphereGeometry(.185,24,12,0,2*P,0,P*.5),pi,s*.28,.1,.635,{s:[.88,1.15,.62],rx:.25}));if(a.ojos=='pestañas')for(let i=0;i<3;i++)hd(caja(.03,.13,.03,'#2b1f2a',s*(.35+i*.045),.285-i*.045,.645-i*.02,{rz:-s*(.35+i*.35),r:.01}))}
  hd(caja(.27,.07,.08,pe,s*.29,.36,.665,{r:.03,rz:s*(a.ojos=='enfadados'?.38:-.12)}))}
 const mz=a.barba=='barba'||a.barba=='barba larga'?.05:0,bo='#7a2230';
 if(a.boca=='sonrisa')hd(toro(.21,.038,bo,0,-.25,.67+mz,{arc:P,rz:P}));if(a.boca=='pícara')hd(toro(.24,.038,bo,.03,-.16,.68+mz,{arc:P*.5,rz:P*1.35}));
 if(a.boca=='abierta')hd(medio(.19,.05,bo,0,-.26,.66+mz),bola(.1,'#f0667a',0,-.39,.69+mz,{s:[1,.5,.5]}));if(a.boca=='diente')hd(toro(.21,.038,bo,0,-.25,.67+mz,{arc:P,rz:P}),caja(.085,.1,.05,'#ffffff',.06,-.49,.66+mz,{r:.02}));
 const c=a.gorro,tapa=c!='nada'&&c!='cuernos'&&c!='corona',casq=(s:number,th:number,rx:number,co:Obj=pe)=>M(new T.SphereGeometry(.78*s,28,16,0,2*P,0,th),co,0,0,0,{rx});
 if(a.pelo!='calvo'&&!(a.pelo=='cresta'&&!tapa)){hd(casq(1.06,P*.5,-.45));if(a.pelo=='flequillo')for(let i=0;i<5;i++)hd(bola(.19,pe,-.42+i*.21,.43-Math.abs(i-2)*.02,.56-Math.abs(i-2)*.07,{s:[1,.9,.7]}));
  if(a.pelo=='melena'){hd(bola(.72,pe,0,-.28,-.3,{s:[1.12,1.15,.7]}));for(const s of[1,-1])hd(bola(.27,pe,s*.71,-.35,.05,{s:[.7,1.7,.9]}))}
  if(a.pelo=='moños')for(const s of[1,-1])hd(bola(.34,pe,s*.7,tapa||c=='corona'?-.2:.42,-.15));
  if(a.pelo=='trenzas')for(const s of[1,-1]){for(let i=0;i<3;i++)hd(bola(.17-i*.02,pe,s*.76,-.3-i*.24,.12));hd(bola(.07,rc,s*.76,-.93,.12))}
  if(a.pelo=='coleta')hd(...(tapa?[bola(.2,pe,.5,-.05,-.75),bola(.3,pe,.85,-.35,-.6,{s:[.8,1.5,.8]})]:[toro(.13,.06,rc,.34,.78,-.3,{rx:P/2-.4}),bola(.3,pe,.55,.95,-.4,{s:[1.1,.85,.8]}),bola(.27,pe,.88,.62,-.45,{s:[.75,1.4,.8],rz:.25})]));
  if(a.pelo=='rizado')for(let i=0;i<22;i++){const y=1-i/21*1.25,r=Math.sqrt(Math.max(0,1-y*y)),t=i*2.4,x=Math.cos(t)*r,z=Math.sin(t)*r;if(z>.35&&y<.55)continue;if(tapa&&y>.3)continue;hd(bola(.27,pe,x*.74,y*.72+.06,z*.7-.06))}}
 if(a.pelo=='cresta'&&!tapa)for(let i=0;i<6;i++){const t=-.25+i*.42;hd(bola(.2,pe,0,Math.cos(t)*.86,-Math.sin(t)*.82+.02,{s:[.6,1.25,1.1],rx:-t}))}
 if(a.barba=='barba'||a.barba=='barba larga')hd(bola(.52,pe,0,-.53,.25,{s:[1.1,.66,.86]}));if(a.barba=='barba larga')hd(cono(.44,.95,pe,0,-.95,.42,{rx:P-.15}));
 if(a.barba=='bigote'||a.barba=='barba larga')for(const s of[1,-1])hd(bola(.19,pe,s*.18,-.2,.74,{s:[1.3,.5,.55],rz:-s*.2}));if(a.barba=='perilla')hd(cono(.14,.36,pe,0,-.82,.45,{rx:P-.25}));
 const o=mat('#ffc21a',.3,{metalness:.3}),hb=rc;
 if(c=='corona'){hd(cil(.48,.42,.26,o,0,.84,0));for(let i=0;i<7;i++){const t=i*2*P/7+P/2,x=Math.cos(t)*.42,z=Math.sin(t)*.42;hd(cono(.13,.3,o,x,1.08,z),bola(.06,'#34b3c9',x,1.25,z))}}
 if(c=='pañuelo'){hd(casq(1.1,P*.44,-.25,mat('#d9302f')),bola(.13,'#d9302f',.76,.22,-.3),cono(.13,.35,'#d9302f',.86,.05,-.36,{rz:.4}));for(let i=0;i<6;i++)hd(bola(.055,'#fffdf4',-.45+i*.18,.55+Math.sin(i*1.3)*.08,.6-Math.abs(i-2.5)*.03))}
 if(c=='cocina'){hd(cil(.52,.49,.34,'#fffdf4',0,.78,-.05));for(let i=0;i<6;i++)hd(bola(.32,'#fffdf4',Math.cos(i*P/3)*.33,1.12,Math.sin(i*P/3)*.33-.05));hd(bola(.36,'#fffdf4',0,1.25,-.05))}
 if(c=='bruja')hd(cil(1.02,1.05,.08,'#3a2352',0,.56,-.05,{rx:-.12}),cono(.58,1.25,'#3a2352',0,1.15,-.12,{rx:-.15}),cil(.57,.6,.16,'#ffcf3f',0,.68,-.06,{rx:-.12}));
 if(c=='marinero')hd(cil(.64,.57,.28,'#fffdf4',0,.74,-.05),cil(.55,.6,.12,'#2f7fb8',0,.57,-.04),caja(.6,.07,.34,'#2b2f45',0,.56,.58,{r:.03,rx:.2}),bola(.09,'#ffcf3f',0,.72,.57));
 if(c=='paja')hd(cil(1.08,1.12,.08,'#f2c766',0,.55,0,{rx:-.1}),cil(.5,.62,.42,'#f2c766',0,.76,-.03,{rx:-.1}),cil(.63,.64,.13,'#f0476b',0,.63,-.02,{rx:-.1}));
 if(c=='cuernos')for(const s of[1,-1])hd(cono(.17,.55,'#fff0c9',s*.42,.88,.1,{rz:-s*.35}));
 if(c=='mago'){hd(cono(.72,1.4,'#283a7a',0,1.12,-.1,{rx:-.14}),cil(.72,.76,.14,'#ffcf3f',0,.48,0,{rx:-.1}));for(const[x,y]of[[-.28,.75],[.2,.85],[-.05,1.05],[.33,.66],[.04,.68]]){const r=.72*(1-(y-.42)/1.4);hd(bola(.065,'#ffcf3f',x,y,Math.sqrt(Math.max(0,r*r-x*x))-.03))}}
 if(c=='gorra')hd(casq(1.1,P*.42,-.28,mat(hb)),cil(.48,.48,.07,hb,0,.5,.62,{rx:.05,s:[1.1,1,.95]}),bola(.07,otro,0,.85,-.14));
 const e=a.extra;if(e=='gafas'||e=='gafas de sol'){for(const s of[1,-1]){hd(toro(.23,.035,'#2b2f45',s*.29,.1,.76));if(e!='gafas')hd(cil(.22,.22,.04,mat('#1b2230',.2),s*.29,.1,.765,{rx:P/2}));hd(caja(.04,.04,.75,'#2b2f45',s*.64,.13,.4,{ry:-s*.3,r:.01}))}hd(caja(.14,.04,.04,'#2b2f45',0,.13,.78,{r:.01}))}
 if(e=='parche')hd(caja(.38,.32,.06,'#2b2024',.28,.1,.755,{r:.05,ry:.3}),caja(1.1,.06,.05,'#2b2024',-.02,.33,.715,{rz:-.22,r:.02}));
 if(e=='pecas')for(const s of[1,-1])for(const[x,y]of[[.36,-.13],[.46,-.08],[.44,-.2]])hd(bola(.025,'#a5562f',s*x,y,.63-x*.12+.02));
 if(e=='pendientes')for(const s of[1,-1])hd(toro(.09,.028,o,s*.84,-.24,.03,{ry:.5}));
 g.add(h);return g}
export interface Estudio {
  /** Pinta un muñeco y devuelve el lienzo de WebGL, que vale hasta el siguiente pintado. */
  pinta(a: Rasgos, o?: { ry?: number; pose?: Pose }): HTMLCanvasElement;
  cierra(): void;
}
export function estudio(w=380,hh=460):Estudio{const r=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});r.setSize(w,hh,false);r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;r.toneMapping=T.NoToneMapping;const sc=new T.Scene();sc.add(new T.HemisphereLight('#e8f6ff','#e6b87a',1.5));const s=new T.DirectionalLight('#fff0d2',3);s.position.set(-6,11,10);s.castShadow=true;s.shadow.mapSize.set(1024,1024);Object.assign(s.shadow.camera,{left:-2.5,right:2.5,top:3.5,bottom:-2.5,near:1,far:30});s.shadow.normalBias=.03;s.shadow.bias=-.0004;sc.add(s);const f=new T.DirectionalLight('#bfe4ff',.5);f.position.set(7,6,4);sc.add(f);const E=.34,cam=new T.PerspectiveCamera(7.6,w/hh,5,60);cam.position.set(1.5,Math.sin(E)*30+1.45,Math.cos(E)*30);cam.lookAt(0,1.45,0);
 return{cierra(){r.dispose();r.forceContextLoss()},pinta(a,{ry=.2,pose}={}){const p=persona(a,pose);p.rotation.y=ry;sc.add(p);r.render(sc,cam);sc.remove(p);p.traverse((x:Obj)=>x.geometry?.dispose());return r.domElement}}}
