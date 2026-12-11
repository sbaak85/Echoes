// 遊戲游標、點擊特效、按住指示與指標操作時序。
// 遊戲本體（movement-lab）與迴聲走路測試頁（echo-walk-preview）共用，確保兩邊外觀與手感一致。

/** 點擊地面後的菱形特效長度 */
export const TOUCH_EFFECT_DURATION_MS = 350;
/** 手把右搖桿推滿時虛擬游標每秒移動的 CSS 像素 */
export const GAMEPAD_CURSOR_SPEED = 720;
/** 按住滑鼠／手指時，每隔多久重新指定目的地 */
export const POINTER_RETARGET_INTERVAL_SECONDS = 0.12;
/** 重新指定目的地前，指標在世界座標至少要移動的距離 */
export const POINTER_RETARGET_MIN_WORLD_DISTANCE = 10;
/** 按住超過這個時間視為「持續移動」，並顯示按住指示 */
export const POINTER_HOLD_INDICATOR_DELAY_SECONDS = 0.18;
/** 畫面下半部觸控：100ms 內放開且移動未達 8dp 為單點，否則轉成虛擬搖桿 */
export const TOUCH_TAP_MAX_MS = 100;
export const TOUCH_DRAG_THRESHOLD_PX = 8;
/** 虛擬搖桿輸入行程（推到這個距離為全速；前 8px 為死區） */
export const TOUCH_JOYSTICK_MAX_RADIUS = 58;

/** 虛擬搖桿：手指相對起點的位移 → 移動輸入（-1…1）與搖桿頭位置 */
export function getTouchJoystickInput(deltaX: number, deltaY: number) {
  const distance = Math.hypot(deltaX, deltaY);
  const directionX = distance > 0 ? deltaX / distance : 0;
  const directionY = distance > 0 ? deltaY / distance : 0;
  const visualDistance = Math.min(distance, TOUCH_JOYSTICK_MAX_RADIUS);
  const strength = Math.min(1, Math.max(0, (distance - 8) / (TOUCH_JOYSTICK_MAX_RADIUS - 8)));
  return {
    input: { x: directionX * strength, y: directionY * strength },
    knob: { x: directionX * visualDistance, y: directionY * visualDistance },
  };
}

/** Approved preview 02: original blue segmented ring and dialogue book. 座標為 CSS 像素。 */
export function drawGamePointerCursor(c: CanvasRenderingContext2D, x: number, y: number, time: number, dialogue = false) {
  c.save();
  c.translate(x, y);
  const pulse=1+Math.sin(time/150)*.035;
  c.save();c.scale(pulse,pulse);c.lineJoin='round';c.lineCap='round';c.strokeStyle='#86d8f2';c.lineWidth=1;c.shadowColor='#86d8f2';c.shadowBlur=5;
  if(dialogue){
  c.fillStyle='#05121be6';c.beginPath();c.moveTo(0,-10);c.lineTo(-13,-14);c.lineTo(-18,-10);c.lineTo(-18,9);c.lineTo(-4,9);c.lineTo(0,13);c.lineTo(4,9);c.lineTo(18,9);c.lineTo(18,-10);c.lineTo(13,-14);c.closePath();c.fill();c.stroke();
  c.strokeStyle='#dcfaff';c.beginPath();c.moveTo(-16,-10);c.lineTo(-12,-12);c.lineTo(0,-9);c.lineTo(12,-12);c.lineTo(16,-10);c.moveTo(0,-9);c.lineTo(0,10);c.stroke();
  c.shadowBlur=0;c.strokeStyle='#86d8f266';for(let y=-4;y<6;y+=5){c.beginPath();c.moveTo(-13,y);c.lineTo(-5,y+1);c.moveTo(5,y+1);c.lineTo(13,y);c.stroke();}
  c.fillStyle='#dcfaff';for(let x=25;x<=37;x+=6){c.beginPath();c.arc(x,4,1.3,0,Math.PI*2);c.fill();}
  }else{
  c.lineJoin='miter';
  const edge=c.createLinearGradient(-13,-13,13,13);
  edge.addColorStop(0,'#e0faff');edge.addColorStop(.42,'#91d9ed');edge.addColorStop(.72,'#579bb5');edge.addColorStop(1,'#b8ebfa');
  c.strokeStyle=edge;c.lineWidth=1.4;c.shadowBlur=3;
  const diamondFill=c.createLinearGradient(-7,-13,7,13);
  diamondFill.addColorStop(0,'#294c60');diamondFill.addColorStop(.5,'#142d3e');diamondFill.addColorStop(1,'#07131f');
  c.fillStyle=diamondFill;
  c.beginPath();c.moveTo(0,-13);c.lineTo(13,0);c.lineTo(0,13);c.lineTo(-13,0);c.closePath();c.fill();c.stroke();
  c.strokeStyle='#b9eaff';c.shadowBlur=2;
  for(let i=0;i<4;i++){c.save();c.rotate(i*Math.PI/2);c.beginPath();c.moveTo(0,-17);c.lineTo(0,-21);c.stroke();c.restore();}
  c.fillStyle='#dcfaff';c.shadowBlur=4;c.beginPath();c.arc(0,0,1.2,0,Math.PI*2);c.fill();
  }c.restore();
  c.restore();
}

