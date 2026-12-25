(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const root=$('screen'), panel=$('panel'), body=$('panelBody'), stick=$('stick');
  const ctx=new DuelScene($('arena'));
  const icons={
    back:'<path d="M10 4 2 12l8 8M3 12h19"/>',
    note:'<path d="M9 17V5l12-2v12M9 9l12-2"/><ellipse cx="6" cy="17.5" rx="3" ry="2.5"/><ellipse cx="18" cy="15.5" rx="3" ry="2.5"/>',
    sound:'<path d="M3 9v6h4l6 5V4L7 9H3ZM16 8q4 4 0 8M19 5q7 7 0 14"/>',
    mute:'<path d="M3 9v6h4l6 5V4L7 9H3ZM16 9l6 6m0-6-6 6"/>',
    expand:'<path d="M3 9V4h6m6 0h6v5m0 6v5h-6m-6 0H3v-5"/>',
    shrink:'<path d="M9 3v6H3m18 0h-6V3M3 15h6v6m6 0v-6h6"/>',
    pause:'<path stroke-width="4" d="M8 5v14m8-14v14"/>',
    close:'<path d="M5 5l14 14M5 19 19 5"/>',
    settings:'<path d="M3 7h3m6 0h9M3 17h9m6 0h3"/><circle cx="9" cy="7" r="3"/><circle cx="15" cy="17" r="3"/>',
    book:'<path d="M3 5q5-2 9 1 4-3 9-1v14q-5-2-9 1-4-3-9-1ZM12 6v14"/>',
    image:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 16l5-5 4 4 3-3 6 5"/><circle cx="16.5" cy="8.5" r="1"/>',
    reset:'<path d="M3 11a9 9 0 1 1 2 7M3 4v7h7"/>',
    chevrons:'<path stroke-width="3.5" stroke-linecap="square" d="M4 5l6 7-6 7M14 5l6 7-6 7"/>'
  };
  function svg(key) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+icons[key]+'</svg>';
  }
  // 按动作取两位玩家的键名，关闭扩展也不会把 Y / 7 错位到 L / 3。
  const bindings={
    attack:['J','1'],dodge:['K','2'],s1:['U','4'],s2:['I','5'],ult:['O','6'],
    special:['L','3'],guard:['Y','7']
  };
  let moves=Object.keys(bindings);
  const labels={cpu:'人机对战',local:'本地双人',training:'自由训练',easy:'简单',normal:'普通',hard:'困难'};
  const glyphs={
    guard:'<path d="M50 6 84 19V43Q84 69 50 91 16 69 16 43V19Z" fill="#08364e" stroke="currentColor" stroke-width="6"/><path d="M50 16 75 25V43Q75 62 50 80Z" fill="#2d9cb8"/><path d="M33 34 65 62M67 34 35 62" stroke="currentColor" stroke-width="9"/><path d="m28 28 7-3 8 6-8 9-9-5zm44 0-7-3-8 6 8 9 9-5Z"/>',
    attack:'<path d="M27 65 15 43l3-16 9 2 5-11 10-3 5 2 8-6 10 2 4 5 12 3 3 9 5 11-8 21-11 12-1 12H36Z" fill="currentColor"/><path d="m26 29 8 11m-4-14 9 12M46 18l5 17m16-16-3 15M21 47l16-6h22l14-5 1 7-10 9-10 1-9 11-9-5m28-7 7 4 9-3M35 76l35-5" stroke="#763a11" stroke-width="4" fill="none"/>',
    dodge:'<path d="M4 34h43l-9 6zm9 12h26l-8 5zM1 61h38l-9 6zm70-25 14 5 10-7-7 15-21-3-11 11 13 8-8 20-7 3 3-19-15-4-9 12L6 84l5-8 15-6 14-21 7-9 14-11-8-3-16 6 10-13 15-1 13 9Z"/><circle cx="84" cy="20" r="10"/>',
  };

  // 术式键取自素材特写。只在切换角色或触发衍生招式时重新绘制。
  function skillFace(el,k,hero,linked) {
    const holder=el.querySelector('.face');
    if(glyphs[k]&&!linked) {
      holder.innerHTML='<svg viewBox="0 0 100 100" fill="currentColor" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+glyphs[k]+'</svg>';
      return;
    }
    const canvas=document.createElement('canvas');
    holder.replaceChildren(canvas);
    canvas.width=canvas.height=224;
    const c=canvas.getContext('2d');
    const crop=(key,x,y,d)=>ShukuArt.crop(c,key,x,y,d,d,0,0,224,224);
    const light=(color,mid,edge,x=112,y=106)=>{
      const g=c.createRadialGradient(x,y,3,x,y,146);
      g.addColorStop(0,color);g.addColorStop(.43,mid);g.addColorStop(1,edge);
      c.fillStyle=g;c.fillRect(0,0,224,224);
    };
    function cut(y,w) {
      c.save();c.translate(112,y);c.rotate(-.64);c.shadowColor='#ff1310';c.shadowBlur=12;
      c.beginPath();c.moveTo(-150,23);c.quadraticCurveTo(3,-16-w,148,-14);
      c.quadraticCurveTo(40,-6+w,-150,23);c.fillStyle='#fff8dc';c.fill();c.restore();
    }
    if(k==='special'){
      if(hero){
        crop('A08',18,14,441);light('#ffc4570e','#fa4a030b','#3f0400c5');
      }else{
        crop('G08',681,709,1394);light('#ffffff11','#9655ff35','#240049c8');
      }
    } else if(linked==='black') {
      crop('M11',409,310,617);light('#ff001110','#b300132f','#000006d0');
    } else if(linked==='purple') {
      crop('M12',906,0,1300);light('#fff','#b300ffbb','#210338dd');
      c.lineWidth=4;c.strokeStyle='#ffffffdc';c.beginPath();c.arc(112,105,55,0,Math.PI*2);c.stroke();
    } else if(!hero) {
      if(k==='s1') {
        light('#e7ffff','#12a5eb','#001143');crop('G02',548,335,535);
        light('#abffff44','#118bff00','#000a289f');
      }else if(k==='s2'){
        light('#ff5657','#c21738','#27000a');crop('G04',352,957,568);
        light('#ff001433','#f2003020','#5f0210be');
      }else{
        crop('C07',800,614,238);light('#96ffff34','#4816ad51','#040438ca',117,90);
      }
    }else if(k==='s1'){
      crop('C07',200,664,258);light('#ff842522','#c1081033','#300018d0');
      cut(65,3);cut(169,5);
    }else if(k==='s2'){
      light('#ff8f37','#bd2416','#240005');crop('S01',83,220,595);
      light('#ffdfc510','#f736060c','#3a0014c0');
      cut(57,7);cut(123,7);cut(190,7);
      if(linked){c.translate(224,0);c.scale(-1,1);cut(81,8);cut(154,8);}
    }else{
      crop('C01',685,41,568);light('#fb330536','#be030327','#120007a0');
    }
  }
  document.querySelectorAll('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',svg(el.dataset.icon)));
  const sound=DuelSound, music=DuelMusic, voice=window.DuelVoice;
  const held=new Set(), touch=new Map(), pressed=[null,null];
  const toolTouches=new Map();
  const current={x:0,y:0,id:null};
  const stages={stage:'新宿大铁桥',west:'新宿警署前'};
  let options={mode:'cpu',hero:0,difficulty:'normal',area:'stage',extras:true,intro:true}, game, phase='cover', page='';
  let stats, timer=0, enabled=true, lastTime=0,accumulator=0;
  let entrance=null, entryReady=false, previewSettings=null;
  let assetsReady=false, enterQueued=false, loadFailed=false, rotated;
  let noticeTime=0, btns={}, H=900;
  let studySession=null;
  const audioKey='shinjuku.mix.v1';
  const defaultVolume=45;
  let musicOn=true, selected='auto', volume=defaultVolume, voiceOn=true, subtitles=true, voiceVolume=90;
  let captionTimer=0;
  try {
    options.intro=localStorage.getItem('shinjuku.intro.v1')!=='off';
    const map=localStorage.getItem('shinjuku.stage.v1');
    if(Object.hasOwn(stages,map))options.area=map;
    const prefs=JSON.parse(localStorage.getItem(audioKey));
    if(prefs) {
      enabled=prefs.fx!==false; musicOn=prefs.music!==false;
      voiceOn=prefs.voice!==false; subtitles=prefs.subtitles!==false;
      if(Number.isInteger(prefs.voiceVolume))voiceVolume=Math.min(100,Math.max(0,prefs.voiceVolume));
      if(music.tracks.some(t=>t.id===prefs.track))selected=prefs.track;
      if(Number.isInteger(prefs.volume))volume=Math.min(100,Math.max(0,prefs.volume));
    }
  }catch{}
  function saveAudio(){
    try{localStorage.setItem(audioKey,JSON.stringify({fx:enabled,music:musicOn,track:selected,volume,voice:voiceOn,subtitles,voiceVolume}));}catch{}
  }
  function clearCaption(){
    clearTimeout(captionTimer);
    $('dialogue').hidden=true;
    if($('voicePreview'))$('voicePreview').textContent='';
  }
  voice?.onLine(({hero,text,seconds})=>{
    clearCaption();
    if(!(seconds>0))return;
    music.duck(seconds);
    if(!subtitles||!text)return;
    const el=panel.open?$('voicePreview'):$('dialogue');
    if(!el)return;
    el.hidden=false; el.dataset.hero=hero;
    el.textContent=Duel.HEROES[hero].name+'　'+text;
    captionTimer=setTimeout(clearCaption,Math.max(1050,seconds*1000+155));
  });
  function backgroundTrack(){
    if(selected!=='auto')return selected;
    if(phase==='cover')return 'T05';
    if(phase==='lobby')return options.hero?'T07':'T01';
    if(phase==='end')return 'T08';
    if(phase==='intro')return 'T06';
    if(options.mode==='training')return 'T02';
    return options.mode==='local'?'T04':'T03';
  }
  function playMusic(){
    music.set(backgroundTrack(),phase==='intro'&&selected==='auto');
    prepareNextTrack();
  }
  function prepareNextTrack(){
    if(!$('boot').hidden)return;
    const auto=selected==='auto'&&musicOn&&volume;
    const lobbyTrack=options.hero?'T07':'T01';
    let next=null;
    if(auto&&phase==='cover')next=options.intro&&(!assetsReady||entryReady)?'T06':lobbyTrack;
    if(auto&&phase==='intro')next=lobbyTrack;
    music.preload(next);
  }
  function unlockAudio(){
    sound.unlock();
    music.unlock();
    voice?.unlock();
  }
  const STEP=1/60;
  const coarse=matchMedia('(pointer: coarse)');
  function resize(view=DuelViewport.read()) {
    const {width,height}=view;
    if(rotated!==view.rotated)clearInput();
    rotated=view.rotated;
    const scale=Math.min(width/1600,height/674);
    H=Math.round(height/scale);
    const phone=H<792, safe=phone?42:0;
    root.style.height=H+'px';
    root.style.left=(width-1600*scale)/2+'px'; root.style.top=(height-H*scale)/2+'px';
    root.style.transform='scale('+scale+')';
    root.style.setProperty('--dock', String(Math.min(1.055,H/900)));
    root.style.setProperty('--cine',String(Math.min(3.4,Math.max(1,.69/scale))));
    root.style.setProperty('--margin',safe+'px');
    root.style.setProperty('--topsize', phone?'1.18':'1');
    root.classList.toggle('compact',H<930);
    ctx.resize(H,Math.min(1.5,scale*devicePixelRatio,Math.sqrt(3400000/(1600*H))),safe);
    if(entrance&&panel.open)entrance.paint();
    updateFull();
  }
  function updateFull(){
    const on=!!document.fullscreenElement;
    $('full').innerHTML=svg(on?'shrink':'expand');
    $('full').title=on?'退出全屏 · F':'全屏 · F';
    $('full').setAttribute('aria-label',on?'退出全屏':'全屏');
    $('full').hidden=!document.fullscreenEnabled;
  }
  function toggleFull(){
    const p=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.();
    if(p)p.catch(()=>notify('当前浏览器不支持全屏'));
  }
  function audioStatus(){
    $('sound').classList.toggle('off',!enabled);
    $('sound').innerHTML=svg(enabled?'sound':'mute');
    $('sound').title=(enabled?'关闭':'开启')+'音效 · M';
    $('sound').setAttribute('aria-label',enabled?'关闭音效':'开启音效');
    $('music').classList.toggle('off',!musicOn||!volume);
    if(page!=='music')return;
    const track=music.tracks.find(t=>t.id===backgroundTrack());
    $('musicToggle').textContent=musicOn?'配乐已开':'配乐已关';
    $('fxToggle').textContent=enabled?'音效已开':'音效已关';
    $('musicToggle').setAttribute('aria-pressed',musicOn);
    $('fxToggle').setAttribute('aria-pressed',enabled);
    $('level').textContent=volume+'%';
    $('voiceToggle').textContent=voiceOn?'语音已开':'语音已关';
    $('voiceToggle').setAttribute('aria-pressed',voiceOn);
    $('captionToggle').textContent=subtitles?'中文字幕已开':'中文字幕已关';
    $('captionToggle').setAttribute('aria-pressed',subtitles);
    $('voiceLevel').textContent=voiceVolume+'%';
    $('hearGojo').disabled=$('hearSukuna').disabled=!voiceOn||!voiceVolume;
    $('playing').textContent=track.title;
    $('author').textContent=track.author;
    $('disc').classList.toggle('silent',!musicOn||!volume);
  }
  function toggleSound(){
    enabled=!enabled; sound.enable(enabled); voice?.effects(enabled); sound.play('ui');
    audioStatus();saveAudio();
  }
  function toggleMusic(on=!musicOn){
    musicOn=on;
    if(musicOn&&!volume){volume=defaultVolume;music.volume(volume/100);if(page==='music')$('volume').value=volume;}
    music.enable(musicOn);
    prepareNextTrack();
    audioStatus();saveAudio();
  }
  function coverMusicStatus(){
    const button=$('coverMusic'), status=music.status();
    const playing=status==='playing';
    const state=status==='blocked'||status==='failed'?'ready':status;
    if(button.dataset.state===state)return;
    button.dataset.state=state;
    const action=playing?'关闭音乐':state==='ready'?'播放封面音乐':state==='pending'?'正在加载音乐':'开启音乐';
    button.setAttribute('aria-pressed',playing);
    button.setAttribute('aria-label',action);
    button.title=action+' · V';
  }
  function coverMusic(){
    // 解除浏览器的自动播放限制时，不改写已保存的游戏音量或静音设置。
    if(music.isPlaying())toggleMusic(false);
    else {
      if(!music.wantsPlayback())toggleMusic(true);
      music.unlock();
    }
    coverMusicStatus();
  }
  function musicPanel(){
    if(phase==='end')return;
    show('配乐、语音与音效','music',`
      <div id="trackHead"><span id="disc">${svg('note')}</span><div><b id="playing"></b><p id="author"></p></div></div>
      <div class="row" id="mixToggles"><button id="musicToggle"></button><button id="fxToggle"></button></div>
      <div class="row mixer" id="musicFader"><label for="volume">配乐音量</label><input type="range" min="0" max="100" id="volume" value="${volume}"><output id="level" for="volume"></output></div>
      <label class="mixer" id="pick">选择配乐<select id="playlist"><option value="auto">自动 · 跟随对局切换</option></select></label>
      <div class="row" id="voiceToggles"><button id="voiceToggle"></button><button id="captionToggle"></button></div>
      <div class="row mixer" id="voiceFader"><label for="voiceVolume">语音音量</label><input type="range" min="0" max="100" id="voiceVolume" value="${voiceVolume}"><output id="voiceLevel" for="voiceVolume"></output></div>
      <div class="row" id="previewButtons"><button id="hearGojo">试听五条悟</button><button id="hearSukuna">试听宿傩</button></div>
      <p id="voicePreview" role="status"></p>
      <div class="row" id="mixActions"><button id="mixDone" class="gold">返回</button></div>`);
    const list=$('playlist');
    for(const t of music.tracks)list.add(new Option(t.scene+' · '+t.title,t.id));
    list.value=selected;
    list.onchange=()=>{
      selected=list.value;
      playMusic();
      audioStatus();saveAudio();
    };
    $('volume').oninput=e=>{
      volume=Number(e.target.value);
      music.volume(volume/100);audioStatus();saveAudio();
    };
    $('musicToggle').onclick=()=>toggleMusic();
    $('fxToggle').onclick=toggleSound;
    $('voiceToggle').onclick=()=>{
      voiceOn=!voiceOn;
      if(voiceOn&&!voiceVolume){voiceVolume=90;$('voiceVolume').value=voiceVolume;voice?.volume(.9);}
      voice?.enable(voiceOn);
      if(!voiceOn)clearCaption();
      audioStatus();saveAudio();
    };
    $('voiceVolume').oninput=e=>{
      voiceVolume=Number(e.target.value);
      voice?.volume(voiceVolume/100);
      if(!voiceVolume)clearCaption();
      audioStatus();saveAudio();
    };
    $('captionToggle').onclick=()=>{
      subtitles=!subtitles;
      if(!subtitles)clearCaption();
      audioStatus();saveAudio();
    };
    $('hearGojo').onclick=()=>voice?.preview(0);
    $('hearSukuna').onclick=()=>voice?.preview(1);
    $('mixDone').onclick=closePage;
    audioStatus();
  }
  function controls() {
    const hero=options.hero;
    moves=Object.keys(bindings).filter(k=>options.extras||k!=='special');
    btns={};
    $('skills').classList.toggle('red',hero===1);
    $('skills').innerHTML='';
    moves.forEach(move=>{
      const key=bindings[move][0];
      const el=document.createElement('button');
      const label=move==='ult'?'领域':move==='special'&&!hero?'200%茈':Duel.HEROES[hero].moves[move].name;
      el.className='skill'; el.dataset.move=move;
      el.setAttribute('aria-label',label+' '+key);
      el.title=Duel.HEROES[hero].moves[move].description;
      el.innerHTML='<span class="face"></span><span class="veil"></span><span class="key">'+key+'</span><span class="label">'+label+'</span>';
      skillFace(el,move,hero);
      el.onpointerdown=e=>{
        if(e.button!==0||panel.open)return;
        e.preventDefault();
        startOnInput();
        if(phase!=='fight')return;
        el.setPointerCapture(e.pointerId); press(0,move); touch.set(e.pointerId,move);
      };
      el.onlostpointercapture=el.onpointercancel=el.onpointerup=e=>touch.delete(e.pointerId);
      el.onclick=e=>{if(e.detail===0&&!panel.open){startOnInput();if(phase==='fight')press(0,move);}};
      $('skills').appendChild(el);
      btns[move]={el,veil:el.querySelector('.veil'),label:el.querySelector('.label'),base:label};
    });
  }
  function updateControls() {
    const [f,opponent]=game.fighters;
    const input=read(0);
    const counter=game.canCounter(0),chain=Duel.VARIANTS[f.link];
    const second=options.mode==='local'&&game.canCounter(1);
    const reply=options.mode==='local'&&opponent.parry;
    const mobile=coarse.matches;
    // 木桩只在格挡对练时出拳。先给出操作提示，命中或挡下后及时让位给反击提示。
    const cue=game.guardCue;
    const mess=game.drillFrames?'等对手结印后反开领域':
      counter?mobile?'点亮起的领域反击':'按 O 反开领域':second?'2P 按 6 反开领域':
      f.parry?(mobile?'点普攻或招式还击':'按 J 或招式还击'):reply?'2P 按 1 或招式还击':
      game.jabFrames>11?'等对手出拳':cue?(mobile?'现在点格挡':'现在按 Y 格挡'):chain?
      (f.link==='black'?'再按普攻 · 黑闪':(mobile?'点二技能 · ':'按 I · ')+(f.link==='purple'?'合成「茈」':'「捌」追击')):'';
    if($('chain').textContent!==mess)$('chain').textContent=mess;
    $('chain').hidden=!mess||phase!=='fight';
    $('chain').classList.toggle('guardCue',cue);
    for (const k of moves) {
      const {el,veil,label,base}=btns[k],cd=f.cd[k];
      const charge=k==='s1'&&f.state==='s1'&&(f.charge>0||f.powered);
      const guarding=k==='guard'&&f.state==='guard'&&f._frame<Duel.GUARD_FRAMES;
      if(k==='guard'){
        el.classList.toggle('guardCue',cue&&!cd);
        el.classList.toggle('guarding',guarding);
        if(guarding)el.style.setProperty('--window',(1-f._frame/Duel.GUARD_FRAMES)*360+'deg');
      }
      if(k==='s1'){
        el.classList.toggle('charging',charge);
        if(charge)el.style.setProperty('--charge',Math.round((f.powered?1:f.charge)*360)+'deg');
      }
      const next=charge&&f.powered?(f.hero?'连斩':'最大'):k==='ult'&&counter?'对撞':chain?.move===k?chain.name:base;
      if(label.textContent!==next){
        label.textContent=next;
        el.setAttribute('aria-label',next+' '+bindings[k][0]);
        if(k!=='ult')skillFace(el,k,options.hero,chain?.move===k?f.link:'');
        el.classList.toggle('purple',k==='s2'&&f.link==='purple');
      }
      el.classList.toggle('follow',next!==base||(k==='attack'&&f.parry));
      const low=(k==='ult'||k==='special')&&f.energy<100, locked=!charge&&!guarding&&(!!cd||low);
      el.classList.toggle('pressed',input[k]||!!input.pressed?.[k]);
      el.classList.toggle('locked',locked);
      if(locked) {
        const text=cd>0 ? (cd<1?(Math.ceil(cd*10)/10).toFixed(1):String(Math.ceil(cd))) : Math.floor(f.energy)+'%';
        if(veil.textContent!==text)veil.textContent=text;
        const cover=cd>0 ? cd/game.cooldowns[k] : 1-f.energy/100;
        veil.style.setProperty('--cover',Math.ceil(cover*100)+'%');
        veil.style.fontSize=cd?'42px':'31px';
      }
    }
    const n=Math.max(1,Math.hypot(input.x,input.y));
    stick.classList.toggle('active',!!(input.x||input.y));
    $('thumb').style.transform='translate('+input.x/n*61+'px,'+input.y/n*61+'px)';
  }
  function clearInput() {
    held.clear();touch.clear();pressed.fill(null);
    current.x=current.y=0; current.id=null;
    toolTouches.clear();
  }
  function press(id,k) {
    // 登记新键或触点之前，先看同一动作是否仍有其他来源按住。
    // 两次采样之间即使松开又按下，也要把新按下和最终按住状态分开交给引擎。
    if(read(id)[k])return;
    (pressed[id]??={})[k]=true;
    const f=game.fighters[id];
    if(f.cd[k]>.18)notify('冷却中  '+f.cd[k].toFixed(1)+' 秒');
    else if((k==='ult'||k==='special')&&f.energy<100) notify('还需 '+Math.ceil(100-f.energy)+' 点能量');
    else if(k==='special'&&game.cinematic)notify('只有领域可以对撞');
  }
  function read(i) {
    const d=(a,b)=>Number(held.has(a))-Number(held.has(b));
    const values=i?{x:d('ArrowRight','ArrowLeft'),y:d('ArrowDown','ArrowUp')}:
      {x:current.x||d('KeyD','KeyA'),y:current.y||d('KeyS','KeyW')};
    for(const k of moves)values[k]=i ?
      held.has('Digit'+bindings[k][1])||held.has('Numpad'+bindings[k][1]) : held.has('Key'+bindings[k][0]);
    if(!i)for(const move of touch.values())values[move]=true;
    if(pressed[i])values.pressed=pressed[i];
    return values;
  }
  function steer(e) {
    if(e.pointerId!==current.id)return;
    const b=stick.getBoundingClientRect();
    const {x:dx,y:dy}=DuelViewport.vector(e.clientX-b.left-b.width/2,e.clientY-b.top-b.height/2);
    const r=Math.hypot(dx,dy),s=r<b.width*.042?0:1/Math.max(r,b.width*.205);
    current.x=dx*s;current.y=dy*s;
  }
  stick.onpointerdown=e=>{
    if(current.id!==null||e.button!==0)return;
    e.preventDefault();startOnInput();
    if(phase!=='fight')return;
    stick.setPointerCapture(e.pointerId); current.id=e.pointerId;steer(e);
  };
  stick.onpointermove=steer;
  stick.onlostpointercapture=stick.onpointerup=stick.onpointercancel=e=>{
    if(current.id===e.pointerId){ current.id=null;current.x=current.y=0; }
  };
  function onKey(e) {
    if(!game||e.ctrlKey||e.metaKey||e.altKey)return;
    const code=e.code;
    if(phase==='cover'){
      if(!e.repeat&&!['Enter','Space','KeyV'].includes(code)&&music.wantsPlayback()&&!music.isPlaying())music.unlock();
      if(!['Enter','Space','KeyV','KeyF'].includes(code))return;
      if((code==='Enter'||code==='Space')&&e.target instanceof HTMLButtonElement)return;
      e.preventDefault(); if(e.repeat)return;
      if(code==='KeyV')return coverMusic();
      if(code==='KeyF')return toggleFull();
      return openGame();
    }
    if(!e.repeat&&e.target instanceof HTMLButtonElement&&(code==='Space'||code==='Enter'))unlockAudio();
    if(panel.open) {
      if(code==='Escape'){ e.preventDefault(); if(!e.repeat)closePage(); }
      return;
    }
    if(e.target instanceof HTMLButtonElement && (code==='Space'||code==='Enter')) return;
    const firstMove=moves.find(k=>code==='Key'+bindings[k][0]);
    const secondMove=options.mode==='local'&&moves.find(k=>code==='Digit'+bindings[k][1]||code==='Numpad'+bindings[k][1]);
    const p1=['KeyW','KeyS','KeyA','KeyD'].includes(code)||!!firstMove;
    const p2=options.mode==='local'&&(code.startsWith('Arrow')||!!secondMove);
    const practice=phase==='fight'&&options.mode==='training'&&['KeyR','KeyG','KeyT'].includes(code);
    if(!(p1||p2||practice||['Enter','Space','KeyP','Escape','KeyF','KeyM','KeyV','KeyH'].includes(code)))return;
    e.preventDefault(); if(e.repeat)return;
    unlockAudio();
    if(code==='KeyM'){
      toggleSound();
      if(phase==='intro')notify(enabled?'音效已开启':'音效已关闭');
      return;
    }
    if(code==='KeyV'){toggleMusic();notify(musicOn?'配乐已开启':'配乐已关闭');return;}
    if(code==='KeyF')return toggleFull();
    if(code==='KeyH'&&(phase==='lobby'||phase==='fight'))return guide();
    if(code==='Escape'||code==='KeyP')return pause();
    if(phase==='intro'){
      if(code==='Enter'||code==='Space')finishIntro();
      return;
    }
    if(practice)return begin(false,code==='KeyG'?'guard':code==='KeyT'?'domain':'');
    if(code==='Enter'||code==='Space')return startOnInput();
    if(!p1&&!p2)return;
    startOnInput(); if(phase!=='fight')return;
    if(firstMove||secondMove)press(+p2,firstMove||secondMove);
    held.add(code);
  }
  function notify(text){
    $('notice').textContent=text;$('notice').hidden=false;noticeTime=.88;
  }
  function renderMode(){
    root.dataset.phase=phase;
    root.inert=root.hidden=phase==='cover';
    $('cover').hidden=phase!=='cover';
    root.classList.toggle('fighting',phase==='fight'||phase==='end');
    $('introBar').hidden=phase!=='intro';
    $('pad').hidden=$('tools').hidden=phase==='intro'||phase==='cover';
    root.classList.toggle('training',options.mode==='training');
    $('lobby').hidden=phase!=='lobby';
    $('backCover').hidden=$('materials').hidden=phase!=='lobby';
    $('pause').hidden=phase!=='fight';
    $('music').hidden=phase==='end';
    $('practice').hidden=phase!=='fight'||options.mode!=='training';
    $('pad').classList.toggle('dual',phase==='fight'&&options.mode==='local');
    $('versusLabel').textContent=labels[options.mode]+(options.mode==='cpu'?'  ·  '+labels[options.difficulty]:'')+
      (options.extras?'  ·  七键':'  ·  六键')+(options.mode==='training'?'  ·  不限时':'  ·  '+Duel.ROUND_SECONDS+' 秒');
    $('goText').textContent=options.mode==='training'?'开始训练':'开始对战';
    root.style.setProperty('--tone',options.hero?'#ff7861':'#6fdfff');
  }
  function resetMatch(config=options,drill='') {
    voice?.stop(); clearCaption(); entrance=null;
    ctx.reset(config.area); ctx.fx=new DuelFX();
    game=new Duel({...config,domainDrill:drill==='domain',guardDrill:drill==='guard'});
    clearInput(); timer=0; noticeTime=0; stats={max:[0,0]};
    $('callout').hidden=$('notice').hidden=$('chain').hidden=true;
  }
  function showCover() {
    voice?.stop();dismiss(); phase='cover'; previewSettings=null;
    resetMatch(); renderMode(); playMusic();
    if(music.wantsPlayback())music.unlock();
    coverMusicStatus();
  }
  function openGame() {
    if(phase!=='cover')return;
    if(loadFailed){location.reload();return;}
    if(!assetsReady){
      // 保留首次点击，在用户手势内启动声音。后台图片就绪时不必再点。
      enterQueued=true;
      unlockAudio();
      showProgress();
      return;
    }
    enterQueued=false;
    // 离开首屏前恢复游戏自己的设置，避免曾经静音的入场或对战突然出声。
    if(!musicOn)music.enable(false);
    if(!volume)music.volume(0);
    // 先切到目标曲，避免首次手势把已预取的入场曲换成刚启动的封面曲。
    sound.unlock(); voice?.unlock(); document.activeElement?.blur();
    if(options.intro&&entryReady)enter();
    else lobby();
    music.unlock();
  }
  function showProgress(fraction) {
    const button=$('enterGame');
    if(fraction!==undefined)button.style.setProperty('--loaded',Math.floor(fraction*100)+'%');
    const percent=button.style.getPropertyValue('--loaded')||'0%';
    $('enterText').textContent=loadFailed?'加载失败 · 重试':assetsReady?'进入游戏':
      (enterQueued?'加载中 ':'进入游戏 ')+percent;
  }
  function lobby() {
    voice?.stop();dismiss(); phase='lobby'; previewSettings=null;
    resetMatch(); controls(); renderMode(); playMusic();
  }
  function startFight(greeting) {
    phase='fight'; clearInput(); renderMode(); playMusic(); sound.play('start');
    if(greeting)voice?.start(options.hero,options.mode);
    if(options.mode!=='training'){timer=.65;$('callout').textContent='开 战';$('callout').hidden=false;}
    lastTime=performance.now();accumulator=0;
  }
  function enter(draft=null) {
    previewSettings=draft;
    phase='intro'; renderMode();playMusic();
    entrance=new DuelEntrance(ctx,game,cue=>voice?.entrance(cue));
    entrance.advance(0); entrance.paint();
    lastTime=performance.now(); accumulator=0;
  }
  function finishIntro() {
    if(phase!=='intro')return;
    const draft=previewSettings;
    lobby();
    if(draft)settings(draft);
  }
  function begin(greeting=true,drill='') {
    voice?.stop();dismiss();resetMatch(options,drill);
    startFight(greeting);
  }
  function startOnInput(){
    if(phase==='lobby')begin();
  }
  function event(e) {
    ctx.fx.event(e,game); ctx.event(e,game);
    voice?.event(e,game);
    if(e.type==='launch'&&e.move==='special')music.duck(.91);
    const pan=(e.x/800-1)*.57;
    if(e.type==='clash'){music.duck(1.3);sound.play('clash');}
    if(e.type==='land')sound.play('land',e.hero,.65,pan);
    if(e.type==='cast'&&!e.clash){
      const kind=e.variant==='purple'?'purple':e.variant==='pursuit'?'rush':e.move;
      if(kind==='ult'||kind==='purple')music.duck(kind==='ult'?1.6:.8);
      sound.play(kind,e.hero,e.move==='attack' ? .7 : 1,pan);
    }
    if(e.type==='hit'){
      stats.max[e.id]=Math.max(stats.max[e.id],e.combo);
      if(e.variant==='black')music.duck(.55);
      sound.play(e.variant==='black'?'blackflash':e.heavy?'heavy':'hit',e.hero,e.move==='attack'||e.heavy?1:.72,pan);
    }
    if(e.type==='ko'){
      music.duck(.95);sound.play('ko');
      phase='end';clearInput(); timer=1.58;
      $('callout').textContent=e.reason==='time'?'时间到':'K.O.';
      $('callout').hidden=false;renderMode();
    }
  }
  function tick() {
    if(panel.open)return;
    if(noticeTime>0 && (noticeTime-=STEP)<=0)$('notice').hidden=true;
    if(phase==='lobby'){ctx.step(STEP,game,true);return;}
    if(phase==='fight'){
      if(timer>0 && (timer-=STEP)<=0)$('callout').hidden=true;
      const events=game.step(STEP,read(0),read(1));
      pressed.fill(null);
      events.forEach(event);
    }else if(phase==='end'){
      timer-=STEP;
      for(const f of game.fighters) {
        f.flash=0;f.inv=0;
      }
      game.freeze=0;
      if(timer<.7)game.effects.length=0;
      if(timer<=0)return results();
    }
    ctx.fx.step(STEP,game); ctx.step(STEP,game);
  }
  function loop(now) {
    // 点击事件可能晚于这一帧的时间戳，不能把刚设置的起始时刻往回拨。
    now=Math.max(now,lastTime);
    const dt=(now-lastTime)/1000;lastTime=now;
    if(phase==='cover'){
      coverMusicStatus();
      requestAnimationFrame(loop);return;
    }
    if(phase==='intro'){
      if(!panel.open){
        // 片头只走镜头和声音时钟。交还操作的这一帧也不消耗战斗时间。
        if(entrance.advance(dt))finishIntro();
        else entrance.paint();
      }
      if(phase==='intro'){
        if(noticeTime>0&&!panel.open&&(noticeTime-=dt)<=0)$('notice').hidden=true;
        requestAnimationFrame(loop);return;
      }
    }else{
      accumulator+=Math.min(.12,dt);
      while(accumulator>=STEP) {tick(); accumulator-=STEP;}
    }
    if(!studySession) {
      ctx.render(game,{lobby:phase==='lobby'});
      updateControls();
    }
    requestAnimationFrame(loop);
  }
  function dismiss(){
    studySession?.stop();studySession=null;
    clearCaption();
    if(panel.open)panel.close();
    page=''; clearInput(); document.activeElement?.blur();
    sound.pause(false);music.pause(false);voice?.pause(false);
    lastTime=performance.now();accumulator=0;
  }
  function closePage() {
    if(page==='result')return;
    if(page==='study')return guide(studySession.hero);
    if(page==='credits')return $('creditBack').click();
    if(page==='guide'||page==='media'||page==='music'){
      if(phase==='fight')return pause();
    }
    dismiss();
  }
  function show(title,kind,html){
    studySession?.stop();studySession=null;
    sound.pause(true);music.pause((phase==='fight'||phase==='intro')&&kind!=='music');voice?.pause(true);clearCaption();
    clearInput(); page=panel.dataset.view=kind;
    $('panelTitle').textContent=title;
    $('close').hidden=kind==='result';
    body.innerHTML=html; panel.scrollTop=0;
    if(!panel.open)panel.showModal();
    else if(kind!=='result')$('close').focus({preventScroll:true});
  }
  function media(){
    show('载入素材','media','');
    DuelMedia.editor(body); $('done').onclick=closePage;
  }
  function pause() {
    if(phase==='intro'){
      show('入场暂停','pause',`
        <div class="row"><button id="resume" class="gold">继续观看</button>
        <button id="skipNow">${previewSettings?'结束预览':'跳过入场'}</button>
        <button id="home">${previewSettings?'返回准备':'返回封面'}</button></div>`);
      $('resume').onclick=dismiss;$('skipNow').onclick=finishIntro;
      $('home').onclick=previewSettings?lobby:showCover;$('resume').focus({preventScroll:true});
      return;
    }
    if(phase!=='fight')return;
    show('已暂停','pause',`
      <p id="matchStatus"></p>
      <div class="row"><button id="resume" class="gold">继续对战</button><button id="replay">重新开始</button></div>
      <div class="row"><button id="read">招式表</button><button id="audio">声音设置</button><button id="home">返回准备</button></div>`);
    $('matchStatus').textContent=options.mode==='training'?'训练不限时，能量始终充满。G 格挡对练，T 领域对练，R 重置。':
      labels[options.mode]+'　·　一局定胜负　·　剩余 '+Math.ceil(game.time)+' 秒 / '+Duel.ROUND_SECONDS+' 秒';
    $('resume').onclick=dismiss; $('replay').onclick=()=>begin();
    $('read').onclick=()=>guide(); $('home').onclick=lobby;
    $('audio').onclick=musicPanel;
    $('resume').focus({preventScroll:true});
  }
  function results() {
    $('callout').hidden=true;
    playMusic();
    const winning=game.winner;
    const title=winning<0?'平局' : options.mode==='local'?
      (winning+1)+'P 获胜':winning===0?'对战胜利':'对战落败';
    const [a,b]=game.fighters;
    const reason=game.reason==='time'?(winning<0?'时间到，双方体力相同':'时间到，按剩余体力判定'):
      winning<0?'双方体力同时耗尽':'体力耗尽';
    show(title,'result',`<div class="score">
      <div><span id="playerA"></span><strong id="hpA">${a.hp}</strong></div>
      <b>剩余体力</b>
      <div><span id="playerB"></span><strong id="hpB">${b.hp}</strong></div></div>
      <p class="summary">${reason}<br>
      1P 最高连击 ${stats.max[0]}　·　${options.mode==='local'?'2P':'CPU'} 最高连击 ${stats.max[1]}</p>
      <p id="voicePreview" role="status"></p>
      <div class="row"><button id="next" class="gold">再来一场</button><button id="home">返回准备</button></div>`);
    $('playerA').textContent=DuelMedia.name(options.hero);$('playerB').textContent=DuelMedia.name(1-options.hero);
    if(winning!==-1)sound.play(options.mode==='local'||!winning?'win':'lose');
    voice?.finish(winning<0?-1:game.fighters[winning].hero);
    $('next').onclick=()=>begin();
    $('next').focus({preventScroll:true});
    $('home').onclick=lobby;
  }
  function credits(pending) {
    show('新宿决战 · 封面与入场','credits',`
      <p>从封面进入游戏时播放 12 秒入场。看完或跳过后，在准备画面选择角色与模式。再战时直接开打。</p>
      <h2>封面</h2>
      <p>五条悟、两面宿傩　WUFIjr 发布的透明角色图（FR01、FR02）<br>
      红月夜景　参考康 复（calvision）的新宿站南口照片（FL03，CC0 1.0）由 AI 补绘<br>
      标题　Ma Shan Zheng（SIL OFL 1.1）　·　配乐　MintoDog《Heavy Boss Battle 1》</p>
      <h2>画面与声音</h2>
      <p>漫画选图　芥见下下／集英社（第 222 话，Jujutsu Kaisen Wiki）<br>
      动态片段　Tenor 上传者 sutrix、bigglybottoms、jujufan、niquilo31<br>
      对峙侧影　Sweezy Wallpapers　·　配乐　Emma_MA《QaziJamJam》<br>
      日语人声与音效来自本地素材库。画面上传者可能与原作者不同。</p>
      <h2>新宿实景</h2>
      <p><a href="https://commons.wikimedia.org/wiki/File:Roppongi_Hills_Mori_Tower_Skydeck_(53081701238).jpg" target="_blank" rel="noopener noreferrer">西新宿远景</a>、<a href="https://commons.wikimedia.org/wiki/File:Nishi_Shinjuku_Sign_Ring_seen_from_Kogakuin_University_-_May_31,_2013.jpg" target="_blank" rel="noopener noreferrer">警署前信号环</a>　Dick Thomas Johnson　·　<a href="https://creativecommons.org/licenses/by/2.0/" target="_blank" rel="noopener noreferrer">CC BY 2.0</a><br>
      <a href="https://commons.wikimedia.org/wiki/File:Kabukicho_2024-01-25.jpg" target="_blank" rel="noopener noreferrer">新宿大铁桥</a>　Asanagi　·　<a href="https://creativecommons.org/publicdomain/zero/1.0/" target="_blank" rel="noopener noreferrer">CC0 1.0</a><br>
      照片来自 Wikimedia Commons，经过缩放、转码、裁切和调色。</p>
      <div class="row"><button id="watchIntro" class="gold">预览入场</button><button id="creditBack">返回设置</button></div>`);
    $('creditBack').onclick=()=>settings(pending);
    $('watchIntro').disabled=!entryReady;
    $('watchIntro').onclick=()=>{
      dismiss();resetMatch(pending);enter(pending);
    };
  }
  function settings(pending={...options}){
    show('对战设置','settings',`
      <div id="modeGroup"><h2>模式</h2><div class="row" id="modes"></div></div>
      <div id="sideGroup"><h2>玩家一使用</h2><div class="row" id="sides"></div></div>
      <div id="difficulty"><h2>电脑难度</h2><div class="row" id="levels"></div></div>
      <div id="areaGroup"><h2>对战场景</h2><div class="row" id="areas"></div><small id="stageNote"></small></div>
      <div id="extraGroup">
        <div class="row"><button id="extras" aria-pressed="false"></button><button id="introToggle" aria-pressed="true"></button></div>
        <small>扩展招式 L / 3 与领域共用能量和冷却。<button id="entryInfo">入场预览与署名</button></small>
      </div>
      <p id="details"></p>
      <div class="row"><button id="apply" class="gold">确定</button><button id="cancel">取消</button></div>`);
    function group(id,field,items,describe){
      const parent=$(id);
      for(const key of items){
        const button=document.createElement('button');
        button.textContent=describe(key);
        button.setAttribute('aria-pressed',key===pending[field]);
        button.onclick=()=>{
          pending[field]=key;
          for (const b of parent.children)b.setAttribute('aria-pressed',b===button);
          explain();
        };
        parent.appendChild(button);
      }
    }
    function explain(){
      $('difficulty').hidden=pending.mode!=='cpu';
      $('extras').setAttribute('aria-pressed',pending.extras);
      $('extras').textContent=pending.extras?'扩展已开 · 七键':'扩展已关 · 六键';
      $('extras').title='「200% 茈」与涩谷篇「开」 · L / 3';
      $('introToggle').disabled=!entryReady;
      $('introToggle').setAttribute('aria-pressed',pending.intro&&entryReady);
      $('introToggle').textContent='入场动画 '+(!entryReady?'缺失':pending.intro?'已开':'已关');
      $('details').textContent=({
        cpu:'一局定胜负，限时 '+Duel.ROUND_SECONDS+' 秒。超时比较体力，相同则平局。按 Y 格挡正面攻击，受击时按 K 替身。',
        local:'限时 '+Duel.ROUND_SECONDS+' 秒。玩家二用方向键走位，1 普攻，2 替身，'+(pending.extras?'3 扩展，':'')+'4 和 5 放技能，6 开领域，7 格挡。支持数字小键盘。',
        training:'不限时，能量充满，冷却加快。按 G 格挡对练，在命中前 0.15 秒点按 Y 可完美格挡。按 T 练习反开领域，按 R 重置。'
      })[pending.mode];
    }
    group('modes','mode',['cpu','local','training'],v=>labels[v]);
    group('sides','hero',[0,1],n=>DuelMedia.name(n));
    group('levels','difficulty',['easy','normal','hard'],v=>labels[v]);
    $('extras').onclick=()=>{pending.extras=!pending.extras;explain();};
    $('introToggle').onclick=()=>{pending.intro=!pending.intro;explain();};
    $('entryInfo').onclick=()=>credits(pending);
    group('areas','area',Object.keys(stages),key=>stages[key]);
    Object.keys(stages).forEach((key,i)=>{
      const button=$('areas').children[i], thumb=document.createElement('canvas');
      thumb.width=460;thumb.height=154;
      const image=ShukuArt.get(key);
      thumb.getContext('2d').drawImage(image,0,image.height*.15,image.width,image.width*154/460,0,0,460,154);
      button.dataset.area=key;button.prepend(thumb);
    });
    $('stageNote').textContent=DuelMedia.image('bg')?'移除自定义背景后显示所选街景。':'街景会随战斗受损，重新开局后复原。';
    explain();
    $('apply').onclick=()=>{
      options=pending;
      try{
        localStorage.setItem('shinjuku.stage.v1',options.area);
        localStorage.setItem('shinjuku.intro.v1',options.intro?'on':'off');
      }catch{}
      lobby();
    };
    $('cancel').onclick=dismiss;
  }
  function study(hero){
    show('原图对照','study',DuelStudy.layout);
    studySession=DuelStudy.open(hero,options.area,closePage);
  }
  function guide(initial) {
    show('招式表','guide',`
      <div class="row"><button id="moveA"></button><button id="moveB"></button><button id="study">原图对照</button></div>
      <p id="walk"></p>
      <div id="list"></div>
      <p id="variants"></p>
      <div class="row"><button id="back" class="gold">返回</button></div>`);
    function list(i){
      const hero=(i+options.hero)%2, isP2=i===1&&options.mode==='local';
      $('study').onclick=()=>study(hero);
      const key=move=>bindings[move][isP2?1:0];
      $('variants').textContent=key('s1')+' → '+key('s2')+(hero?'　「解」命中后快速按「捌」，贴身追击。':'　「苍」消散前接「赫」，合成虚式「茈」。')+
        ' 能量满四格后，对方展开时 0.8 秒内按 '+key('ult')+' 反开领域，可抵消伤害并弹开双方。';
      $('moveA').setAttribute('aria-pressed',i===0);$('moveB').setAttribute('aria-pressed',i===1);
      $('walk').textContent=isP2?'玩家二用方向键移动，招式支持主键盘或数字小键盘。':
        '用 WASD 或左侧摇杆走位，长按普攻可连续出招。按 Esc 暂停。';
      $('walk').textContent+=options.extras?' 扩展招式与领域共用能量和冷却。':' 在对战设置中可选「200% 茈」和「开」。';
      if(options.mode==='training')$('walk').textContent+=' 点「格挡对练」或按 G 重练，完美格挡后可立刻还击。';
      $('list').innerHTML=moves.map(m=>{
        const desc=Duel.HEROES[hero].moves[m];
        const cd=game.cooldowns[m];
        const text=desc.name;
        return '<div class="line"><span><kbd>'+key(m)+'</kbd></span><b>'+text+
          (cd?'<small>'+cd+' 秒</small>':'')+'</b><p>'+desc.description+'</p></div>';
      }).join('');
    }
    $('moveA').textContent=DuelMedia.name(options.hero);$('moveB').textContent=DuelMedia.name(1-options.hero);
    $('moveA').onclick=()=>list(0);$('moveB').onclick=()=>list(1);list(initial===1-options.hero?1:0);
    $('back').onclick=closePage;
  }
  // 推摇杆或按住招式时，第二指抬起不一定产生 click。只为非主触点补上激活。
  function bindTool(id,action) {
    const button=$(id);
    let secondaryId=null;
    button.onpointerdown=e=>{
      secondaryId=null;
      if(e.pointerType!=='touch'||e.isPrimary||e.button!==0||phase!=='fight'||panel.open)return;
      e.preventDefault();
      button.setPointerCapture(e.pointerId);
      toolTouches.set(e.pointerId,button);
      secondaryId=e.pointerId;
    };
    button.onpointercancel=button.onlostpointercapture=e=>toolTouches.delete(e.pointerId);
    button.onpointerup=e=>{
      if(toolTouches.get(e.pointerId)!==button)return;
      toolTouches.delete(e.pointerId);
      if(phase==='fight'&&!panel.open&&button.contains(document.elementFromPoint(e.clientX,e.clientY)))action();
    };
    button.onclick=e=>{
      // 有的浏览器仍会补发点击。键盘和辅助功能的激活不带点击次数。
      if(e.detail&&secondaryId!==null&&(e.pointerId==null||e.pointerId===secondaryId))return;
      action();
    };
  }
  panel.oncancel=e=>{e.preventDefault();closePage();};
  $('close').onclick=closePage;
  $('enterGame').onclick=openGame;$('coverMusic').onclick=coverMusic;
  $('backCover').onclick=showCover;
  $('pauseIntro').onclick=pause;$('skipIntro').onclick=finishIntro;
  $('go').onclick=()=>begin(); $('setup').onclick=()=>settings(); $('manual').onclick=guide;
  bindTool('sound',toggleSound);bindTool('music',musicPanel);bindTool('full',toggleFull);
  $('materials').onclick=media;
  bindTool('pause',pause);bindTool('showGuide',guide);
  bindTool('resetPractice',()=>begin(false));
  bindTool('guardPractice',()=>begin(false,'guard'));bindTool('clashPractice',()=>begin(false,'domain'));
  document.addEventListener('fullscreenchange',updateFull);
  window.addEventListener('keydown',onKey);
  window.addEventListener('keyup',e=>held.delete(e.code));
  document.addEventListener('pointerdown',e=>{
    if(phase==='cover'){
      if(!e.target.closest('button'))music.unlock();
      return;
    }
    unlockAudio();
    if(e.target.closest('button:not(.skill)')&&e.target.id!=='go'&&phase!=='intro')sound.play('ui');
  },true);
  document.addEventListener('touchend',e=>{
    if(phase!=='cover')unlockAudio();
    else if(!e.target.closest('button'))music.unlock();
  },{capture:true,passive:true});
  document.addEventListener('click',e=>{ if(e.detail>0&&e.target instanceof HTMLButtonElement)e.target.blur(); });
  root.addEventListener('contextmenu',e=>e.preventDefault());
  const onInactive=()=>{clearInput(); if((phase==='fight'||phase==='intro')&&!panel.open)pause();};
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)onInactive();
    else if(enterQueued&&assetsReady)openGame();
  });
  window.addEventListener('blur',onInactive);
  DuelViewport.onChange(resize);
  resize();
  voice?.enable(voiceOn);voice?.effects(enabled);voice?.volume(voiceVolume/100);
  // 每次打开页面都尝试播放封面曲。仅首屏使用非零音量，不回写存档。
  sound.enable(enabled);music.volume((volume||defaultVolume)/100);music.enable(true);audioStatus();
  // 音乐和封面优先，切到片头或准备页前才要求对战画面齐备。
  showCover();
  DuelCover.ready.then(async()=>{
    $('boot').hidden=true;
    prepareNextTrack();
    requestAnimationFrame(loop);
    showProgress(0);
    const [,missing]=await Promise.all([
      ShukuArt.ready, window.EntryArt?.ready?.catch(()=>['intro']), DuelCover.start(showProgress)
    ]);
    entryReady=!!window.DuelEntrance&&Array.isArray(missing)&&!missing.length;
    assetsReady=true;
    $('cover').removeAttribute('aria-busy');
    showProgress();
    if(enterQueued&&!document.hidden)openGame();
  }).catch(error=>{
    loadFailed=true;
    $('cover').removeAttribute('aria-busy');
    showProgress();
    console.error(error);
  });
})();
