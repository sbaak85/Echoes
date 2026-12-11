import { inflateSync } from 'node:zlib';

// 讀取 570x720、非交錯、8-bit RGBA 的 PNG（角色圖規格），回傳 RGBA 像素。
// build-npc-catalog.mjs 與 align-walk-crops.mjs 共用。
export function readRgba(png, label) {
  if (!png.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) throw new Error(`Invalid PNG signature: ${label}`);
  const width = png.readUInt32BE(16), height = png.readUInt32BE(20);
  if (width !== 570 || height !== 720 || png[24] !== 8 || png[25] !== 6 || png[28] !== 0) {
    throw new Error(`Character art must be 570x720 non-interlaced 8-bit RGBA PNGs: ${label}`);
  }
  const parts = [];
  for (let offset = 8; offset < png.length;) {
    const length = png.readUInt32BE(offset), type = png.toString('ascii', offset + 4, offset + 8);
    if (type === 'IDAT') parts.push(png.subarray(offset + 8, offset + 8 + length));
    offset += 12 + length;
    if (type === 'IEND') break;
  }
  const raw = inflateSync(Buffer.concat(parts)), stride = width * 4;
  if (raw.length !== height * (stride + 1)) throw new Error(`Invalid PNG scanline length: ${label}`);
  const data = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) {
    const source = y * (stride + 1), filter = raw[source];
    if (filter > 4) throw new Error(`Invalid PNG scanline filter: ${label}`);
    for (let x = 0; x < stride; x++) {
      const i = y * stride + x, a = x >= 4 ? data[i - 4] : 0;
      const b = y ? data[i - stride] : 0, c = y && x >= 4 ? data[i - stride - 4] : 0;
      const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
      const predictor = filter === 0 ? 0 : filter === 1 ? a : filter === 2 ? b :
        filter === 3 ? Math.floor((a + b) / 2) : pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      data[i] = (raw[source + 1 + x] + predictor) & 255;
    }
  }
  return { data, width, height };
}
