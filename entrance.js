// 新宿决战。时间轴以秒计，片段时间指向本地原片，剪辑不驱动战斗模拟。
(() => {
  'use strict';
  const W=1600, end=12, ink='#05070d', paper='#f6f4ed';
  const cues=[[0,'street'],[2,'sendoff'],[3.15,'gojo'],[6,'sukuna'],[8,'versus'],[10.5,'rush'],[11.4,'impact']];
  const kai='"STXingkai","华文行楷","STKaiti","KaiTi","Kaiti SC","FangSong","Noto Serif CJK SC",serif';
  const serif='"STSong","Songti SC","SimSun","Noto Serif CJK SC",serif';
  const {sin,cos,min,max,abs,pow,PI}=Math;
  const sat=x=>min(1,max(0,x));
  const ease=x=>{x=sat(x);return x*x*(3-2*x);};
  const out=x=>1-pow(1-sat(x),3);
  const noise=i=>{const x=sin(i*343.51+86.33)*12863.49;return x-Math.floor(x);};
  function fill(c,color,x,y,w,h){
    c.fillStyle=color; c.fillRect(x,y,w,h);
  }
  function path(c,pts){
    c.beginPath();c.moveTo(pts[0],pts[1]);
    for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);
    c.closePath();
  }
  function shape(c,color,...pts){path(c,pts);c.fillStyle=color;c.fill();}
  function clip(c,pts){c.save();path(c,pts);c.clip();}
  function grad(c,x,y,ex,ey,stops){
    const g=c.createLinearGradient(x,y,ex,ey);
    for(const [p,color] of stops)g.addColorStop(p,color);
    return g;
  }
  // 只做等比取景，不拉伸原片。焦点给出多余画幅从哪一侧裁掉。
  function cover(c,src,x,y,w,h,zoom=1,fx=.5,fy=.5){
    const [img,sx,sy,sw,sh]=src;
    const scale=max(w/sw,h/sh)*zoom, dw=w/scale, dh=h/scale;
    c.drawImage(img,sx+(sw-dw)*fx,sy+(sh-dh)*fy,dw,dh,x,y,w,h);
    return {x:x-(sw-dw)*fx*scale,y:y-(sh-dh)*fy*scale,scale};
  }
  function still(id){
    const image=EntryArt.get(id);
    return [image,0,0,image.width,image.height];
  }
  function manga(sukuna){
    const img=EntryArt.get('JM04');
    return sukuna?[img,0,685,1260,488]:[img,0,0,838,625];
  }
  function glow(c,x,y,size,core,haze){
    c.save(); c.globalCompositeOperation='lighter';
    const g=c.createRadialGradient(x,y,0,x,y,size);
    g.addColorStop(0,core);g.addColorStop(.24,haze);g.addColorStop(1,'#00000000');
    fill(c,g,x-size,y-size,2*size,2*size);c.restore();
  }
  function vignette(c,h,amount=.6){
    c.save(); c.scale(800,h/2);
    const g=c.createRadialGradient(1,1,.26,1,1,1.38);
    g.addColorStop(0,'#04071300');g.addColorStop(.55,'#04071324');
    g.addColorStop(1,'rgba(1,3,12,'+amount+')');fill(c,g,0,0,2,2);
    c.restore();
  }
  function letters(c,text,x,y,px,space,color,font=serif){
    c.font='bold '+px+'px '+font; c.fillStyle=color;
    c.textAlign='center';c.textBaseline='middle';
    let dx=x-(text.length-1)*space/2;
    for(const char of text){ c.fillText(char,dx,y);dx+=space; }
  }
  // 有飞白的斜切边，分格和题签共用。散点锁在边缘，不随帧抖动。
  function slash(c,x,y,ex,ey,size,col){
    c.save();c.translate(x,y);c.rotate(Math.atan2(ey-y,ex-x));
    const len=Math.hypot(ex-x,ey-y);c.scale(len,size);
    shape(c,col,-.01,.18,.035,-.42,.25,-.67,.8,-.28,1.04,.08,.76,.31,.38,.45,.15,.5);
    for(let i=0;i<30;i++){
      const u=noise(i)*.93,v=(noise(i*8)-.5)*1.7;
      shape(c,col,u,v,min(1,u+.04+noise(i*5)*.22),v+.05,u+.008,v+.033+noise(i*33)*.12);
    }
    c.restore();
  }
  function flecks(c,h,t,count,rise,color,dx=95){
    c.save(); c.fillStyle=color;
    for(let i=1;i<=count;i++){
      const f=noise(i+39),depth=.14+f*f,vel=.5+depth;
      const x=((noise(i)*1940+dx*t*vel+sin(t+i)*23+5880)%1940)-170;
      const y=((noise(i*7)*h-rise*t*vel+h*9)%(h+120))-60;
      const a=t*(1.4+noise(i*21))+i*54,r=depth*(.7+4*noise(i+8));
      const u=cos(a)*r*1.9, v=sin(a)*r*1.35;
      c.globalAlpha=.12+.55*f*abs(sin(i+t));
      c.beginPath();c.moveTo(x-u,y-v);c.lineTo(x+r*.6,y-r*.94);
      c.lineTo(x+u,y+v);c.lineTo(x-r*.64,y+r*.81);c.fill();
    }
    c.restore();
  }
  function skyline(c,h,t,reduce,area){
    const u=reduce?.75:t;
    const city=t<1.1;
    if(city)cover(c,still('JL01'),0,0,W,h,1.03+.072*u,.56,.45+u*.08);
    else if(area==='west')cover(c,still('JL03'),0,0,W,h,1.04+.08*ease(u-1.1),.51,.95);
    else cover(c,still('JL02'),0,0,W,h,1.16-.115*out(u-1.08),.55,.70-.13*ease(u-1.08));
    c.save();c.globalCompositeOperation='multiply';
    fill(c,grad(c,0,0,0,h,[[0,'#9cbdd7'],[.6,'#789fbe'],[1,'#6680b0']]),0,0,W,h);
    c.restore();
    fill(c,'#04162b50',0,0,W,h);vignette(c,h,.85);
    if(!reduce){
      glow(c,1260-55*t,h*.19,710,'#f3dcbb5a','#cfdded28');
      flecks(c,h,t,110,-49,'#e8f9ff',-112);
    }
    c.save();c.translate(800,h*.49);
    c.globalAlpha=reduce?1:out(t/.36)*(1-ease((t-1.73)/.21));
    c.shadowColor='#010813b8';c.shadowBlur=13;
    letters(c,'东京都',0,-95,32,50,paper);
    const w=reduce?260:260*out(t/.65);
    fill(c,'#ffffffa0',-89,-94,-w,2);fill(c,'#ffffffa0',89,-94,w,2);
    letters(c,'新宿',0,27,170,212+u*14,'#fffffc');
    c.restore();
    if(!reduce)fill(c,'rgba(2,5,11,'+(1-ease(t/.3))+')',0,0,W,h);
  }
  function sendoff(c,h,t,reduce){
    // 222 话。先看见送行的人群，再沿着手掌切到五条的侧脸。
    const u=reduce?.5:sat((t-1.9)/1.25),s=reduce?1:out((t-2.25)/.45);
    fill(c,ink,0,0,W,h);
    const group=still('JM03');
    // 左格保留拍背的手和肩部，右格只取原图的笑容。
    const cut=min(929,max(716,h*1.1))+87*(1-s);
    cover(c,group,0,0,cut+86,h,1.008+.025*u,.5,.075+u*.078);
    clip(c,[cut+84,0,W,0,W,h,cut-79,h]);
    cover(c,manga(false),cut-79,0,W-cut+79,h,1.24-.155*s,.69,.48);
    fill(c,'rgba(0,7,18,'+(.75*(1-s))+')',cut-80,0,W,h);
    c.restore();slash(c,cut+87,-15,cut-82,h+15,36,ink);
    c.save();c.globalCompositeOperation='multiply';
    fill(c,grad(c,0,h,W,0,[[0,'#a6b7c2'],[.61,'#fffdf4'],[1,'#d3e6ee']]),0,0,W,h); c.restore();
    vignette(c,h,.49);
    if(!reduce)flecks(c,h,t,45,95,'#101826');
  }
  function nameplate(c,x,y,k,sukuna,u,reduce){
    const tint=sukuna?'#ff735e':'#6ae7ff',edge=sukuna?'#d32429':'#028ada';
    const text=sukuna?'两面宿傩':'五条悟',size=sukuna?132:159;
    const v=reduce?1:out((u-.13)/.36);
    c.save();c.translate(x+(sukuna?1:-1)*(1-v)*105,y);c.scale(k,k);c.rotate(-.076);
    c.globalAlpha=v;
    slash(c,-330,25,330,14,179,'#03060df5');
    slash(c,-315,99,277,88,17,edge);
    slash(c,-293,105,310,93,2.5,'#fbf9e9');
    c.shadowColor='#060414';c.shadowBlur=10;
    letters(c,sukuna?'诅咒之王':'现代最强',4,-87,33,53,tint);
    letters(c,text,0,18,size,size*.99,'#fdfbf5',kai);
    c.restore();
  }
  // 按两段原片的眼部高光定点，在同一取景变换中叠加局部辉光。
  // 每行依次为原片帧号、左眼 x/y、右眼 x/y，坐标基准为压制后每格大小。
  const pupils=[
    [[0,196,161,261,160],[2,195,154,262,152],[4,195,146,262,146],[6,195,142,262,142],
     [9,195,137,262,136],[10,196,134,263,133],[12,195,132,263,131],[15,195,129,263,129],
     [17,195,128,262,128],[20,197,127,263,127],[22,196,126,263,126],[25,197,125,264,124],
     [27,198,123,265,123],[30,196,120,265,120],[32,195,118,265,118],[35,194,115,265,115],
     [37,194,114,265,114],[40,193,113,266,113]],
    [[41,242,114,362,119],[44,241,113,362,118],[46,240,110,361,116],[48,240,109,362,115],
     [50,240,106,362,112],[53,241,103,363,108],[55,240,101,362,107],[58,240,100,362,106],
     [60,240,98,362,104],[63,238,96,362,102],[65,237,95,361,101],[68,238,94,362,100],
     [71,237,92,362,98],[76,236,92,362,98],[79,237,92,363,98],[81,237,91,364,97]]
  ];
  function gaze(c,frame,sukuna,ft,reduce){
    const keys=pupils[+sukuna];
    const n=Math.floor(ft*30+1e-7);
    if(n<keys[0][0])return;
    let i=0; while(i+1<keys.length&&keys[i+1][0]<=n)i++;
    const wave=reduce?0:pow(max(0,1-abs(ft-(sukuna?1.64:.45))/.39),2);
    c.save();
    c.translate(frame.x,frame.y); c.scale(frame.scale,frame.scale);
    for(const j of [1,3]){
      const x=keys[i][j]+.5,y=keys[i][j+1]+.5,side=j===1?-1:1;
      c.save();c.translate(x,y);c.rotate(-side*.19);
      c.globalAlpha=(sukuna?.51:.66)+.28*wave;
      glow(c,0,0,28+wave*16,sukuna?'#ff2712bb':'#23daffda',sukuna?'#fb001e75':'#008bff91');
      c.globalCompositeOperation='lighter';c.scale(side,.06);
      c.beginPath();c.rect(-23,-220,222,440);c.clip();
      glow(c,0,0,44+wave*134,sukuna?'#ff7650ac':'#b9fbffbf',sukuna?'#ff183512':'#3797ff28');
      c.restore();
    }
    c.restore();
  }
  function face(c,h,t,sukuna,reduce){
    // JD02 的左下署名保留在镜头内。牌名、漫画分格和对白均在署名区外。
    const u=t-(sukuna?5.64:3.15),v=sat(u/(sukuna?2.36:2.49));
    const ft=sukuna?(reduce?2.2:min(2.7,u*1.16)):(reduce?.94:min(1.3,u*.55));
    const frame=EntryArt.frame(sukuna?'JD02':'JD01',ft);
    const color=sukuna?'#ee3636':'#219cd4', line=sukuna?'#ff634a':'#72e2ff';
    const back=sukuna?'#300913':'#051d39';
    const split=reduce?1:out(u/.37);
    fill(c,back,0,0,W,h);
    const plate=manga(sukuna);
    const m=min(1,h/752);
    const base=sukuna?1048:550;
    const pos=base+(sukuna?1:-1)*(1-split)*388;
    const tilt=103;
    // 低清动图片段留在主格，次格取原作线稿。
    const a=sukuna?pos-tilt:0,w=sukuna?W-a:pos+tilt;
    cover(c,plate,a,0,w,h,1.085+(reduce?0:v*.044),sukuna?.5:.76,.37);
    c.save();c.globalCompositeOperation='multiply';
    fill(c,grad(c,0,0,0,h,[[0,color],[.48,sukuna?'#991525':'#0a5482'],[1,back]]),a,0,w,h); c.restore();
    fill(c,grad(c,0,0,0,h,[[0,'#07071230'],[.3,'#03061020'],[.94,'#010309de']]),a,0,w,h);
    const left=sukuna?0:pos-tilt, right=sukuna?pos+tilt:W;
    clip(c,sukuna?[0,0,pos+tilt,0,pos-tilt,h,0,h]:[pos+tilt,0,W,0,W,h,pos-tilt,h]);
    // 方屏上保持双眼与署名完整，多出的高度以原作线稿接片。
    const filmHeight=min(h,(right-left)*(sukuna?.63:.695)),inset=(h-filmHeight)/2;
    if(inset>0){
      cover(c,plate,left,0,right-left,h,1.02,.56,.45);
      fill(c,sukuna?'#270308df':'#001832de',left,0,right-left,h);
    }
    const box=cover(c,frame,left,inset,right-left,filmHeight,sukuna?1:1.045+(reduce?0:v*.056),sukuna?1:.51,.5);
    gaze(c,box,sukuna,ft,reduce);
    if(inset>0){
      slash(c,left,inset,right,inset,19,ink);
      slash(c,left,h-inset,right,h-inset,19,ink);
    }
    c.restore();
    slash(c,pos+tilt+4,-15,pos-tilt-4,h+15,34,ink);
    slash(c,pos+tilt,-10,pos-tilt,h+10,5,line);
    vignette(c,h,.61);
    if(!reduce){
      flecks(c,h,t,78,143,sukuna?'#ff9465':'#b6edff',sukuna?-132:105);
    }
    nameplate(c,sukuna?1292:326,h*.678,.948*m+.035,sukuna,u,reduce);
  }

  function beam(c,h,t,reduce){
    const u=t-8,city=u>=1.27&&u<1.92,block=u>=1.92;
    let ft=city?(reduce?9.18:8.67+(u-1.27)*1.13):block?
      (reduce?7.2:6.82+(u-1.92)*1.56):(reduce?2.54:1+u*1.56);
    // 避开原片两帧黑白频闪。先停留在横穿楼群的光束，再转向正面的球体。
    if(city&&ft>=266/30&&ft<267/30)ft=264/30;
    if(city&&ft>=270/30&&ft<272/30)ft=269/30;
    const f=EntryArt.frame(city?'JD07':'JD08',ft);
    const anchor=city?0:block?.48:.44+.49*(reduce?1:ease((u-.77)/.32));
    cover(c,f,0,0,W,h,1,block?.49:.57,anchor);
    vignette(c,h,.77);
    if(!reduce){
      // 城市原片有短亮帧，压住画面峰值，保留发光体与楼房的关系。
      if(city)fill(c,'#0c063635',0,0,W,h);
      flecks(c,h,t,119,176,'#f8dfff',-331);
      const k=ease((u-.5)/.56)*(1-ease((u-1.24)/.25));
      c.save();c.globalAlpha=k;
      glow(c,889,h*.71,621,'#ffa8ff71','#ac00ff32');c.restore();
    }
    if(u<1.46){
      c.save();c.globalAlpha=reduce?1:out(u/.28)*(1-ease((u-1.08)/.29));
      const scale=min(1,h/660);
      c.translate(196,h*.51);c.scale(scale,scale);c.rotate(.063);
      slash(c,-1,-222,1,211,165,'#05030bf2');slash(c,-82,-200,-82,166,6,'#c989ff');
      letters(c,'虚',0,-139,52,0,'#e6caff');letters(c,'式',0,-74,52,0,'#e6caff');
      c.shadowBlur=23;c.shadowColor='#aa4aff';letters(c,'茈',0,61,158,0,'#fdfaff',kai);c.restore();
    }
  }
  function showdown(c,h,t,reduce){
    const u=t-10.5,arrival=reduce?1:out(u/.29);
    const img=still('JB01');
    fill(c,ink,0,0,W,h);
    cover(c,img,0,0,W,h,1+(1-arrival)*.11,.50,.45);
    if(!reduce){
      flecks(c,h,t,84,202,'#548fe2',146);
      flecks(c,h,t,75,222,'#ed1e32',-199);
    }
    c.save(); c.globalAlpha=arrival;
    const size=min(163,h*.212);
    const title='新宿决战';
    for(let i=0;i<title.length;i++){
      const offset=(i-1.5)*size*.94;
      c.save();c.translate(800+sin(i*2.38)*size*.069,h*.505+offset);
      c.rotate(-.052);
      letters(c,title[i],0,0,size,0,i<2?ink:'#a20016',kai);
      c.restore();
    }
    c.restore();vignette(c,h,.64);
  }
  function arena(scene,game,t){
    // 脚下落点与真实开局一致。只借用跑动姿势，绝不把位移、伤害或输入写回引擎。
    const u=scene.reduced?1:ease((t-11.34)/.53);
    const fighters=game.fighters.map(f=>u>=1?f:{
      ...f,x:f.x-f.face*222*(1-u),state:'run',vx:450*f.face,t:max(0,t-11.34)
    });
    scene.time=max(0,t-11.34);
    const focus=scene.reduced?1:1+.135*90/615*sat((scene.H-780)/120);
    scene.zoom=focus+(scene.reduced?0:.13*(1-u));
    scene.render({...game,fighters},{lobby:false,clean:true});
  }
  class DuelEntrance {
    constructor(scene,game,sound){
      this.scene=scene;this.game=game;this.sound=sound;
      this.t=0;this.next=0;
    }
    advance(dt){
      this.t=min(end,this.t+max(0,dt));
      if(this.t>=end)return true;
      while(this.next<cues.length&&this.t>=cues[this.next][0]){
        const [at,cue]=cues[this.next++];
        // 若浏览器恢复时错过了一段镜头，避免把旧镜头声音叠到新镜头。
        if(this.t-at<.55)this.sound(cue);
      }
      return false;
    }
    paint(t=this.t){
      const scene=this.scene,c=scene.c,H=scene.H,r=scene.r,reduce=scene.reduced;
      const bar=Math.round(max(.091*H,(H-1040)/2));
      const h=H-2*bar;
      const open=reduce?+(t>=11.4):ease((t-11.34)/.34);
      if(open>0)arena(scene,this.game,t);
      if(t>=end)return;
      c.save(); c.setTransform(r,0,0,r,0,0);
      if(open<1){
        c.save();
        if(open>0){
          // 两侧向外退开，切口下方就是所选街景与出场角色。
          const gap=open*(W*.5+H*.12);
          const a=W*.5-gap,b=W*.5+gap;
          path(c,[0,0,a+H*.11,0,a-H*.11,H,0,H]);
          c.moveTo(b+H*.11,0);c.lineTo(W,0);c.lineTo(W,H);c.lineTo(b-H*.11,H);c.closePath();c.clip();
        }
        fill(c,ink,0,0,W,H);
        c.translate(0,bar); c.beginPath();c.rect(0,0,W,h);c.clip();
        if(t<1.92)skyline(c,h,t,reduce,scene.street.area);
        else if(t<3.15)sendoff(c,h,t,reduce);
        else if(t<8)face(c,h,t,t>=5.64,reduce);
        else if(t<10.5)beam(c,h,t,reduce);
        else showdown(c,h,t,reduce);
        if(!reduce){
          // 漫画格边扫过，连接实景、原作线稿和动画三种质感。
          for(const at of [1.92,3.15,5.64,8,10.5]){
            if(abs(t-at)>.135)continue;
            const v=(t-at)/.135,side=at===5.64?-1:1;
            const x=800+v*1180*side, edge=H*.09, width=146*(1-abs(v));
            slash(c,x+edge,-20,x-edge,h+20,width*1.63,ink);
            slash(c,x+edge,-20,x-edge,h+20,width*.14,at===5.64?'#f54c52':paper);
          }
        }
        c.restore();
      }
      if(open>0&&!reduce){
        const band=bar*(1-ease((t-11.51)/.48));
        fill(c,ink,0,0,W,band);fill(c,ink,0,H-band,W,band+1);
        if(open<1){
          for(const sign of [-1,1]){
            const x=800+sign*open*(800+H*.12);
            slash(c,x+H*.11,0,x-H*.11,H,36*(1-open),'#c5edff');
          }
        }
      }
      c.restore();
    }
  }
  DuelEntrance.duration=end;
  window.DuelEntrance=DuelEntrance;
})();
