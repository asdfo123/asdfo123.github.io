import * as T from '../../_shared/three.module.js';
import {rng,lerp} from './course.js';
export function canvasTexture(w,h,paint,repeat=false){
 const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'),w,h);
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;
 if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping;
 return t;
}
export function terrainMaterial(kind){
 const r=rng(({dirt:41,field:22,bark:831,wood:33,stone:64,roof:77})[kind]),size=512;
 const tex=canvasTexture(size,size,(c,w,h)=>{
 const img=c.createImageData(w,h), pix=img.data;
 const grids=[4,8,16,32,64,128,256].map(n=>({n,val:Float32Array.from({length:n*n},r)}));
 function f(g,x,y){const fx=x*g.n/w,fy=y*g.n/h,ix=Math.floor(fx),iy=Math.floor(fy),s=fx-ix,t=fy-iy;
 const a=(iy%g.n)*g.n,b=((iy+1)%g.n)*g.n;
 return lerp(lerp(g.val[a+ix%g.n],g.val[a+(ix+1)%g.n],s),lerp(g.val[b+ix%g.n],g.val[b+(ix+1)%g.n],s),t)-.5;}
 const base={dirt:[151,98,55],field:[182,177,143],bark:[102,87,63],wood:[145,113,75],stone:[179,176,158],roof:[149,75,48]}[kind];
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
 const nx=kind==='bark'?x*3:x,ny=kind==='wood'?y*6:kind==='bark'?y*.5:y;
 let d=f(grids[0],nx,ny)*20+f(grids[1],nx,ny)*17+f(grids[2],nx,ny)*14+f(grids[3],nx,ny)*13+f(grids[4],nx,ny)*13+f(grids[5],nx,ny)*21+f(grids[6],nx,ny)*15+(r()-.5)*18;
 if(kind==='bark')d+=16*Math.sin(x*.24+4*Math.sin(y*.017+x*.1))+11*Math.sin(x*.6+.02*y);
 if(kind==='wood')d+=8*Math.sin(y*.3+2*Math.sin(x*.017+y*.1));
 const i=(y*w+x)*4;pix[i]=base[0]+d;pix[i+1]=base[1]+d*.82;pix[i+2]=base[2]+d*.59;pix[i+3]=255;
 }c.putImageData(img,0,0);
 if(kind==='dirt'||kind==='field'){for(let i=0;i<14500;i++){
 const x=r()*w,y=r()*h,s=(r()**3)*2.8+.35;
 c.fillStyle=r()<.47?'rgba(56,36,17,.28)':'rgba(244,217,162,.34)';
 c.beginPath();c.ellipse(x,y,s*(kind==='field'?2.4:1),s*.49,(r()-.5)*2,0,6.29);c.fill();
 }}
 if(kind==='bark'){for(let i=0;i<1250;i++){const x=r()*w,y=r()*h;c.strokeStyle=r()<.7?'rgba(31,28,23,.34)':'rgba(185,162,119,.45)';c.lineWidth=.6+r()*2;c.beginPath();c.moveTo(x,y);c.lineTo(x+2,y+9*r());c.lineTo(x-2+r()*4,y+15+r()*32);c.stroke()}}
 if(kind==='roof'||kind==='stone'){
 const rows=kind==='roof'?12:kind==='stone'?5:7;
 for(let j=0;j<rows;j++){let y=j*h/rows;c.fillStyle='rgba(34,30,22,.55)';c.fillRect(0,y,w,kind==='wood'?3:2);c.fillStyle='rgba(242,222,179,.37)';c.fillRect(0,y+3,w,1);
 const seg=kind==='roof'?42:kind==='stone'?106:256;for(let x=j%2*seg*.5;x<w;x+=seg){c.fillStyle='rgba(30,23,18,.34)';c.fillRect(x,y,2,h/rows)}
 }}
 },true);
 return new T.MeshStandardMaterial({map:tex,roughness:.95,vertexColors:kind==='field'||kind==='dirt',bumpMap:tex,bumpScale:kind==='bark'?.25:.095});
}
export const mat=(color,roughness=.78,extra={})=>new T.MeshStandardMaterial({color,roughness,...extra});
export const glow=color=>new T.MeshBasicMaterial({color});
export function geometry(pos,idx,uv,colors){
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));if(idx)g.setIndex(idx);
 if(uv)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));if(colors)g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();return g;
}
export const boxGeo=new T.BoxGeometry(1,1,1), cylGeo=new T.CylinderGeometry(1,1,1,12), ballGeo=new T.SphereGeometry(1,20,14);
export function shape(parent,g,m,x=0,y=0,z=0,sx=1,sy=1,sz=1){
 const o=new T.Mesh(g,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=o.receiveShadow=true;parent.add(o);return o;
}
export function block(p,m,x,y,z,a,b,c){return shape(p,boxGeo,m,x,y,z,a,b,c)}
export function oval(p,m,x,y,z,a,b,c){return shape(p,ballGeo,m,x,y,z,a,b,c)}
export function rod(p,m,a,b,r,tip=r){
 const start=new T.Vector3(...a),end=new T.Vector3(...b),delta=end.clone().sub(start);
 const g=new T.CylinderGeometry(tip,r,delta.length(),9);const o=shape(p,g,m);o.position.copy(start).lerp(end,.5);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());return o;
}
