// 仅从本地加载已确定的对战素材。发布时由 tools/build.cjs 把这张清单内嵌。
(() => {
  'use strict';
  const paths = {
    stage: 'assets/stage.webp', stageRuins: 'assets/stageRuins.webp',
    west: 'assets/west.webp', westRuins: 'assets/westRuins.webp',
    gojoGuard: 'assets/gojoGuard.webp', sukunaGuard: 'assets/sukunaGuard.webp',
    gojoTech: 'assets/gojoTech.webp', sukunaTech: 'assets/sukunaTech.webp',
    gojoMelee: 'assets/gojoMelee.webp', sukunaMelee: 'assets/sukunaMelee.webp',
    gojoOutput: 'assets/gojoOutput.webp', sukunaArrow: 'assets/sukunaArrow.webp',
    gojo: 'assets/gojo.webp', sukuna: 'assets/sukuna.webp',
    gojoMove: 'assets/gojoMove.webp', sukunaMove: 'assets/sukunaMove.webp',
    gojoExtra: 'assets/gojoExtra.webp', sukunaExtra: 'assets/sukunaExtra.webp',
    gojoBreath: 'assets/gojoBreath.webp', sukunaBreath: 'assets/sukunaBreath.webp',
    G01: 'assets/G01.webp', S01: 'assets/S01.webp',
    G07: 'assets/G07.webp', S07: 'assets/S07.webp',
    S02: 'assets/S02.webp', S08: 'assets/S08.webp', A08: 'assets/A08.webp',
    M03: 'assets/M03.webp', M10: 'assets/M10.webp',
    L01: 'assets/L01.webp', L03: 'assets/L03.webp',
    G02: 'assets/G02.webp', G04: 'assets/G04.webp', G08: 'assets/G08.webp',
    C01: 'assets/C01.webp', C02: 'assets/C02.webp', C07: 'assets/C07.webp',
    M07: 'assets/M07.webp', M09: 'assets/M09.webp', M11: 'assets/M11.webp', M12: 'assets/M12.webp'
  };
  const images = new Map();
  const get = key=>images.get(key);
  // 漫画裁片沿用用户原图中的坐标。WebP 副本可在打包时降低解码尺寸。
  const original={
    G01:[1280,1750], S01:[1280,1690], G02:[1280,1586], G04:[1280,2286], G08:[2860,3117],
    M07:[1856,2482], M09:[2352,1422], M11:[1323,2048], M12:[2807,1457]
  };
  function crop(c,key,x,y,w,h,dx,dy,dw,dh){
    const img=get(key),size=original[key];
    const sx=size?img.width/size[0]:1, sy=size?img.height/size[1]:1;
    c.drawImage(img,x*sx,y*sy,w*sx,h*sy,dx,dy,dw,dh);
  }
  const ready = DuelCover.batch(Object.entries(paths), ([key,path]) => new Promise((resolve,reject)=>{
    const img=new Image();
    img.onload=()=>{
      images.set(key,img);
      resolve();
    };
    img.onerror=()=>reject(new Error(key));
    img.src=path;
  }));

  // 每项为图集号、非透明边界、横向支撑点、缩放、着力点。坐标均在原始图集中。
  const frames = [{
    idle:[0,56,10,454,469,254,.683,386,118],
    low:[0,564,84,939,468,748,.69,903,198],
    jab:[0,1052,17,1484,470,1259,.686,1469,119],
    kick:[0,36,511,502,1007,175,.654,482,626],
    shoot:[0,591,505,961,1007,738,.659,953,592],
    seal:[0,1110,505,1390,1007,1253,.659,1284,593],
    run0:[1,22,24,420,422,217,.722,370,120],
    run1:[1,540,24,798,423,652,.718,780,131],
    run2:[1,875,34,1305,422,1076,.72,1219,164],
    run3:[1,1414,27,1684,423,1541,.721,1655,183],
    upper:[1,34,452,382,874,187,.722,359,470],
    hurt:[1,493,510,730,874,610,.715,641,647],
    air:[1,832,488,1232,809,1007,.709,1110,530],
    down:[1,1217,776,1755,869,1481,.653,1451,848],
    guard:[2,40,22,440,494,232,.655,369,148],
    half:[2,541,23,916,495,726,.654,866,146],
    cross:[2,1036,48,1509,495,1247,.666,1494,217],
    knee:[2,57,514,346,1014,159,.655,310,668,250,618],
    heavy:[2,433,612,1014,1013,693,.663,999,726],
    palm:[2,1059,538,1493,1014,1255,.649,1468,635],
    rest0:[3,48,12,462,495,255,.65,360,115],
    rest1:[3,560,17,974,495,767,.65,872,124],
    rest2:[3,1072,17,1487,495,1279,.65,1384,132],
    rest3:[3,48,529,462,1007,255,.65,360,634],
    rest4:[3,560,520,974,1008,767,.65,872,626],
    victory:[3,1101,511,1447,1007,1274,.67,1366,692],
    gather:[4,56,12,379,435,217,.748,209,143],
    draw:[4,476,49,801,436,638,.75,735,139],
    pull:[4,876,62,1314,435,1098,.746,1290,140],
    clench:[4,1362,15,1747,435,1555,.751,1612,184],
    point:[4,50,474,313,876,184,.748,298,531],
    aim:[4,423,470,801,874,604,.752,796,554],
    fire:[4,831,467,1249,874,1026,.748,1245,554],
    release:[4,1287,467,1756,875,1525,.748,1701,541],
    load:[5,34,53,396,442,211,.755,331,168],
    sweep:[5,479,87,835,442,645,.747,703,377],
    drive:[5,910,45,1312,442,1105,.76,1304,154],
    hook:[5,1365,22,1732,442,1549,.753,1714,50],
    jaw:[5,39,470,376,872,207,.75,297,568],
    ribs:[5,446,538,726,872,580,.751,685,727],
    slip:[5,774,628,1268,801,1016,.693,1130,779],
    slide:[5,1307,546,1757,860,1525,.728,1565,626],
    ready0:[6,47,11,396,429,221,.755,357,133],
    ready1:[6,491,26,840,429,665,.755,800,147],
    ready2:[6,934,49,1284,429,1109,.755,1243,154],
    ready3:[6,1378,12,1726,429,1553,.755,1685,134],
    duck:[6,45,517,393,866,218,.755,311,656],
    sway:[6,478,522,838,866,650,.756,748,654],
    dive:[6,839,588,1309,863,1060,.738,1284,847],
    brace:[6,1433,539,1680,867,1555,.747,1641,850],
    open:[7,51,8,388,432,219,.749,326,239,97,252],
    split:[7,458,9,850,433,662,.747,825,98,480,100],
    converge:[7,938,8,1278,433,1108,.744,1186,109,1115,109],
    fuse:[7,1382,24,1724,433,1554,.751,1577,133,1553,127],
    poise:[7,44,458,386,879,219,.749,291,527,290,570],
    flick:[7,463,463,844,877,648,.753,839,537,669,566],
    recoil:[7,917,459,1303,877,1112,.75,1267,505,944,683],
    settle:[7,1384,451,1719,878,1552,.748,1674,669,1434,719]
  },{
    idle:[0,46,11,425,462,226,.681,392,114],
    low:[0,559,87,942,463,724,.69,901,229],
    jab:[0,1058,26,1476,464,1244,.685,1465,136],
    kick:[0,40,513,526,1008,168,.635,509,653],
    shoot:[0,531,520,939,1007,705,.651,928,627],
    seal:[0,1106,507,1440,1008,1274,.646,1277,642],
    run0:[1,22,29,387,426,197,.705,369,147],
    run1:[1,528,23,795,429,651,.692,777,169],
    run2:[1,882,31,1310,404,1083,.708,1247,143],
    run3:[1,1408,24,1686,430,1546,.704,1666,161],
    upper:[1,33,456,418,873,218,.706,385,479],
    hurt:[1,503,507,795,873,632,.697,660,649],
    air:[1,865,519,1273,786,1041,.7,1108,592],
    down:[1,1267,774,1760,874,1488,.66,1435,840],
    guard:[2,49,24,414,481,227,.66,354,159],
    half:[2,539,26,915,481,713,.66,871,144],
    cross:[2,1035,45,1509,481,1237,.667,1493,225],
    knee:[2,56,516,327,1009,157,.645,288,667,259,620],
    heavy:[2,416,649,972,1006,648,.662,959,767],
    palm:[2,1001,606,1492,1007,1223,.676,1461,712],
    rest0:[3,45,12,425,463,227,.681,391,112],
    rest1:[3,557,18,934,463,739,.681,900,119],
    rest2:[3,1069,27,1444,463,1251,.681,1412,128],
    rest3:[3,45,528,420,975,227,.681,387,629],
    rest4:[3,557,516,938,975,739,.681,904,613],
    victory:[3,1154,512,1373,995,1264,.665,1318,678],
    fingers:[4,49,23,402,432,224,.748,236,87],
    slice:[4,490,23,835,433,659,.748,823,105],
    cutLow:[4,933,39,1282,432,1099,.753,1233,240],
    cutHigh:[4,1382,12,1723,432,1554,.751,1693,21],
    sprint:[4,20,468,395,861,204,.737,376,653],
    seize:[4,466,492,824,866,633,.754,782,564],
    cleave:[4,897,504,1318,863,1118,.752,1296,624],
    join:[4,1393,449,1704,870,1549,.752,1549,562],
    hammer:[5,33,15,411,437,224,.737,310,55],
    lift:[5,468,18,766,434,622,.753,737,179],
    heel:[5,941,34,1329,435,1016,.761,1311,171],
    pivot:[5,1391,43,1743,433,1561,.76,1641,132],
    jaw:[5,62,471,385,857,218,.76,289,557],
    ribs:[5,521,518,761,857,641,.761,700,662],
    slide:[5,868,546,1319,839,1085,.738,1129,628],
    brace:[5,1386,562,1700,853,1541,.752,1681,676],
    ready0:[6,43,12,401,433,222,.736,360,110],
    ready1:[6,487,31,844,433,666,.736,805,125],
    ready2:[6,931,50,1288,433,1110,.736,1245,155],
    ready3:[6,1374,12,1731,433,1553,.736,1693,109],
    gather:[6,40,456,409,877,224,.74,245,575],
    pray:[6,483,455,853,876,668,.74,665,559],
    glare:[6,926,455,1296,876,1111,.74,1110,577],
    push:[6,1363,471,1751,876,1557,.746,1683,568],
    // 扩展技帧末两项是另一只手的位置，方便双手焰和弓弦分别跟踪。
    kindle:[7,48,23,385,431,216,.752,338,225,111,224],
    ignite:[7,493,24,824,431,656,.752,735,171,625,180],
    nock:[7,917,30,1270,431,1091,.75,1213,161,1172,150],
    pullString:[7,1372,24,1746,431,1550,.756,1728,109,1481,134],
    bow:[7,47,463,412,872,214,.755,394,550,178,540],
    loose:[7,472,466,853,873,655,.755,831,542,518,529],
    follow:[7,897,469,1312,873,1094,.758,1289,567,921,559],
    relax:[7,1376,461,1725,873,1544,.75,1651,672,1461,673]
  }];
  const sheets = [
    ['gojo','gojoMove','gojoExtra','gojoBreath','gojoTech','gojoMelee','gojoGuard','gojoOutput'],
    ['sukuna','sukunaMove','sukunaExtra','sukunaBreath','sukunaTech','sukunaMelee','sukunaGuard','sukunaArrow']
  ];
  const breathe = [0,0,1,1,2,2,2,3,3,0,4,4,4,0];
  const stance = [0,0,0,1,1,2,2,1,1,3,3,3];
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  // 动作表按引擎的动作帧选原画。顿帧和领域定格期间不推进，着力点与画面共用同一帧。
  const phases = {
    attack1: [[0,'guard'],[2,'half'],[5,'jab'],[11,'half'],[15,'guard']],
    attack2: [[0,'half'],[2,'low'],[5,'half'],[7,'cross'],[13,'half'],[17,'guard']],
    attack3: [[0,'guard'],[2,'low'],[7,'cross'],[9,'upper'],[15,'half'],[19,'guard']],
    attack4: [[0,'half'],[3,'low'],[6,'knee'],[12,'kick'],[21,'knee'],[26,'guard'],[30,'idle']],
    twist: [[0,'half'],[2,'load'],[5,'low'],[7,'drive'],[12,'cross'],[16,'half']],
    lift: [[0,'drive'],[3,'sweep'],[6,'load'],[9,'hook'],[15,'upper'],[19,'guard']],
    heel: [[0,'guard'],[3,'low'],[6,'lift'],[12,'heel'],[20,'lift'],[24,'pivot'],[28,'half'],[31,'guard']],
    slam: [[0,'jab'],[2,'hammer'],[7,'cross'],[12,'palm'],[16,'guard']],
    black: [[0,'half'],[3,'low'],[8,'load'],[11,'drive'],[16,'heavy'],[22,'duck'],[27,'guard']],
    blackS: [[0,'half'],[3,'low'],[6,'hammer'],[10,'cross'],[12,'heavy'],[22,'pivot'],[27,'guard']],
    // M10 的近身格挡用双方已有的收臂、抬膝和复位姿势衔接。收招时放下护腿。
    guard: [[0,'half'],[2,'knee'],[Duel.GUARD_FRAMES,'half'],[Duel.GUARD_FRAMES+3,'guard']],
    blue: [[0,'gather'],[5,'draw'],[11,'pull'],[20,'draw'],[24,'gather'],[28,'guard']],
    blueHold: [[0,'gather'],[5,'draw'],[11,'pull'],[20,'draw'],[24,'gather'],[27,'clench'],[34,'pull'],[41,'draw'],[45,'guard']],
    red: [[0,'point'],[6,'aim'],[12,'fire'],[22,'aim'],[26,'point'],[31,'guard']],
    purple: [[0,'gather'],[4,'point'],[8,'aim'],[12,'release'],[22,'shoot'],[27,'palm'],[31,'guard']],
    slash: [[0,'low'],[4,'fingers'],[10,'slice'],[17,'shoot'],[21,'fingers'],[26,'guard']],
    volley: [[0,'low'],[4,'fingers'],[10,'slice'],[17,'shoot'],[21,'fingers'],[27,'cutLow'],[32,'slice'],[34,'cutHigh'],[40,'slice'],[45,'fingers'],[48,'guard']],
    rush: [[0,'low'],[3,'sprint'],[8,'run0'],[12,'sprint'],[17,'run2'],[21,'sprint'],[25,'seize'],[28,'cleave'],[34,'pivot'],[37,'guard']],
    void: [[0,'seal'],[44,'point'],[50,'release'],[57,'clench'],[62,'guard']],
    shrine: [[0,'gather'],[3,'pray'],[7,'join'],[12,'seal'],[39,'glare'],[47,'fingers'],[52,'cutLow'],[59,'fingers'],[64,'guard']],
    arrow: [[0,'kindle'],[7,'ignite'],[14,'nock'],[23,'pullString'],[32,'bow'],[42,'loose'],[50,'follow'],[66,'relax'],[73,'guard']],
    output: [[0,'open'],[8,'split'],[18,'converge'],[29,'fuse'],[39,'poise'],[48,'flick'],[57,'recoil'],[72,'settle'],[80,'guard']],
    dodge: [[0,'brace'],[3,'sprint'],[7,'pivot'],[10,'guard']],
    evade: [[0,'duck'],[2,'sway'],[4,'slip'],[7,'slide'],[9,'brace'],[11,'duck']],
    escape: [[0,'dive'],[4,'brace'],[7,'duck'],[10,'guard']],
    rise: [[0,'down'],[3,'slide'],[7,'brace'],[11,'low'],[13,'guard']]
  };
  function action(f,clock=f.t) {
    const n=Math.floor(f.t*60+.0001);
    let key=f.state;
    if(key==='run') {
      const step=Math.floor(f.t*14)%4;
      return 'run'+(f.vx*f.face<0?3-step:step);
    }
    if(key==='victory')return key;
    if(key==='idle') {
      if(f.t>0&&n<8)return 'guard';
      if(reduce.matches)return 'ready0';
      if(f.t>0&&n<20)return 'rest'+breathe[Math.floor(clock*8)%breathe.length];
      return 'ready'+stance[Math.floor(clock*(f.hero?5.7:6)+f.hero*4)%stance.length];
    }
    if(key==='hit')return n<7?(f.reaction||'jaw'):n<13?'hurt':f.hero?'low':'duck';
    if(key==='air'){
      if(n<4&&!f._recoil)return f.reaction||'jaw';
      if(f._recoil&&n>12)return 'slide';
      return 'air';
    }
    if(key==='ko'||key==='down')return 'down';
    if(key==='attack'){
      if(f.variant==='black')key=f.hero?'blackS':'black';
      else key=(f.hero?['','attack1','slam','attack3','heel']:['','attack1','twist','lift','attack4'])[f.stage];
    }
    if(key==='s1')key=f.hero?(f.powered?'volley':'slash'):(f.powered?'blueHold':'blue');
    if(key==='s2'){
      if(f.hero&&f.contact)return n>=26?'cleave':n<12||n>=18?'seize':f.variant==='pursuit'?'push':'palm';
      key=f.hero?'rush':f.variant==='purple'?'purple':'red';
    }
    if(key==='ult')key=f.hero?'shrine':'void';
    if(key==='special')key=f.hero?'arrow':'output';
    if(key==='dodge'&&!f.hero)key=f.inv*60+n>30?'escape':'evade';
    const steps=phases[key];
    if(!steps)return 'idle';
    for(let i=steps.length-1;i>=0;i--)if(steps[i][0]<=n)return steps[i][1];
    return 'guard';
  }
  function joint(f) {
    if (DuelMedia.frame(f,f.t)) return null;
    const key=action(f), a=frames[f.hero][key];
    // 抬膝帧在普攻中跟随膝尖，格挡时改用前臂的接触点。
    const i=f.state==='guard'&&key==='knee'?9:7;
    return [(a[i]-a[5])*a[6],(a[i+1]-a[4])*a[6]];
  }
  function hands(f) {
    if(f.state!=='special'||DuelMedia.frame(f,f.t))return null;
    const a=frames[f.hero][action(f)];
    if(a.length<11)return null;
    return [7,9].map(i=>[(a[i]-a[5])*a[6],(a[i+1]-a[4])*a[6]]);
  }
  function sprite(c,f,clock,ghost) {
    const key=action(f,clock), a=frames[f.hero][key];
    const img=get(sheets[f.hero][a[0]]);
    if(!img)return;
    const [,x,y,right,bottom,origin,s,tipX,tipY]=a;
    const w=right-x+5,h=bottom-y+5;
    const dx=(x-2-origin)*s,dy=(y-bottom-2)*s;
    const resting=key.startsWith('rest')||key.startsWith('ready')||key==='idle'||key==='guard';
    if(resting&&!ghost){
      const hue=f.hero?'#ff363b':'#0c92ff';
      const p=clock*2.9+f.hero*1.8;
      // 双方的咒力光晕使用不同相位。足部不随呼吸漂移。
      c.save();
      c.translate(0,-137);c.scale(1,1.36);
      const r=146+5*Math.sin(p);
      const g=c.createRadialGradient(0,0,12,0,0,r);
      g.addColorStop(0,hue+'6a');g.addColorStop(.7,hue+'35');g.addColorStop(1,hue+'00');
      c.fillStyle=g;c.fillRect(-r,-r,2*r,2*r);c.restore();
    }
    if (f.inv>0&&!ghost&&f.state!=='ult'&&f.state!=='dodge')c.globalAlpha*=reduce.matches?.83:.77+.13*Math.sin(clock*37);
    if (f.flash>0&&!ghost&&!reduce.matches)c.filter='brightness(1.43) contrast(.91)';
    c.drawImage(img,x-2,y-2,w,h,dx,dy,w*s,h*s);
    if(resting&&!ghost){
      c.save();
      c.translate((tipX-origin)*s,(tipY-bottom)*s);
      c.globalCompositeOperation='lighter';
      const col=f.hero?'#ff3930':'#00adff', s1=1+.18*Math.sin(clock*5+f.hero);
      const g=c.createRadialGradient(0,0,0,0,0,39*s1);
      g.addColorStop(0,col+'7d');g.addColorStop(.4,col+'4a');g.addColorStop(1,col+'00');
      c.fillStyle=g;c.fillRect(-49,-49,98,98);
      for(let i=0;i<10;i++){
        const t=(i*.618+clock*.79)%1;
        const x=20*Math.cos(i*4.1+t*3.6),y=20-68*t;
        c.globalAlpha=Math.sin(t*Math.PI)*.83;
        c.fillStyle=i%3?col:'#fff';
        c.beginPath();c.moveTo(x,y);c.lineTo(x-1.8,y+4);c.lineTo(x+1,y+8);c.lineTo(x+1.6,y+3);c.fill();
      }
      c.restore();
    }
  }
  window.ShukuArt={get,ready,sprite,joint,hands,action,crop};
})();
