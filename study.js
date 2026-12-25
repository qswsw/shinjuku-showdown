// 「原图对照」是独立、无声的对练。只指定初始距离、能量和按键，使用正常判定、顿帧与特效。
// 时间轴向后拖动时从固定初态重放，不保存整段截图，也不改动暂停中的对局。
(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const layout=`
    <div class="studyControls">
      <select id="studyHero" aria-label="演示角色"><option value="0">五条悟</option><option value="1">两面宿傩</option></select>
      <select id="studyLesson" aria-label="选择招式或场景"></select>
      <button id="studyBack">回招式表</button>
    </div>
    <div id="studyScreen">
      <button id="studyRef" aria-label="切换对照图"></button>
      <div id="studyStage"><canvas id="studyCanvas" aria-label="游戏实战演示"></canvas></div>
    </div>
    <div id="studyScrub">
      <button id="studyPlay">暂停</button>
      <button id="studyPrev" aria-label="上一帧" title="上一帧">‹</button>
      <input type="range" min="0" id="studyFrame" value="0" aria-label="演示进度">
      <button id="studyNext" aria-label="下一帧" title="下一帧">›</button>
      <button id="studySpeed" aria-label="切换播放速度">0.5×</button>
      <button id="studyKey">关键帧</button>
    </div>
    <div id="studyCaption"><strong id="studyInfo"></strong><span id="studyTick"></span></div>
    <p id="studyHint"></p>`;
  const titles={
    G01:'迎击架势', S01:'伸掌迎击', G07:'新宿拳架', S07:'新宿迎战', G02:'咒力缠拳', G04:'指尖反转',
    G08:'茈的手势', C01:'领域交锋', C02:'双方结印', C07:'近身拳击', M03:'矮身闪避', M07:'神龛俯瞰',
    M09:'结界破裂', M10:'近身交锋', M11:'黑闪', M12:'街区爆发', L01:'新宿大铁桥', L03:'环形信号架',
    A08:'涩谷弓矢', S02:'双手火焰', S08:'赤焰近景'
  };
  // 第一次输入前保留起势。各段都从相同的帧数重新计算，按键窗口与实战一致。
  const lessons=hero=>[
    hero?['volley','解 · 三道飞斩',['S07','S01'],585,143,58,'长按一技能。前手从并指平切变成斜下与斜上两次挥斩。参考图给出手型，追加两刀是对战设计。']:
      ['well','苍 · 输出最大',['G02','G07'],536,166,57,'长按一技能。看掌心收拢、碎石离地和牵引加深。青白咒力取色自 G02，球心轨迹由游戏计算。'],
    hero?['palm','捌 · 贴身',['S01','S07'],155,125,28,'靠近后按二技能。只有掌心贴到对手时才出现切割，收招前再补一记推掌。']:
      ['red','赫 · 指尖反转',['G04'],281,113,32,'按二技能。另一手稳住上臂，红色光束回卷到指尖，随后向外爆发。'],
    hero?['pursuit','解 → 捌 · 追斩',['C07','S01'],550,153,61,'先按一技能，解命中后 0.75 秒内按二技能。观察突进时的身体倾角和停手位置。追击窗口由游戏设定。']:
      ['purple','苍 → 赫 · 虚式「茈」',['G08','M12','G04'],555,183,88,'一技能发动后接二技能。对照手指弹出的方向与街区的弧形爆发，停在关键帧可看融合瞬间。'],
    ['stance','迎战架势',hero?['S07','S01']:['G07','G01'],636,141,22,
      hero?'对照黑发、臂部咒纹和伸向前方的半握手掌。原图朝左，场内按对手方向翻转。':'注意五条悟一手握拳朝前，另一手张开靠近耳侧。脚底保持落点，重心随呼吸下沉。'],
    ['four','体术 · 四连击',['M10','C07'],156,153,82,
      hero?'长按普攻。提膝、展胯、横踢，再转身收腿。M10 供腿部姿态和近身距离参考。':'长按普攻。第二击拧腰贴身，第三击向上挑，第四击以侧踢收尾。段数与节奏为对战设计。'],
    hero?['short','解 · 单次飞斩',['S07','S01'],585,109,29,'点按一技能。留意并指划出的第一刀，再切回长按版本比较追加挥斩。']:
      ['slip','矮身闪避',['M03','G07'],443,92,23,'按闪避键。看肩线后仰、身体压至近乎水平，再以手撑地起身。位移和无敌时间由引擎控制。'],
    hero?['weave','体术 · 躲拳交锋',['M03','S07'],303,107,36,'宿傩挥拳时，五条悟从拳下闪过。用两人的移动与闪避还原 M03 的近身交错，普通攻击可以打空。']:
      ['fist','苍 · 近身缠拳',['G02','C07'],185,129,60,'近距离发动苍，在牵引结束前接普攻。青白咒力跟随拳头，伤害仍按原有普攻计算。'],
    ['black','体术 · 黑闪',['M11','C07'],155,156,85,
      '第四段起手后松开普攻，在命中前再按。黑线从拳头接触处向外分叉。M11 画的是五条悟，双方共用输入规则。'],
    ['guard','体术 · 完美格挡与反击',['M10',hero?'S07':'G07'],216,99,25,
      '正面迎拳时按格挡，金色火花亮起后立即按普攻还击。M10 提供近身格挡的姿势参考，完美格挡的时机和反击为对战设计。'],
    ['domain',hero?'领域 · 伏魔御厨子':'领域 · 无量空处',hero?['M07','C02','C01']:['C02','C01'],536,184,101,
      hero?'满能量时按领域键。双手结印后，神龛从街区浮现，斩击落在地面与对手之间。':'满能量时按领域键。单手结印后空间转暗，定身六段，再由黑色中心向外爆开。'],
    ['clash','领域对撞',['C01','C02','M09'],592,167,80,
      '对手展开领域后，0.8 秒内反开。先展示双方结印，再切入领域相撞和结界破碎，两人无伤弹开。'],
    hero?['special','扩展 · 火焰弓矢「开」',['A08','S02','S08'],720,155,55,
      'A08 是涩谷时期的拉弓动作。这里改用伏黑受肉造型，双手火焰参考 S02。开启扩展后点按 L 或 3，蓄力可被打断。']:
      ['special','扩展 · 200% 茈',['G08','M12'],720,166,69,
      'G08 提供开战前的手势，M12 提供爆发远景。开启扩展后点按 L 或 3 蓄力，和「苍」接「赫」分开判定。'],
    ['stage','场景 · 新宿大铁桥',['L01','M12'],559,208,174,
      '对照绿色高架桥、蛹形高楼和站前路面。观察冲击后断开的桥身、远处楼体的缺口和地面裂纹。'],
    ['west','场景 · 新宿警署前',['L03','M12'],559,208,174,
      '对照环形信号架、玻璃幕墙和银杏。冲击后红灯熄灭、金属梁扭曲，路边只剩稀疏的枝叶。']
  ];
  function controls(which,n){
    if(which==='short')return {s1:n===0};
    if(which==='volley'||which==='well')return {s1:n>=0&&n<=35};
    if(which==='red'||which==='palm')return {s2:n===0};
    if(which==='pursuit'||which==='purple')return {s1:n===0,s2:n===(which==='purple'?53:31)};
    if(which==='four'||which==='black')return {attack:n>=0&&n<52||which==='black'&&n===56};
    if(which==='guard')return {guard:n===0,attack:n===9};
    if(which==='domain')return {ult:n===0};
    if(which==='special')return {special:n===0};
    if(which==='clash')return {ult:n===24};
    if(which==='slip')return {dodge:n===0};
    if(which==='weave')return {attack:n>=0&&n<17};
    if(which==='fist')return {s1:n===0,attack:n>=32&&n<47};
    if(which==='west'||which==='stage')return {ult:n===26};
    return {};
  }
  function open(initial,area,back) {
    const menu=$('studyLesson'), who=$('studyHero'), slider=$('studyFrame'), ref=$('studyRef');
    const canvas=$('studyCanvas'), scene=new DuelScene(canvas);
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    let frame=0,game,lesson,pic=0,playing=false,handle=0,last=0,carry=0,rate=.5,dirty=true;
    who.value=initial;
    scene.resize(900,.75,0);
    function reset(){
      const [key,,,gap]=lesson;
      scene.reset(key==='stage'||key==='west'?key:area);
      scene.fx=new DuelFX();
      game=new Duel({hero:Number(who.value),mode:'local',extras:key==='special',seed:7});
      const [a,b]=game.fighters;
      a.x=800-gap/2;b.x=800+gap/2;a.energy=b.energy=100;
      frame=0;
    }
    function step(){
      const n=frame-18,key=lesson[0];
      const events=game.step(1/60,controls(key,n),{
        ult:key==='clash'&&n===0,attack:key==='slip'&&n===-2||key==='guard'&&n===0,dodge:key==='weave'&&n===13
      });
      for(const e of events){scene.fx.event(e,game);scene.event(e,game);}
      scene.fx.step(1/60,game);scene.step(1/60,game);
      frame++;
    }
    function seek(target){
      target=Math.max(0,Math.min(lesson[4],target));
      if(target<frame)reset();
      while(frame<target)step();
      slider.value=frame;
      $('studyTick').textContent='第 '+frame+' / '+lesson[4]+' 帧';
      dirty=true;
    }
    function setPlay(run) {
      playing=run;last=performance.now();carry=0;
      $('studyPlay').textContent=playing?'暂停':'播放';
      $('studyPlay').setAttribute('aria-pressed',String(playing));
    }
    function freeze(at){setPlay(false);seek(at);}
    function render(now){
      if(playing&&!document.hidden) {
        carry+=Math.max(0,Math.min(.1,(now-last)/1000))*rate*60;
        const steps=Math.floor(carry);
        if(steps){seek((frame+steps)%(lesson[4]+1));carry-=steps;}
      }
      last=now;
      if(dirty){
        scene.render(game,{lobby:false});
        dirty=false;
      }
      handle=requestAnimationFrame(render);
    }
    function reference() {
      const ids=lesson[2],id=ids[pic];
      const image=ShukuArt.get(id).cloneNode();
      image.alt=id+' · '+titles[id];
      ref.replaceChildren(image);
      ref.disabled=ids.length<2;
      const label=document.createElement('span');
      label.textContent=id+(ids.length>1?'　'+(pic+1)+' / '+ids.length+'　›':'');
      ref.appendChild(label);
      ref.setAttribute('aria-label',image.alt+(ids.length>1?'，点击切换参考图':''));
      $('studyInfo').textContent='原图 '+id+' · '+titles[id]+'　/　游戏演示';
    }
    function change(){
      lesson=lessons(Number(who.value))[menu.selectedIndex];
      pic=0;reference();
      $('studyHint').textContent=lesson[6];
      slider.max=lesson[4];
      reset();seek(reduced?lesson[5]:0);setPlay(!reduced);
    }
    function choose(){
      const index=Math.max(0,menu.selectedIndex);
      menu.replaceChildren();
      for(const [key,title] of lessons(Number(who.value)))menu.add(new Option(title,key));
      menu.selectedIndex=index;
      change();
    }
    who.onchange=choose;menu.onchange=change;
    ref.onclick=()=>{pic=(pic+1)%lesson[2].length;reference();};
    slider.oninput=()=>freeze(Number(slider.value));
    $('studyPrev').onclick=()=>freeze(frame-1);
    $('studyNext').onclick=()=>freeze(frame+1);
    $('studyPlay').onclick=()=>setPlay(!playing);
    $('studyKey').onclick=()=>freeze(lesson[5]);
    $('studySpeed').onclick=e=>{rate=rate===.5?1:rate===1?.25:.5;e.currentTarget.textContent=rate+'×';};
    $('studyBack').onclick=back;
    choose();
    handle=requestAnimationFrame(render);
    return {get hero(){return Number(who.value);},stop(){cancelAnimationFrame(handle);}};
  }
  window.DuelStudy={open,layout};
})();
