// Arus Langit — Strait Courier. Original offline flight game.
// Fly the dawn mail route over a strait of islands: thread the glowing
// rings, drop parcels on the marked jetties, then land on the home strip
// before the fuel runs dry. Canvas + WebAudio, no assets, no network.
'use strict';
const cv=document.getElementById('c'),ctx=cv.getContext('2d');
const W=1280,H=720,HOR=330;
const shot=new URLSearchParams(location.search).get('shot');
let mode=(!shot||shot==='1')?'title':'play'; // title | play | win | lose | pause
let t=0,keys={},mouse={x:640,y:360,down:false},muted=false;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,f)=>a+(b-a)*f;
const rnd=(s)=>{let x=Math.sin(s*127.1+311.7)*43758.5453;return x-Math.floor(x);};

// ---- world: a route of islands down the strait (z = distance ahead) ----
const ISLANDS=[];for(let i=0;i<26;i++){ISLANDS.push({z:600+i*900+rnd(i)*500,x:(rnd(i+40)>.5?1:-1)*(750+rnd(i+40)*1250),r:260+rnd(i+80)*420,h:60+rnd(i+120)*150,palm:3+(rnd(i+7)*6|0),hue:rnd(i+3)});}
const RINGS=[];for(let i=0;i<8;i++){RINGS.push({z:1400+i*2100,x:Math.sin(i*1.7)*420,alt:260+((i*137)%320),r:95,hit:false});}
const DROPS=[{z:5200,x:-520,hit:false,name:'Jetty Kala'},{z:9800,x:560,hit:false,name:'Jetty Rumi'},{z:14500,x:-380,hit:false,name:'Jetty Sora'}];
const STRIP_Z=17800;
let P;
function reset(){
  P={x:0,z:0,alt:340,speed:118,heading:18,roll:0,pitch:0,fuel:100,score:0,rings:0,parcels:3,dropped:[],msg:'Thread the golden rings over the strait!',msgT:5,shake:0,landed:false};
  RINGS.forEach(r=>r.hit=false);DROPS.forEach(d=>d.hit=false);
}
reset();
if(shot==='2'){P.z=620;P.alt=310;P.score=450;P.rings=2;P.fuel=84;P.msg='Golden ring ahead — line up the nose!';RINGS.forEach((r,i)=>r.hit=i<2);}
if(shot==='3'){P.z=16750;P.alt=125;P.fuel=31;P.speed=92;P.rings=7;P.score=2650;P.parcels=0;P.msg='Home strip ahead — descend gently, flare, land.';DROPS.forEach(d=>d.hit=true);RINGS.forEach((r,i)=>r.hit=i<7);}
if(shot==='4'){mode='win';P.rings=8;P.score=3900;P.parcels=0;DROPS.forEach(d=>d.hit=true);RINGS.forEach(r=>r.hit=true);}

// ---- sound: tiny synth ----
let AC=null;
function beep(f,d=.12,type='sine',g=.05,slide=0){if(muted)return;try{AC=AC||new(window.AudioContext||window.webkitAudioContext)();const o=AC.createOscillator(),gn=AC.createGain();o.type=type;o.frequency.value=f;if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(40,f+slide),AC.currentTime+d);gn.gain.setValueAtTime(g,AC.currentTime);gn.gain.exponentialRampToValueAtTime(.0001,AC.currentTime+d);o.connect(gn).connect(AC.destination);o.start();o.stop(AC.currentTime+d);}catch(e){}}

// ---- projection: world (x lateral, z ahead, alt) -> screen ----
function proj(x,z,alt){
  const dz=z-P.z;if(dz<8)return null;
  const s=620/dz;
  return{x:W/2+(x-P.x)*s-P.roll*dz*.06,y:HOR+(P.alt-alt)*s*.62+P.pitch*120,s,dz};
}
function poly(pts,fill){ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.fillStyle=fill;ctx.fill();}

