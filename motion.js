// 统一定位脚底、纵深缩放和左右翻转。玩家手动载入的素材优先。
(() => {
  'use strict';
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  function draw(c,f,clock,ghost=false) {
    const img=DuelMedia.frame(f,clock);
    c.save();
    const scale=1+(f.y-607)*.00065;
    c.translate(f.x,f.y-f.z);
    c.scale(scale*f.face,scale);
    if (img) {
      if (DuelMedia.profiles[f.hero].flip) c.scale(-1,1);
      const w=img.width/img.height*300;
      if(f.inv>0&&f.state!=='ult'&&f.state!=='dodge')c.globalAlpha*=reduce.matches?.83:.77+.13*Math.sin(clock*36);
      if(f.flash>0&&!reduce.matches)c.filter='brightness(1.43) contrast(.91)';
      DuelMedia.paint(c,img,-w/2,-300,w,300);
    } else ShukuArt.sprite(c,f,clock,ghost);
    c.restore();
  }
  window.DuelMotion = {draw};
})();
