import { readFileSync, writeFileSync } from 'node:fs';
import { readRgba } from './lib/png-rgba.mjs';

// 主角走路圖的水平軸心對齊（每一格）：
//   遊戲把裁切框（crop）縮放成主角身高 size，水平置中在角色位置、底邊貼地，所以「裁切框水平中心」就是軸心。
//   1. prepare-walk-assets.py 用 26 格的聯集外框當裁切框，跨步的腳、擺動的手把外框撐向一邊，
//      中心偏離身體，起步／停下（待機 ↔ 走路）時身體會左右跳。
//   2. 原地走路圖的身體本身也會前後晃（E／W 側面最明顯，一個循環兩次、約 10～12 px），
//      遊戲裡角色是等速前進，畫面上就變成一前一後的跳格。
// 做法：量出待機圖與每一格走路圖的上半身中心（可見身高 0%～55%，頭＋軀幹），
//   每一格各自平移裁切框（frame.cropX），讓上半身固定在待機圖的位置；
//   裁切框寬度加大到不會切到任何一格；腳底影子接地點（xRatio）依每格裁切框換算。
//   垂直方向與縮放不動（腳底仍貼地）。結果只取決於圖片，重複執行不變。
// 重新產生走路素材（prepare-walk-assets.py → build-walk-metadata.mjs）後要再執行：
//   node scripts/align-walk-crops.mjs
const root = new URL('../', import.meta.url);
const DIRECTIONS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
const UPPER_BODY = [0, 0.55];
const MARGIN = 4;
const IMAGE_WIDTH = 570;
const SIZE = Number(readFileSync(new URL('app/player-visual-config.ts', root), 'utf8').match(/\bsize:\s*(\d+(?:\.\d+)?)/)?.[1]);
if (!(SIZE > 0)) throw new Error('Cannot read player size from app/player-visual-config.ts');

const walkPath = new URL('app/player-walk-assets.json', root);
const idle = JSON.parse(readFileSync(new URL('app/player-idle-assets.json', root), 'utf8'));
const walk = JSON.parse(readFileSync(walkPath, 'utf8'));
const round = (value, digits = 4) => Number(value.toFixed(digits));

function measure(source) {
  const file = source.replace(/^\.\//, '');
  const { data, width, height } = readRgba(readFileSync(new URL(`public/${file}`, root)), file);
  let top = height, bottom = -1, left = width, right = -1;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const alpha = data[(y * width + x) * 4 + 3];
    // 外框門檻與 prepare-walk-assets.py 相同（alpha > 26）
    if (alpha > 26) { left = Math.min(left, x); right = Math.max(right, x); }
    if (alpha >= 128) { top = Math.min(top, y); bottom = Math.max(bottom, y); }
  }
  const bodyHeight = bottom - top + 1;
  let sum = 0, count = 0;
  for (let y = Math.round(top + bodyHeight * UPPER_BODY[0]); y < top + bodyHeight * UPPER_BODY[1]; y++) {
    for (let x = 0; x < width; x++) if (data[(y * width + x) * 4 + 3] >= 128) { sum += x; count++; }
  }
  return { bodyX: sum / count, left, right };
}

const report = [];
for (const direction of DIRECTIONS) {
  const idleCrop = idle[direction].crop, crop = walk[direction].crop;
  const idleScale = SIZE / idleCrop.height, walkScale = SIZE / crop.height;
  // 待機圖上半身離裁切框中心多遠（遊戲 px），換算成走路圖的原圖 px
  const idleOffset = (measure(idle[direction].source).bodyX - (idleCrop.x + idleCrop.width / 2)) * idleScale / walkScale;
  const frames = walk[direction].frames.map(frame => ({ frame, ...measure(frame.source) }));
  const previousX = frames.map(({ frame }) => frame.cropX ?? crop.x);
  const previousSway = frames.map(({ bodyX }, index) => (bodyX - previousX[index] - crop.width / 2) * walkScale);
  // 每格裁切框中心＝上半身位置 − 待機偏移
  const centers = frames.map(({ bodyX }) => bodyX - idleOffset);
  const half = Math.ceil(Math.max(...frames.map(({ left, right }, index) =>
    Math.max(centers[index] - left, right + 1 - centers[index]))) + MARGIN);
  const width = half * 2;
  const cropXs = centers.map(center => round(center - half, 2));
  if (Math.min(...cropXs) < 0 || Math.max(...cropXs) + width > IMAGE_WIDTH) {
    throw new Error(`${direction} 對齊後裁切框超出圖片範圍：x ${Math.min(...cropXs)}～${Math.max(...cropXs)}，寬 ${width}`);
  }
  for (const [index, { frame }] of frames.entries()) {
    frame.bootAnchors = frame.bootAnchors?.map(anchor => ({
      ...anchor, xRatio: round((anchor.xRatio * crop.width + previousX[index] - cropXs[index]) / width),
    })) ?? frame.bootAnchors;
    frame.cropX = cropXs[index];
  }
  // 方向共用的裁切框記錄平均位置（寬高與每格相同）
  walk[direction].crop = { x: round(cropXs.reduce((total, x) => total + x, 0) / cropXs.length, 2), y: crop.y, width, height: crop.height };
  const previousMean = previousSway.reduce((total, value) => total + value, 0) / previousSway.length;
  const swayRange = `${(Math.min(...previousSway) - previousMean).toFixed(1)}～+${(Math.max(...previousSway) - previousMean).toFixed(1)}`;
  report.push(`${direction}: 上半身前後晃動 ${swayRange}px → 0；裁切框寬 ${crop.width} ⇒ ${width}，每格 x ${Math.min(...cropXs)}～${Math.max(...cropXs)}`);
}
writeFileSync(walkPath, JSON.stringify(walk, null, 2) + '\n');
console.log(report.join('\n'));
