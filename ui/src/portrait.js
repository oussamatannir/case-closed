// Anonymous rim-lit portrait. Seeded, so a person always looks the same.
export function portrait(seed,w=220,h=250,tone='cool',style){
  let a=[...seed].reduce((n,c)=>Math.imul(n^c.charCodeAt(0),16777619),2166136261)>>>0;
  const r=()=>{a=Math.imul(a^a>>>15,a|1);a^=a+Math.imul(a^a>>>7,a|61);return((a^a>>>14)>>>0)/4294967296;};
  const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');
  const pal=tone==='warm'?['#cdbb98','#75644a','#201811','#f4e3bd']:['#a3bccb','#46616f','#14202a','#e2f2fa'];
  const bg=g.createRadialGradient(w*.68,h*.3,5,w*.5,h*.5,h*.85);bg.addColorStop(0,pal[0]);bg.addColorStop(.55,pal[1]);bg.addColorStop(1,pal[2]);g.fillStyle=bg;g.fillRect(0,0,w,h);
  g.save();g.globalAlpha=.3;g.fillStyle='#000';g.filter='blur(2px)';for(let i=0;i<11;i++){g.save();g.translate(0,i*h/9);g.rotate(-.13);g.fillRect(-30,0,w+80,h/22);g.restore();}g.restore();
  const cx=w*(.47+r()*.06),hy=h*.4,hw=w*(.155+r()*.022),hh=hw*(1.27+r()*.12),hair=style??Math.floor(r()*5),sh=w*(.31+r()*.07);
  const body=()=>{g.beginPath();g.moveTo(cx-sh*1.12,h+5);g.bezierCurveTo(cx-sh*1.08,h*.75,cx-sh*.7,h*.71,cx-hw*.5,h*.655);g.lineTo(cx-hw*.46,hy+hh*.6);g.lineTo(cx+hw*.46,hy+hh*.6);g.lineTo(cx+hw*.5,h*.655);g.bezierCurveTo(cx+sh*.7,h*.71,cx+sh*1.08,h*.75,cx+sh*1.12,h+5);g.closePath();};
  const head=()=>{g.beginPath();g.moveTo(cx-hw,hy-hh*.15);g.bezierCurveTo(cx-hw,hy-hh*1.15,cx+hw,hy-hh*1.15,cx+hw,hy-hh*.15);g.bezierCurveTo(cx+hw*1.02,hy+hh*.45,cx+hw*.5,hy+hh,cx,hy+hh);g.bezierCurveTo(cx-hw*.5,hy+hh,cx-hw*1.02,hy+hh*.45,cx-hw,hy-hh*.15);g.closePath();};
  const hairp=()=>{g.beginPath();
    if(hair===0){g.moveTo(cx-hw*1.08,hy);g.bezierCurveTo(cx-hw*1.3,hy-hh*1.5,cx+hw*1.35,hy-hh*1.45,cx+hw*1.08,hy);g.bezierCurveTo(cx+hw*.9,hy-hh*.7,cx-hw*.4,hy-hh*.5,cx-hw*1.08,hy);}
    if(hair===1){g.moveTo(cx-hw*1.35,h*.7);g.bezierCurveTo(cx-hw*1.6,hy-hh*1.7,cx+hw*1.6,hy-hh*1.7,cx+hw*1.35,h*.7);g.bezierCurveTo(cx+hw*.9,h*.6,cx+hw*1.1,hy-hh*.4,cx+hw*.2,hy-hh*.62);g.bezierCurveTo(cx-hw*1.1,hy-hh*.5,cx-hw*.9,h*.6,cx-hw*1.35,h*.7);}
    if(hair===2){g.ellipse(cx,hy-hh*.45,hw*1.4,hh*.85,0,0,7);}
    if(hair===3){g.ellipse(cx+hw*.1,hy-hh*1.18,hw*.5,hh*.36,0,0,7);g.moveTo(cx-hw*1.07,hy-hh*.1);g.bezierCurveTo(cx-hw*1.15,hy-hh*1.35,cx+hw*1.15,hy-hh*1.35,cx+hw*1.07,hy-hh*.1);g.bezierCurveTo(cx+hw*.6,hy-hh*.75,cx-hw*.6,hy-hh*.75,cx-hw*1.07,hy-hh*.1);}
    if(hair===4){g.moveTo(cx-hw*1.2,hy+hh*.55);g.bezierCurveTo(cx-hw*1.5,hy-hh*1.5,cx+hw*1.5,hy-hh*1.5,cx+hw*1.2,hy+hh*.55);g.bezierCurveTo(cx+hw,hy-hh*.3,cx+hw*.4,hy-hh*.55,cx-hw*.5,hy-hh*.6);g.bezierCurveTo(cx-hw,hy-hh*.3,cx-hw,hy+hh*.2,cx-hw*1.2,hy+hh*.55);}
    g.closePath();};
  const lit=(path,dark,mid,rim)=>{path();const q=g.createLinearGradient(cx-hw*1.4,0,cx+hw*1.5,0);q.addColorStop(0,dark);q.addColorStop(.6,mid);q.addColorStop(1,rim);g.fillStyle=q;g.fill();};
  const skin=['#b98b69','#7d553b','#d0a386','#94694b'][Math.floor(r()*4)],coat=['#2f4a63','#7a3a2c','#3c5a45','#5a4a74','#8a6a34'][hair];
  if(hair===1)lit(hairp,'#08090b','#15120f','#4b3d30');
  lit(body,'#10151a',coat,pal[0]);g.beginPath();g.moveTo(cx-hw*.5,h*.66);g.lineTo(cx,h*.8);g.lineTo(cx+hw*.55,h*.66);g.strokeStyle='#0009';g.lineWidth=5;g.stroke();
  lit(head,'#1d1614','#6b4a39',skin);
  // the face stays in shadow: brow, nose and jaw planes only
  g.save();head();g.clip();g.filter='blur('+w*.018+'px)';g.fillStyle='#0008';g.fillRect(cx-hw*.72,hy-hh*.17,hw*.56,hh*.2);g.fillRect(cx+hw*.16,hy-hh*.17,hw*.56,hh*.2);g.fillStyle=skin;g.globalAlpha=.8;g.beginPath();g.moveTo(cx+hw*.3,hy-hh*.1);g.lineTo(cx+hw*.55,hy+hh*.36);g.lineTo(cx+hw*.2,hy+hh*.36);g.fill();g.globalAlpha=1;g.fillStyle='#0007';g.fillRect(cx-hw*.2,hy+hh*.56,hw*.9,hh*.09);g.restore();
  if(hair!==1)lit(hairp,'#060607','#14100d','#55453a');else{g.save();g.beginPath();g.rect(0,0,w,hy-hh*.45);g.clip();lit(hairp,'#060607','#14100d','#55453a');g.restore();}
  g.strokeStyle=pal[3];g.globalAlpha=.65;g.lineWidth=2;g.filter='blur(1px)';g.beginPath();g.moveTo(cx+hw*.55,h*.665);g.bezierCurveTo(cx+sh*.75,h*.715,cx+sh*1.08,h*.75,cx+sh*1.12,h);g.stroke();g.globalAlpha=1;g.filter='none';
  const n=g.getImageData(0,0,w,h);for(let i=0;i<n.data.length;i+=4){const k=(r()-.5)*26;n.data[i]+=k;n.data[i+1]+=k;n.data[i+2]+=k;}g.putImageData(n,0,0);
  return c;
}
