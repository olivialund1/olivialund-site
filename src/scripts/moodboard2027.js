// The 2027 moodboard: four canvases, no libraries. Markup and styles are in src/pages/personal/2027-moodboard.astro.
/* ---------- shared ---------- */
const TAU=Math.PI*2, {sin,cos,min,max,hypot,random,floor,abs,PI,atan2}=Math;
const mix=(a,b,k)=>a+(b-a)*k;
const hash=i=>{const s=sin(i*127.1+11.7)*43758.5453;return (s-floor(s))*2-1};
const noise=x=>{const i=floor(x),f=x-i;return mix(hash(i),hash(i+1),f*f*(3-2*f))};
const seeded=s=>()=>(s=(s*16807)%2147483647)/2147483647;
const root=document.documentElement, mq=matchMedia('(prefers-color-scheme: dark)');
const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
let dark=true;
const readTheme=()=>{const t=root.dataset.theme;dark=t?t==='dark':mq.matches};
readTheme();
mq.addEventListener('change',()=>retheme());
const retheme=()=>{readTheme();nameMiddle();for(const p of panels)p.fit();if(still)frame()};
const themeWatch=new MutationObserver(retheme);
themeWatch.observe(root,{attributes:true,attributeFilter:['data-theme']});
// The middle button presses the site's own toggle, so there is one theme, one saved choice and both stay in step.
const siteToggle=document.querySelector('[data-theme-toggle]'),middle=document.getElementById('board-theme');
const nameMiddle=()=>middle.setAttribute('aria-label',`Switch to ${dark?'light':'dark'} mode`);
middle.onclick=()=>siteToggle.click();nameMiddle();

const panels=[],HOLD=2; // seconds to hold the plasma before it blows
function panel(id,{size,draw,click,hold,px}){
  const cv=document.getElementById(id),g=cv.getContext('2d');
  const p={cv,g,w:0,h:0,draw,size,m:{x:0,y:0,in:false,on:0,down:false}};
  const at=e=>{const b=cv.getBoundingClientRect();p.m.x=e.clientX-b.left;p.m.y=e.clientY-b.top;p.m.in=true;if(still)for(let i=0;i<20;i++)frame()};
  let timer;
  cv.addEventListener('pointermove',at);cv.addEventListener('pointerdown',e=>{at(e);p.m.down=true;if(still&&hold)timer=setTimeout(()=>{hold();frame()},HOLD*1000)});
  const up=()=>{p.m.down=false;clearTimeout(timer)};cv.addEventListener('pointerup',up);cv.addEventListener('contextmenu',e=>e.preventDefault());
  const out=()=>{p.m.in=false;up()};
  cv.addEventListener('pointerleave',out);cv.addEventListener('pointercancel',out);
  if(click)cv.addEventListener('click',()=>{const n=click(p)||90;if(still)for(let i=0;i<n;i++)frame()});
  p.fit=()=>{
    const k=typeof px==='function'?px():px,d=k?1/k:min(devicePixelRatio||1,2),w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;
    cv.width=w*d;cv.height=h*d;p.w=w;p.h=h;p.d=d;size?.(p);if(still)frame();
  };
  const ro=new ResizeObserver(p.fit);
  ro.observe(cv);panels.push(p);
}
let T=0,last=0;
function frame(){
  const dt=1/60;step(dt);
}
function step(dt){
  T+=dt;
  for(const p of panels){
    if(!p.w)continue;
    p.m.on+=((p.m.in?1:0)-p.m.on)*(1-Math.exp(-dt*7));
    p.g.setTransform(p.d,0,0,p.d,0,0);p.g.globalAlpha=1;p.g.globalCompositeOperation='source-over';
    p.draw(p.g,p.w,p.h,T,dt,p.m,p);
  }
}
const loop=now=>{const dt=min(.033,(now-last)/1000||.016);last=now;step(dt);requestAnimationFrame(loop)};

/* ---------- 1. ringed: blue-ringed octopus balls that split ---------- */
{
  const SIZES=[.19,.165,.15,.135,.12,.11,.095,.085,.07,.06], FULL=SIZES.reduce((a,f)=>a+f*f,0), TINY=.036, MOST=60;
  let balls=null,pops=[],n=0;
  const rings=n=>Array.from({length:n},(_,i)=>{const z=1-2*(i+.5)/n,r=Math.sqrt(1-z*z),a=i*2.39996;
    return {x:cos(a)*r,y:sin(a)*r,z,s:.17+.1*abs(hash(i*3.3+n))}});
  const ball=(f,kind,o)=>({f,kind,x:0,y:0,vx:hash(++n)*40,vy:hash(n+40)*40,q:0,qv:0,qa:0,flash:0,grow:1,r:1,spots:rings(f>.12?17:12),...o});
  const place=(b,p,others)=>{for(let k=0;k<300;k++){b.x=mix(b.r,p.w-b.r,random());b.y=mix(b.r,p.h-b.r,random());if(others.every(o=>hypot(o.x-b.x,o.y-b.y)>o.r+b.r+4))break}};
  const size=p=>{
    const u=min(p.w,p.h);
    if(!balls){balls=SIZES.map((f,i)=>ball(f,i%4===1?'blue':i%5===4?'clear':'orange'));balls.forEach((b,i)=>{b.r=b.f*u;place(b,p,balls.slice(0,i))})}
    else for(const b of balls){b.x*=p.w/p.ow;b.y*=p.h/p.oh}
    p.ow=p.w;p.oh=p.h;
  };
  const hit=(b,a,s)=>{b.qa=a;b.qv-=min(3.2,s*.02+.8);b.flash=1};
  const under=m=>{let best=null,bd=1e9;for(const b of balls){const d=hypot(b.x-m.x,b.y-m.y)-b.r;if(d<9&&d<bd){best=b;bd=d}}return best};
  const click=p=>{
    const b=under(p.m);if(!b)return;
    const col=b.kind==='blue'?'#ff9a1f':'#35b8ff';
    for(let i=0;i<14;i++){const a=i/14*TAU;pops.push({x:b.x+cos(a)*b.r,y:b.y+sin(a)*b.r,vx:cos(a)*150,vy:sin(a)*150,a:1,c:i%2?col:'#fff'})}
    balls.splice(balls.indexOf(b),1);
    if(b.f<TINY||balls.length>=MOST)return;
    // two halves with the same total area, thrown apart
    const a=random()*TAU,k=min(p.w,p.h)*.62;
    for(const s of[-1,1])balls.push(ball(b.f*Math.SQRT1_2,b.kind,{x:b.x+cos(a)*s*b.r*.55,y:b.y+sin(a)*s*b.r*.55,vx:b.vx+cos(a)*s*k,vy:b.vy+sin(a)*s*k,qa:a,q:.2,flash:1,r:b.r*.7}));
  };
  const BAND={orange:['#ffe3a1','#ffb340','#ff8a14','#ee5f08','#c23c05'],blue:['#a5e2ff','#3f95ff','#1c5cff','#1236d6','#0a1d8f']};
  const draw=(g,w,h,t,dt,m,p)=>{
    const u=min(w,h),cruise=u*.16;
    const B=dark?['#0a2fb4','#08269a','#061d7e','#041563','#030e49','#020833']:['#7fcbff','#69bdff','#54aeff','#409eff','#2f8dff','#1f7bff'];
    B.forEach((c,i)=>{g.fillStyle=c;g.fillRect(0,floor(h*i/6),w,h/6+2)});
    g.fillStyle=dark?'rgba(90,150,255,.16)':'rgba(255,255,255,.24)';
    for(let x=24;x<w;x+=32)g.fillRect(x,0,2,h);for(let y=24;y<h;y+=32)g.fillRect(0,y,w,2);
    if(balls.reduce((a,b)=>a+b.f*b.f,0)<FULL*.5){const b=ball(.14+random()*.05,['orange','blue','orange','clear'][n%4],{grow:.02,flash:1});b.r=b.f*u;place(b,p,balls);balls.push(b)}
    const hov=m.in?under(m):null;p.cv.style.cursor=hov?'pointer':'crosshair';
    for(const b of balls){
      b.grow+=(1-b.grow)*min(1,dt*5);b.r=b.f*u*b.grow;
      const sp=hypot(b.vx,b.vy)||1,k=1+(cruise*(1.25-b.f*2.4)/sp-1)*min(1,dt*1.6),slow=b===hov?.18:1;
      if(b===hov)b.flash=max(b.flash,.75);
      b.vx=b.vx*k+noise(t*.3+b.f*900)*6*dt;b.vy=b.vy*k+noise(t*.3+b.f*500)*6*dt;
      b.x+=b.vx*dt*slow;b.y+=b.vy*dt*slow;
      if(b.x<b.r){b.x=b.r;if(b.vx<0){hit(b,0,-b.vx);b.vx*=-1}}
      if(b.x>w-b.r){b.x=w-b.r;if(b.vx>0){hit(b,0,b.vx);b.vx*=-1}}
      if(b.y<b.r){b.y=b.r;if(b.vy<0){hit(b,PI/2,-b.vy);b.vy*=-1}}
      if(b.y>h-b.r){b.y=h-b.r;if(b.vy>0){hit(b,PI/2,b.vy);b.vy*=-1}}
    }
    for(let i=0;i<balls.length;i++)for(let j=i+1;j<balls.length;j++){
      const a=balls[i],b=balls[j],dx=b.x-a.x,dy=b.y-a.y,d=hypot(dx,dy)||1,o=a.r+b.r-d;if(o<=0)continue;
      const nx=dx/d,ny=dy/d,ma=a.r*a.r,mb=b.r*b.r,M=ma+mb;
      a.x-=nx*o*mb/M;a.y-=ny*o*mb/M;b.x+=nx*o*ma/M;b.y+=ny*o*ma/M;
      const v=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny;if(v<=0)continue;
      a.vx-=2*mb/M*v*nx;a.vy-=2*mb/M*v*ny;b.vx+=2*ma/M*v*nx;b.vy+=2*ma/M*v*ny;
      const an=atan2(ny,nx);hit(a,an,v);hit(b,an,v);
    }
    for(const b of balls){
      b.qv+=(-b.q*320-b.qv*8)*dt;b.q=max(-.2,min(.2,b.q+b.qv*dt));b.flash*=Math.exp(-dt*1.7);
      const sp=hypot(b.vx,b.vy)||1,ux=b.vx/sp,uy=b.vy/sp,th=min(.3,sp*dt/b.r*.7),c=cos(th),s=sin(th);
      for(const k of b.spots){const a=k.x*ux+k.y*uy,a2=a*c+k.z*s;k.z=k.z*c-a*s;k.x+=ux*(a2-a);k.y+=uy*(a2-a)}
      const r=b.r,F=b.flash,clear=b.kind==='clear';
      g.save();g.translate(b.x,b.y);g.rotate(b.qa);g.scale(1+b.q,1-b.q);g.rotate(-b.qa);
      g.beginPath();g.arc(0,0,r,0,TAU);
      if(clear){g.fillStyle='rgba(255,255,255,.14)';g.fill()}
      else{const c=BAND[b.kind];g.fillStyle=c[4];g.fill();g.save();g.clip();
        // flat bands instead of a smooth gradient, like an old 3D render
        [[.93,-.06],[.76,-.17],[.5,-.3],[.2,-.42]].forEach(([k,o],i)=>{g.fillStyle=c[3-i];g.beginPath();g.arc(r*o,r*o,r*k*1.04,0,TAU);g.fill()});g.restore()}
      g.save();g.beginPath();g.arc(0,0,r,0,TAU);g.clip();
      for(const k of b.spots){
        if(k.z<(clear?-1:.02))continue;
        const z=max(.04,abs(k.z)),R=r*k.s;
        g.save();g.translate(k.x*r*.98,k.y*r*.98);g.rotate(atan2(k.y,k.x));g.scale(z,1);
        g.globalAlpha=clear?(k.z>0?1:.3):1;
        g.beginPath();g.arc(0,0,R*(1+F*.14),0,TAU);
        if(b.kind==='blue'){g.fillStyle='#ffb14a';g.fill();g.lineWidth=R*.5;g.strokeStyle='#08146b';g.stroke();g.lineWidth=R*.28;g.strokeStyle=F>.3?'#ffe08a':'#ff8a1a';g.stroke()}
        else if(clear){g.lineWidth=max(2,R*.3);g.strokeStyle=F>.3?'#ffe08a':'#ff9a1f';g.stroke()}
        else{g.fillStyle='#b8480a';g.fill();g.lineWidth=R*.66;g.strokeStyle='#0a1550';g.stroke();
          g.lineWidth=R*(.34+F*.14);g.strokeStyle=`rgb(${mix(20,110,F)|0},${mix(105,235,F)|0},255)`;g.stroke()}
        g.restore();
      }
      g.restore();
      g.fillStyle='#fff';const q=max(2,r*.13);g.fillRect(-r*.52,-r*.6,q*2,q);g.fillRect(-r*.52-q,-r*.6+q,q,q);
      if(clear){g.lineWidth=2;g.strokeStyle='#ffd7a0';g.beginPath();g.arc(0,0,r-1,0,TAU);g.stroke()}
      g.restore();
    }
    for(const q of pops){q.a-=dt*2.2;q.x+=q.vx*dt;q.y+=q.vy*dt;if(q.a>0){g.fillStyle=q.c;const s=2+4*q.a;g.fillRect(q.x,q.y,s,s)}}
    pops=pops.filter(q=>q.a>0);
  };
  panel('octopus',{size,draw,click,px:2});
}

