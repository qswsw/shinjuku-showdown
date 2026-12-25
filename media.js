// 只读取本机选择的图片。每套动作使用同一画幅，脚底中心为定位点。
(() => {
  'use strict';
  const poses = {
    idle: '待机 / 全身图', run: '跑动', attack1: '普攻一段', attack2: '普攻二段',
    attack3: '普攻三段', attack4: '普攻四段', s1: '一技能', s2: '二技能', ult: '奥义',
    special: '扩展招式', dodge: '替身', hit: '受击', air: '浮空', down: '倒地', rise: '起身', portrait: '头像'
  };
  const images = new Map();
  const sheets = {};
  const edits = {};
  const editState = key => edits[key] ??= {version: 0};
  const profiles = [{name:'', flip:false}, {name:'', flip:false}];
  const name = i => profiles[i].name || Duel.HEROES[i].name;
  const image = key => images.get(key)?.[0];
  let db;
  const storage = new Promise(resolve => {
    try {
      const req = indexedDB.open('duel-local-frames-v1', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('pictures');
      req.onblocked = req.onerror = () => resolve();
      req.onsuccess = () => {
        db = req.result;
        db.onversionchange = () => db.close();
        resolve(db);
      };
    } catch { resolve(); }
  });
  async function write(change) {
    if (!await storage) return false;
    try {
      const transaction = db.transaction('pictures', 'readwrite');
      const saved = new Promise(resolve => {
        transaction.oncomplete = () => resolve(true);
        transaction.onabort = () => resolve(false);
      });
      try { change(transaction.objectStore('pictures')); }
      catch { transaction.abort(); }
      return saved;
    } catch { return false; }
  }
  function savePicture(key, {files, grid}) {
    // 保留旧库的 sheets 格式。每次只改本动作，别的动作可能有仅在本页生效的切帧。
    return write(store => {
      if (files === null) store.delete(key);
      else if (files) store.put(files, key);
      const request = store.get('sheets');
      request.onsuccess = () => {
        try {
          const stored = request.result || {};
          if (grid) stored[key] = grid;
          else delete stored[key];
          store.put(stored, 'sheets');
        } catch { store.transaction.abort(); }
      };
    });
  }
  function decode(blob) {
    return new Promise((resolve, reject) => {
      const pic = new Image();
      pic.onload = () => { URL.revokeObjectURL(pic.src); resolve(pic); };
      pic.onerror = () => { URL.revokeObjectURL(pic.src); reject(new Error('请检查图片格式。')); };
      pic.src = URL.createObjectURL(blob);
    });
  }
  async function restore() {
    if (!await storage) return;
    const req = db.transaction('pictures').objectStore('pictures').openCursor();
    req.onsuccess = () => {
      const cursor = req.result;
      if (!cursor) return;
      const key = cursor.key;
      if (key === 'profiles') cursor.value.forEach((data, i) => Object.assign(profiles[i],data));
      else if (key === 'sheets') {
        for (const [slot, grid] of Object.entries(cursor.value)) {
          if (!edits[slot]?.pictureSaved && !sheets[slot]) sheets[slot] = grid;
        }
      } else Promise.all(cursor.value.map(decode)).then(pics => {
        if (!images.has(key)) images.set(key, pics);
      }).catch(() => {});
      cursor.continue();
    };
  }
  restore().catch(() => {});

  function count(key) {
    const list=images.get(key), grid=sheets[key];
    if (!list?.length) return 0;
    if (list.length!==1 || !grid) return list.length;
    const remaining=grid.cols*grid.rows-grid.start+1;
    return Math.min(remaining,grid.length||remaining);
  }
  function at(key, index) {
    const list=images.get(key), grid=sheets[key];
    if (!list?.length) return;
    if (list.length!==1 || !grid || grid.cols*grid.rows===1) return list[index];
    const bitmap=list[0], width=bitmap.width/grid.cols, height=bitmap.height/grid.rows;
    const i=index+grid.start-1;
    return {bitmap,width,height,sx:(i%grid.cols)*width,sy:Math.floor(i/grid.cols)*height};
  }
  function paint(c, frame, x, y, w, h) {
    if (frame.bitmap) c.drawImage(frame.bitmap,frame.sx,frame.sy,frame.width,frame.height,x,y,w,h);
    else c.drawImage(frame,x,y,w,h);
  }
  function frame(f, clock) {
    const pose = f.state === 'attack' ? 'attack' + f.stage : f.state === 'ko' ? 'down' : f.state;
    const key = f.hero + pose, n=count(key);
    if (!n) return at(f.hero+'idle',0);
    const index = !f.duration ? Math.floor(clock*12)%n : Math.min(n-1,Math.floor(n*f.t/f.duration));
    return at(key,index);
  }

  function editor(body) {
    body.innerHTML = `
      <div class="row" id="parts">
        <button data-part="bg">场景</button><button data-part="0">蓝方</button><button data-part="1">红方</button>
      </div>
      <div id="character" hidden>
        <label>称呼 <input id="charName" maxlength="9" placeholder="选填" autocomplete="off"></label>
        <label><input type="checkbox" id="flip">原图面朝左</label>
      </div>
      <div id="picture">
        <canvas width="304" height="206"></canvas>
        <div>
          <select id="pose" aria-label="动作或头像">${Object.entries(poses).map(([k,v]) => '<option value="'+k+'">'+v+'</option>').join('')}</select>
          <p id="tip"></p>
          <input id="files" type="file" accept="image/png,image/webp,image/jpeg" hidden>
          <div class="row"><button id="choose" class="gold">选择图片</button><button id="clear">移除</button></div>
        </div>
      </div>
      <details id="sheet" hidden>
        <summary>整张动作表</summary>
        <div class="slice">
          <label>列数<input type="number" min="1" max="128" id="cols" value="1"></label>
          <label>行数<input type="number" min="1" max="128" id="rows" value="1"></label>
          <label>从第几格开始<input type="number" min="1" id="first" value="1"></label>
          <label>帧数<input type="number" min="0" id="length" value="0"></label>
        </div>
        <p>从左到右逐行读取，格子等宽等高。帧数填 0 会一直读到最后一格。</p>
      </details>
      <label id="preview" hidden><span id="position"></span><input type="range" min="1" id="scrub" value="1"></label>
      <p id="storageInfo" role="status"></p>
      <div class="row"><button id="done">返回</button></div>`;
    const $ = id => body.querySelector('#'+id);
    const canvas = body.querySelector('canvas'), c=canvas.getContext('2d');
    let part = 'bg';
    const key = () => part === 'bg' ? part : part + $('pose').value;
    function drawPreview(reset) {
      const total=count(key());
      $('preview').hidden=total<2;
      $('scrub').max=String(Math.max(1,total));
      if(reset)$('scrub').value='1';
      const index=Number($('scrub').value)-1;
      $('position').textContent='预览第 '+(index+1)+' / '+total+' 帧';
      c.clearRect(0,0,304,206);
      const p=at(key(),index);
      if(p) {
        const r=Math.min(304/p.width,206/p.height);
        paint(c,p,(304-p.width*r)/2,(206-p.height*r)/2,p.width*r,p.height*r);
      } else {
        c.fillStyle='#abb8cd'; c.textAlign='center'; c.font='bold 27px sans-serif';
        c.fillText('尚未载入',152,112);
      }
    }
    function setGrid(grid) {
      $('cols').value=grid?.cols||1;
      $('rows').value=grid?.rows||1;
      $('first').value=grid?.start||1;
      $('length').value=grid?.length||0;
    }
    function storageInfo() {
      $('storageInfo').textContent=edits[key()]?.failed ? '浏览器未能保存，本次更改只在当前页面生效。' :
        db ? '图片只保存在这个浏览器中。没有对应动作时会沿用待机图。' : '当前浏览器仅在本页保留已载入的图片。';
    }
    async function editGrid() {
      const k=key(), state=editState(k);
      const int=(id,min,max)=>Math.min(max,Math.max(min,Math.floor(Number($(id).value)||0)));
      const cols=int('cols',1,128), rows=int('rows',1,128);
      const start=int('first',1,cols*rows);
      const grid={cols,rows,start,length:int('length',0,cols*rows-start+1)};
      sheets[k]=grid;
      setGrid(grid);drawPreview(true);
      // 替换尚未提交时先等结果。临时图片的切帧不能写到库里留存的旧图上。
      if (state.pictureSaved && !await state.pictureSaved) return;
      if (sheets[k] !== grid) return;
      const saved = await savePicture(k, {grid});
      if (sheets[k] !== grid) return;
      state.failed = !saved;
      if (body.contains(canvas) && key() === k) storageInfo();
    }
    function update() {
      const isBg = part === 'bg';
      const profile = profiles[part];
      $('character').hidden = $('pose').hidden = isBg;
      if (!isBg) {
        $('charName').value=profile.name;
        $('flip').checked=profile.flip;
      }
      body.querySelectorAll('[data-part]').forEach(b => b.setAttribute('aria-pressed', b.dataset.part === part));
      const pics=images.get(key()) || [];
      setGrid(sheets[key()]);
      drawPreview(true);
      $('clear').disabled=!pics.length;
      $('files').multiple = !isBg && $('pose').value !== 'portrait';
      $('sheet').hidden=!$('files').multiple||pics.length!==1;
      $('tip').textContent=(pics.length? '已载入 '+pics.length+' 张。' : '')+
        (isBg ? '横向场景图会居中铺满。建议使用 16∶9 画幅。' :
        $('pose').value === 'portrait' ? '请选择正方形头像。' :
        '建议用透明底图，双脚居中靠下。多张动作帧按文件名顺序播放。');
      storageInfo();
    }
    async function replace(k, files) {
      const state = editState(k), version = ++state.version;
      const pics = files ? await Promise.all(files.map(decode)) : [];
      if (state.version !== version) return;
      delete sheets[k];
      images.set(k, pics);
      state.pictureSaved = savePicture(k, {files});
      const saved = await state.pictureSaved;
      if (images.get(k) !== pics) return;
      state.failed = !saved;
      if (body.contains(canvas) && key() === k) update();
    }
    body.querySelectorAll('[data-part]').forEach(b => b.onclick=()=>{
      part=b.dataset.part; $('pose').value='idle'; update();
    });
    $('pose').onchange=update;
    $('scrub').oninput=()=>drawPreview(false);
    for(const id of ['cols','rows','first','length']) $(id).onchange=editGrid;
    $('charName').oninput=$('flip').onchange=()=>{
      profiles[part]={name:$('charName').value.trim(),flip:$('flip').checked};
      write(store => store.put(profiles, 'profiles'));
    };
    $('choose').onclick=()=>$('files').click();
    $('files').onchange=async e=>{
      const files=Array.from(e.target.files).sort((a,b)=>a.name.localeCompare(b.name,'zh-CN',{numeric:true}));
      if (!files.length) return;
      e.target.value='';
      $('choose').disabled=true;
      try { await replace(key(),files); }
      catch { if(body.contains(canvas))$('storageInfo').textContent='读取失败，请选用有效的 PNG、WebP 或 JPEG 图片。'; }
      finally { if(body.contains(canvas))$('choose').disabled=false; }
    };
    $('clear').onclick=()=>replace(key(),null);
    update();
  }
  window.DuelMedia = { name, profiles, frame, image, editor, paint };
})();
