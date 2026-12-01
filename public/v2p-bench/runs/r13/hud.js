import {routes,mapXY,clamp} from './course.js';
export function format(t){const ms=Math.floor(Math.max(0,t)*1000);return String(Math.floor(ms/60000)).padStart(2,'0')+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0')}
export function portrait(c,x,y,h){
 c.save();c.translate(x,y);c.scale(h/48,h/48);
 function oval(x,y,a,b,fill,angle=0){c.beginPath();c.ellipse(x,y,a,b,angle,0,Math.PI*2);c.fillStyle=fill;c.fill()}
 let g=c.createLinearGradient(-17,0,14,0);g.addColorStop(0,'#644572');g.addColorStop(.58,'#ae86b1');g.addColorStop(1,'#c5aac4');
 oval(-1,1,13.1,21,g,-.09);oval(-7,-17,3.5,8,'#775883',-.54);oval(-1,-19,3.3,6.3,'#96709a',-.22);oval(0,-5,6,8.0,'#efe9dc',-.25);oval(9,-6,5.7,7,'#fff8e8',-.27);oval(2.1,-4.8,3.1,4.3,'#352638');oval(11.1,-5.8,2.9,3.8,'#352638');oval(1,-6.8,.95,1.15,'white');oval(10.1,-7.4,.92,1.1,'white');
 c.beginPath();c.moveTo(1,2);c.quadraticCurveTo(8,-1,17,2);c.quadraticCurveTo(14,7,8,10);c.quadraticCurveTo(2,8,1,2);c.fillStyle='#e79b32';c.fill();c.restore();
}
export function createHUD(canvas){
 const c=canvas.getContext('2d');let w,h,scale;
 function resize(){w=innerWidth;h=innerHeight;scale=Math.min(w/1280,h/720);const px=Math.min(devicePixelRatio,2);canvas.width=Math.round(w*px);canvas.height=Math.round(h*px);c.setTransform(px*scale,0,0,px*scale,0,0);w/=scale;h/=scale}
 resize();addEventListener('resize',resize);
 const map=document.createElement('canvas');map.width=560;map.height=490;const m=map.getContext('2d');m.scale(2,2);m.lineJoin=m.lineCap='round';m.strokeStyle='rgba(242,235,226,.66)';m.lineWidth=2.5;
 for(const route of routes){m.beginPath();route.samples.forEach((p,i)=>{const [x,y]=mapXY(p);i?m.lineTo(5+x*267,5+y*231):m.moveTo(5+x*267,5+y*231)});m.stroke()}
 function label(str,x,y,size,color='#fff',align='center',weight='bold',shadow=true){
 c.font=weight+' '+size+'px system-ui,sans-serif';c.textAlign=align;c.textBaseline='middle';if(shadow){c.shadowColor='rgba(0,0,0,.76)';c.shadowBlur=3;c.shadowOffsetY=1.4}c.fillStyle=color;c.fillText(str,x,y);c.shadowBlur=0;c.shadowOffsetY=0;
 }
 function arc(cx,cy,ri,ro,a,b,col){c.fillStyle=col;c.beginPath();c.arc(cx,cy,ro,a,b);c.arc(cx,cy,ri,b,a,true);c.closePath();c.fill()}
 function paint(s){
 c.clearRect(0,0,w,h);const top=w/2;
 const perf=c.createLinearGradient(top-217,0,top+217,0);perf.addColorStop(0,'rgba(99,73,152,.32)');perf.addColorStop(.5,'rgba(99,68,164,.62)');perf.addColorStop(1,'rgba(91,64,165,.39)');c.fillStyle=perf;c.fillRect(top-215,0,430,24);
 label('FPS: '+s.fps+' – '+Math.round(s.tri/1000)+' Tsd. Dreiecke, Ping: 0 ms',top-212,10,14,'#f2edfa','left','400',false);
 const mx=10,my=h-251;c.drawImage(map,mx,my,280,245);
 const [px,py]=mapXY(s);c.fillStyle='#bf3747';c.save();c.translate(mx+5+29/269*267,my+5+205/231*231);c.rotate(-.73);c.fillRect(-2.5,-1.2,5,2.5);c.restore();
 portrait(c,mx+5+px*267,my+5+py*231,18);
 if(s.phase!=='countdown'){
 portrait(c,32,39,43);label(format(s.time),w-12,35,27,'white','right','1000');
 label(s.lap+' / 1',w-49,107,25,'white','right','1000');
 c.save();c.translate(w-33,89);c.fillStyle='black';c.fillRect(0,0,2.7,33);for(let i=0;i<4;i++)for(let j=0;j<3;j++){c.fillStyle=(i+j)%2?'#fff':'#17171a';const dy=Math.sin(i*1.3)*1.8;c.fillRect(2+i*5.5,j*5.2+dy,5.7,5.4)}c.restore();
 c.save();c.translate(w/2,86);c.rotate(clamp(s.arrow,-1.35,1.35));let g=c.createLinearGradient(0,-38,0,29);g.addColorStop(0,'#f73708');g.addColorStop(.48,'#ffad00');g.addColorStop(.86,'#ffed4d');g.addColorStop(1,'#fff7cf');c.beginPath();c.moveTo(0,-38);c.lineTo(48,32);c.lineTo(0,2);c.lineTo(-48,32);c.closePath();c.lineWidth=2.5;c.strokeStyle='#282432';c.stroke();c.fillStyle=g;c.fill();c.restore();
 const gx=w-127,gy=h-104,start=2.21,total=3.66,count=9,active=Math.ceil(clamp(Math.abs(s.speed)/48,0,1)*count);
 for(let i=0;i<count;i++){const a=start+i*total/count,b=a+total/count-.021;const hue=57-i*6.9;arc(gx,gy,53,115,a,b,i<active?'hsl('+hue+' 100% 50%)':'rgba(28,21,24,.38)')}
 for(let i=0;i<6;i++){const a=.04+i*.259;arc(gx+6,gy-1,65,88,a,a+.246,'rgba(23,26,32,.36)')}
 const charge=s.nitro/100; if(charge>0)arc(gx+6,gy-1,65,88,1.59-charge*1.56,1.59,s.boost?'#5ffaff':'#1489cd');
 label(''+s.rank,gx+15,gy-13,49,'white','center','1000');
 }
 if(s.phase==='countdown'||s.phase==='racing'&&s.time<.92){
 label(s.phase==='countdown'?(s.age<1.38?'Auf die Plätze!':'Fertig?'):'Los!',top,h*.400,35,'#ffba20','center','650');
 }
 if(s.phase==='racing'&&s.time<7.6&&s.time>.28){
 c.save();c.globalAlpha=Math.min(1,(s.time-.28)*2.8,(7.6-s.time)*1.7);label('♫',top-101,h-43,56,'#ff950e');label('„Valley“',top+29,h-60,20,'white','center','450');label('von DJ Helium',top+29,h-31,20,'white','center','450');c.restore();
 }
 if(s.message&&s.messageTime>0)label(s.message,top,h*.28,23,'#ffe299','center','700');
 }
 return paint;
}