/* ---------- 2. static: plasma ball + TV snow ---------- */
{
  // four base colours per theme. A blast turns them all by one random angle on the OKLCH hue wheel
  const BASE=[['#1238ff','#0a2cff'],['#ff1024','#ff0a1e'],['#ff12c4','#ff08bd'],['#8dff00','#6fe600']];
  const lch=x=>{const [r,g,b]=[1,3,5].map(i=>{const v=parseInt(x.slice(i,i+2),16)/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4});
    const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b),m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b),q=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);
    const A=1.9779984951*l-2.428592205*m+.4505937099*q,B=.0259040371*l+.7827717662*m-.808675766*q;return [.2104542553*l+.793617785*m-.0040720468*q,hypot(A,B),atan2(B,A)]};
  const lin=(L,C,h)=>{const A=C*cos(h),B=C*sin(h),l=(L+.3963377774*A+.2158037573*B)**3,m=(L-.1055613458*A-.0638541728*B)**3,q=(L-.0894841775*A-1.291485548*B)**3;
    return [4.0767416621*l-3.3077115913*m+.2309699292*q,-1.2684380046*l+2.6097574011*m-.3413193965*q,-.0041960863*l-.7034186147*m+1.707614701*q]};
  const inside=v=>v.every(x=>x>-.0005&&x<1.0005);
  // where a screen can't show that much colour at this lightness, chroma gives way; lightness and hue never do
  const hex=(L,C,h)=>{if(!inside(lin(L,C,h))){let a=0,b=C;for(let i=0;i<18;i++){const k=(a+b)/2;if(inside(lin(L,k,h)))a=k;else b=k}C=a}
    return '#'+lin(L,C,h).map(x=>{x=max(0,min(1,x));return Math.round(255*(x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055)).toString(16).padStart(2,'0')}).join('')};
  const LCH=BASE.map(b=>b.map(lch));
  // Holding lightness completely fixed turns neon into olive and baby pink, so a turned colour slides most of
  // the way to the lightness where its new hue is most vivid. VIVID 0 = strict OKLCH, 1 = all neon
  const VIVID=.8,peak=h=>{let top=[0,0];for(let L=.4;L<.98;L+=.01){let a=0,b=.4;for(let i=0;i<12;i++){const k=(a+b)/2;if(inside(lin(L,k,h)))a=k;else b=k}if(a>top[1])top=[L,a]}return top[0]};
  const turned={},turn=(x,i,mode)=>{const [L,C,h0]=x;if(!hue)return BASE[i][mode];const h=h0+hue*PI/180;return hex(min(mode?.84:1,mix(L,peak(h),VIVID)),.4,h)};
  let hue=0,charge=0,boom=9,sparks=[];
  const colours=()=>{const mode=dark?0:1,key=mode+'/'+hue;return turned[key]||=LCH.map((b,i)=>turn(b[mode],i,mode))};
  const next=()=>{hue=(hue+40+random()*280)%360;for(const k in turned)delete turned[k];for(const k in blots)delete blots[k]}; // at least 40 degrees, so a blast always shows
  const explode=(m,w,h,U)=>{
    next();const all=colours();
    sparks=Array.from({length:420},(_,i)=>{const a=random()*TAU,v=U*(.25+random()**.6*2.1),c=i%3===0;
      return {x:c?w/2:m.x,y:c?h/2:m.y,vx:cos(a)*v,vy:sin(a)*v,a:.7+random()*.6,s:2+random()*5|0,c:all[i%all.length]}});
    boom=0;charge=0;m.down=false;
  };
  const blots={},blot=c=>blots[c]||=(()=>{const v=document.createElement('canvas');v.width=v.height=64;const g=v.getContext('2d'),f=g.createRadialGradient(32,32,0,32,32,32);f.addColorStop(0,c);f.addColorStop(.35,c+'aa');f.addColorStop(1,c+'00');g.fillStyle=f;g.fillRect(0,0,64,64);return v})();
  let specks=[],roll=0;
  const size=p=>{specks=Array.from({length:min(1700,p.w*p.h/170|0)},()=>({x:random()*p.w,y:random()*p.h,s:2,l:2,c:random()*4|0}))};
  const line=(g,P)=>{g.beginPath();g.moveTo(P[0],P[1]);for(let i=2;i<P.length;i+=2)g.lineTo(P[i],P[i+1])};
  const draw=(g,w,h,t,dt,m)=>{
    const cx=w/2,cy=h/2,U=min(w,h),D=hypot(w,h)*.58;
    boom+=dt;
    charge=m.down&&m.in&&boom>2?charge+dt:max(0,charge-dt*4);
    if(charge>=HOLD)explode(m,w,h,U);
    // the new plasma strikes back up 1.1s after the blast
    const life=max(0,min(1,(boom-1.1)/.9)),q=charge/HOLD,on=m.on*life,C=colours(),n=4,glow=[1,3,5].map(i=>parseInt(C[2].slice(i,i+2),16)).join();
    g.fillStyle=dark?'#000':'#fff';g.fillRect(0,0,w,h);
    // soft smears of colour behind the bolts
    if(life>0)for(let i=0;i<30;i++){const x=mix(w*(.5+.62*noise(i*7.7+t*.05)),m.x,on*.4),y=mix(h*(.5+.62*noise(i*3.1+50+t*.06)),m.y,on*.4);
      g.save();g.translate(x,y);g.rotate(noise(i*5+t*.1)*3);g.globalAlpha=life*(dark?.4:.34)*(.6+.4*noise(i+t*.7));const a=U*(.13+.1*abs(hash(i))),b=a*(.3+.4*abs(hash(i+9)));g.drawImage(blot(C[i%n]),-a,-b,a*2,b*2);g.restore()}
    g.globalAlpha=1;
    roll+=dt;const re=roll>.06;if(re)roll=0;
    for(const s of specks){
      if(re&&random()<.45){
        const a=random()*TAU;
        if(random()<on*.8){const d=random()**2.1*U*(.6-q*.35);s.x=m.x+cos(a)*d;s.y=m.y+sin(a)*d}
        else{s.x=random()*w;s.y=random()*h}
        if(life<1&&random()>life*.8+.1)s.x=-99;
        s.s=random()<.75?2:3;s.l=random()<.07?8+random()*22:s.s;
        s.c=floor((atan2(s.y-cy,s.x-cx)/TAU+.5)*n+noise(s.x*.02+t)*1.1+n)%n;
      }
    }
    g.globalAlpha=dark?.8:.9;
    for(let c=0;c<n;c++){g.fillStyle=C[c];for(const s of specks)if(s.c===c)g.fillRect(s.x|0,s.y|0,s.l,s.s)}
    g.globalAlpha=1;g.lineJoin='round';g.lineCap='round';
    if(dark)g.globalCompositeOperation='lighter';
    const N=Math.ceil(28/n)*n;
    for(let k=0;k<N;k++){
      if(life<=0)break;
      const a=k/N*TAU+noise(t*.16+k*9.1)*.42+t*.03,ca=cos(a),sa=sin(a),L=D*(.82+.18*noise(t*.4+k*5)),pull=on*mix(k%6===0?.45:.97,1,q);
      const ex=mix(cx+ca*L,m.x,pull),ey=mix(cy+sa*L,m.y,pull),dm=hypot(m.x-cx,m.y-cy);
      const qx=mix(cx+ca*L*.5,(cx+m.x)/2+ca*(U*.5+dm*.3),pull),qy=mix(cy+sa*L*.5,(cy+m.y)/2+sa*(U*.5+dm*.3),pull);
      const P=[],S=44,A=U*.085*(1+q*.9);
      for(let i=0;i<=S;i++){
        const u=i/S,v=1-u,x=v*v*cx+2*v*u*qx+u*u*ex,y=v*v*cy+2*v*u*qy+u*u*ey;
        const tx=v*(qx-cx)+u*(ex-qx),ty=v*(qy-cy)+u*(ey-qy),tl=hypot(tx,ty)||1;
        const o=A*min(1,u*4)*(1-pull*u**5)*(noise(u*5+k*31+t*1.3)*.75+noise(u*15+k*17-t*3.4)*.36+noise(u*42+k*7+t*9)*.13);
        P.push(x-ty/tl*o,y+tx/tl*o);
      }
      if(life<1)P.length=max(4,floor(S*life*(2-life)+1)*2);
      const col=C[k%n],w1=(1+.5*noise(k*4+t*2))*(1+q*1.1)*(1+1.1*Math.exp(-max(0,boom-1.1)/2));
      const stroke=(P,z)=>{g.strokeStyle=col;line(g,P);
        g.globalAlpha=dark?.08:.09;g.lineWidth=14*z;g.stroke();g.globalAlpha=dark?.18:.2;g.lineWidth=6*z;g.stroke();
        g.globalCompositeOperation='source-over';g.globalAlpha=1;g.lineWidth=2.4*z*w1;g.stroke();
        if(dark){g.strokeStyle='#fff';g.globalAlpha=.4;g.lineWidth=.7*z;g.stroke();g.globalCompositeOperation='lighter'}};
      stroke(P,1);
      if(life===1)for(let b=0;b<2;b++){
        const i=(14+b*13+floor(noise(k*3+b*8+floor(t*3+k))*6))*2,B=[P[i],P[i+1]];
        let an=atan2(P[i+3]-P[i+1],P[i+2]-P[i])+(b?.75:-.75);
        for(let j=0;j<7;j++){an+=noise(j*2.3+k*11+b*50+t*3)*.55;const l=U*.02*(1-j/9);B.push(B.at(-2)+cos(an)*l,B.at(-1)+sin(an)*l)}
        stroke(B,.5);
      }
      // root-like tendrils forking off each bolt, white-hot at night
      if(life===1){g.strokeStyle=dark?'#fff':col;
        for(let b=0;b<5;b++){const i=(5+b*8+(k*3)%5)*2;if(i+3>=P.length)break;let x=P[i],y=P[i+1],an=atan2(P[i+3]-y,P[i+2]-x)+(b%2?.6:-.6)*(1+.4*noise(k+b*3));
          for(let j=0;j<9;j++){an+=noise(j*1.7+k*13+b*37+t*.9)*.5;const l=U*.021,X=x+cos(an)*l,Y=y+sin(an)*l;
            g.globalAlpha=(dark?.5:.75)*(1-j/9);g.lineWidth=mix(2,.5,j/9);g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);
            if(j===3||j===6){const s=j===3?1:-1;g.moveTo(X,Y);g.lineTo(X+cos(an+s*.7)*l*1.5,Y+sin(an+s*.7)*l*1.5);g.lineTo(X+cos(an+s*.5)*l*2.6,Y+sin(an+s*.5)*l*2.6)}
            g.stroke();x=X;y=Y}}}
    }
    g.globalAlpha=1;
    const orb=(x,y,r,a,o)=>{const f=g.createRadialGradient(x,y,0,x,y,r);
      f.addColorStop(0,dark?`rgba(255,255,255,${a})`:`rgba(${o},${a})`);f.addColorStop(.25,dark?`rgba(${o},${a*.7})`:`rgba(${o},${a*.55})`);f.addColorStop(1,`rgba(${o},0)`);
      g.fillStyle=f;g.beginPath();g.arc(x,y,r,0,TAU);g.fill()};
    if(life>0)orb(cx,cy,U*.16*life*(1+.08*noise(t*6)),1,glow);
    if(on>.02)orb(m.x,m.y,U*(.17+q*.22)*(1+.12*noise(t*8)),on,glow);
    g.globalCompositeOperation='source-over';
    if(q>.02){ // twelve blocks fill round the cursor while you hold
      const R=U*.17;for(let i=0;i<12;i++){const a=i/12*TAU-PI/2,lit=i<q*12;g.fillStyle=lit?(dark?'#fff':'#111'):(dark?'rgba(255,255,255,.25)':'rgba(0,0,0,.2)');const s=lit?9:5;g.fillRect(m.x+cos(a)*R-s/2,m.y+sin(a)*R-s/2,s,s)}}
    if(boom<1.6){
      const k=boom/1.1;
      if(boom<.35){g.globalAlpha=(1-boom/.35)*.75;g.fillStyle=`rgb(${glow})`;g.fillRect(0,0,w,h);g.globalAlpha=1}
      if(k<1){g.fillStyle=dark?'#fff':'#111';g.globalAlpha=1-k;const R=D*1.3*(1-(1-k)**3);for(let i=0;i<72;i++){const a=i/72*TAU,s=10*(1-k)+2;g.fillRect(cx+cos(a)*R-s/2,cy+sin(a)*R-s/2,s,s)}g.globalAlpha=1}
      for(const s of sparks){s.a-=dt;if(s.a<=0)continue;const f=Math.exp(-dt*1.9);s.vx*=f;s.vy*=f;s.x+=s.vx*dt;s.y+=s.vy*dt;g.fillStyle=s.c;g.globalAlpha=min(1,s.a*2);g.fillRect(s.x|0,s.y|0,s.s+abs(s.vx)*.03,s.s)}
      g.globalAlpha=1;
    }
  };
  panel('plasma',{size,draw,hold:next});
}

