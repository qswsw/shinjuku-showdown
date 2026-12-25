(() => {
  'use strict';
  const { PI, cos, sin, min, max, abs } = Math;
  const clamp = (v,l=0,h=1)=>max(l,min(h,v));
  const palette=[
    {hot:'#5beaff', glow:'#129bff', deep:'#1546b8', light:'#e3fdff', shade:'#081e43'},
    {hot:'#ff8263', glow:'#ff382d', deep:'#b30b34', light:'#ffede1', shade:'#4b0b19'}
  ];
  const chinese='"Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif';
  const latin='Impact, "Arial Black", "Bahnschrift", sans-serif';
  function grad(c,x,y,w,h,...colors) {
    const g=c.createLinearGradient(x,y,x+w,y+h);
    colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));
    return g;
  }
  function glow(c,x,y,w,h,color,strength) {
    c.save(); c.globalAlpha*=strength;
    c.translate(x,y); c.scale(w,h);
    const g=c.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,color); g.addColorStop(1,color+'00');
    c.fillStyle=g; c.fillRect(-1,-1,2,2); c.restore();
  }
  function shape(c,points,fill,stroke,lineWidth=1) {
    c.beginPath(); c.moveTo(points[0],points[1]);
    for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
    c.closePath();
    if(fill){c.fillStyle=fill; c.fill();}
    if(stroke){c.lineWidth=lineWidth;c.strokeStyle=stroke;c.stroke();}
  }
  function line(c,x1,y1,x2,y2,color,w=1) {
    c.beginPath(); c.moveTo(x1,y1);c.lineTo(x2,y2);c.strokeStyle=color;c.lineWidth=w;c.stroke();
  }
  function lettering(c,txt,x,y,size,color,align='center',width=0,font=chinese,tilt=-.12) {
    c.save(); c.translate(x,y); c.transform(1,0,tilt,1,0,0);
    c.font=(font===latin?'400 ':'900 ')+size+'px '+font;
    c.textAlign=align; c.textBaseline='middle'; c.lineJoin='round';
    if (width) { c.lineWidth=width; c.strokeStyle='#080c17'; c.strokeText(txt,0,0); }
    c.fillStyle=color; c.fillText(txt,0,0); c.restore();
  }
  function cover(c,img,x,y,w,h) {
    const s=max(w/img.width,h/img.height), sx=w/s,sy=h/s;
    c.drawImage(img,(img.width-sx)/2,(img.height-sy)/2,sx,sy,x,y,w,h);
  }
  // 把两处街道的路缘都对在同一世界坐标，站位和碰撞不会受切换背景影响。
  function shinjuku(c,W,H,floor,street) {
    const img=ShukuArt.get(street.plate);
    if(!img)return;
    const split=Math.round(img.height*street.split/941);
    const lineY=floor+25, start=-15;
    c.fillStyle=grad(c,0,0,0,H,'#081021','#172544','#10131f','#070910');
    c.fillRect(0,0,W,H);
    c.drawImage(img,0,0,img.width,split,0,start,W,lineY-start+1);
    c.drawImage(img,0,split,img.width,img.height-split,0,lineY,W,H-lineY);
    c.fillStyle=grad(c,0,start,0,lineY-start,'#10193547','#14284321','#17244151');
    c.fillRect(0,start,W,lineY-start);
    c.fillStyle=grad(c,0,lineY-2,0,H-lineY+2,'#10132211','#1014243b','#090e20c2');
    c.fillRect(0,lineY-2,W,H-lineY+3);
    c.fillStyle=grad(c,0,0,W,0,'#060e1e60','#09122300','#09122300','#09122300','#080d1c60');
    c.fillRect(0,0,W,H);
  }
  function drifting(c,t) {
    c.save();
    for (let i=0;i<44;i++) {
      const x=(1600+1137*i+t*(i%2?18:-23))%1650-25;
      const age=(i*.323+t*.135)%1;
      const y=620-age*(i%2?326:418)+Math.sin(t*2+i)*11;
      const alpha=Math.sin(age*PI);
      c.globalAlpha=.61*alpha;
      c.fillStyle=i%4?'#f7e8d4':'#291c20';
      c.fillRect(x,y,1+i%4,1+i%3);
    }
    c.restore();
  }
  function face(c,hero,x,y,w,h) {
    const pic=ShukuArt.get(hero?'S01':'G01');
    if(!pic)return;
    const src=hero?[532,160,414,294]:[320,116,433,310];
    ShukuArt.crop(c,hero?'S01':'G01',...src,x,y,w,h);
  }
  function floorShadow(c,f,clock,clean) {
    const col=palette[f.hero],s=1-f.z*.001;
    c.save(); c.translate(f.x,f.y); c.scale(s,s);
    glow(c,0,2,166,29,'#030716',.9);
    c.fillStyle='#02051275'; c.beginPath(); c.ellipse(0,2,102,12,0,0,PI*2); c.fill();
    if(clean){c.restore();return;}
    c.strokeStyle=col.hot; c.globalAlpha=f.inv>0?.9:.56; c.lineWidth=2.5;
    c.beginPath(); c.ellipse(0,0,128,21,0,0,PI*2);c.stroke();
    if (f.energy>=100) {
      c.lineWidth=4; c.strokeStyle='#ffdc6e'; c.beginPath();
      for(let i=0;i<3;i++){
        const angle=clock*2.8+i*PI*2/3;
        c.moveTo(135*cos(angle),26*sin(angle)); c.ellipse(0,0,135,26,0,angle,angle+1.3);
      }
      c.stroke();
    }
    c.restore();
  }
  function header(c,f,game,lateHealth,margin,compact) {
    const side=f.id,p=palette[f.hero], dir=side?-1:1;
    const label=side?game.mode==='local'?'2P':game.mode==='training'?'训练':'CPU':'1P';
    const name=DuelMedia.name(f.hero),pic=DuelMedia.image(f.hero+'portrait');
    c.save();
    c.translate(side?1600-margin:margin,0); c.scale(dir,1);
    const edge=700-margin;
    shape(c,[55,50,edge+6,50,edge-16,99,50,99],'#050a15','#8c9db6',2);
    shape(c,[66,56,edge-3,56,edge-20,93,60,93],'#1b1723');
    c.save();c.clip();
    c.fillStyle='#fbe9b3'; c.fillRect(120,50,(edge-123)*lateHealth/Duel.MAX_HP,48);
    c.fillStyle=grad(c,0,57,0,36,p.hot,p.glow,p.deep); c.fillRect(120,56,(edge-123)*f.hp/Duel.MAX_HP,40);
    c.fillStyle='#ffffff20';c.fillRect(120,58,edge,15);
    for(let i=1;i<10;i++){
      const x=120+(edge-126)*i/10;
      line(c,x,56,x-15,94,'#08112770',2);
      line(c,x+2,57,x-13,94,'#ffffff35',1);
    }
    line(c,60,58,edge,58,'#fff9',2); c.restore();
    // 四格能量对应一次奥义，受击后出现延迟血条。
    c.save();
    if(compact){c.translate(111,0);c.scale(.845,1);c.translate(-111,0);}
    for(let i=0;i<4;i++){
      const x=111+i*76, y=105;
      c.save(); shape(c,[x,y,x+73,y,x+65,y+15,x-8,y+15],'#101722','#08111b',4);
      c.clip(); c.fillStyle=grad(c,0,y,0,14,'#fff5b9','#ffc341','#ef850c');
      c.fillRect(x-8,y,81*clamp(f.energy/25-i),16); c.restore();
      line(c,x,y,x+73,y,'#f5d5a260',1.8);
    }
    c.restore();
    if(f.state==='s1'&&(f.charge>0||f.powered)){
      // 窄横屏的工具按钮位于能量条和计时器之间，蓄力条靠计时器放置。
      const x=compact?edge-90:422, span=compact?78:edge-x-28;
      c.fillStyle='#080f1ce8';c.fillRect(x,105,span,14);
      c.fillStyle=f.powered?'#fff5bd':p.hot;c.fillRect(x+2,107,(span-4)*(f.powered?1:f.charge),10);
    }
    shape(c,[22,29,163,29,117,132,5,132,22,109],'#040712',p.hot,3);
    c.save(); shape(c,[28,35,153,35,112,125,16,125,28,105], grad(c,36,35,46,116,p.deep,p.shade));
    c.clip();
    for(let i=-3;i<8;i++)line(c,57+i*25,17,-6+i*25,142,p.hot+'31',11);
    c.scale(dir,1);
    if(pic)cover(c,pic,side?-155:16,31,139,100);
    else {
      if(side!==f.hero)c.scale(-1,1);
      face(c,f.hero,f.hero?-149:7,28,149,106);
    }
    c.restore();
    c.scale(dir,1);
    const start=side?'right':'left', end=side?'left':'right';
    const x=dir*172;
    const size=min(33,Math.floor((edge-365)/name.length));
    lettering(c,name,x,32,size,'#fff',start,5);
    lettering(c,label,dir*(186+name.length*size),32,25,p.hot,start,4,label==='训练'?chinese:latin);
    lettering(c,String(f.hp),dir*(edge-23),33,31,'#fff',end,3,latin);
    c.restore();
  }
  // 超宽横屏上方空间有限，侧栏与连击数一起让出角色头部和伸向场中的手。
  const wideScreen = H => clamp((900-H)/120);
  function hud(c,game,health,margin,H,panel,lobby) {
    c.fillStyle=grad(c,0,0,0,190,'#050815e8','#04081377','#06102000');c.fillRect(0,0,1600,192);
    for (const f of game.fighters) header(c,f,game,health[f.id],margin+23,H<930&&!lobby);
    c.save(); c.translate(800,0);
    shape(c,[-109,22,-72,10,72,10,109,22,76,99,0,130,-76,99],
      grad(c,0,20,0,115,'#1f2c40','#101726','#040814'),'#79869d',3);
    shape(c,[-103,25,-96,27,-67,91,-78,88],'#fada81');
    shape(c,[103,25,96,27,67,91,78,88],'#fada81');
    const training=game.mode==='training', seconds=Math.ceil(game.time);
    lettering(c,training?'∞':String(seconds).padStart(2,'0'),0,53,training?69:seconds>=100?62:74,
      game.time<11?'#ff705d':'#fff','center',4,training?chinese:latin,-.045);
    lettering(c,training?'训练':'决战',0,104,21,'#f8d682','center',3,chinese,0);
    c.restore();
    for (const f of game.fighters) {
      if (!f.combo || f.comboTime<.01) continue;
      c.save(); c.globalAlpha=clamp(f.comboTime*4);
      const wide=wideScreen(H), edge=310-wide*138;
      const panelOffset=f.id===panel?.id?115-20*wide:0;
      c.translate(f.id?1600-edge:edge,min(248,H*.285)+panelOffset);
      const scale=(1-.13*wide)*(1+.24*clamp((f.comboTime-1)*7));
      c.scale(scale,scale); c.rotate(-.07);
      lettering(c,String(f.combo),-20,0,85,grad(c,0,-36,0,72,'#fff8bf','#ffae31'),'right',8,latin,-.18);
      lettering(c,'连击',-9,5,34,'#fff','left',6);
      c.restore();
    }
  }
  function versus(c,x,y,k) {
    c.save(); c.translate(x,y); c.scale(k,k); c.rotate(-.09);
    for (const d of [-1,1]) {
      const p=palette[d<0?0:1];
      c.save();c.scale(d,d);
      glow(c,57,8,115,105,p.glow,.45);
      for(let i=0;i<7;i++) {
        const u=i*17;
        shape(c,[0,-6,97+sin(i*4)*56,-49+u,60,-33+u],p.hot+'55');
      }
      shape(c,[8,-50,134,-34,78,-24,144,28,0,53], '#080b16');
      c.restore();
    }
    c.transform(1,0,-.2,1,0,0);
    lettering(c,'VS',0,1,133,grad(c,0,-51,0,110,'#ffffff','#fff5cb','#ffb82f'),'center',9,latin,0);
    shape(c,[-115,62,123,58,98,76,108,95,-104,101,-91,86,-129,85],'#060b17ed');
    lettering(c,'新 宿 决 战',-5,81,30,'#fff6e4','center',2,'KaiTi, STKaiti, '+chinese,0);
    c.restore();
  }
  const brush='"KaiTi","STKaiti","Kaiti SC","Songti SC",'+chinese;
  // 对撞沿用同一张结印图的两侧，展开时只展示施术者，按对局方位排列。
  function sign(c,hero,side,u,y,height) {
    const src=ShukuArt.get('C02');
    const d=side?-1:1, w=930, drift=35*(u-.45);
    c.save();c.translate(800,y);c.scale(d,1);
    shape(c,[-900,-height,-18,-height,64,height,-900,height],'#120912');c.clip();
    c.save();c.translate(-406+drift,0);c.scale(hero?1:-1,1);
    c.drawImage(src,hero?19:1045,96,845,718,-w/2,-Math.max(height,159+height*.42),w,790);
    c.restore();
    const p=palette[hero];
    c.fillStyle=grad(c,-825,0,884,0,p.deep+'9b',p.glow+'38',p.shade+'12');
    c.fillRect(-860,-height,945,height*2);
    c.restore();
  }
  function special(c,cut,H,reduced) {
    const p=palette[cut.hero],u=cut.t/cut.duration,d=cut.id?-1:1;
    const alpha=clamp(min((u+.03)*10,(1-u)*9));
    const center=H*.466,h=clamp(H*.252,155,340);
    const tilt=reduced?0:-.038;
    c.save();c.globalAlpha=alpha;
    c.fillStyle='#020611bc';c.fillRect(0,0,1600,H);
    c.translate(800,center);c.rotate(tilt);
    c.scale(1,reduced?1:.8+alpha*.2);c.translate(-800,0);
    c.save();c.beginPath();c.rect(-100,-h,1800,h*2);c.clip();
    if (cut.clash) {
      const leftHero=cut.id?1-cut.hero:cut.hero;
      if(u<.48) {
        sign(c,leftHero,0,reduced?.45:u,0,h);
        sign(c,1-leftHero,1,reduced?.45:u,0,h);
        shape(c,[755,-h,791,-h,864,h,828,h],'#04050e');
        line(c,776,-h,844,h,'#fbeaab',4);
      } else {
        c.save();
        if (leftHero){c.translate(1600,0);c.scale(-1,1);}
        const drift=reduced?0:100*(u-.48);
        const w=1628+drift, height=w*626/1280;
        c.drawImage(ShukuArt.get('C01'),-14-drift*.5,-h-5,w,height);
        if(!reduced&&u>.74){
          c.globalAlpha*=clamp((u-.74)*14);
          ShukuArt.crop(c,'M09',0,115,2352,1128,-18,-357,1636,785);
          c.fillStyle='#13173038';c.fillRect(-24,-h,1648,h*2);
        }
        c.restore();
      }
      c.fillStyle=grad(c,0,0,0,h,'#02071900','#020719ce');c.fillRect(-25,0,1650,h);
      lettering(c,'领 域 对 撞',800,h*.6,clamp(h*.38,68,112),'#fff4cf','center',10,brush);
    } else {
      c.fillStyle=grad(c,0,0,1600,0,p.shade,p.deep,p.shade);c.fillRect(-100,-h,1800,2*h);
      if(cut.hero) {
        c.save();
        if(!cut.id){c.translate(1600,0);c.scale(-1,1);}
        c.globalAlpha*=.68;c.drawImage(ShukuArt.get('C01'),535,0,700,540,-40,-h,930,h*2);
        if(!reduced&&u>.45){
          c.globalAlpha*=clamp((u-.45)*4);
          ShukuArt.crop(c,'M07',0,418,1856,1400,-45,-381+90*u,970,732);
          c.fillStyle='#5810237d';c.fillRect(-45,-h,970,h*2);
        }
        c.restore();
      } else {
        for(let i=0;i<130;i++){
          const x=800+d*(i*271%950),y=h*sin(i*47);
          glow(c,x,y,3+i%3,4,p.hot,.76);
        }
      }
      sign(c,cut.hero,cut.id,reduced?.45:u,0,h);
      const centerX=800+d*342;
      c.fillStyle=grad(c,centerX-405,0,810,0,'#05091500','#0507169e','#05091500');
      c.fillRect(centerX-405,-h,810,2*h);
      const t=reduced?0:1-alpha;
      for(let i=0;i<38;i++){
        const x=950-((i*1267+(reduced?0:u*1250))%2000),y=sin(i*13)*h;
        shape(c,[800+x,y,800+x-d*346,y-2,800+x-d*180,y+2],p.hot+'52');
      }
      const tx=centerX+d*t*215;
      lettering(c,'领  域  展  开',tx,-72,36,p.light,'center',5,brush);
      line(c,tx-199,-43,tx+199,-43,p.hot,2);
      lettering(c,Duel.HEROES[cut.hero].moves.ult.name,tx,37,112,'#fff','center',10,brush);
    }
    c.restore();
    for (const side of [-1,1]) {
      line(c,-60,side*h,1660,side*h,'#050611',13);
      line(c,-60,side*h,1660,side*h,cut.clash?'#fff4c7':p.hot,4);
    }
    c.restore();
  }
  function panelHit(c,ev,H) {
    const fract=ev.t/ev.life,a=clamp(min((fract+.12)*4,(1-fract)*3));
    const kind=ev.variant;
    const scale=1-.36*wideScreen(H);
    c.save(); c.translate(ev.id?1600:0,144); c.scale(ev.id?-scale:scale,scale);
    c.globalAlpha=a;c.translate(-165*(1-a),0);
    shape(c,[0,34,514,0,417,141,0,183],'#070710','#090816',9);c.clip();
    c.save();
    if(ev.extra&&ev.hero){
      c.translate(512,0);c.scale(-1,1);
      c.drawImage(ShukuArt.get('S08'),74,91+26*fract,829,306,-7,0,529,195);
      c.fillStyle='#7a12032a';c.fillRect(0,0,515,189);
    }else if(ev.casting){
      ShukuArt.crop(c,'G08',493,1070,1952,902,-9,-23,535,247);
      c.fillStyle='#470b6040';c.fillRect(0,0,515,189);
    }else if(kind==='black'){
      ShukuArt.crop(c,'M11',333,210,819,570,0,-55,508,330);
      c.fillStyle='#b700242f';c.fillRect(0,0,515,189);
    }else{
      const gojo=!ev.hero;
      c.translate(gojo?500:0,0);c.scale(gojo?-1:1,1);
      c.drawImage(ShukuArt.get('C07'),gojo?699:7,700,548,211,0,4,518,188);
    }
    c.restore();
    const col=kind==='purple'?'#cd89ff':kind==='black'?'#ff425d':ev.extra?'#ff9e27':'#ffb681';
    line(c,0,34,514,0,col,7); line(c,0,183,417,141,col,7);
    if(ev.id)c.scale(-1,1);
    if(ev.extra)lettering(c,ev.hero?'「 开 」':'200%  茈',(ev.id?-1:1)*173,128,47,
      ev.hero?'#ffdc8b':'#f1d7ff','center',9,brush);
    else if(!ev.casting)lettering(c,Duel.VARIANTS[kind].fullName,(ev.id?-1:1)*221,108,55,
      kind==='purple'?'#fae9ff':'#ffe5cd','center',9,brush);
    c.restore();
  }
  class DuelScene {
    constructor(canvas) {
      this.canvas=canvas;
      this.c=canvas.getContext('2d',{alpha:false});
      this.floor=document.createElement('canvas');
      this.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.reset();
    }
    reset(area='stage') {
      this.time=this.shake=this.flash=0;
      this.finishTime=this.punch=this.blastCut=0;
      this.street=new DuelStreet(area,this.reduced);
      this.reaction=['jaw','jaw'];
      this.total=[0,0];
      this.panel=null;
      this.zoom=1; this.focus=800; this.health=[Duel.MAX_HP,Duel.MAX_HP]; this.traces=[]; this.numbers=[];
    }
    resize(H,ratio,margin) {
      this.H=H;this.margin=margin;
      this.canvas.width=Math.round(1600*ratio); this.canvas.height=Math.round(H*ratio);
      this.r=this.canvas.width/1600;
      this.bgKey=null;
      this.off=Math.max(-72,Math.round(H*.5-452));
    }
    event(e,game) {
      this.street.impact(e,game);
      if(e.type==='cast'&&e.variant==='purple'&&!this.reduced){
        this.panel={...e,t:0,life:.27,casting:true};
      }else if(e.type==='cast'&&e.move==='special'&&!this.reduced){
        this.panel={...e,t:0,life:Duel.HEROES[e.hero].moves.special.release/60,
          variant:e.hero?'arrow':'purple',casting:true,extra:true};
      }
      if(e.type==='hit'){
        this.shake=e.heavy?13:4.8; if (e.heavy) this.flash=.106;
        this.reaction[e.target]=e.variant==='black'||(e.move==='s2'&&e.hero)||e.stage===2?'ribs':'jaw';
        // 同一套连段只浮起一个数字，后续段刷新总伤，防止快速多段重叠。
        this.total[e.id]=(e.combo>1?this.total[e.id]:0)+e.damage;
        this.numbers=this.numbers.filter(p=>p.target!==e.target);
        this.numbers.push({...e,total:this.total[e.id],t:0});
        if(e.heavy)this.punch=e.variant==='black'?.13:e.move==='special'?.10:.064;
        if(e.move==='special'&&!e.hero)this.blastCut=.4;
        if(e.variant && (!this.panel||this.panel.casting||this.panel.variant!==e.variant)) {
          this.panel={...e,t:0,life:e.variant==='pursuit'?.53:.64};
        }
      } else if(e.type==='block') {
        // 格挡事件由防守者发出。浮字跟随防守者，不累加连击伤害或触发命中特写。
        this.numbers=this.numbers.filter(p=>p.target!==e.id);
        this.numbers.push({...e,target:e.id,face:-e.face,t:0});
      } else if(e.type==='clashEnd') {
        this.shake=16;this.flash=.08;this.punch=.075;
      } else if(e.type==='teleport') {
        if(!this.reduced)this.traces.push({f:{...game.fighters[e.id],x:e.fromX,y:e.fromY,z:e.fromZ,state:'idle'},t:0,life:.2});
      }
    }
    step(dt,game,lobby=false) {
      if(game.cinematic) return;
      if(game.winner!==null)this.finishTime+=dt;
      this.time+=dt*(game.freeze ? .1 : 1);
      this.street.step(dt*(game.freeze?.25:1));
      this.punch=max(0,this.punch-dt*.32);
      this.blastCut=max(0,this.blastCut-dt);
      this.shake=max(0,this.shake-47*dt);this.flash=max(0,this.flash-dt);
      if(this.panel?.extra&&game.fighters[this.panel.id].state!=='special')this.panel=null;
      if(this.panel&&(this.panel.t+=dt)>this.panel.life)this.panel=null;
      const [a,b]=game.fighters;
      for(const f of game.fighters){
        this.health[f.id]=max(f.hp,this.health[f.id]-Duel.MAX_HP*.188*dt);
        if(!this.reduced&&f.state==='s2'&&f.hero===1&&!f.contact&&f.t>.12&&f.t<.45&&Math.floor(f.t*60)%3===0&&!game.freeze){
          this.traces.push({f:{...f},life:.12,t:0});
        }
      }
      const dist=abs(a.x-b.x);
      const zoom=lobby||this.reduced?1:
        1+.135*clamp((810-dist)/615)*clamp((this.H-780)/120);
      const impact=this.reduced||lobby?0:this.punch*clamp((this.H-795)/110);
      this.zoom+=(zoom+impact-this.zoom)*(lobby?1:impact?.29:.12);
      const bound=800-800/this.zoom;
      this.focus=clamp(this.focus+((a.x+b.x)*.5-this.focus)*.19,800-bound,800+bound);
      for(const p of this.numbers)p.t+=dt;
      for(const p of this.traces)p.t+=dt;
      this.numbers=this.numbers.filter(p=>p.t<.6);
      this.traces=this.traces.filter(p=>p.t<p.life);
    }
    render(game,{lobby,clean=false}) {
      const c=this.c,H=this.H,w=1600,r=this.r, off=this.off;
      const scene=DuelMedia.image('bg');
      if(this.bgKey!==this.street.plate||this.bgImg!==scene){
        this.bgKey=this.street.plate;this.bgImg=scene;
        this.floor.width=Math.ceil((w+40)*r);this.floor.height=Math.ceil((H+40)*r);
        const g=this.floor.getContext('2d');g.scale(r,r);
        if(scene)cover(g,scene,0,0,w+40,H+40);
        else shinjuku(g,w+40,H+40,off+492,this.street);
      }
      c.setTransform(r,0,0,r,0,0);
      c.save();
      const shake=this.reduced||clean?0:this.shake;
      c.translate(800+shake*sin(this.time*149+this.shake),off+467+shake*cos(this.time*195+this.shake));
      c.scale(this.zoom,this.zoom);c.translate(-this.focus,-467);
      c.drawImage(this.floor,-20,-off-20,w+40,H+40);
      if(!scene)this.street.draw(c,this.time,off);
      const purple=this.panel?.variant==='purple'&&!this.panel.casting?1-this.panel.t/.35:0;
      if(!clean&&!this.reduced&&(purple>0||this.blastCut>0)) {
        c.save(); c.globalAlpha=max(.38*purple,this.blastCut*1.26);
        cover(c,ShukuArt.get('M12'),-20,-off-20,w+40,H+40);
        c.restore();
      }
      if(!scene&&!this.reduced)drifting(c,this.time);
      if(lobby&&!clean) versus(c,800,426,1);
      const actors=game.fighters.map(f=>{
        if(game.winner===null)return (f.state==='hit'||f.state==='air')?{...f,reaction:this.reaction[f.id]}:f;
        // 结算只影响渲染，碰撞、血量和胜负已在最后一击时锁定。
        const t=this.finishTime;
        if(f.id===game.winner&&t>.52)return {...f,state:'victory',z:0};
        if(f.hp>0)return t>.52?{...f,state:'idle',z:0}:f;
        const u=clamp((t-.085)/.435);
        return {...f,reaction:this.reaction[f.id],t,state:u===0?'hit':u<1?'air':'ko',
          x:clamp(f.x-f.face*138*u*(2-u),88,1512),
          z:f.z*(1-u)+4*102*u*(1-u)};
      }).sort((a,b)=>{
        if(abs(a.y-b.y)<28){
          // 近战中让有效格挡的前臂遮住拳锋，保留 M03 贴地闪身的前景顺序。
          const close=f=>!f.hero&&f.state==='dodge'?3:
            f.state==='guard'&&f._frame<Duel.GUARD_FRAMES?2:f.contact||f.state==='attack'?1:0;
          if(close(a)!==close(b))return close(a)-close(b);
        }
        return a.y-b.y||a.z-b.z;
      });
      for (const f of actors)floorShadow(c,f,this.time,clean);
      if(!clean){
        this.fx.back(c,game);
        for (const p of this.traces){
          c.save(); c.globalAlpha=(1-p.t/p.life)*.42; DuelMotion.draw(c,p.f,this.time,true); c.restore();
        }
      }
      for(const f of actors)DuelMotion.draw(c,f,this.time);
      // 入场镜头直接沿用对战场景，角色站定后再显出计时和操作提示。
      if(clean){c.restore();return;}
      this.fx.front(c,game);
      for(const p of this.numbers){
        const u=p.t/.6; c.save();c.globalAlpha=clamp((1-u)*3);
        const block=p.type==='block';
        const edge=800/this.zoom-(block?112:74),left=this.focus-edge,right=this.focus+edge;
        const victim=actors.find(f=>f.id===p.target);
        const x=p.x+clamp(victim.x-p.x,-222,222);
        const outside=x+p.face*128<left||x+p.face*128>right;
        const px=clamp(x+p.face*(outside?-139:134+u*33),left,right);
        const top=467+(205-off-467)/this.zoom;
        const py=max(top,min(p.y-p.z-140,victim.y-victim.z-(outside?361:277))-85*u-18*sin(u*PI));
        if(block){
          lettering(c,p.perfect?'完美格挡':'格挡 −'+p.damage,px,py,p.perfect?40:34,
            p.perfect?'#ffe290':'#96fff0','center',6);
        }else{
          const size=(p.heavy?53:41)*(1+.28*clamp(1-8*u));
          if(p.combo>1)lettering(c,'累计',px,py-size*.57-13,22,'#ffe7a3','center',5);
          lettering(c,p.total,px,py,size,p.heavy?'#ffd670':'#fff','center',6,latin,-.2);
        }
        c.restore();
      }
      c.restore();
      if(this.flash>0&&!this.reduced){
        c.save(); c.globalAlpha=this.flash; c.fillStyle='#fff'; c.fillRect(0,0,w,H); c.restore();
      }
      if(this.panel&&!game.cinematic)panelHit(c,this.panel,H);
      hud(c,game,this.health,this.margin,H,this.panel,lobby);
      if(game.cinematic) special(c,game.cinematic,H,this.reduced);
    }
  }
  window.DuelScene=DuelScene;
})();
