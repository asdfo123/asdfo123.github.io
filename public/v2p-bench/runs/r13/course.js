import * as THREE from '../../_shared/three.module.js';

export const clamp = THREE.MathUtils.clamp;
export const lerp = THREE.MathUtils.lerp;
export function smooth(a,b,x){const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
export function rng(seed){return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)}
export function hash(x,z){let a=Math.imul(x,374761393)+Math.imul(z,668265263);a=Math.imul(a^(a>>>13),1274126177);return ((a^(a>>>16))>>>0)/4294967296}
export function noise(x,z){const i=Math.floor(x),j=Math.floor(z),u=smooth(0,1,x-i),v=smooth(0,1,z-j);return lerp(lerp(hash(i,j),hash(i+1,j),u),lerp(hash(i,j+1),hash(i+1,j+1),u),v)}
export const mainNodes=[
 [44,678,12],[55,690,11],[71,702,8],[90,703,5],[101,702,4],[106,697,4],[105,692,4],[98,691,4],[89,691,4.5],[85,687,5],[84,675,6],[87,665,6],[97,660,6],[106,660,7],[116,668,8],[127,668,9],[134,663,9],[143,643,11],[155,626,13],[166,615,15],[167,604,17],[158,587,20],[143,566,22],[137,550,24],[137,533,26],[141,525,27],[146,527,28],[152,541,29],[162,560,30],[173,572,30],[178,570,30],[176,563,30],[168,546,28],[166,535,27],[171,521,25],[179,503,23],[179,490,21],[174,482,20],[165,476,19],[153,474,17],[139,478,15],[121,481,12],[106,488,9],[88,496,7],[73,498,6],[62,498,5],[55,502,4],[55,514,4],[61,533,5],[59,542,5],[52,550,5],[40,553,6],[33,550,6],[27,537,7],[21,535,8],[18,541,8],[19,561,9],[23,574,10],[30,577,11],[44,576,12],[65,567,12],[83,560,13],[96,560,14],[100,567,14],[98,582,13],[94,599,13],[94,610,12],[101,618,11],[99,630,10],[91,637,9],[78,638,9],[52,633,9],[43,635,10],[37,643,11],[34,655,12],[37,666,12]
];
const outer=[[166,615,15],[175,611,15],[195,610,14],[208,607,13],[230,587,12],[254,576,12],[273,555,15],[282,534,18],[282,514,20],[276,505,20],[256,501,20],[231,497,20],[205,478,19],[183,477,19],[165,476,19]];
const brook=[[19,561,9],[20,578,9],[40,588,8],[64,591,7],[69,603,7],[65,615,8],[51,622,8],[28,629,9],[18,636,10],[16,649,11],[21,658,12],[34,655,12]];
const scale=2.12;
const toWorld=([x,z,y])=>new THREE.Vector3((x-148)*scale,y,(z-583)*scale);
function makeRoute(nodes,closed,id){
 const curve=new THREE.CatmullRomCurve3(nodes.map(toWorld),closed,'centripetal');
 curve.arcLengthDivisions=nodes.length*20;
 const length=curve.getLength(), n=Math.ceil(length/1.75), samples=[];
 for(let i=0;i<=n;i++){const p=curve.getPointAt(i/n),dir=curve.getTangentAt(i/n),l=Math.hypot(dir.x,dir.z);
 samples.push({x:p.x,y:p.y,z:p.z,tx:dir.x/l,tz:dir.z/l,dy:dir.y/l,s:i/n*length});}
 return {id,samples,length,n,closed};
}
export const routes=[makeRoute(mainNodes,true,0),makeRoute(outer,false,1),makeRoute(brook,false,2)];
export const main=routes[0];
const cells=new Map(), grid=25, key=(i,j)=>i+','+j;
for(const route of routes)for(let i=0;i<route.n;i++){
 const v=route.samples[i],k=key(Math.floor(v.x/grid),Math.floor(v.z/grid));
 if(!cells.has(k))cells.set(k,[]);cells.get(k).push([route.id,i]);
}
export function at(route,s){
 if(route.closed)s=((s%route.length)+route.length)%route.length;else s=clamp(s,0,route.length-.00001);
 const t=s/route.length*route.n,i=Math.floor(t),a=route.samples[i],b=route.samples[i+1],f=t-i;
 return {x:lerp(a.x,b.x,f),z:lerp(a.z,b.z,f),y:lerp(a.y,b.y,f),tx:lerp(a.tx,b.tx,f),tz:lerp(a.tz,b.tz,f),dy:lerp(a.dy,b.dy,f),s,route:route.id};
}
export function nearest(x,z,filter=-1,reach=2){
 const cx=Math.floor(x/grid),cz=Math.floor(z/grid);let min=Infinity,which=0,idx=0,t=0;
 for(let j=-reach;j<=reach;j++)for(let i=-reach;i<=reach;i++){
 const cell=cells.get(key(cx+i,cz+j));if(!cell)continue;
 for(const [rid,n] of cell){
 if(filter>=0&&filter!==rid)continue;
 const a=routes[rid].samples[n],b=routes[rid].samples[n+1],dx=b.x-a.x,dz=b.z-a.z;
 const f=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz),0,1);
 const d=(a.x+f*dx-x)**2+(a.z+f*dz-z)**2;
 if(d<min){min=d;which=rid;idx=n;t=f}
 }}
 if(min===Infinity)return null;
 const route=routes[which],p=at(route,(idx+t)*route.length/route.n);
 p.d=Math.sqrt(min);p.offset=-(x-p.x)*p.tz+(z-p.z)*p.tx;return p;
}
export function nodeS(n){const p=toWorld(mainNodes[n]);return nearest(p.x,p.z,0).s}
export function place(s,offset=0,route=main){const p=at(route,s);return {...p,x:p.x-p.tz*offset,z:p.z+p.tx*offset}}
export const bridges=[
 {start:nodeS(3)-15,end:nodeS(3)+7,rail:false},
 {start:nodeS(10)-8,end:nodeS(10)+15,rail:false},
 {start:nodeS(39)-8,end:nodeS(42)+8,rail:true}
];
export function bridgeAt(p){return p&&p.route===0?bridges.find(b=>p.s>=b.start&&p.s<=b.end):null}
export const forestEnd=nodeS(17),farmEnd=nodeS(34);
export function forest(p){return p&&(p.route===2||p.route===0&&(p.s<forestEnd||p.s>main.length*.84))}
export function width(p){return p.route===0?(bridgeAt(p)?.rail?8.8:7.3)+.48*Math.cos(p.s*.023)+2.7*(1-smooth(5,29,Math.min(p.s,main.length-p.s))):6.5}
export function baseHeight(x,z){return 2+12*Math.sin(x*.012+z*.003)+8*Math.cos(z*.023)+15*noise(x*.015,z*.015)+4*noise(x*.043+21,z*.045)}
export function ground(x,z,p=nearest(x,z)){
 const raw=baseHeight(x,z);if(!p)return raw;
 const w=width(p), edge=Math.max(0,p.d-w+.15), blend=smooth(2,48,edge);
 let bank=Math.min(edge,20)*((forest(p)&&p.offset<0)?.41:.075)+noise(x*.13,z*.13)*Math.min(1.6,edge*.22);
 let h=lerp(p.y-.4+bank,raw,blend);
 const br=bridgeAt(p);
 if(br){const fall=smooth(br.start-1,br.start+4,p.s)*(1-smooth(br.end-4,br.end+1,p.s));h-=fall*(br.rail?10:4.8)*(1-smooth(w+15,w+40,p.d));}
 return h;
}
export const mainLength=main.length;
export function mapXY(p){return [(p.x/scale+148-15)/269,(p.z/scale+583-473)/231]}