/* ---------- 3. bingo: twelve flower chips ---------- */
{
  /* Twelve flat flowers in one ink, all seen from above like medallions set in a floor.
     Each draws in a unit circle, tip at about .84. cut() snips shapes away;
     lay() overlaps petals with a clean gap between neighbours. */
  const FL=(()=>{
    const P=d=>new Path2D(d);
    const cut=(g,fn)=>{g.save();g.globalCompositeOperation='destination-out';fn();g.restore()};
    const dot=(g,x,y,r)=>{g.beginPath();g.arc(x,y,r,0,TAU);g.fill()};
    const line=(g,d,w)=>{g.lineWidth=w;g.stroke(P(d))};
    const lay=(g,n,d,{off=0,gap=.05,k=i=>1,w=.05,rib=0}={})=>{for(let i=0;i<n;i++){g.save();g.rotate((i+off)/n*TAU+hash(i*3.1+n)*w);const z=k(i)*(1+hash(i*5.3+n)*.04);g.scale(z,z);if(gap)cut(g,()=>line(g,d,gap*2));g.fill(P(d));if(rib)cut(g,()=>line(g,rib,.035));g.restore()}};
    const at=(g,x,y,z,a,fn)=>{g.save();g.translate(x,y);g.rotate(a);g.scale(z,z);fn(g);g.restore()};
    const ruffle=(g,r,n,amp,ph)=>{g.beginPath();for(let i=0;i<=180;i++){const a=i/180*TAU,q=r*(1+amp*abs(sin(a*n/2+ph))+.03*sin(a*3+ph));g.lineTo(cos(a)*q,sin(a)*q)}g.closePath()};
    const arc=(g,r,a,b,w)=>{g.lineWidth=w;g.beginPath();g.arc(0,0,r,a,b);g.stroke()};
    const floret=g=>{lay(g,5,'M0 0C.5 -.2 .52 -.96 0 -.96C-.52 -.96 -.5 -.2 0 0Z',{gap:.05});cut(g,()=>dot(g,0,0,.2))};
    const violet=g=>{lay(g,5,'M0 0C.46 -.3 .6 -.8 .3 -.94C.16 -1 .04 -.92 0 -.82C-.04 -.92 -.16 -1 -.3 -.94C-.6 -.8 -.46 -.3 0 0Z',{gap:.06,k:i=>i===2||i===3?1.06:.86});cut(g,()=>{dot(g,0,0,.15);line(g,'M0 .1L0 .5M-.1 .1L-.2 .42M.1 .1L.2 .42',.05)})};
    return [
      // frilled carnation
      {d:g=>{ruffle(g,.72,15,.16,0);g.fill();cut(g,()=>{g.lineWidth=.05;ruffle(g,.49,11,.17,1);g.stroke();ruffle(g,.27,7,.22,2);g.stroke();for(let i=0;i<15;i++){g.save();g.rotate(i/15*TAU+.2);line(g,'M0 -.64L0 -.73',.035);g.restore()}dot(g,0,0,.07)})}},
      // aster
      {d:g=>{lay(g,18,'M0 -.1C.1 -.3 .13 -.84 0 -.84C-.13 -.84 -.1 -.3 0 -.1Z',{gap:.022});cut(g,()=>dot(g,0,0,.29));dot(g,0,0,.22)}},
      // star lily
      {d:g=>{const d='M0 0C.3 -.22 .28 -.52 0 -.86C-.28 -.52 -.3 -.22 0 0Z',rib='M0 -.24L0 -.6';lay(g,3,d,{gap:.03,rib});lay(g,3,d,{off:.5,gap:.045,rib});cut(g,()=>dot(g,0,0,.11));dot(g,0,0,.055)}},
      // phlox cluster
      {d:g=>{for(let i=0;i<6;i++){const a=i/6*TAU+.2;at(g,cos(a)*.55,sin(a)*.55,.285,i*1.3,floret)}at(g,0,0,.285,.4,floret)}},
      // columbine: loose, separate petals
      {d:g=>{lay(g,6,'M0 -.17C.22 -.34 .2 -.58 0 -.86C-.2 -.58 -.22 -.34 0 -.17Z',{gap:0,k:i=>i%2?.8:1,w:.14});dot(g,0,0,.07)}},
      // anemone with the big dark eye
      {d:g=>{const d='M0 0C.3 -.2 .42 -.66 .22 -.82C.14 -.86 .1 -.78 .03 -.8C-.05 -.86 -.14 -.84 -.22 -.78C-.42 -.62 -.3 -.2 0 0Z';lay(g,8,d,{gap:.03});cut(g,()=>dot(g,0,0,.36));dot(g,0,0,.23);for(let i=0;i<16;i++)dot(g,cos(i/16*TAU)*.295,sin(i/16*TAU)*.295,.025)}},
      // narcissus
      {d:g=>{lay(g,6,'M0 0C.5 -.24 .44 -.6 0 -.86C-.44 -.6 -.5 -.24 0 0Z',{gap:.026});cut(g,()=>{ruffle(g,.27,10,.14,0);g.fill()});ruffle(g,.21,10,.14,0);g.fill();cut(g,()=>dot(g,0,0,.11))}},
      // ranunculus: rings of closed petals
      {d:g=>{const d='M0 0C.5 -.1 .66 -.62 .4 -.8C.2 -.9 -.2 -.9 -.4 -.8C-.66 -.62 -.5 -.1 0 0Z';[[1,6,0],[.74,5,.3],[.51,5,.75],[.3,3,.2]].forEach(([z,n,off])=>at(g,0,0,z,0,g=>{cut(g,()=>{ruffle(g,.8,n,.06,off);g.fill()});lay(g,n,d,{off,gap:.032/z,w:.03})}))}},
      // cabbage rose: dabs between folded petals
      {d:g=>{ruffle(g,.7,7,.2,.4);g.fill();cut(g,()=>{[[.62,7,.24,.1],[.43,6,.23,.095],[.25,4,.2,.08]].forEach(([r,n,l,w],k)=>{for(let i=0;i<n;i++){g.save();g.rotate((i+k*.45)/n*TAU+hash(i+k*9)*.1);g.translate(0,-r);g.rotate(.2);g.fill(P(`M${-l} .05C${-l*.4} ${-w*1.3} ${l*.4} ${-w*1.3} ${l} .05C${l*.4} ${-w*.2} ${-l*.4} ${-w*.2} ${-l} .05Z`));g.restore()}});dot(g,.02,0,.06)})}},
      // spider lily
      {d:g=>{lay(g,6,'M0 0C.1 -.2 .02 -.46 .12 -.62C.18 -.74 .3 -.8 .42 -.74C.32 -.72 .28 -.62 .24 -.5C.18 -.3 .1 -.12 0 0Z',{gap:0,w:.08});for(let i=0;i<6;i++){g.save();g.rotate((i+.62)/6*TAU);line(g,'M0 -.05C.02 -.3 -.04 -.5 -.06 -.7',.028);dot(g,-.06,-.74,.05);g.restore()}dot(g,0,0,.09)}},
      // violets
      {d:g=>{[[-.36,-.3,.46,-.35],[.4,-.16,.44,.5],[-.1,.42,.44,.1]].forEach(([x,y,z,a])=>at(g,x,y,z,a,violet));for(const [x,y,r] of[[.14,-.68,.075],[.52,.44,.085],[-.66,.24,.075]])dot(g,x,y,r)}},
      // star-eyed periwinkle
      {d:g=>{lay(g,5,'M0 -.06C.16 -.2 .46 -.46 .36 -.66C.28 -.8 .12 -.76 0 -.88C-.12 -.76 -.28 -.8 -.36 -.66C-.46 -.46 -.16 -.2 0 -.06Z',{gap:.03,w:.02});cut(g,()=>{g.beginPath();for(let i=0;i<10;i++){const a=i/10*TAU-PI/2,r=i%2?.1:.34;g.lineTo(cos(a)*r,sin(a)*r)}g.fill()});dot(g,0,0,.06)}}
    ]})();
  const art={},stamp=(i,ink)=>art[i+ink]||=(()=>{const v=document.createElement('canvas');v.width=v.height=320;const g=v.getContext('2d');g.translate(160,160);g.scale(158,158);g.fillStyle=g.strokeStyle=ink;g.lineCap=g.lineJoin='round';FL[i].d(g);return v})();
  const rnd=seeded(77),nums=[0,1,2,3,4].map(c=>Array.from({length:15},(_,i)=>i+1+c*15).sort(()=>rnd()-.5).slice(0,5));
  const five=[0,1,2,3,4],LINES=[...five.map(r=>five.map(c=>r*5+c)),...five.map(c=>five.map(r=>r*5+c)),five.map(i=>i*6),five.map(i=>4+i*4)];
  const chips=FL.map((f,i)=>({f,id:i,l:0,lv:0,to:0,wait:0,at:0,gx:0,gy:0,ord:i,spin:i,sv:.35,pop:0}));
  // the ring the flowers form round the garden: B2-4, I1 I5, N1 N5, G1 G5, O2-4, listed clockwise from B4
  const RING=[15,10,5,1,2,3,9,14,19,23,22,21];
  let phase='spiral',winAt=Infinity,clock=0,shut=false,OPEN=4;
  const ease=x=>{x=max(0,min(1,x));return x*x*(3-2*x)};
  const inCentre=p=>{const hh=p.h*.17,cw=p.w/5,ch=(p.h-hh)/5;return abs(p.m.x-p.w/2)<cw/2&&abs(p.m.y-hh-ch*2.5)<ch/2};
  const inLid=p=>{const hh=p.h*.17,cw=p.w/5,ch=(p.h-hh)/5;return hypot(p.m.x-p.w/2,p.m.y-hh-ch*2.5)<min(cw,ch)*1.4};
  const enter=p=>{
    phase='enter';clock=0;shut=false;inside=want=0;plant(p);
    const at=i=>[i%5-2,floor(i/5)-2],by=[...chips].sort((a,b)=>{const A=at(a.at),B=at(b.at);return atan2(A[1],A[0])-atan2(B[1],B[0])});
    const ring=[...RING].sort((a,b)=>{const A=at(a),B=at(b);return atan2(A[1],A[0])-atan2(B[1],B[0])});
    let best=0,cost=Infinity;for(let o=0;o<12;o++){const c=by.reduce((s,c,i)=>{const A=at(c.at),B=at(ring[(i+o)%12]);return s+hypot(A[0]-B[0],A[1]-B[1])**2},0);if(c<cost){cost=c;best=o}}
    by.forEach((c,i)=>{c.at=ring[(i+best)%12];c.ord=(i+best)%12});return 620};
  const click=p=>{
    if(phase==='enter'){
      if(!shut&&clock<OPEN+2.4)return;                   // let the opening play out
      if(want){want=0;return 90}                          // step back out of the garden
      if(clock>OPEN+2.4&&!shut&&inLid(p)){want=1;return 90}    // step in: it fills the panel
      if(!shut){shut=true;winAt=Infinity;clock=min(clock,6.6);}return 200}
    if(phase==='dealt'&&T>=winAt&&inCentre(p))return enter(p);
    winAt=Infinity;
    if(phase==='dealt'){phase='spiral';chips.forEach((c,i)=>{c.wait=i*.055;c.next=0});return 120}
    phase='dealt';
    // fair deal: Fisher-Yates over the 24 numbered squares. FREE (12) is always covered, as on a real card
    const sq=Array.from({length:25},(_,i)=>i).filter(i=>i!==12);
    for(let i=sq.length-1;i>0;i--){const j=random()*(i+1)|0;[sq[i],sq[j]]=[sq[j],sq[i]]}
    chips.forEach((c,i)=>{c.at=sq[i];c.gx=c.at%5;c.gy=floor(c.at/5);c.wait=i*.055;c.next=1});
    const on=new Set([12,...chips.map(c=>c.at)]);if(LINES.some(l=>l.every(i=>on.has(i))))winAt=T+1.6;
    return 130};
  const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),blend=(a,b,k)=>{const A=rgb(a),B=rgb(b);return `rgb(${A.map((v,i)=>mix(v,B[i],k)|0)})`};
  const FONT='"Alfa Slab One",Rockwell,serif';
  const GOLD=['#7a4a00','#b87408','#e3a21a','#ffcf4a','#fff0b0'];
  const bloom=(g,x,y,r,c)=>{g.fillStyle=c;for(let i=0;i<5;i++){const a=i/5*TAU;g.beginPath();g.arc(x+cos(a)*r*.6,y+sin(a)*r*.6,r*.5,0,TAU);g.fill()}g.fillStyle='#ffd23f';g.beginPath();g.arc(x,y,r*.34,0,TAU);g.fill()};
  /* The garden is painted once to its own canvas in units of its height: x -.9 to .9, y 0 to 1.
     A ring of columns seen from inside: angle a runs round the back, near() gives its scale */
  const VW=1.8;let plots=null,inside=0,want=0;
  const near=a=>1/(1+.9*sin(a)),ringX=a=>.85*cos(a)*near(a),topY=a=>.52-.35*near(a),footY=a=>.52+.19*near(a);
  const PX=2,BAYER=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
  // one copy at the size of the opening, one for the full panel, so a garden pixel matches the other panels' pixels
  const plant=p=>{const cell=min(p.w/5,p.h*.83/5);plots=[cell*2.8*1.01,max(p.h,p.w/VW)*1.01].map(S=>{const c=paint(S/PX),b=document.createElement('canvas');b.width=c.width;b.height=c.height;return {S,c,b}})};
  const crush=(g,W,H)=>{const im=g.getImageData(0,0,W,H),d=im.data,q=255/7;for(let y=0;y<H;y++)for(let x=0;x<W;x++){const o=(BAYER[(y&3)*4+(x&3)]/16-.47)*q*.8,i=(y*W+x)*4;for(let c=0;c<3;c++)d[i+c]=Math.round((d[i+c]+o)/q)*q}g.putImageData(im,0,0)};
  const paint=H=>{
    const k=1,c=document.createElement('canvas');c.width=Math.ceil(H*VW);c.height=Math.ceil(H);
    const g=c.getContext('2d',{willReadFrequently:true}),R=seeded(2024);g.scale(H*k,H*k);g.translate(VW/2,0);g.lineCap='round';g.lineJoin='round';
    const lg=(x0,y0,x1,y1,...C)=>{const f=g.createLinearGradient(x0,y0,x1,y1);C.forEach((c,i)=>f.addColorStop(i/(C.length-1),c));return f};
    const oval=(x,y,a,b,f)=>{g.fillStyle=f;g.beginPath();g.ellipse(x,y,a,b,0,0,TAU);g.fill()};
    const glow=(x,y,r,c,a)=>{const f=g.createRadialGradient(x,y,0,x,y,r);f.addColorStop(0,`rgba(${c},${a})`);f.addColorStop(1,`rgba(${c},0)`);g.fillStyle=f;g.fillRect(x-r,y-r,r*2,r*2)};
    // night sky
    g.fillStyle=lg(0,0,0,.6,'#1b0a57','#3f1a9a','#8a48d0','#d79ae6');g.fillRect(-.9,0,1.8,1);
    for(let i=0;i<170;i++){g.fillStyle='#fff';g.globalAlpha=.3+R()*.7;g.beginPath();g.arc((R()-.5)*1.8,R()*.42,.0008+R()*.0017,0,TAU);g.fill()}g.globalAlpha=1;
    // weeping willows beyond the wall
    for(let i=0;i<15;i++){const x=-.9+i*.128+R()*.03,y=.3+R()*.05,r=.075+R()*.035;oval(x,y+.03,r,r*.8,i%2?'#17505f':'#1c6468');
      for(let j=0;j<26;j++){const u=(j/25-.5)*2,X=x+u*r,Y=y+.03-Math.sqrt(1-u*u)*r*.5,l=.1+R()*.1;g.strokeStyle=['#1f7a70','#2f9a78','#5fb85a','#a9d44e'][R()*4|0];g.globalAlpha=.8;g.lineWidth=.0035;g.beginPath();g.moveTo(X,Y);g.quadraticCurveTo(X+u*.02,Y+l*.5,X+u*.018,Y+l);g.stroke()}g.globalAlpha=1}
    // outer arcade, paler with distance
    for(let i=0;i<13;i++){const x=(i-6)*.142,W=.052,y=.3,b=.56;g.fillStyle=lg(x-W,0,x+W,0,'#a87fa8','#e8c7a8','#b98d95');g.beginPath();g.moveTo(x-W,b);g.lineTo(x-W,y+.03);g.quadraticCurveTo(x-W,y-.022,x,y-.026);g.quadraticCurveTo(x+W,y-.022,x+W,y+.03);g.lineTo(x+W,b);
      g.lineTo(x+W*.56,b);g.lineTo(x+W*.56,y+.06);g.arc(x,y+.06,W*.56,0,PI,true);g.lineTo(x-W*.56,b);g.closePath();g.fill();g.fillStyle='#f6dfc0';g.fillRect(x-W*1.1,y+.028,W*2.2,.008)}
    // terraces of stone and clipped hedge
    [['#c99b55',.545],['#2f7d3a',.558],['#e6c27a',.583],['#3f9440',.596],['#f0d392',.62]].forEach(([c,y])=>{g.fillStyle=c;g.beginPath();g.moveTo(-.9,y+.045);g.quadraticCurveTo(0,y-.045,.9,y+.045);g.lineTo(.9,1);g.lineTo(-.9,1);g.fill()});
    for(let i=0;i<11;i++){const x=(i-5)*.165,y=.572+.022*(x/.9)**2*2;glow(x,y,.045,'255,244,200',.8);oval(x,y,.0095,.0095,'#fffdf0')}
    // stone rim and lawn
    oval(0,.83,.98,.235,lg(0,.6,0,1,'#e2b45c','#ffe9ae'));oval(0,.84,.93,.215,lg(0,.62,0,1,'#3f9a34','#7fcc42','#b2e45c'));
    for(let i=0;i<900;i++){const a=R()*TAU,d=Math.sqrt(R()),x=cos(a)*d*.91,y=.84+sin(a)*d*.205;if(y>1)continue;g.strokeStyle=R()<.5?'#a6dd55':'#4aa336';g.globalAlpha=.5;g.lineWidth=.0016;g.beginPath();g.moveTo(x,y);g.lineTo(x+(R()-.5)*.004,y-.006-R()*.006);g.stroke()}g.globalAlpha=1;
    const column=(x,t,b,W)=>{const f=lg(x-W,0,x+W,0,'#8f5f22','#f4cf7c','#fff0bf','#c28a38','#7a4d1b');g.fillStyle=f;g.fillRect(x-W*.78,t,W*1.56,b-t);
      g.strokeStyle='rgba(110,66,18,.35)';g.lineWidth=W*.12;for(const q of[-.42,-.12,.18,.46]){g.beginPath();g.moveTo(x+q*W,t+W*1.4);g.lineTo(x+q*W,b-W);g.stroke()}
      g.fillStyle=f;g.fillRect(x-W*1.45,t,W*2.9,W*.7);g.fillRect(x-W*1.1,t+W*.7,W*2.2,W*.5);g.fillRect(x-W*1.15,b-W*1.1,W*2.3,W*.6);g.fillRect(x-W*1.5,b-W*.55,W*3,W*.7);
      for(const q of[-1,1]){g.strokeStyle='#a87428';g.lineWidth=W*.2;g.beginPath();g.arc(x+q*W*1.15,t+W*.85,W*.32,0,TAU);g.stroke()}};
    const A0=.12,A1=PI-.12,arcs=(from,to,n,fn)=>{for(let i=0;i<=n;i++)fn(mix(from,to,i/n),i)};
    // the ring: slender columns, far ones first
    const posts=[];arcs(A0,A1,12,a=>posts.push(a));posts.sort((a,b)=>near(a)-near(b)).forEach(a=>{if(abs(abs(a-PI/2)-.9)<.13)return;const n=near(a);oval(ringX(a),footY(a),.034*n,.009*n,'rgba(30,70,20,.35)');column(ringX(a),topY(a),footY(a),.0165*n)});
    // beam
    const beam=(o,W,c)=>{g.fillStyle=c;g.beginPath();arcs(A0-.1,A1+.1,60,(a,i)=>g[i?'lineTo':'moveTo'](ringX(a),topY(a)+o*near(a)));arcs(A1+.1,A0-.1,60,a=>g.lineTo(ringX(a),topY(a)+(o+W)*near(a)));g.fill()};
    beam(-.022,.034,'#b98236');beam(-.022,.014,'#ffe3a0');
    // hanging wisteria: long green and yellow strands under a thick pink crown
    arcs(A0-.1,A1+.1,230,a=>{const n=near(a),x=ringX(a)+(R()-.5)*.008,y=topY(a),l=(.05+R()*.11)*n;for(let j=0;j<9;j++){const u=j/9;g.fillStyle=['#2f7d2c','#5fae35','#9fd13c','#e6e84a'][min(3,(u*2.6+R()*1.6)|0)];g.beginPath();g.ellipse(x+(R()-.5)*.009*n,y+u*l,.0036*n*(1.25-u*.6),.0085*n,(R()-.5)*.7,0,TAU);g.fill()}});
    arcs(A0-.1,A1+.1,520,a=>{const n=near(a),h=R();g.fillStyle=['#a32a9c','#c93fb4','#e868c8','#ff9be0','#ffc9ee'][min(4,(h*3.2+R()*2)|0)];g.beginPath();g.arc(ringX(a)+(R()-.5)*.012,topY(a)-(h*.05-.012)*n,(.006+R()*.005)*n,0,TAU);g.fill()});
    // two great arches on stepped golden daises
    for(const a of[PI/2-.9,PI/2+.9]){const x=ringX(a),b=footY(a)+.02,t=topY(a)-.055,W=.088,f=lg(x-W,0,x+W,0,'#a87028','#ffe09a','#e0ab55','#fff0c2','#9a6424');
      oval(x+.01,b+.045,.2,.047,'rgba(25,70,20,.35)');
      [[.185,.043,.03],[.15,.034,.014],[.115,.026,-.002]].forEach(([q,r,o])=>{oval(x,b+o+.014,q,r,'#a8732b');oval(x,b+o,q,r,lg(x-q,0,x+q,0,'#e2b058','#fff0bd','#dba648'))});
      glow(x,t+.12,.17,'255,226,140',.75);
      g.fillStyle='#6b3fa8';g.globalAlpha=.35;g.fillRect(x-.045,t+.09,.09,b-t-.1);g.globalAlpha=1;
      for(const q of[-1,1]){column(x+q*W*.86,t+.1,b,.021);column(x+q*W*.5,t+.105,b-.004,.013)}
      g.fillStyle=f;g.beginPath();g.moveTo(x-W*1.2,t+.1);g.lineTo(x-W*1.2,t+.052);g.lineTo(x-W,t+.05);g.quadraticCurveTo(x-W*.9,t-.03,x,t-.034);g.quadraticCurveTo(x+W*.9,t-.03,x+W,t+.05);g.lineTo(x+W*1.2,t+.052);g.lineTo(x+W*1.2,t+.1);g.lineTo(x+W*.52,t+.1);g.arc(x,t+.1,W*.52,0,PI,true);g.closePath();g.fill();
      g.strokeStyle='#8d5c20';g.lineWidth=.003;g.beginPath();g.moveTo(x-W*1.2,t+.055);g.lineTo(x+W*1.2,t+.055);g.moveTo(x-W*.62,t+.1);g.arc(x,t+.1,W*.62,PI,0);g.stroke();g.strokeStyle='#fff3c8';g.lineWidth=.004;g.beginPath();g.moveTo(x-W*.94,t+.044);g.quadraticCurveTo(x-W*.84,t-.022,x,t-.027);g.quadraticCurveTo(x+W*.84,t-.022,x+W*.94,t+.044);g.stroke();
      glow(x,t+.105,.075,'255,248,205',1);oval(x,t+.105,.017,.017,'#fffef2')}
    // golden topiary in stone pots
    const tree=(x,b,z)=>{oval(x,b,.03*z,.008*z,'rgba(25,70,20,.4)');g.strokeStyle='#7a4a1c';g.lineWidth=.0065*z;g.beginPath();g.moveTo(x,b-.02*z);g.quadraticCurveTo(x+.004*z,b-.07*z,x,b-.12*z);g.stroke();
      g.fillStyle=lg(x-.02*z,0,x+.02*z,0,'#b98b50','#fff0cc','#a87a42');g.beginPath();g.moveTo(x-.021*z,b-.034*z);g.lineTo(x+.021*z,b-.034*z);g.lineTo(x+.014*z,b);g.lineTo(x-.014*z,b);g.fill();
      oval(x,b-.155*z,.056*z,.048*z,'#8f6510');for(let i=0;i<230;i++){const a=R()*TAU,d=Math.sqrt(R()),u=cos(a)*d,v=sin(a)*d,lit=(-v+u*.4+1)/2+R()*.35;g.fillStyle=['#a87612','#d9a01f','#f7c93a','#ffe67a','#fffbe0'][max(0,min(4,(lit*4.2)|0))];g.beginPath();g.ellipse(x+u*.06*z,b-.155*z+v*.052*z,.0062*z,.0042*z,R()*3,0,TAU);g.fill()}};
    tree(-.2,.685,.85);tree(.2,.685,.85);tree(-.68,.83,1.35);tree(.68,.83,1.35);tree(-.335,.9,1.35);tree(.335,.9,1.35);
    // the flower medallion set into the lawn
    g.save();g.translate(0,.815);g.scale(1,.34);oval(0,0,.182,.182,'#b77a5c');oval(0,0,.174,.174,'#f6cdb8');
    for(let i=0;i<12;i++){g.save();g.rotate(i/12*TAU);g.fillStyle=i%2?'#eeb3a4':'#fbe0cd';g.beginPath();g.moveTo(0,0);g.arc(0,0,.168,-PI/12,PI/12);g.fill();g.restore()}
    g.strokeStyle='#fff4ea';g.lineWidth=.004;for(const r of[.168,.1,.045]){g.beginPath();g.arc(0,0,r,0,TAU);g.stroke()}
    for(let i=0;i<12;i++){const a=i/12*TAU+(i%2?.26:0),r=i%2?.073:.134,x=cos(a)*r,y=sin(a)*r;oval(x,y,.023,.023,'#fff');bloom(g,x,y,.017,['#ff6fb5','#7a6bff','#ff9ccf','#c46bff','#ff5a6e','#5fa8ff'][i%6])}
    oval(0,0,.03,.03,'#ffe9a0');g.restore();glow(0,.815,.2,'255,225,235',.35);
    // near columns frame the view on wide screens
    column(-.83,.05,1.02,.036);column(.83,.05,1.02,.036);
    glow(0,.62,.7,'255,214,120',.16);
    crush(g,c.width,c.height);return c;
  };
  const garden=(g,S,t)=>{ // S = height on screen, origin at the middle of the scene
    if(!plots)return;const [a,b]=plots,P=S-a.S<(b.S-a.S)*.25?a:b,out=g,W=P.b.width,H=P.b.height;
    g=P.b.getContext('2d');g.setTransform(1,0,0,1,0,0);g.drawImage(P.c,0,0);g.save();g.scale(H,H);g.translate(VW/2,0);
    for(let i=0;i<24;i++){const a=.5+.5*sin(t*(1+abs(hash(i)))*1.6+i*4),x=hash(i*3.7)*.85,y=.02+abs(hash(i*5.1))*.24;g.globalAlpha=a;g.fillStyle='#fff';g.fillRect(x-.0008,y-.006*a,.0016,.012*a);g.fillRect(x-.006*a,y-.0008,.012*a,.0016)}
    // vines hanging closest to us sway
    for(let v=0;v<27;v++){const x0=mix(-.88,.88,v/26),len=.05+.075*abs(hash(v*3))+.09*abs(x0),n=11;
      for(let k=0;k<n;k++){const u=k/n,x=x0+sin(t*.9+v*.8+u*1.6)*.014*u,y=u*len;g.globalAlpha=1;g.fillStyle=k<2?['#c93fb4','#ff9be0'][v%2]:['#2c6f2a','#4f9c32','#8cc63a','#dfe64a'][min(3,(u*3+(v+k)%2)|0)];
        for(const q of[-1,1]){g.beginPath();g.ellipse(x+q*.006,y,.0085*(1.1-u*.6),.0042,q*.7,0,TAU);g.fill()}}}
    // petals and gold dust in the air
    for(let i=0;i<34;i++){const u=(abs(hash(i*2.7))+t*(.03+.04*abs(hash(i))))%1,x=hash(i*1.3)*.85+sin(t*.7+i)*.03,y=mix(.25,.98,i%3?u:1-u);g.globalAlpha=sin(u*PI)*.9;g.fillStyle=['#ffd0f0','#ffe88a','#ff9be0'][i%3];g.beginPath();g.ellipse(x,y,.0055,.0028,t+i,0,TAU);g.fill()}
    g.restore();g.globalAlpha=1;
    out.imageSmoothingEnabled=false;out.drawImage(P.b,-S*VW/2,-S/2,S*VW,S);out.imageSmoothingEnabled=true};
  const scan=(g,x,y,w,h)=>{g.fillStyle=dark?'rgba(0,0,0,.24)':'rgba(0,0,40,.09)';for(let k=floor(y/4)*4;k<y+h;k+=4)g.fillRect(x,k,w,1)};
  // a gold rim built from square blocks on a coarse grid
  const rim=(g,x,y,R,z)=>{for(const [c,o,q] of[[GOLD[0],0,z+4],[GOLD[2],0,z],[GOLD[3],-1,z-2]]){g.fillStyle=c;const n=Math.ceil(R*TAU/3);for(let i=0;i<n;i++){const a=i/n*TAU;g.fillRect(Math.round((x+cos(a)*(R+o))/4)*4-q/2,Math.round((y+sin(a)*(R+o))/4)*4-q/2,q,q)}}};
  const draw=(g,w,h,t,dt,m,p)=>{
    if(phase==='enter'){clock=max(0,min(12,clock+dt*(shut?-3.4:1)));
      // closing plays it backwards to the pile-up, then the tokens drift from the centre into the idle spiral
      if(shut&&clock<=OPEN-.25){phase='spiral';chips.forEach(c=>{c.at=-1;c.gx=c.gy=2;c.next=null;c.to=0})}}
    const E=phase==='enter',won=phase==='dealt'&&t>=winAt,dim=E?ease((clock-1.2)/2):0;
    const paper=dark?'#000000':'#ffffff',ink=dark?'#ffbfdc':'#0a1f8f';
    const hh=h*.17,cw=w/5,ch=(h-hh)/5,U=min(w,h),X=w/2,Y=hh+ch*2.5,cell=min(cw,ch);
    p.cv.style.cursor=(won&&inCentre(p))||(E&&!shut&&clock>OPEN+2.4&&(want||inLid(p)))?'pointer':'';
    inside+=(want-inside)*min(1,dt*3.2);if(abs(want-inside)<.002)inside=want;
    g.fillStyle=paper;g.fillRect(0,0,w,h);g.fillStyle=ink;g.fillRect(0,0,w,hh);
    g.textAlign='center';g.textBaseline='middle';g.fillStyle=paper;g.font=`${min(hh*.74,cw*.8)}px ${FONT}`;
    [...'BINGO'].forEach((c,i)=>g.fillText(c,cw*(i+.5),hh*.54));
    g.fillStyle=ink;
    for(let i=1;i<5;i++){g.fillRect(cw*i-1,hh,2,h-hh);g.fillRect(0,hh+ch*i-1,w,2)}
    const fs=cell*.46;g.font=`${fs}px ${FONT}`;g.globalAlpha=1-dim*.8;
    for(let x=0;x<5;x++)for(let y=0;y<5;y++)if(x!==2||y!==2){const c=chips.find(c=>c.at===y*5+x);g.globalAlpha=(1-dim*.8)*(c?1-.8*max(0,min(1,c.l)):1);g.fillText(nums[x][y],cw*(x+.5),hh+ch*(y+.53))} // a number ghosts back under a landed tile
    g.globalAlpha=1;
    g.fillStyle=dark?'rgba(0,0,0,.24)':'rgba(0,0,40,.06)';for(let y=0;y<h;y+=4)g.fillRect(0,y,w,1); // scanlines on the card only, so the tiles stay smooth
    // gold glitter: one burst as the lid opens, then a slow shimmer drifting off the rim. It stays under the tiles
    if(E&&clock>OPEN){const show=min(1,(clock-OPEN)*2),far=hypot(w,h)*.5,R=cell*1.4,tone=dark?['#ffcf4a','#fff0b0','#e3a21a','#ffe27a']:['#d99a12','#ffc42e','#b87408','#f0b429'];
      const spark=(x,y,z,c,a)=>{const q=v=>Math.round(v/2)*2,l=max(4,q(z));x=q(x);y=q(y);g.globalAlpha=a;g.fillStyle=c;g.fillRect(x-1,y-l,2,l*2);g.fillRect(x-l,y-1,l*2,2);if(l>5)g.fillRect(x-3,y-3,6,6)};
      for(let i=0;i<620;i++){const a=hash(i*1.9)*PI,v=abs(hash(i*4.3)),burst=i<190,u=burst?(clock-OPEN)/(1.3+v*1.4):(v+t*(.05+.07*abs(hash(i*2.1))))%1;if(u>=1)continue;
        const d=R*.96+(burst?1-(1-u)**2.4:u)*far*(.2+.8*hash(i*6.1)**2),x=X+cos(a+(burst?0:sin(t*.3+i)*.06))*d,y=Y+sin(a)*d+u*u*U*.05;
        const tw=.5+.5*sin(t*(3+4*v)+i*2.3),al=min(1,1.7*show*tw*(burst?1-u:min(1,u*8)*(1-u)));
        if(i%3)  {g.globalAlpha=al;g.fillStyle=tone[i%4];const z=v>.6?4:2;g.fillRect(Math.round(x/2)*2,Math.round(y/2)*2,z,z)}
        else spark(x,y,U*(.012+.02*v)*(.6+.4*tw),tone[i%4],al)}
      g.globalAlpha=1}
    // the middle square: FREE, then ENTER. It gives way once every token has piled onto it, and the garden whirls out from there
    const open=E?ease((clock-OPEN)/2.2):0,gone=E?ease((clock-OPEN+.25)/.35):0,Rd=cell*1.4*open;
    if(gone<1){const hx=cw/2-min(6,cw*.06),hy=ch/2-6,beat=(won?1+.05*sin(t*5):1)*(1-gone);
      g.save();g.translate(X,Y);g.scale(beat,beat);
      g.fillStyle=won||E?blend('#ffc42e','#ffe99a',.5+.5*sin(t*5)):ink;g.fillRect(-hx,-hy,hx*2,hy*2);
      const word=won||E?'ENTER':'FREE';let z=fs*.95;g.font=`${z}px ${FONT}`;const wide=g.measureText(word).width;z*=min(1,cw*.78/wide);g.font=`${z}px ${FONT}`;
      g.fillStyle=won||E?'#3a1f00':paper;g.fillText(word,0,ch*.03);g.restore()}
    if(E){const charge=ease((clock-2.7)/1),q=max(Rd,cell*.5*charge),halo=g.createRadialGradient(X,Y,q*.7,X,Y,q*1.5+1);halo.addColorStop(0,`rgba(255,214,110,${.9*charge})`);halo.addColorStop(1,'rgba(255,214,110,0)');g.fillStyle=halo;g.beginPath();g.arc(X,Y,q*1.5+1,0,TAU);g.fill()}
    if(Rd>1){
      g.save();g.beginPath();g.arc(X,Y,Rd,0,TAU);g.clip();g.save();g.translate(X,Y);g.rotate(-(1-open)*TAU*1.25);garden(g,Rd*2.02,t);g.restore();scan(g,X-Rd,Y-Rd,Rd*2,Rd*2);g.restore();
      rim(g,X,Y,Rd,6);
    }
    const R=U*.345;
    chips.forEach((c,i)=>{
      if(c.next!=null&&(c.wait-=dt)<=0){c.to=c.next;c.next=null}
      c.lv+=((c.to-c.l)*70-c.lv*9)*dt;c.l+=c.lv*dt;
      if(E){const k=1-Math.exp(-dt*3.4*min(1,clock*2));c.gx+=(c.at%5-c.gx)*k;c.gy+=(floor(c.at/5)-c.gy)*k}
      const u=(i+t*.22)%12,r=R*.906**(11-u),a=u*.8+t*.1,fade=min(1,u*1.3,(12-u)*1.3);
      let tx=cw*(c.gx+.5),ty=hh+ch*(c.gy+.5);
      if(E){ // out to the ring, swirl into the centre square, then spiral back out as the garden opens
        const inn=ease((clock-2.5-c.ord*.03)/.9),out=ease((clock-OPEN-c.ord*.05)/2),piled=clock>=OPEN-.1,k=piled?out:1-inn,turn=piled?-(1-out)*TAU*1.25:inn*1.6,d=hypot(c.gx-2,c.gy-2)*k,q=atan2(c.gy-2,c.gx-2)+turn; // in squares, so the spiral keeps the card's proportions
        tx=X+cos(q)*d*cw;ty=Y+sin(q)*d*ch;c.k=.3+.7*k}
      const x=mix(w/2+cos(a)*r,tx,c.l),y=mix(h/2+sin(a)*r,ty,c.l);
      const base=max(1,mix(r*.375*mix(.4,1,fade),min(cw,ch)*.46,c.l)),over=m.in&&hypot(m.x-x,m.y-y)<base;
      c.pop+=((over?1:0)-c.pop)*min(1,dt*10);c.sv+=((over?5:.35)-c.sv)*min(1,dt*4);c.spin+=c.sv*dt;
      Object.assign(c,{x,y,r:base*(1+c.pop*.16),a:mix(fade,1,max(0,min(1,c.l))),lit:E?ease((clock-1-c.ord*.09)/.5)*(c.k||1):0});
    });
    // clear glass tiles: almost no body, light caught at the rim, flat one-ink flowers
    for(const c of [...chips].sort((a,b)=>a.r-b.r)){
      const {x,y,r}=c;if(c.a<=.01||r<2)continue;
      const circle=R=>{g.beginPath();g.arc(0,0,R,0,TAU)},radial=(r0,r1,...S)=>{const f=g.createRadialGradient(0,0,r0,0,0,r1);S.forEach(([k,v])=>f.addColorStop(k,v));return f};
      g.save();g.translate(x,y);g.lineJoin='round';g.globalAlpha=c.a;
      if(c.lit>0){const k=c.lit*(.8+.15*sin(t*3+c.ord));g.fillStyle=radial(r*.55,r*1.6,[0,`rgba(255,225,245,${k*(dark?.1:.75)})`],[.4,`rgba(255,${dark?200:140},${dark?235:205},${k*.7})`],[1,'rgba(255,150,205,0)']);circle(r*1.6);g.fill()}
      g.save();g.translate(r*.1,r*.16);g.fillStyle=radial(r*.7,r*1.12,[0,dark?'rgba(255,190,220,.05)':'rgba(20,40,120,.05)'],[.55,dark?'rgba(255,190,220,.12)':'rgba(20,40,120,.17)'],[1,'rgba(20,40,120,0)']);circle(r*1.12);g.fill();g.restore();
      g.fillStyle=dark?radial(0,r,[0,'rgba(255,255,255,.05)'],[.72,'rgba(255,240,248,.08)'],[1,'rgba(255,225,240,.36)']):radial(0,r,[0,'rgba(255,255,255,.2)'],[.72,'rgba(225,236,255,.16)'],[1,'rgba(150,180,240,.4)']);
      circle(r);g.fill();
      g.save();g.rotate(c.spin);g.drawImage(stamp(c.id,dark?'#ffffff':'#000000'),-r*.9,-r*.9,r*1.8,r*1.8);g.restore();
      // thin black edge, then the bright inner bevel and a soft reflection
      if(dark){g.strokeStyle='rgba(255,200,226,.75)';g.lineWidth=max(1,r*.03);circle(r+max(.6,r*.02));g.stroke()}
      g.strokeStyle='#000';g.lineWidth=max(1.4,r*.055);circle(r*.972);g.stroke();
      g.strokeStyle='rgba(255,255,255,.55)';g.lineWidth=max(.8,r*.025);circle(r*.925);g.stroke();
      g.save();circle(r*.92);g.clip();const sh=g.createLinearGradient(-r*.4,-r*.9,r*.1,r*.1);sh.addColorStop(0,'rgba(255,255,255,.3)');sh.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=sh;g.beginPath();g.ellipse(-r*.2,-r*.56,r*.66,r*.36,-.35,0,TAU);g.fill();
      g.fillStyle='rgba(255,255,255,.28)';g.beginPath();g.ellipse(r*.36,r*.7,r*.36,r*.1,-.45,0,TAU);g.fill();g.restore();
      g.restore();
    }
    if(inside>0){ // stepping in: the opening widens until it is the whole panel
      const k=ease(inside),cx=mix(X,w/2,k),cy=mix(Y,h/2,k),R=mix(cell*1.4,hypot(w,h)*.53,k),S=mix(cell*2.8*1.01,max(h,w/VW)*1.01,k);
      g.save();g.beginPath();g.arc(cx,cy,R,0,TAU);g.clip();g.save();g.translate(cx,cy);garden(g,S,t);g.restore();scan(g,0,0,w,h);g.restore();
      if(k<1)rim(g,cx,cy,R,6);
    }
  };
  panel('bingo',{draw,click,size:p=>{if(phase==='enter')plant(p)}});
}

