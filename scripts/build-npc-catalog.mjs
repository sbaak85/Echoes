import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { trackBootShadowAnchors } from '../app/boot-shadow-tracking.ts';
import { readRgba } from './lib/png-rgba.mjs';

// 建置 NPC 角色目錄（MapEditor 與遊戲共用）：
//   - 自動掃描 public/characters/idle/ 底下的角色資料夾（主角的 Transparent_570x720 除外）；
//   - 資料夾對應的英文 ID 與顯示名稱寫在 public/characters/npc-roster.json；
//     資料夾名稱本身就是小寫英文 ID 時可以不寫；
//   - 每個方向讀取圖片透明度，算出腳底錨點、可見身體範圍與雙腳接地點（腳底影子用）；
//   - 另外記錄主角站立圖「可見身高／裁切框高度」的比例，讓 NPC 在 100% 時與主角一樣高，
//     並且跟著主角的 size 設定一起縮放。
// 新增角色：把 8 方向站立圖放進 characters/idle/<資料夾>/，名冊加一行，再執行
//   node scripts/build-npc-catalog.mjs
const root = new URL('../', import.meta.url);
const IDLE_DIR = 'characters/idle';
const PLAYER_FOLDER = 'Transparent_570x720';
const DIRECTIONS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
const RUN_ACTION_PREFIX = 'run-';
const ID_PATTERN = /^[a-z][a-z0-9_-]*$/;

// 可見身體範圍＝不透明度 ≥ 128 的外框
function bodyBounds({ data, width, height }, label) {
  let left = width, top = height, right = -1, bottom = -1, transparent = 0;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const alpha = data[(y * width + x) * 4 + 3];
    if (!alpha) transparent++;
    if (alpha < 128) continue;
    left = Math.min(left, x); top = Math.min(top, y);
    right = Math.max(right, x); bottom = Math.max(bottom, y);
  }
  if (!transparent || right < left || bottom < top) throw new Error(`Missing character or transparency: ${label}`);
  return { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
}

// 水平錨點（8 方向轉身的軸心）：
//   - "feet"（預設）：最底部 8 列不透明像素的平均位置，適合兩腳著地的人型角色；
//   - "upper"：可見身高上方 45%（頭冠／上半身）的平均位置，適合漂浮或觸手長短不一的角色。
//     底部只剩最長那根觸手尖時，"feet" 會跟著觸手跑，轉身時身體會左右跳；
//     身體中段也會被斜後方向（NE／NW）往後拖的觸手根部拉偏，使頭冠往前探出。
//     轉身時視線跟著頭冠，以頭冠對齊與「相鄰方向頭冠重疊最多」的求解結果一致（差 1 px 內）。
const ANCHOR_MODES = ['feet', 'upper'];
function geometry(file, anchorMode = 'feet') {
  const png = readFileSync(new URL(`public/${file}`, root));
  const image = readRgba(png, file), { data, width, height } = image;
  const body = bodyBounds(image, file), bottom = body.y + body.height - 1;
  const [from, to] = anchorMode === 'upper'
    ? [body.y, Math.round(body.y + body.height * 0.45) - 1]
    : [Math.max(0, bottom - 7), bottom];
  let footX = 0, count = 0;
  for (let y = from; y <= to; y++) for (let x = 0; x < width; x++) {
    if (data[(y * width + x) * 4 + 3] >= 128) { footX += x; count++; }
  }
  // 雙腳接地點：與主角同一套演算法，座標以可見身體範圍為基準（0–1）
  const columns = [];
  for (let x = body.x; x < body.x + body.width; x++) {
    for (let y = bottom; y >= body.y; y--) {
      if (data[(y * width + x) * 4 + 3] >= 128) { columns.push({ x: x - body.x, bottomY: y - body.y }); break; }
    }
  }
  const bootAnchors = trackBootShadowAnchors(columns, body.width, body.height)
    ?.map(anchor => Object.fromEntries(Object.entries(anchor).map(([key, value]) => [key, Number(value.toFixed(4))]))) ?? null;
  return { file, width, height, anchorX: Number((footX / count).toFixed(4)), anchorY: bottom + 1,
    bodyHeight: body.height, bodyBounds: body, bootAnchors,
    sha256: createHash('sha256').update(png).digest('hex') };
}