/** Approved diamond-series 04: four separating corners. 以世界座標畫在目的地；progress 為 0…1。 */
export function drawGameTapEffect(context: CanvasRenderingContext2D, x: number, y: number, progress: number, reachable: boolean) {
  const fade = 1 - Math.min(1, Math.max(0, (progress - 0.55) / 0.45));
  const denied = !reachable;
  context.save();
  context.translate(x, y);
  context.globalAlpha = Math.min(1, progress / 0.06) * fade;
  context.strokeStyle = denied ? "#ff9d94" : "#a5e7fa";
  context.fillStyle = denied ? "#ffe0dc" : "#e0faff";
  context.shadowColor = denied ? "#ff776d" : "#86d8f2";
  context.shadowBlur = 4;
  context.lineWidth = 1.6;
  context.lineCap = "round";
  context.lineJoin = "miter";
  const radius = 8 + 11 * progress;
  const split = Math.min(1, Math.max(0, (progress - 0.2) / 0.8));
  const gap = 7 * split;
  const cut = 0.12 * split;
  if (progress <= 0.2) {
    context.beginPath();
    context.moveTo(0, -radius);
    context.lineTo(radius, 0);
    context.lineTo(0, radius);
    context.lineTo(-radius, 0);
    context.closePath();
    context.stroke();
  } else {
    for (let corner = 0; corner < 4; corner += 1) {
      context.save();
      context.rotate(corner * Math.PI / 2);
      context.translate(gap / Math.SQRT2, -gap / Math.SQRT2);
      context.beginPath();
      context.moveTo(radius * cut, -radius * (1 - cut));
      context.lineTo(radius * (1 - cut), -radius * cut);
      context.stroke();
      context.restore();
    }
    context.globalAlpha = fade;
  }
  context.shadowBlur = 3;
  context.beginPath();
  if (denied) {
    context.lineWidth = 1.3;
    context.moveTo(-3, -3);
    context.lineTo(3, 3);
    context.moveTo(3, -3);
    context.lineTo(-3, 3);
    context.stroke();
  } else {
    context.arc(0, 0, 1.3, 0, Math.PI * 2);
    context.fill();
  }
  context.restore();
}

/** Approved hold preview 02: two downward chevrons above the held pointer. 座標為 CSS 像素。 */
export function drawGameHeldPointerIndicator(context: CanvasRenderingContext2D, x: number, y: number, time: number) {
  const bob = Math.sin(time / 125) * 2;
  context.save();
  context.translate(x, y - 32 + bob);
  context.strokeStyle = "#b9eaff";
  context.lineWidth = 1.6;
  context.lineJoin = "miter";
  context.lineCap = "round";
  context.shadowColor = "#86d8f2";
  context.shadowBlur = 3;
  context.save();
  context.globalAlpha *= 0.45;
  context.beginPath();
  context.moveTo(-5, -8);
  context.lineTo(0, -3);
  context.lineTo(5, -8);
  context.stroke();
  context.restore();
  context.beginPath();
  context.moveTo(-8, -3);
  context.lineTo(0, 5);
  context.lineTo(8, -3);
  context.stroke();
  context.restore();
}