/* ---------- 4. forest: flashlight at night, wand by day ---------- */
{
  const PASTEL=['#fff08a','#b4f7ae','#a3dbff','#ffb8dc','#cfb8ff','#ffd0b8'],GLIT=['#000','#b0115c','#7d0a40','#d81b78','#1a0410'];
  // same trees, two palettes. wood = shade, middle, light
  const DAY={sky:['#8fd8ff','#c9efff','#fff7d6'],far:['#cdeedd','#a4dcbc'],leaf:['#1c8a4a','#34b35a','#6fd45f','#b6ec6a'],wood:['#6b3f2a','#8f5a3a','#b87c4e'],soil:['#86dc68','#2f9f4e'],cap:'#ff5f8f',stem:'#fff3e0'};
  const NIGHT={sky:['#04181c','#0b3539','#125450'],far:['#12484a','#1b6663'],leaf:['#06382d','#0a4f3b','#0e6a4b','#128058'],wood:['#071a1f','#0d2b32','#1c5f64'],soil:['#0a3a30','#041512'],cap:'#ff4fd0',stem:'#19d3ff'};
  const TRACE=['#35ffb0','#19d3ff','#35ffb0','#ff4fd0'],PIX=['#12a565','#1fd68a','#7dffb8'],PAD=40;
  let far,near,fairies=null,was=null,trunks=[],wires=[],glitter=[],tip=null,big=0;const beam={x:null,y:0};
  const make=(p,fn)=>{const c=document.createElement('canvas');c.width=(p.w+PAD*2)*p.d;c.height=(p.h+PAD*2)*p.d;const g=c.getContext('2d');g.scale(p.d,p.d);fn(g,p.w+PAD*2,p.h+PAD*2);return c};
  const wire=(g,P,c)=>{g.lineJoin='miter';g.beginPath();P.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.strokeStyle=c;g.globalAlpha=.22;g.lineWidth=6;g.stroke();g.globalAlpha=1;g.lineWidth=2;g.stroke();
    for(const [x,y] of[P[0],P.at(-1)]){g.fillStyle=c;g.fillRect(x-4,y-4,8,8);g.fillStyle='#000';g.fillRect(x-2,y-2,4,4)}wires.push({P,c})};
  const crew=()=>{if(!fairies)fairies=Array.from({length:18},(_,i)=>({x:random(),y:.1+random()*.75,i,c:PASTEL[i%6],s:12+random()*9,f:15+random()*8,out:0,px:0,dust:[]}));};
  /* R draws the forest and is called in the same order day and night, so every tree matches.
     Q is only for the circuitry, which is simply not there by day. */
  const size=p=>{
    if(was!==null&&was!==dark){glitter=[];fairies?.forEach((q,i)=>{q.x=(i*.618+.07)%1;q.y=.12+.7*((i*.414)%1);q.dust=[]})}
    was=dark;crew();trunks=[];wires=[];
    const N=dark,C=N?NIGHT:DAY,Q=seeded(313);
    const rgb=x=>[1,3,5].map(i=>parseInt(x.slice(i,i+2),16)),band=(A,u)=>{const k=min(A.length-1.001,u*(A.length-1)),i=floor(k),a=rgb(A[i]),b=rgb(A[i+1]);return `rgb(${a.map((v,j)=>mix(v,b[j],k-i)|0)})`}; // flat steps, no smooth gradients
    const puff=(g,R,x,y,r)=>{const B=Array.from({length:11},()=>{const a=R()*TAU,d=Math.sqrt(R())*r;return [cos(a)*d*1.25,sin(a)*d*.7,r*(.36+R()*.26)]});
      C.leaf.forEach((c,i)=>{g.fillStyle=c;for(const [a,b,q] of B){g.beginPath();g.arc(x+a+i*r*.07,y+b-i*r*.09,q*(1-i*.23),0,TAU);g.fill()}});
      if(N)for(const [a,b,q] of B)for(let k=0;k<7;k++){const u=Q()*TAU,d=Q()*q*.95,z=Q()<.25?8:4;g.fillStyle=PIX[Q()*3|0];g.fillRect(Math.round((x+a+cos(u)*d)/6)*6,Math.round((y+b+sin(u)*d)/6)*6,z,z)}};
    far=make(p,(g,w,h)=>{const R=seeded(41);for(let i=0;i<8;i++){g.fillStyle=band(C.sky,i/7);g.fillRect(0,floor(h*.9*i/8),w,h)}
      const sx=w*.78,sy=h*.24;
      if(N){g.strokeStyle='#2fd6b0';g.lineWidth=2;g.setLineDash([6,4]);for(const r of[.065,.09]){g.beginPath();g.arc(sx,sy,h*r,0,TAU);g.stroke()}g.setLineDash([])}
      else{g.fillStyle='#fff3b0';for(const r of[.34,.24,.16,.1]){g.globalAlpha=.32;g.beginPath();g.arc(sx,sy,h*r,0,TAU);g.fill()}g.globalAlpha=1;g.fillStyle='#ffe05c';g.beginPath();g.arc(sx,sy,h*.065,0,TAU);g.fill()}
      [[9,26,.8],[15,44,.84]].forEach(([W,gap,y],z)=>{
        for(let x=R()*30;x<w;x+=gap*(.7+R()*.8)){const q=W*(.7+R()*.6),l=(R()-.5)*14;g.fillStyle=C.far[z];g.beginPath();g.moveTo(x-q*.4+l,0);g.quadraticCurveTo(x-q*.4,h*.5,x-q*.9,h);g.lineTo(x+q*.9,h);g.quadraticCurveTo(x+q*.4,h*.5,x+q*.4+l,0);g.fill();
          if(N){g.save();g.clip();let Y=0;while(Y<h){const L=8+Q()*40;g.fillStyle=Q()<.5?'#2a918a':'#0d3a3d';g.globalAlpha=.35+Q()*.4;g.fillRect(x-q,Y|0,q*2,L);Y+=L+4+Q()*18}g.restore()}}
        g.fillStyle=C.far[z];g.beginPath();g.moveTo(0,h);for(let x=0;x<=w;x+=12)g.lineTo(x,h*y+sin(x*.013+W)*h*.025);g.lineTo(w,h);g.fill();
        for(let x=0;x<w;x+=20){g.beginPath();g.arc(x,h*(.05+R()*.08),16+R()*16,0,TAU);g.fill()}});
      if(!N){g.fillStyle='#fffbe0';for(let i=0;i<5;i++){g.globalAlpha=.2;const x=sx-i*w*.17;g.beginPath();g.moveTo(sx-6,sy);g.lineTo(sx+6,sy);g.lineTo(x+w*.03,h);g.lineTo(x-w*.05,h);g.fill()}g.globalAlpha=1}});
    near=make(p,(g,w,h)=>{const R=seeded(97),gy=x=>h*.85+sin(x*.011+1)*h*.018;
      for(let k=0;k<5;k++){g.fillStyle=band(C.soil,k/4);g.beginPath();g.moveTo(0,h);for(let x=0;x<=w;x+=10)g.lineTo(x,gy(x)+k*h*.03);g.lineTo(w,h);g.fill()}
      if(N){g.strokeStyle='#1fc78a';g.lineWidth=2;for(let k=0,o=1,s=8;k<7;k++,o+=s,s*=1.4){g.globalAlpha=.75;g.beginPath();for(let x=0;x<=w;x+=10)g[x?'lineTo':'moveTo'](x,gy(x)+o);g.stroke()}
        for(let i=-24;i<=24;i++){const x=w/2+i*w*.035;g.globalAlpha=.5;g.beginPath();g.moveTo(x,gy(x));g.lineTo(w/2+i*w*.12,h);g.stroke()}g.globalAlpha=1}
      for(let x=w*.1;x<w-20;x+=100+R()*96){const W=30+R()*24,b=gy(x)+14,l=(R()-.5)*22,[d,m,e]=C.wood;trunks.push({x,W});
        for(let i=0;i<3;i++){const s=(i+(R()<.5?1:0))%2?-1:1,y=h*(.13+R()*.36),L=48+R()*42;g.strokeStyle=m;g.lineCap='round';g.lineWidth=9;g.beginPath();g.moveTo(x,y+18);g.quadraticCurveTo(x+s*L*.55,y+10,x+s*L,y-14);g.stroke();puff(g,R,x+s*L,y-20,27+R()*9);
          if(N)wire(g,[0,.45,.75,1].map(u=>[x+2*u*(1-u)*s*L*.55+u*u*s*L,(1-u)**2*(y+18)+2*u*(1-u)*(y+10)+u*u*(y-14)]),TRACE[Q()*4|0])}
        g.fillStyle='rgba(20,90,50,.25)';g.beginPath();g.ellipse(x-W*.5,b+4,W*1.5,8,0,0,TAU);g.fill();
        g.beginPath();g.moveTo(x-W*.4+l,-5);g.bezierCurveTo(x-W*.36,h*.4,x-W*.42,b-50,x-W*1.05,b+4);g.quadraticCurveTo(x-W*.4,b-6,x-W*.1,b+7);g.quadraticCurveTo(x+W*.4,b-8,x+W*1.05,b+4);g.bezierCurveTo(x+W*.42,b-50,x+W*.36,h*.4,x+W*.4+l,-5);g.closePath();
        g.fillStyle=m;g.fill();g.save();g.clip();g.fillStyle=d;g.fillRect(x-W*1.2,0,W*.95,h);g.fillStyle=e;g.fillRect(x+W*.2,0,W,h);
        g.strokeStyle=d;g.globalAlpha=.55;g.lineWidth=2;for(let i=0;i<13;i++){const X=x+(R()-.5)*W*.8,y=R()*h*.8,q=16+R()*44;g.beginPath();g.moveTo(X,y);g.quadraticCurveTo(X+4,y+q/2,X-1,y+q);g.stroke()}
        const ky=h*(.5+R()*.15);g.globalAlpha=1;g.fillStyle=d;g.beginPath();g.ellipse(x+W*.02,ky,W*.13,W*.2,0,0,TAU);g.fill();
        if(N){g.strokeStyle='#ff4fd0';g.stroke();
          // traces climb the trunk from its roots, following its lean
          for(let q=-.3;q<=.31;q+=9/W){let o=q*W,y=b-2-Q()*h*.12,top=Q()*h*.3;const mid=y=>x+l*(1-min(1,max(0,y/b)))**3,P=[[x+o*2.1,b],[mid(b-26)+o,b-30]];y=b-34;
            while(y>top){y-=20+Q()*60;P.push([mid(y)+o,y]);if(Q()<.45){const s=(Q()<.5?-1:1)*5;if(abs(o+s)<W*.34){o+=s;y-=5;P.push([mid(y)+o,y])}}}wire(g,P,TRACE[Q()*4|0])}}
        g.restore()}
      for(let x=0;x<w;x+=46)puff(g,R,x,PAD*.5+R()*14,30);
      for(let x=16;x<w;x+=70+R()*80){const y=gy(x)+16+R()*h*.05,r=6+R()*6;if(R()<.5){g.fillStyle=C.stem;g.fillRect(x-r*.3,y-r*.4,r*.6,r*1.2);g.fillStyle=C.cap;g.beginPath();g.arc(x,y-r*.3,r,PI,0);g.fill();g.fillStyle='#fff';for(const q of[-.5,.1,.55]){g.beginPath();g.arc(x+q*r,y-r*.65,r*.14,0,TAU);g.fill()}}
        else for(let i=0;i<5;i++){g.fillStyle=['#fff','#ffc6e2','#fff3a3'][i%3];g.beginPath();g.arc(x+(R()-.5)*40,y+R()*14,2.6,0,TAU);g.fill()}}});
  };
  const wing=(g,s,up)=>{g.beginPath();g.moveTo(0,0);
    if(up){g.lineTo(s*.3,-s*.8);g.lineTo(s*1.75,-s*1.75);g.lineTo(s*1.2,-s*.45)}
    else{g.lineTo(s*.85,s*.2);g.lineTo(s*.95,s*1.15);g.lineTo(s*.25,s*.6)}g.closePath()};
  const fairy=(g,q,x,y,t,dt,s)=>{
    if(random()<dt*7)q.dust.push({x,y:y+s*.4,a:1});
    g.fillStyle=q.c;for(const d of q.dust){d.a-=dt*.7;d.y+=dt*13;if(d.a>0){g.globalAlpha=d.a;g.fillRect(d.x,d.y,2,2)}}
    q.dust=q.dust.filter(d=>d.a>0);g.globalAlpha=1;
    const line=dark?'#fff':'#5b1140',flap=.35+.65*abs(sin(t*q.f*.5+q.i)),gl=.5+.5*sin(t*3+q.i*2);
    g.save();g.translate(x,y);
    if(dark){g.fillStyle=q.c;for(const k of[2.1,1.5,.95]){g.globalAlpha=.1;g.beginPath();g.arc(0,0,s*k,0,TAU);g.fill()}g.globalAlpha=1}
    g.rotate(max(-.5,min(.5,q.px*4)));g.lineJoin='miter';
    for(const d of[-1,1])for(const up of[0,1]){g.save();g.scale(d*(up?flap:mix(flap,1,.35)),1);
      wing(g,s,up);g.fillStyle=q.c;g.fill();
      g.fillStyle='#fff';g.globalAlpha=.35+gl*.6;g.beginPath();g.moveTo(0,0);if(up){g.lineTo(s*.3,-s*.8);g.lineTo(s*1.75,-s*1.75)}else{g.lineTo(s*.25,s*.6);g.lineTo(s*.95,s*1.15)}g.fill();g.globalAlpha=1;
      wing(g,s,up);g.strokeStyle=line;g.lineWidth=dark?1.2:1.8;g.stroke();g.restore()}
    g.fillStyle=line;g.fillRect(-1,-s*.35,2,s*.85);g.fillRect(-2,-s*.55,4,4);
    if(gl>.93){g.fillStyle='#fff';g.fillRect(s*1.1,-s*1.9,2,10);g.fillRect(s*1.1-4,-s*1.9+4,10,2)}
    g.restore();
  };
  const wand=(g,m,t,dt,U)=>{
    if(m.in){const o=tip||{x:m.x,y:m.y},n=min(9,dt*70+hypot(m.x-o.x,m.y-o.y)*.12);
      for(let i=0;i<n&&(n>=1||random()<n)&&glitter.length<420;i++){const k=random(),a=random()*TAU,v=20+random()*95;glitter.push({x:mix(o.x,m.x,k),y:mix(o.y,m.y,k),vx:cos(a)*v,vy:sin(a)*v-25,a:.7+random()*.9,s:random()<.25?4:2,star:random()<.22,c:GLIT[random()*5|0]})}
      tip={x:m.x,y:m.y}}else tip=null;
    for(const s of glitter){s.a-=dt;s.vy+=95*dt;s.vx*=1-dt;s.x+=s.vx*dt;s.y+=s.vy*dt;if(s.a<=0||sin(t*22+s.vx)<-.55)continue;g.fillStyle=s.c;
      if(s.star){g.fillRect(s.x-1,s.y-6,2,12);g.fillRect(s.x-6,s.y-1,12,2);g.fillRect(s.x-3,s.y-3,6,6)}else g.fillRect(s.x,s.y,s.s,s.s)}
    glitter=glitter.filter(s=>s.a>0);
    if(!m.in)return;
    const L=max(64,U*.27),ax=.62,ay=.785;g.save();g.translate(m.x,m.y);g.lineCap='butt';
    const seg=(a,b,W,c)=>{g.strokeStyle=c;g.lineWidth=W;g.beginPath();g.moveTo(ax*a,ay*a);g.lineTo(ax*b,ay*b);g.stroke()};
    seg(8,L+2,10,'#fff');seg(8,L,7,'#14040c');seg(8,L*.2,7,'#ff7dbd');seg(L*.88,L,7,'#ff7dbd');seg(L*.24,L*.84,2,'#a31559');
    g.rotate(sin(t*2.4)*.22);
    const star=(R,c)=>{g.fillStyle=c;g.beginPath();for(let i=0;i<10;i++){const a=i/10*TAU-PI/2,r=i%2?R*.45:R;g.lineTo(cos(a)*r,sin(a)*r)}g.fill()};
    star(25,'#fff');star(21,'#14040c');star(15,'#e0127a');g.fillStyle='#ffc4e2';g.fillRect(-3,-7,4,6);g.restore();
  };
  const draw=(g,w,h,t,dt,m,p)=>{
    const U=min(w,h),fit=min(1,U/400);g.imageSmoothingEnabled=false;p.cv.style.cursor=dark?'crosshair':'none';
    const tx=m.in?m.x:dark?w*(.5+.33*sin(t*.31)):w/2,ty=m.in?m.y:dark?h*(.5+.24*sin(t*.47+1)):h/2;
    if(beam.x==null){beam.x=tx;beam.y=ty}
    const e=1-Math.exp(-dt*(m.in?16:4));beam.x+=(tx-beam.x)*e;beam.y+=(ty-beam.y)*e;
    const r2=v=>Math.round(v/2)*2,px=beam.x/w-.5,py=beam.y/h-.5,nx=-PAD-r2(px*18),ny=-PAD-r2(py*8);
    g.drawImage(far,-PAD+r2(px*10),-PAD+r2(py*6),w+PAD*2,h+PAD*2);
    for(const q of fairies){const ox=q.x;
      if(dark){q.x+=(noise(t*.32+q.i*13)*.095+sin(t*1.1+q.i)*.02)*dt;q.y+=(noise(t*.36+q.i*29)*.095+cos(t*1.7+q.i)*.025)*dt;q.x=q.x<-.05?1.05:q.x>1.05?-.05:q.x;q.y=q.y<.06?.06:q.y>.86?.86:q.y;q.out=q.i%3?1:0}
      else{ // hide behind a trunk with one wingtip showing, until the wand calls
        const T=trunks[q.i%trunks.length],side=q.i%2?1:-1,peek=T.W*.5+q.s*(-.35+.45*sin(t*.7+q.i*1.9)),inner=q.i<6,a=inner?q.i/6*TAU+t*.7:(q.i-6)/12*TAU-t*.42,R=U*(inner?.17:.33)*(1+.07*sin(t*1.6+q.i*2));
        const gx=m.in?m.x+cos(a)*R:nx+T.x+side*peek,gy=m.in?m.y+sin(a)*R:h*(.2+.58*abs(hash(q.i*3+1))),k=1-Math.exp(-dt*(m.in?1.3+abs(hash(q.i))*2.4:2));
        q.x+=(gx/w-q.x)*k;q.y+=(gy/h-q.y)*k;q.out+=((m.in?1:0)-q.out)*min(1,dt*2.5)}
      q.px=mix(q.px,(q.x-ox)/dt,.12)}
    for(const q of fairies)if(q.out<.4)fairy(g,q,q.x*w,q.y*h,t,dt,q.s*(dark?.8:fit));
    g.drawImage(near,nx,ny,w+PAD*2,h+PAD*2);
    // charge running along the circuit traces
    for(let i=0;i<wires.length;i++){const {P,c}=wires[i],n=P.length-1,u=(t*(.5+.5*abs(hash(i)))+i*.37)%2.2;if(u>=1)continue;
      const k=floor(u*n),f=u*n-k,x=mix(P[k][0],P[k+1][0],f)+nx,y=mix(P[k][1],P[k+1][1],f)+ny;g.fillStyle=c;g.globalAlpha=.4;g.fillRect(x-5,y-5,10,10);g.globalAlpha=1;g.fillStyle='#fff';g.fillRect(x-2,y-2,4,4)}
    // the same blades of grass; at night each one is a segmented meter that jumps with the current
    g.lineCap=dark?'butt':'round';if(dark)g.setLineDash([5,3]);
    for(let i=0,x=-4;x<w+4;i++,x+=5){const l=13+9*abs(hash(i))+4*noise(i*.2)+(dark?7*max(0,sin(t*2.6+i*.35)*noise(i*.3+t*.6)):0),b=sin(t*1.3+x*.018)*4+hash(i*3)*4;g.strokeStyle=dark?PIX[i%3]:DAY.leaf[i%4];g.lineWidth=dark?4:3;g.beginPath();g.moveTo(x,h+2);g.quadraticCurveTo(x,h-l*.6,x+b,h-l);g.stroke()}
    g.setLineDash([]);
    for(const q of fairies)if(q.out>=.4)fairy(g,q,q.x*w,q.y*h,t,dt,q.s*(dark?1:fit*(q.i<6?.85:1)));
    if(!dark)return wand(g,m,t,dt,U);
    big+=((m.in?1:0)-big)*min(1,dt*5);
    const L=U*mix(.17,.37,big),f=g.createRadialGradient(beam.x,beam.y,0,beam.x,beam.y,L);
    [[0,.66,0],[.66,.78,.34],[.78,.89,.64],[.89,.999,.86],[.999,1,.99]].forEach(([a,b,k])=>{f.addColorStop(a,`rgba(1,3,6,${k})`);f.addColorStop(b,`rgba(1,3,6,${k})`)});
    g.fillStyle='rgba(255,240,190,.07)';g.fillRect(0,0,w,h);g.fillStyle=f;g.fillRect(0,0,w,h);
  };
  panel('forest',{size,draw,px:2});
}

document.fonts?.load('40px "Alfa Slab One"','BINGOFRENT0123456789').then(()=>{if(still)frame()}).catch(()=>{});
if(!still)requestAnimationFrame(loop);