function directionFiles(folder) {
  const files = {};
  for (const name of readdirSync(new URL(`public/${IDLE_DIR}/${folder}/`, root))) {
    const match = name.match(/^\d+_(NE|NW|SE|SW|N|E|S|W)_.*\.png$/i);
    if (!match) continue;
    const direction = match[1].toUpperCase();
    if (files[direction]) throw new Error(`「${folder}」有兩張 ${direction} 方向的圖：${files[direction]}、${name}`);
    files[direction] = name;
  }
  const missing = DIRECTIONS.filter(direction => !files[direction]);
  if (missing.length) throw new Error(`「${folder}」缺少方向：${missing.join('、')}（檔名格式如 05_S_Front.png）`);
  return files;
}

function walkingFrames(folder, idleFiles) {
  if (!/^[\w-]+$/.test(folder)) throw new Error(`Invalid NPC walk folder: ${folder}`);
  return Object.fromEntries(DIRECTIONS.map(direction => {
    const base = `characters/walk/${folder}/${idleFiles[direction].slice(0, -4)}`;
    const pattern = new RegExp(`^.+_${direction}_(\\d{2})\\.png$`);
    const names = readdirSync(new URL(`public/${base}/`, root))
      .map(name => ({ name, number: Number(name.match(pattern)?.[1]) }))
      .filter(frame => Number.isInteger(frame.number))
      .sort((a, b) => a.number - b.number);
    if (names.length !== 26 || names.some((frame, index) => frame.number !== index + 1)) {
      throw new Error(`Incomplete NPC walk sequence: ${base}`);
    }
    const frames = names.map(({ name }) => {
      const file = `${base}/${name}`;
      const png = readFileSync(new URL(`public/${file}`, root));
      readRgba(png, file);
      return file;
    });
    return [direction, frames];
  }));
}

function characterActions(folder, definitions, sprites, idleFiles) {
  const ids = new Set();
  return definitions.map(({ id, name, fps, frameCount, startFacing, endFacing, source }) => {
    if (!ID_PATTERN.test(id) || ids.has(id) || typeof name !== 'string' || !name.trim() ||
        !Number.isFinite(fps) || fps <= 0 || !Number.isInteger(frameCount) || frameCount < 2 ||
        !Object.hasOwn(sprites, startFacing) || !Object.hasOwn(sprites, endFacing)) {
      throw new Error(`Invalid NPC action: ${folder}/${id}`);
    }
    ids.add(id);
    let base = `characters/actions/${folder}/${id}`;
    let framePattern = /^[\w-]+_(\d+)\.png$/;
    if (source === 'run') {
      if (!/^[\w-]+$/.test(folder) || id !== RUN_ACTION_PREFIX + startFacing.toLowerCase() || endFacing !== startFacing) {
        throw new Error(`Invalid NPC run action: ${folder}/${id}`);
      }
      base = `characters/Run/${folder}/${idleFiles[startFacing].slice(0, -4)}`;
      framePattern = new RegExp(`^[\\w-]+_${startFacing}_(\\d{2})\\.png$`);
    } else if (source !== undefined) {
      throw new Error(`Unknown NPC action source: ${folder}/${id}`);
    }
    const files = readdirSync(new URL(`public/${base}/`, root))
      .map(name => ({ name, number: Number(name.match(framePattern)?.[1]) }))
      .filter(frame => Number.isInteger(frame.number)).sort((a, b) => a.number - b.number);
    if (files.length !== frameCount || files.some((frame, index) => frame.number !== index + 1)) {
      throw new Error(`Incomplete NPC action sequence: ${base}`);
    }
    const frames = files.map(({ name }) => {
      const file = `${base}/${name}`;
      const image = readRgba(readFileSync(new URL(`public/${file}`, root)), file);
      if ([sprites[startFacing], sprites[endFacing]].some(sprite => image.width !== sprite.width || image.height !== sprite.height)) {
        throw new Error(`NPC action frame size disagrees with idle sprites: ${file}`);
      }
      return file;
    });
    return { id, name, fps, startFacing, endFacing, frames };
  });
}

