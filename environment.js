// 两处场景共享一条可走路面。只在结算命中、着地或对撞时留下痕迹，所有效果与碰撞解耦。
(() => {
  'use strict';
  const {PI,sin,cos,min,max}=Math;
  const clamp=(value,a=0,b=1)=>min(b,max(a,value));
  const noise=i=>{ const k=sin(i*78.233+17.1)*43758.5453;return k-Math.floor(k); };
  const gold=['#ffc23f','#e7942e','#e6a130','#ffe397'];
  const slate=['#646372','#495265','#62667a','#3c3c45','#686571'];
  const decks={
    stage:{split:693,sparks:[[831,566],[1084,560],[1221,526]]},
    west:{split:677,sparks:[[861,310],[1437,347],[1360,485]]}
  };
  function mote(c,x,y,r,color,opacity) {
    if(opacity<.01)return;
    c.save();c.translate(x,y);c.scale(r,r*.73);c.globalAlpha*=opacity;
    const g=c.createRadialGradient(0,0,.05,0,0,1);
    g.addColorStop(0,color);g.addColorStop(.35,color+'c7');g.addColorStop(1,color+'00');
    c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
  }
  // 按命中方向一次性构造放射破口和碎缝。后续帧只绘制缓存的路径。
  function fissures(seed,side,cut) {
    const path=new Path2D(), chips=new Path2D(), center=new Path2D();
    const rnd=()=>noise(++seed);
    const ray=(dx,dy,angle,len,width,N)=>{
      for(let i=0;i<N;i++){
        const a=angle+(rnd()-.5)*(cut?.12:.86);
        const size=len/N*(.73+rnd()*.54);
        const x=dx+cos(a)*size,y=dy+sin(a)*size;
        const w=width*(1-i/N);
        path.moveTo(dx-sin(a)*w,dy+cos(a)*w);
        path.lineTo(x,y);path.lineTo(dx+sin(a)*w*.7,dy-cos(a)*w*.7);
        path.closePath();
        if(i%2&&i+1<N){
          const ax=angle+(.44+rnd()*.94)*(rnd()>.5?1:-1);
          path.moveTo(x,y);path.lineTo(x+size*cos(ax)*1.16,y+size*sin(ax)*1.16);
          path.lineTo(x+2.2,y+3);path.closePath();
        }
        dx=x;dy=y;
        if(rnd()<.4){
          chips.moveTo(x,y);chips.lineTo(x+3,y+11);chips.lineTo(x+7,y+7);chips.closePath();
        }
      }
    };
    if(cut) {
      for(let i=0;i<3;i++)ray(-90*side,-151+i*52,side===1?.79:PI-.79,267+rnd()*55,6-i,8);
    }else{
      for(let i=0;i<10;i++){
        const a=PI*i/5, r=24+rnd()*29;
        center.lineTo(cos(a)*r,sin(a)*r);
        ray(0,0,a,74+rnd()*116,7.5,6);
      }
      center.closePath();
    }
    return {path,chips,center};
  }
  function stone(c,b) {
    c.save(); c.translate(b.x,b.y-b.z); c.rotate(b.angle);c.scale(b.size,b.size);
    c.globalAlpha*=clamp((b.life-b.age)*3);
    c.beginPath();c.moveTo(-.87,-.28);c.lineTo(-.1,-.79);c.lineTo(.84,-.31);c.lineTo(.56,.5);
    c.lineTo(-.52,.73);c.closePath();c.lineWidth=.13;c.strokeStyle='#171927';c.stroke();
    c.fillStyle=b.color;c.fill();
    c.beginPath();c.moveTo(-.83,-.26);c.lineTo(-.1,-.78);c.lineTo(.78,-.32);c.lineTo(-.16,-.21);c.closePath();
    c.fillStyle='#ddd8cb';c.fill();c.restore();
  }
  class Street {
    constructor(area='stage',reduced=false) {
      this.area=Object.hasOwn(decks,area)?area:'stage';
      this.reduced=reduced; this.ruined=false;
      this.blast=0; this.dust=[]; this.rocks=[]; this.scars=[]; this.seq=0;
    }
    get plate(){return this.area+(this.ruined?'Ruins':'');}
    get split(){return decks[this.area].split;}
    impact(e,game) {
      if(DuelMedia.image('bg'))return;
      const hit=e.type==='hit', clash=e.type==='clashEnd', land=e.type==='land';
      const major=clash||hit&&(e.variant==='purple'||e.move==='special'||e.move==='ult'&&e.heavy);
      const lightSlash=hit&&e.hero&&e.move==='s1';
      const collapse=hit&&!e.hero&&e.move==='s1'&&e.stage===(e.powered?7:5);
      if(!major&&!land&&!lightSlash&&!collapse&&!(hit&&e.heavy))return;
      const key=++this.seq*147;
      const fire=!!(e.hero&&hit&&e.move==='special');
      const slash=!!(e.hero&&hit&&e.move!=='attack'&&!fire);
      const scale=major?1.33:land?.43:lightSlash?.57:collapse?.76:e.variant==='black'?1.14:.85;
      this.scars.push({x:e.x,y:e.y,scale,slash,fire,t:0,...fissures(key,e.face,slash)});
      if(this.scars.length>11)this.scars.shift();
      if(!this.ruined&&(major||e.heavy&&game.fighters.some(f=>f.hp<=Duel.MAX_HP*.28))){
        this.ruined=true;this.blast=this.reduced?0:1;
        if(!this.reduced){
          for(let i=0;i<19;i++){
            const x=i*95-55+noise(key+i)*40;
            this.dust.push({x,y:480-37*noise(i),dir:(x-e.x)*.06,
              rise:105+noise(i+3)*130,r:121+noise(i+9)*120,age:-noise(i)*.12,life:1.3+noise(i+1)*.7});
          }
        }
      }
      if(this.reduced)return;
      const count=major?28:land?6:lightSlash?4:11;
      for(let i=0;i<count;i++){
        const j=key+i*13, direction=i%2?1:-1;
        const x=e.x+direction*(10+noise(j)*64)*scale;
        const y=clamp(e.y+(noise(j+2)-.5)*72,506,760);
        this.rocks.push({x,y,z:0,vx:direction*(80+noise(j+3)*339)*scale,vy:(noise(j+4)-.5)*161,
          vz:(231+noise(j+5)*628)*scale,angle:noise(j+6)*5,spin:(noise(j+7)-.5)*26,
          size:(4+noise(j+8)*12)*scale,color:slate[i%slate.length],life:.89+noise(j+9)*.7,age:0,bounce:0});
        if(i<6)this.dust.push({x,y,dir:direction*(130+noise(j)*100)*scale,rise:28+noise(j)*99*scale,
          r:57+noise(j+11)*91*scale,age:0,life:.45+noise(j+10)*.41});
      }
      if(this.rocks.length>64)this.rocks.splice(0,this.rocks.length-64);
      if(this.dust.length>40)this.dust.splice(0,this.dust.length-40);
    }
    step(dt) {
      this.blast=max(0,this.blast-dt*2.7);
      for(const s of this.scars)if(s.t<3)s.t+=dt;
      for(const b of this.rocks){
        b.age+=dt;
        if(b.bounce>=2)continue;
        b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt-1120*dt*dt;b.vz-=2240*dt;
        b.angle+=b.spin*dt;
        if(b.z<=0){
          b.z=0;b.bounce++;b.vz*=-.25;b.vx*=.54;b.vy*=.33;b.spin*=.33;
        }
      }
      for(const d of this.dust)d.age+=dt;
      if(this.rocks.length)this.rocks=this.rocks.filter(b=>b.age<b.life);
      if(this.dust.length)this.dust=this.dust.filter(d=>d.age<d.life);
    }
    draw(c,t,off) {
      c.save();
      if(!this.reduced) {
        if(this.ruined)this.smoke(c,t,off);
        if(this.area==='west')this.leaves(c,t);
      }
      for(const s of this.scars){
        if(s.fire){
          c.save();c.translate(s.x,s.y);c.scale(1,.26);
          mote(c,0,0,289,'#110b0c',.96);
          if(!this.reduced)mote(c,0,0,170,'#ff5e0c',clamp(1-s.t/2.8)*.62);
          c.restore();
        }
        c.save();c.translate(s.x,s.y);c.scale(s.scale,s.scale*.273);
        c.globalAlpha=(s.slash?.81:.89)*(.93-.34*clamp(s.t));
        c.save();c.translate(0,4);c.fillStyle='#e0dbd2';c.fill(s.path);c.fill(s.chips);c.restore();
        c.fillStyle='#0b0e1b';c.fill(s.path);c.fill(s.center);c.fill(s.chips);
        const lifetime=s.fire?2.36:.25;
        if(!this.reduced&&s.t<lifetime){
          c.globalAlpha=clamp(1-s.t/lifetime)*.83;c.fillStyle=s.fire?'#ff641f':s.slash?'#ffeccf':'#ffc776';c.fill(s.path);
        }
        c.restore();
      }
      for(const d of this.dust){
        if(d.age<0)continue;
        const u=d.age/d.life;
        mote(c,d.x+d.dir*u,d.y-d.rise*u,d.r*(.43+.86*u),'#ccc1b3',.6*sin(PI*u**.56));
      }
      for(const b of this.rocks)stone(c,b);
      c.restore();
    }
    leaves(c,t){
      for(let i=0;i<(this.ruined?8:24);i++){
        const u=(i*.374+t*(.115+.08*noise(i)))%1;
        const x=((i*643+t*64+sin(u*8+i)*66+1600)%1720)-50, y=48+u*573+14*sin(t*2+i);
        c.save();c.translate(x,y);c.rotate(u*10+i);c.scale(.4+noise(i+4)*.8,.6+sin(u*17+i)*.36);
        c.globalAlpha=sin(u*PI)*.93;c.fillStyle=gold[i%4];c.beginPath();
        c.moveTo(-6,1);c.quadraticCurveTo(-4,-6,8,-4);c.quadraticCurveTo(6,2,-6,1);c.fill();c.restore();
      }
    }
    smoke(c,t,off) {
      const span=min(off+532,745);
      for(let i=0;i<11;i++){
        const u=(t*.21+i*.617)%1;
        const x=971+523*noise(i+94)-50*u;
        mote(c,x,453-310*u-65*noise(i),48+136*u,'#b1a9a4',.225*sin(u*PI));
      }
      for(const [a,b] of decks[this.area].sparks){
        const x=a*1640/1672-20,y=497-span*(1-b/this.split);
        const u=(t*1.7+a*.37)%1;
        if(u>.66)continue;
        mote(c,x,y,26*(1-u),'#ffad37',.65*(1-u));
        for(let i=0;i<5;i++){
          const s=(u*1.7+.237*i)%1,dx=(noise(a+i)-.5)*72;
          c.globalAlpha=clamp(1-u*1.49);c.fillStyle='#fff2af';
          c.fillRect(x+dx*s,y+93*s*s-24*s,1.7,3+s*6);
        }
        c.globalAlpha=1;
      }
      if(this.blast>0)mote(c,833,454,1260,'#fff6e4',this.blast*.56);
    }
  }
  window.DuelStreet=Street;
})();
