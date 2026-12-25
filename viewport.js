// 横屏坐标供舞台、触控和弹窗共用。方向锁只是增强，普通标签页不需要全屏权限。
(() => {
  'use strict';
  const root = document.documentElement;
  const coarse = matchMedia('(pointer: coarse)');
  const mobile = () => coarse.matches || navigator.maxTouchPoints > 0 &&
    (navigator.userAgentData?.mobile || /Android|iPhone|iPad|Mobile|Macintosh/.test(navigator.userAgent));
  const listeners = new Set();
  let rotated = false, locked = false, last;

  function read() {
    // 跟随移动浏览器地址栏伸缩，但不在双指缩放时反向缩小画面。
    const touch = mobile();
    const view = touch && window.visualViewport?.scale === 1 && window.visualViewport;
    const w = view?.width || innerWidth, h = view?.height || innerHeight;
    const css = getComputedStyle(root);
    const inset = side => parseFloat(css.getPropertyValue('--inset-' + side)) || 0;
    const left = inset('left'), top = inset('top');
    const safeW = Math.max(1, w - left - inset('right'));
    const safeH = Math.max(1, h - top - inset('bottom'));

    // 只保留横屏。窄桌面和近方屏取安全区居中的 4:3，宽屏沿用实际比例。
    rotated = touch && h > w;
    const width = rotated ? safeH : safeW;
    const height = Math.min(rotated ? safeW : safeH, width * .75);
    root.toggleAttribute('data-rotated', rotated);
    root.style.setProperty('--center-x', left + safeW / 2 + 'px');
    root.style.setProperty('--center-y', top + safeH / 2 + 'px');
    root.style.setProperty('--view-width', width + 'px');
    root.style.setProperty('--view-height', height + 'px');
    return {mobile: touch, rotated, width, height, pixelRatio: devicePixelRatio};
  }

  function vector(dx, dy) {
    return rotated ? {x: dy, y: -dx} : {x: dx, y: dy};
  }

  // 部分浏览器能识别旋转后的滑杆点按，拖动时却仍按物理横轴判断方向。
  document.addEventListener('pointermove', e => {
    const input = e.target;
    if (!rotated || !e.isPrimary || e.pointerType !== 'touch' || input.type !== 'range' || input.disabled) return;
    const {top, height} = input.getBoundingClientRect();
    if (!height) return;
    const min = Number(input.min || 0), max = Number(input.max || 100), old = input.value;
    input.valueAsNumber = min + (max - min) * (e.clientY - top) / height;
    if (input.value !== old) input.dispatchEvent(new Event('input', {bubbles: true}));
  });

  function refresh() {
    const size = read();
    // 同一次转屏可能触发 window、visualViewport 与系统方向的多个事件，避免重复重建画布。
    if (last && Object.keys(size).every(key => size[key] === last[key])) return;
    last = size;
    for (const fn of listeners) fn(size);
  }

  async function fullscreen() {
    refresh();
    const orientation = screen.orientation;
    try {
      if (document.fullscreenElement && mobile() && orientation?.lock) {
        await orientation.lock('landscape');
        locked = true;
      }
      if (locked && !document.fullscreenElement) {
        locked = false;
        orientation.unlock?.();
      }
    } catch { /* 系统禁用方向锁时继续使用布局旋转。 */ }
  }

  window.DuelViewport = {read, vector, onChange(fn) { listeners.add(fn); }};
  read();
  window.addEventListener('resize', refresh);
  window.addEventListener('orientationchange', refresh);
  window.visualViewport?.addEventListener('resize', refresh);
  screen.orientation?.addEventListener?.('change', refresh);
  coarse.addEventListener('change', refresh);
  document.addEventListener('fullscreenchange', fullscreen);
})();