function drawSky(storm){
  const g=ctx.createLinearGradient(0,0,0,HOR+80);
  if(storm){g.addColorStop(0,'#2c3e57');g.addColorStop(.7,'#5b7186');g.addColorStop(1,'#93a5ad');}
  else{g.addColorStop(0,'#1d4e79');g.addColorStop(.45,'#4a90b8');g.addColorStop(.8,'#f2b879');g.addColorStop(1,'#ffd9a0');}
  ctx.fillStyle=g;ctx.fillRect(0,0,W,HOR+90);
  // sun + glow
  const sx=880-P.roll*160,sy=HOR-118+P.pitch*90;
  const sg=ctx.createRadialGradient(sx,sy,8,sx,sy,190);
  sg.addColorStop(0,'rgba(255,244,200,.95)');sg.addColorStop(.18,'rgba(255,205,120,.75)');sg.addColorStop(1,'rgba(255,180,90,0)');
  ctx.fillStyle=sg;ctx.fillRect(sx-200,sy-200,400,400);
  ctx.fillStyle='#fff3cf';ctx.beginPath();ctx.arc(sx,sy,34,0,7);ctx.fill();
  // clouds (parallax bands)
  ctx.fillStyle=storm?'rgba(40,52,68,.75)':'rgba(255,240,225,.82)';
  for(let i=0;i<14;i++){
    const cz=((i*1730-(P.z*.55))%9000+9000)%9000+300,s=620/cz;
    const cx=W/2+((rnd(i+9)-.5)*5200-P.x*.4)*s,cy=HOR-70-(rnd(i+21)*190)*Math.min(1,s*2.2)-P.pitch*60;
    const r=clamp(150*s,10,120);
    for(let k=0;k<4;k++){ctx.beginPath();ctx.ellipse(cx+(k-1.5)*r*.75,cy+((k%2)*r*.22),r*(1.05-k*.13),r*.34,0,0,7);ctx.fill();}
  }
  // far mountain silhouettes
  for(const[base,amp,col,par]of[[HOR-6,86,'rgba(46,84,110,.55)',.06],[HOR+4,52,'rgba(33,70,92,.75)',.12]]){
    ctx.beginPath();ctx.moveTo(0,base);
    for(let x=0;x<=W;x+=32){const n=rnd(((x/32)|0)+par*997+((P.z*par/260)|0));ctx.lineTo(x,base-n*amp-Math.sin(x*.008+P.z*par*.01)*14);}
    ctx.lineTo(W,base);ctx.closePath();ctx.fillStyle=col;ctx.fill();
  }
}
function drawSea(storm){
  const g=ctx.createLinearGradient(0,HOR,0,H);
  if(storm){g.addColorStop(0,'#33566b');g.addColorStop(1,'#122b3d');}
  else{g.addColorStop(0,'#e8a96b');g.addColorStop(.14,'#3d84a8');g.addColorStop(1,'#0d3d5c');}
  ctx.fillStyle=g;ctx.fillRect(0,HOR,W,H-HOR);
  // sun glitter path
  ctx.fillStyle='rgba(255,214,140,.35)';
  for(let i=0;i<46;i++){const y=HOR+8+i*i*.19;if(y>H)break;const w=26+i*4.6*(0.6+rnd(i+((t*2)|0))*.7);ctx.fillRect(880-P.roll*160-w/2+(rnd(i*3+((t*3)|0))-.5)*30,y,w,2.4);}
  // moving wave streaks
  ctx.strokeStyle='rgba(210,240,255,.30)';ctx.lineWidth=2;
  for(let i=0;i<38;i++){
    const dz=((i*613-(P.z%6130)+6130)%6130)+120,s=620/dz;
    const x=W/2+((rnd(i+55)-.5)*4200-P.x)*s,y=HOR+P.alt*s*.62;
    if(y>H||y<HOR)continue;const w=clamp(160*s,8,190);
    ctx.beginPath();ctx.moveTo(x-w/2,y);ctx.lineTo(x+w/2,y);ctx.stroke();
  }
}
function drawIsland(isl){
  const c=proj(isl.x,isl.z,0);if(!c)return;
  const rw=isl.r*c.s,rh=isl.h*c.s*.62;if(rw<4)return;
  // sand rim + green dome
  ctx.fillStyle='#e7cf9a';ctx.beginPath();ctx.ellipse(c.x,c.y,rw,rw*.20,0,0,7);ctx.fill();
  const g=ctx.createLinearGradient(c.x,c.y-rh,c.x,c.y);
  g.addColorStop(0,isl.hue>.5?'#5da85e':'#4c9a68');g.addColorStop(1,'#256b4a');
  ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(c.x,c.y-rh*.28,rw*.84,rh,0,Math.PI,0);ctx.closePath();ctx.fill();
  // ridge shading
  ctx.fillStyle='rgba(20,70,45,.35)';ctx.beginPath();ctx.ellipse(c.x+rw*.3,c.y-rh*.24,rw*.5,rh*.78,0,Math.PI,0);ctx.closePath();ctx.fill();
  // palms + huts when near
  if(rw>46){
    ctx.strokeStyle='#1d5c38';ctx.lineWidth=Math.max(1.4,rw*.012);
    for(let i=0;i<isl.palm;i++){
      const px=c.x+(rnd(isl.z+i)-.5)*rw*1.25,py=c.y-rh*(.35+rnd(isl.z+i+9)*.5),ph=rw*.20;
      ctx.beginPath();ctx.moveTo(px,py);ctx.quadraticCurveTo(px+ph*.2,py-ph*.7,px+ph*.34,py-ph);ctx.stroke();
      for(let f=0;f<5;f++){const a=-2.6+f*.62;ctx.beginPath();ctx.moveTo(px+ph*.34,py-ph);ctx.quadraticCurveTo(px+ph*.34+Math.cos(a)*ph*.5,py-ph+Math.sin(a)*ph*.34,px+ph*.34+Math.cos(a)*ph*.78,py-ph+ph*.3);ctx.stroke();}
    }
    for(let i=0;i<3;i++){const hx=c.x+(rnd(isl.z+i+31)-.5)*rw,hy=c.y-rh*.12,hw=rw*.11;
      ctx.fillStyle='#f3e2c2';ctx.fillRect(hx-hw/2,hy-hw*.55,hw,hw*.55);
      ctx.fillStyle='#a5522f';poly([{x:hx-hw*.68,y:hy-hw*.55},{x:hx,y:hy-hw*1.05},{x:hx+hw*.68,y:hy-hw*.55}],'#a5522f');}
  }
}
function drawRing(r){
  const c=proj(r.x,r.z,r.alt);if(!c)return;
  const rad=r.r*c.s;if(rad<3)return;
  const pulse=1+Math.sin(t*4)*.035;
  ctx.save();ctx.translate(c.x,c.y);ctx.scale(pulse,pulse);
  ctx.lineWidth=clamp(rad*.13,2,16);
  ctx.strokeStyle=r.hit?'rgba(120,230,160,.55)':'#ffd34d';
  ctx.shadowColor=r.hit?'#7ee2a0':'#ffb52e';ctx.shadowBlur=clamp(rad*.35,4,42);
  ctx.beginPath();ctx.arc(0,0,rad,0,7);ctx.stroke();
  ctx.shadowBlur=0;ctx.lineWidth=clamp(rad*.045,1,6);ctx.strokeStyle='rgba(255,255,255,.9)';
  ctx.beginPath();ctx.arc(0,0,rad*.86,0,7);ctx.stroke();
  // corner lights
  ctx.fillStyle='#fff2c4';
  for(let i=0;i<8;i++){const a=i*Math.PI/4+t*.8;ctx.beginPath();ctx.arc(Math.cos(a)*rad,Math.sin(a)*rad,clamp(rad*.055,1.5,7),0,7);ctx.fill();}
  ctx.restore();
  if(!r.hit&&c.dz<2600){ctx.fillStyle='#fff7dd';ctx.font=`700 ${clamp(rad*.3,11,26)}px system-ui`;ctx.textAlign='center';ctx.fillText('RING '+(RINGS.indexOf(r)+1),c.x,c.y-rad-14);}
}
function drawDrop(d){
  const c=proj(d.x,d.z,0);if(!c)return;const s=c.s;
  // jetty + marker buoy + beacon column
  ctx.fillStyle='#8a6238';ctx.fillRect(c.x-90*s,c.y-6*s,180*s,10*s);
  for(let i=-3;i<=3;i++)ctx.fillRect(c.x+i*26*s-3*s,c.y,6*s,26*s);
  ctx.fillStyle='#e2483d';ctx.beginPath();ctx.arc(c.x,c.y-16*s,clamp(15*s,2,20),0,7);ctx.fill();
  ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(c.x,c.y-16*s,clamp(6*s,1,8),0,7);ctx.fill();
  if(!d.hit){
    const g=ctx.createLinearGradient(0,c.y-560*s,0,c.y);
    g.addColorStop(0,'rgba(255,211,77,0)');g.addColorStop(1,'rgba(255,211,77,.5)');
    ctx.fillStyle=g;ctx.fillRect(c.x-34*s,c.y-560*s,68*s,560*s);
    ctx.strokeStyle='#ffd34d';ctx.lineWidth=clamp(4*s,1,5);
    ctx.beginPath();ctx.ellipse(c.x,c.y,105*s,22*s,0,0,7);ctx.stroke();
    if(c.dz<3200){ctx.fillStyle='#fff7dd';ctx.font=`700 ${clamp(24*s,11,24)}px system-ui`;ctx.textAlign='center';ctx.fillText('▼ DROP — '+d.name,c.x,c.y-120*s-16);}
  }
}
function drawStrip(){
  const near=proj(0,STRIP_Z,0),far=proj(0,STRIP_Z+1500,0);if(!near||!far)return;
  const nw=300*near.s,fw=300*far.s;
  // island base
  ctx.fillStyle='#e7cf9a';ctx.beginPath();ctx.ellipse(near.x,(near.y+far.y)/2,nw*2.1,Math.max(14,(near.y-far.y)*.75),0,0,7);ctx.fill();
  ctx.fillStyle='#3f8f57';ctx.beginPath();ctx.ellipse(near.x,(near.y+far.y)/2,nw*1.85,Math.max(10,(near.y-far.y)*.62),0,0,7);ctx.fill();
  // runway
  poly([{x:near.x-nw,y:near.y},{x:near.x+nw,y:near.y},{x:far.x+fw,y:far.y},{x:far.x-fw,y:far.y}],'#3c4652');
  // threshold stripes + centreline
  ctx.fillStyle='#f5f7f8';
  for(let i=0;i<6;i++){const fx=lerp(near.x-nw*.82,near.x+nw*.82,i/5);ctx.fillRect(fx-nw*.055,near.y-4,nw*.11,Math.max(2,(near.y-far.y)*.05));}
  for(let i=0;i<9;i++){const f=i/9,y=lerp(near.y,far.y,f),w=lerp(nw,fw,f)*.07;ctx.fillRect(lerp(near.x,far.x,f)-w/2,y-Math.max(1,(near.y-far.y)*.018),w,Math.max(1.5,(near.y-far.y)*.036));}
  // edge lights
  for(let i=0;i<=10;i++){const f=i/10,y=lerp(near.y,far.y,f),w=lerp(nw,fw,f);
    ctx.fillStyle=(i+((t*2)|0))%2?'#ffd34d':'#fff3cf';
    ctx.beginPath();ctx.arc(near.x-w*1.08,y,clamp(5*near.s,1.5,6),0,7);ctx.arc(near.x+w*1.08,y,clamp(5*near.s,1.5,6),0,7);ctx.fill();}
  // tower + hangar + windsock
  const tx=near.x+nw*1.55,ty=near.y,th=clamp(150*near.s,8,150);
  ctx.fillStyle='#eef2f4';ctx.fillRect(tx-th*.09,ty-th,th*.18,th);
  ctx.fillStyle='#24455e';ctx.fillRect(tx-th*.17,ty-th*1.18,th*.34,th*.2);
  ctx.fillStyle='#b8502f';ctx.beginPath();ctx.ellipse(near.x-nw*1.5,near.y,nw*.5,th*.34,0,Math.PI,0);ctx.fill();
  if(near.dz<4200){ctx.fillStyle='#fff7dd';ctx.font=`800 ${clamp(30*near.s,12,30)}px system-ui`;ctx.textAlign='center';ctx.fillText('✈ HOME STRIP — LAND HERE',near.x,far.y-26);}
}
function drawPlane(){
  const cx=W/2,cy=H-238+P.pitch*46+Math.sin(t*2.1)*3;
  ctx.save();ctx.translate(cx,cy);ctx.rotate(P.roll*.5);
  const bob=Math.sin(t*7)*1.2;
  // shadow of wings / tailplane
  ctx.fillStyle='rgba(10,30,45,.25)';ctx.beginPath();ctx.ellipse(0,86,215,17,0,0,7);ctx.fill();
  // main wing (behind fuselage, slight dihedral)
  const wg=ctx.createLinearGradient(-330,0,330,0);
  wg.addColorStop(0,'#c73e33');wg.addColorStop(.5,'#e85a45');wg.addColorStop(1,'#c73e33');
  poly([{x:-338,y:34+bob},{x:-58,y:-4},{x:58,y:-4},{x:338,y:34-bob},{x:322,y:52-bob},{x:52,y:22},{x:-52,y:22},{x:-322,y:52+bob}],wg);
  ctx.fillStyle='#ffd34d';ctx.fillRect(-338,30+bob,44,9);ctx.fillRect(294,30-bob,44,9);
  // aileron lines + nav lights
  ctx.strokeStyle='rgba(90,20,15,.55)';ctx.lineWidth=3;
  ctx.beginPath();ctx.moveTo(-300,40+bob);ctx.lineTo(-90,10);ctx.moveTo(300,40-bob);ctx.lineTo(90,10);ctx.stroke();
  ctx.fillStyle='#ff3b30';ctx.beginPath();ctx.arc(-340,38+bob,7,0,7);ctx.fill();
  ctx.fillStyle='#2ee66b';ctx.beginPath();ctx.arc(340,38-bob,7,0,7);ctx.fill();
  // fuselage (chase view: rounded body tapering to nose)
  const fg=ctx.createLinearGradient(-58,0,58,0);
  fg.addColorStop(0,'#b9c9d4');fg.addColorStop(.32,'#f4f8fa');fg.addColorStop(.62,'#ffffff');fg.addColorStop(1,'#9fb4c2');
  ctx.fillStyle=fg;ctx.beginPath();ctx.ellipse(0,6,57,88,0,0,7);ctx.fill();
  ctx.fillStyle='#e85a45';ctx.beginPath();ctx.ellipse(0,44,56,44,0,0,Math.PI);ctx.fill();
  ctx.fillStyle='#ffd34d';ctx.fillRect(-56,34,112,9);
  // canopy with pilot silhouette + glint
  const cg=ctx.createLinearGradient(-34,-72,34,-6);
  cg.addColorStop(0,'#9fd8ef');cg.addColorStop(.55,'#2e6d96');cg.addColorStop(1,'#173f5c');
  ctx.fillStyle=cg;ctx.beginPath();ctx.ellipse(0,-38,35,46,0,0,7);ctx.fill();
  ctx.fillStyle='#12283a';ctx.beginPath();ctx.arc(0,-34,15,0,7);ctx.fill();
  ctx.fillStyle='#f2c79b';ctx.beginPath();ctx.arc(0,-38,10.5,0,7);ctx.fill();
  ctx.fillStyle='#fff';ctx.beginPath();ctx.ellipse(0,-47,13,6.5,0,Math.PI,0);ctx.fill(); // white cap
  ctx.fillStyle='rgba(255,255,255,.75)';ctx.beginPath();ctx.ellipse(-15,-58,9,20,-.5,0,7);ctx.fill();
  // tail fin + tailplane + registration
  poly([{x:-9,y:52},{x:0,y:-2},{x:10,y:52}],'#c73e33');
  ctx.fillStyle='#ffd34d';ctx.beginPath();ctx.arc(0,26,8,0,7);ctx.fill();
  poly([{x:-118,y:74},{x:-16,y:56},{x:16,y:56},{x:118,y:74},{x:108,y:88},{x:-108,y:88}],'#d94c3c');
  ctx.fillStyle='#173f5c';ctx.font='800 17px system-ui';ctx.textAlign='center';ctx.fillText('AL-07',0,74);
  // spinning prop disc hint at nose (top)
  ctx.strokeStyle='rgba(240,248,255,.35)';ctx.lineWidth=5;
  ctx.beginPath();ctx.ellipse(0,-86,86,13,0,0,7);ctx.stroke();
  ctx.restore();
}
function gauge(x,y,r,label,val,unit,min,max,col){
  ctx.fillStyle='rgba(8,26,40,.82)';ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fill();
  ctx.strokeStyle='#7fb3cc';ctx.lineWidth=2.5;ctx.stroke();
  for(let i=0;i<=10;i++){const a=Math.PI*.75+i*(Math.PI*1.5/10);
    ctx.strokeStyle=i%5?'#9fc6da':'#fff';ctx.lineWidth=i%5?1.5:3;
    ctx.beginPath();ctx.moveTo(x+Math.cos(a)*r*.78,y+Math.sin(a)*r*.78);ctx.lineTo(x+Math.cos(a)*r*.92,y+Math.sin(a)*r*.92);ctx.stroke();}
  const f=clamp((val-min)/(max-min),0,1),a=Math.PI*.75+f*Math.PI*1.5;
  ctx.strokeStyle=col;ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+Math.cos(a)*r*.74,y+Math.sin(a)*r*.74);ctx.stroke();
  ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(x,y,5,0,7);ctx.fill();
  ctx.font='700 12px system-ui';ctx.textAlign='center';ctx.fillStyle='#bfe0f2';ctx.fillText(label,x,y+r*.52);
  ctx.font='800 17px system-ui';ctx.fillStyle='#fff';ctx.fillText(Math.round(val)+unit,x,y+r*.52+19);
}
function drawHUD(){
  // top bar: score / route progress / fuel
  ctx.fillStyle='rgba(8,26,40,.78)';ctx.fillRect(0,0,W,54);
  ctx.textAlign='left';ctx.fillStyle='#ffd34d';ctx.font='800 24px system-ui';
  ctx.fillText('★ '+P.score,22,36);
  ctx.fillStyle='#eaf6ff';ctx.font='700 19px system-ui';
  ctx.fillText('◎ Rings '+P.rings+'/8',168,35);
  ctx.fillText('▣ Parcels '+(3-P.parcels)+'/3 delivered',330,35);
  // progress track
  const px=610,pw=380;ctx.fillStyle='#274b63';ctx.fillRect(px,20,pw,13);
  ctx.fillStyle='#ffd34d';ctx.fillRect(px,20,pw*clamp(P.z/STRIP_Z,0,1),13);
  ctx.fillStyle='#fff';ctx.font='700 13px system-ui';ctx.textAlign='center';
  ctx.fillText('✈ '+(Math.max(0,(STRIP_Z-P.z)/1000)).toFixed(1)+' km to home strip',px+pw/2,48);
  // fuel
  ctx.textAlign='right';ctx.fillStyle=P.fuel<22?'#ff7a6b':'#eaf6ff';ctx.font='800 19px system-ui';
  ctx.fillText('⛽ '+Math.max(0,Math.round(P.fuel))+'%',W-22,35);
  // compass tape
  ctx.fillStyle='rgba(8,26,40,.72)';ctx.fillRect(W/2-190,62,380,34);
  ctx.textAlign='center';
  for(let d=-60;d<=60;d+=15){const hd=((Math.round(P.heading)+d)%360+360)%360,x=W/2+d*3;
    ctx.fillStyle=d===0?'#ffd34d':'#cfe8f5';ctx.font=(d===0?'800 17px':'600 13px')+' system-ui';
    ctx.fillText(hd===0?'N':hd===90?'E':hd===180?'S':hd===270?'W':String(hd).padStart(3,'0'),x,85);}
  ctx.fillStyle='#ffd34d';ctx.beginPath();ctx.moveTo(W/2-7,58);ctx.lineTo(W/2+7,58);ctx.lineTo(W/2,68);ctx.fill();
  // gauges: altitude / speed / vertical
  gauge(86,H-92,64,'ALTITUDE',P.alt,' m',0,900,'#ffd34d');
  gauge(228,H-92,64,'AIRSPEED',P.speed,' kt',0,220,'#7ee2a0');
  gauge(W-86,H-92,64,'HEADING',P.heading,'°',0,360,'#9fd8ef');
  // artificial horizon mini
  ctx.save();ctx.beginPath();ctx.arc(W-228,H-92,64,0,7);ctx.clip();
  ctx.translate(W-228,H-92);ctx.rotate(-P.roll*.6);
  ctx.fillStyle='#4a90b8';ctx.fillRect(-80,-80+P.pitch*70,160,80);
  ctx.fillStyle='#8a6238';ctx.fillRect(-80,P.pitch*70,160,80);
  ctx.fillStyle='#fff';ctx.fillRect(-80,-1.5+P.pitch*70,160,3);ctx.restore();
  ctx.strokeStyle='#7fb3cc';ctx.lineWidth=2.5;ctx.beginPath();ctx.arc(W-228,H-92,64,0,7);ctx.stroke();
  ctx.strokeStyle='#ffd34d';ctx.lineWidth=4;ctx.beginPath();
  ctx.moveTo(W-258,H-92);ctx.lineTo(W-238,H-92);ctx.lineTo(W-228,H-82);ctx.lineTo(W-218,H-92);ctx.lineTo(W-198,H-92);ctx.stroke();
  ctx.fillStyle='#bfe0f2';ctx.font='700 12px system-ui';ctx.textAlign='center';ctx.fillText('ATTITUDE',W-228,H-92+52);
  // target arrow to next objective
  const nxt=RINGS.find(r=>!r.hit&&r.z>P.z-200)||DROPS.find(d=>!d.hit&&d.z>P.z-200)||{x:0,z:STRIP_Z};
  const dx=nxt.x-P.x,dz=Math.max(1,nxt.z-P.z),ang=Math.atan2(dx,dz);
  ctx.save();ctx.translate(W/2,150);ctx.rotate(clamp(ang,-1.2,1.2));
  ctx.fillStyle='#ffd34d';poly([{x:0,y:-17},{x:11,y:12},{x:0,y:4},{x:-11,y:12}],'#ffd34d');ctx.restore();
  // message banner
  if(P.msgT>0){ctx.fillStyle='rgba(8,26,40,.8)';const w=ctx.measureText(P.msg).width;
    ctx.font='700 22px system-ui';const mw=ctx.measureText(P.msg).width+44;
    ctx.beginPath();ctx.roundRect(W/2-mw/2,168,mw,40,20);ctx.fill();
    ctx.fillStyle='#fff7dd';ctx.textAlign='center';ctx.fillText(P.msg,W/2,196);}
  ctx.fillStyle='rgba(234,246,255,.85)';ctx.font='600 14px system-ui';ctx.textAlign='center';
  ctx.fillText('←→ roll · ↑↓ climb/dive · Shift/Ctrl throttle · Space drop · P pause · M mute',W/2,H-12);
}
function drawWorld(){
  const storm=P.z>11500&&P.z<15200;
  ctx.save();
  if(P.shake>0)ctx.translate((rnd(t*60)-.5)*P.shake*14,(rnd(t*60+9)-.5)*P.shake*10);
  drawSky(storm);drawSea(storm);
  // far-to-near: islands, strip, drops, rings
  const items=[];
  ISLANDS.forEach(i=>items.push({z:i.z,f:()=>drawIsland(i)}));
  items.push({z:STRIP_Z,f:drawStrip});
  DROPS.forEach(d=>items.push({z:d.z,f:()=>drawDrop(d)}));
  RINGS.forEach(r=>items.push({z:r.z,f:()=>drawRing(r)}));
  P.dropped.forEach(p=>items.push({z:p.z,f:()=>{const c=proj(p.x,p.z,p.alt);if(!c)return;
    ctx.fillStyle='#c98d4b';const s=clamp(26*c.s,3,30);ctx.fillRect(c.x-s/2,c.y-s/2,s,s);
    ctx.strokeStyle='#7a4d20';ctx.strokeRect(c.x-s/2,c.y-s/2,s,s);
    ctx.fillStyle='#e2483d';ctx.beginPath();ctx.arc(c.x,c.y-s*.85,s*.62,Math.PI,0);ctx.fill();}}));
  items.filter(i=>i.z>P.z-300).sort((a,b)=>b.z-a.z).forEach(i=>i.f());
  // birds
  ctx.strokeStyle='rgba(20,45,65,.8)';ctx.lineWidth=2.4;
  for(let i=0;i<7;i++){const bx=((i*211+t*36)%1400)-60,by=120+((i*53)%130)+Math.sin(t*3+i)*7,f=Math.sin(t*9+i*2)*6;
    ctx.beginPath();ctx.moveTo(bx-11,by+f);ctx.quadraticCurveTo(bx-3,by-5,bx,by);ctx.quadraticCurveTo(bx+3,by-5,bx+11,by+f);ctx.stroke();}
  if(storm){ctx.strokeStyle='rgba(200,225,245,.4)';ctx.lineWidth=1.6;
    for(let i=0;i<70;i++){const x=(rnd(i+((t*14)|0))*W),y=(rnd(i+99+((t*14)|0))*H);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-7,y+22);ctx.stroke();}}
  drawPlane();
  ctx.restore();
}
function panel(title,lines,accent){
  ctx.fillStyle='rgba(6,22,36,.55)';ctx.fillRect(0,0,W,H);
  ctx.fillStyle='rgba(8,30,48,.94)';ctx.beginPath();ctx.roundRect(W/2-430,108,860,470,26);ctx.fill();
  ctx.strokeStyle=accent;ctx.lineWidth=3;ctx.stroke();
  ctx.textAlign='center';ctx.fillStyle=accent;ctx.font='900 58px system-ui';ctx.fillText(title,W/2,196);
  ctx.fillStyle='#eaf6ff';let y=252;
  for(const[l,b]of lines){ctx.font=(b?'800 25px':'600 21px')+' system-ui';ctx.fillStyle=b?'#ffd34d':'#eaf6ff';ctx.fillText(l,W/2,y);y+=b?42:34;}
}
function draw(){
  drawWorld();
  if(mode==='play'||mode==='pause')drawHUD();
  if(mode==='title')panel('ARUS LANGIT',[
    ['— Strait Courier —',1],
    ['Dawn mail run over the islands. Thread 8 golden rings,',0],
    ['drop 3 parcels on the lit jetties (Space), then land',0],
    ['on the home strip before the fuel runs dry.',0],
    ['← → / A D roll · ↑ ↓ / W S climb & dive',1],
    ['Shift / Ctrl throttle · mouse steers too',0],
    ['▶  Press ENTER or click to take off',1]],'#ffd34d');
  if(mode==='pause')panel('PAUSED',[['Press P to keep flying',1]],'#9fd8ef');
  if(mode==='win')panel('DELIVERED! ✈',[
    ['The mail is home before breakfast.',0],
    ['Score  ★ '+P.score,1],
    ['Rings '+P.rings+'/8 · Parcels '+(3-P.parcels)+'/3 · Fuel left '+Math.max(0,Math.round(P.fuel))+'%',0],
    ['Press ENTER to fly the route again',1]],'#7ee2a0');
  if(mode==='lose')panel('DOWN IN THE STRAIT',[
    [P.loseWhy||'The sea got the mail today.',0],
    ['Score  ★ '+P.score+'   ·   Rings '+P.rings+'/8',1],
    ['Press ENTER to try the dawn run again',1]],'#ff9a8a');
}
function say(m){P.msg=m;P.msgT=4.5;}
function step(dt){
  t+=dt;
  if(mode!=='play')return;
  const L=keys.ArrowLeft||keys.KeyA,R=keys.ArrowRight||keys.KeyD,
        U=keys.ArrowUp||keys.KeyW,Dn=keys.ArrowDown||keys.KeyS;
  let rollT=(R?0.85:0)-(L?0.85:0),pitchT=(U?0.55:0)-(Dn?0.55:0);
  if(mouse.down){rollT=clamp((mouse.x-W/2)/330,-.9,.9);pitchT=clamp((H/2-mouse.y)/300,-.6,.6);}
  P.roll=lerp(P.roll,rollT,dt*4);P.pitch=lerp(P.pitch,pitchT,dt*3.4);
  if(keys.ShiftLeft||keys.ShiftRight)P.speed=clamp(P.speed+42*dt,52,205);
  if(keys.ControlLeft||keys.ControlRight)P.speed=clamp(P.speed-52*dt,52,205);
  P.speed=clamp(P.speed-P.pitch*26*dt,52,205);
  P.heading=((P.heading+P.roll*26*dt)%360+360)%360;
  P.x+=P.roll*P.speed*2.1*dt;
  P.alt=clamp(P.alt+P.pitch*P.speed*1.55*dt,0,880);
  P.z+=P.speed*5.4*dt;
  P.fuel-=dt*(1.05+P.speed/240);
  P.msgT-=dt;P.shake=Math.max(0,P.shake-dt*1.6);
  if(P.z>11500&&P.z<15200&&Math.random()<dt*.5){P.shake=.7;say('Storm band — hold her steady!');beep(90,.3,'sawtooth',.03,-40);}
  // rings
  for(const r of RINGS){if(!r.hit&&Math.abs(P.z-r.z)<46){
    const d=Math.hypot(P.x-r.x,(P.alt-r.alt)*1.15);
    if(d<r.r){r.hit=true;P.rings++;P.score+=250;say('◎ Ring '+P.rings+'/8 threaded! +250');beep(880,.16,'sine',.06,440);}
    else if(P.z>r.z){r.hit=true;say('Missed that ring — keep flying!');beep(220,.2,'triangle',.05,-80);}
  }}
  // parcels falling
  for(const p of P.dropped){if(p.alt>0){p.alt-=190*dt;p.z+=P.speed*2.2*dt;
    if(p.alt<=0){p.alt=0;const d=DROPS.find(d=>!d.hit&&Math.hypot(p.x-d.x,(p.z-d.z)/6)<150);
      if(d){d.hit=true;P.score+=400;say('▣ Parcel delivered to '+d.name+'! +400');beep(660,.18,'sine',.06,330);}
      else{say('Splash — that parcel missed the jetty.');beep(160,.25,'triangle',.05,-60);}}}}
  // landing / crashing
  if(P.alt<=6){
    if(P.z>STRIP_Z-260&&P.z<STRIP_Z+1350&&Math.abs(P.x)<190&&P.speed<150){
      P.landed=true;P.score+=600+Math.round(Math.max(0,P.fuel))*4+(P.rings===8?500:0);
      mode='win';beep(523,.2,'sine',.06);setTimeout(()=>beep(784,.28,'sine',.06),160);
    }else if(P.z<STRIP_Z-260){P.loseWhy='You ditched in the sea short of the strip.';mode='lose';beep(110,.5,'sawtooth',.06,-60);}
    else{P.loseWhy=P.speed>=150?'Too fast — you bounced off the strip.':'You missed the strip.';mode='lose';beep(110,.5,'sawtooth',.06,-60);}
  }
  if(P.fuel<=0&&mode==='play'){P.loseWhy='Out of fuel over the strait.';mode='lose';}
  if(P.z>STRIP_Z+2400&&mode==='play'){P.loseWhy='You overflew the home strip.';mode='lose';}
}
function dropParcel(){
  if(mode!=='play'||P.parcels<=0)return;
  P.parcels--;P.dropped.push({x:P.x,z:P.z+60,alt:P.alt});
  say('Parcel away! ('+P.parcels+' left)');beep(440,.14,'triangle',.05,-220);
}
addEventListener('keydown',e=>{
  keys[e.code]=true;
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();
  if(e.code==='Space')dropParcel();
  if(e.code==='KeyM')muted=!muted;
  if(e.code==='KeyP'&&(mode==='play'||mode==='pause'))mode=mode==='play'?'pause':'play';
  if(e.code==='KeyR'){reset();mode='play';}
  if(e.code==='Enter'&&mode!=='play'&&mode!=='pause'){reset();mode='play';beep(523,.15,'sine',.05,200);}
});
addEventListener('keyup',e=>keys[e.code]=false);
cv.addEventListener('pointermove',e=>{const r=cv.getBoundingClientRect();mouse.x=(e.clientX-r.left)*W/r.width;mouse.y=(e.clientY-r.top)*H/r.height;});
cv.addEventListener('pointerdown',e=>{mouse.down=true;if(mode==='title'||mode==='win'||mode==='lose'){reset();mode='play';}});
addEventListener('pointerup',()=>mouse.down=false);
let last=performance.now();
function frame(now){const dt=clamp((now-last)/1000,0,.05);last=now;if(!shot)step(dt);else t+=dt;draw();requestAnimationFrame(frame);}
requestAnimationFrame(frame);
