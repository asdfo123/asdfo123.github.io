import * as T from '../../_shared/three.module.js';

export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const mix = (a,b,t) => a+(b-a)*t;
export const TAU = Math.PI * 2;
export function rng(seed) {
  return () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
export const smooth = x => (x=clamp(x,0,1),x*x*(3-2*x));
const outline = [[44,678],[55,689],[70,702],[89,703],[102,702],[106,696],[103,691],[89,691],[84,685],[85,671],[91,663],[105,659],[118,668],[130,666],[141,641],[152,626],[165,612],[165,600],[151,581],[139,562],[136,540],[139,528],[144,525],[148,531],[156,550],[169,570],[176,573],[178,568],[171,552],[166,538],[171,521],[179,503],[178,488],[170,478],[152,474],[122,480],[101,490],[85,497],[68,496],[55,500],[55,512],[61,531],[58,544],[47,553],[36,551],[29,537],[21,534],[18,540],[20,560],[27,577],[41,577],[65,568],[83,561],[96,560],[100,570],[94,600],[94,609],[100,616],[99,629],[90,636],[69,636],[47,633],[39,638],[34,651],[36,664]];
// Two alternative farm and forest roads join the main racing line.
const eastern = [[165,612],[184,610],[202,608],[215,600],[228,588],[250,580],[266,567],[279,547],[283,525],[281,509],[269,503],[243,499],[228,496],[210,480],[200,477],[183,477],[170,478]];
const western = [[20,560],[18,576],[26,582],[48,590],[65,591],[69,601],[68,612],[58,620],[33,627],[20,634],[16,646],[19,657],[34,659]];
export const origin={x:145,z:600}, scale=2.12;
const asVec=([x,z])=>new T.Vector3((x-origin.x)*scale,0,(z-origin.z)*scale);
export const mapPoint=(x,z)=>[x/scale+origin.x,z/scale+origin.z];
function makeRoute(points, closed) {
  const curve=new T.CatmullRomCurve3(points.map(asVec),closed,'centripetal');curve.arcLengthDivisions=5000;curve.updateArcLengths();
  const length=curve.getLength(), n=Math.ceil(length/1.7), samples=[];
  for(let i=0;i<=n;i++) {
    const pt=curve.getPointAt(i/n),tan=curve.getTangentAt(i/n);
    samples.push({x:pt.x,z:pt.z,dx:tan.x,dz:tan.z,d:i/n*length});
  }
  return {curve,length,samples,n,closed};
}
export const main=makeRoute(outline,true), routes=[main,makeRoute(eastern,false),makeRoute(western,false)];
export function at(d,route=main) {
  d=route.closed?(d%route.length+route.length)%route.length:clamp(d,0,route.length-.00001);
  const idx=d/route.length*route.n, i=Math.min(route.n-1,Math.floor(idx)), f=idx-i;
  const a=route.samples[i],b=route.samples[i+1];
  let dx=mix(a.dx,b.dx,f),dz=mix(a.dz,b.dz,f),mag=Math.hypot(dx,dz);dx/=mag;dz/=mag;
  return {x:mix(a.x,b.x,f),z:mix(a.z,b.z,f),dx,dz,rx:-dz,rz:dx,d};
}
export function closest(x,z,all=true) {
  let best=Infinity, answer;
  for(const r of all?routes:[main]) {
    for(let j=0;j<r.samples.length;j+=3) {
      const p=r.samples[j],s=(x-p.x)**2+(z-p.z)**2;
      if(s<best){best=s;answer={r,j};}
    }
  }
  const {r,j}=answer;
  for(let i=Math.max(0,j-3);i<Math.min(r.n,j+4);i++) {
    const a=r.samples[i],b=r.samples[i+1],u=b.x-a.x,v=b.z-a.z;
    const f=clamp(((x-a.x)*u+(z-a.z)*v)/(u*u+v*v),0,1);
    const px=a.x+f*u,pz=a.z+f*v,s=(px-x)**2+(pz-z)**2;
    if(s<=best+1e-7){best=s;answer={r,d:mix(a.d,b.d,f),lat:((x-px)*-v+(z-pz)*u)/Math.hypot(u,v),dist:Math.sqrt(s)};}
  }
  return answer;
}
export function landmark(index) {
  const p=asVec(outline[index]);return closest(p.x,p.z,false).d;
}
export const woodStart=landmark(4)-1, woodEnd=woodStart+22;
export const stoneStart=landmark(34)-8,stoneEnd=landmark(37)+4;
export const farmStart=landmark(17),farmEnd=landmark(32);
export const width=(d,r=main)=>r!==main?5.4:6.8+.65*Math.cos(d*.024)+.4*Math.sin(d*.087)+5.2*Math.exp(-(Math.min(d,main.length-d)**2)/450);
const start=at(0);
function local(x,z){
  const u=x-start.x,v=z-start.z;
  return [u*start.dx+v*start.dz,u*start.rx+v*start.rz];
}
function naturalHeight(x,z) {
  const [f,s]=local(x,z);
  let h=4+9*Math.sin(x*.010+z*.003)+5*Math.sin(z*.021-x*.004)+6*Math.cos(z*.011+x*.014);
  h+=18*Math.exp(-(((x-32)/57)**2+((z+104)/60)**2));
  h+=19*Math.exp(-(((f-26)/105)**2+((s+31)/20)**2));
  h-=8*Math.exp(-(((f-47)/108)**2+((s-34)/23)**2));
  const region=(1-smooth((Math.abs(f-53)-72)/70))*(1-smooth((Math.abs(s)-22)/66));
  const bench=19-0.043*f+1.1*Math.sin(f*.027)+12*smooth((-s-8)/26)-9*smooth((s-9)/27);
  return mix(h,bench,region);
}
// Keep the carriageway level across its width and blend into the hillside at the verge.
const cells=new Map(),cell=24;
for(const route of routes)for(const p of route.samples){
  p.h=naturalHeight(p.x,p.z);
  const a=Math.floor(p.x/cell),b=Math.floor(p.z/cell);
  for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++){const k=(a+u)*10000+b+v;if(!cells.has(k))cells.set(k,[]);cells.get(k).push(p);}
}
export function height(x,z){
  const native=naturalHeight(x,z),near=cells.get(Math.floor(x/cell)*10000+Math.floor(z/cell));if(!near)return native;
  let dist=22*22,anchor=null;
  for(let i=0;i<near.length;i++){let p=near[i],d=(p.x-x)**2+(p.z-z)**2;if(d<dist){dist=d;anchor=p;}}
  if(!anchor)return native;
  const a=anchor,along=(x-a.x)*a.dx+(z-a.z)*a.dz;
  const slope=(naturalHeight(a.x+a.dx,a.z+a.dz)-naturalHeight(a.x-a.dx,a.z-a.dz))*.5;
  return mix(a.h+along*slope,native,smooth((Math.sqrt(dist)-7.8)/13.8));
}
export function place(d,lat=0,r=main){
  const p=at(d,r);p.x+=p.rx*lat;p.z+=p.rz*lat;p.y=height(p.x,p.z);return p;
}