// 主角的身高基準：遊戲把主角裁切框高度縮放成 size，可見身體只佔裁切框的一部分
function playerReference() {
  const config = readFileSync(new URL('app/player-visual-config.ts', root), 'utf8');
  const size = Number(config.match(/\bsize:\s*(\d+(?:\.\d+)?)/)?.[1]);
  if (!(size > 0)) throw new Error('Cannot read player size from app/player-visual-config.ts');
  const idle = JSON.parse(readFileSync(new URL('app/player-idle-assets.json', root), 'utf8'));
  const bodyRatio = {};
  for (const direction of DIRECTIONS) {
    const asset = idle[direction];
    const file = asset.source.replace(/^\.\//, '');
    const body = bodyBounds(readRgba(readFileSync(new URL(`public/${file}`, root)), file), file);
    bodyRatio[direction] = Number((body.height / asset.crop.height).toFixed(5));
  }
  return { size, bodyRatio };
}

const roster = JSON.parse(readFileSync(new URL(`public/characters/npc-roster.json`, root), 'utf8'));
if (roster.version !== 1 || !Array.isArray(roster.characters)) throw new Error('npc-roster.json 格式錯誤');
const folders = readdirSync(new URL(`public/${IDLE_DIR}/`, root))
  .filter(name => name !== PLAYER_FOLDER && statSync(new URL(`public/${IDLE_DIR}/${name}`, root)).isDirectory());
for (const entry of roster.characters) {
  if (!folders.includes(entry.folder)) throw new Error(`名冊裡的「${entry.folder}」在 ${IDLE_DIR}/ 找不到資料夾`);
}
const characters = folders.map(folder => {
  const entry = roster.characters.find(item => item.folder === folder);
  const id = entry?.id ?? folder, name = entry?.name ?? folder;
  if (!ID_PATTERN.test(id)) {
    throw new Error(`角色資料夾「${folder}」需要英文 ID：請在 public/characters/npc-roster.json 加上 { "folder": "${folder}", "id": "英文小寫ID", "name": "${folder}" }`);
  }
  const anchorMode = entry?.anchor ?? 'feet';
  if (!ANCHOR_MODES.includes(anchorMode)) throw new Error(`「${folder}」的 anchor 只能是 ${ANCHOR_MODES.join('／')}`);
  const files = directionFiles(folder);
  const walk = entry?.walkFolder ? walkingFrames(entry.walkFolder, files) : undefined;
  const sprites = Object.fromEntries(DIRECTIONS.map(direction => {
    const sprite = geometry(`${IDLE_DIR}/${folder}/${files[direction]}`, anchorMode);
    if (walk) sprite.bootAnchors = null;
    return [direction, sprite];
  }));
  const actions = entry?.actions ? characterActions(folder, entry.actions, sprites, files) : [];
  return { id, name, folder, sprites, ...(walk ? { walk: { fps: 26, frames: walk } } : {}),
    ...(actions.length ? { actions } : {}) };
});
const duplicate = characters.find((character, index) => characters.findIndex(other => other.id === character.id) !== index);
if (duplicate) throw new Error(`角色 ID 重複：${duplicate.id}`);
// 依名冊順序排列，名冊外的角色接在後面
const order = id => { const index = roster.characters.findIndex(item => item.id === id); return index < 0 ? Infinity : index; };
characters.sort((a, b) => order(a.id) - order(b.id) || a.id.localeCompare(b.id));

const reference = playerReference();
const catalog = { version: 2, defaultHeight: reference.size, reference, characters };
writeFileSync(new URL('public/characters/npc-catalog.json', root), JSON.stringify(catalog, null, 2) + '\n');
console.log(`Built ${characters.length} NPCs / ${characters.length * DIRECTIONS.length} sprites (${characters.map(c => `${c.name}=${c.id}`).join(', ')}).`);
