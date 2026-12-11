import metadata from "./player-walk-assets.json";
import type { BootShadowAnchor } from "./boot-shadow-tracking";

export type WalkDirection = "N" | "NE" | "E" | "SE" | "S" | "SW" | "W" | "NW";
type WalkCrop = { x: number; y: number; width: number; height: number };
/** cropX：這一格的裁切框水平位置（scripts/align-walk-crops.mjs 抵銷原地走路的身體前後晃動）；沒有就用方向共用的 crop.x */
type WalkFrame = { source: string; cropX?: number; bootAnchors: [BootShadowAnchor, BootShadowAnchor] | null };
type WalkAsset = { crop: WalkCrop; frames: WalkFrame[] };
export const PLAYER_WALK_ASSETS = metadata as Record<WalkDirection, WalkAsset>;
export type TransparentCharacterSprite = {
  image: HTMLImageElement;
  crop: WalkCrop;
  width: number;
  height: number;
  bootAnchors: [BootShadowAnchor, BootShadowAnchor] | null;
};

export type TransparentWalkSprite = TransparentCharacterSprite;

export function getWalkFrameSources(direction: WalkDirection): string[] {
  return PLAYER_WALK_ASSETS[direction].frames.map(frame => frame.source);
}

/** Images arrive pre-sized and keyed. Crops and boot anchors are generated offline. */
export function makeTransparentWalkSprites(direction: WalkDirection, images: HTMLImageElement[]): TransparentWalkSprite[] {
  const asset = PLAYER_WALK_ASSETS[direction];
  if (images.length !== asset.frames.length) throw new Error(`Incomplete walk sequence: ${direction}`);
  return images.map((image, index) => {
    if (image.naturalWidth !== 570 || image.naturalHeight !== 720) {
      throw new Error(`Unexpected walk frame size: ${direction}/${index + 1}`);
    }
    const frame = asset.frames[index];
    const crop = frame.cropX === undefined ? asset.crop : { ...asset.crop, x: frame.cropX };
    return { image, crop, width: crop.width, height: crop.height, bootAnchors: frame.bootAnchors };
  });
}

export function drawTransparentCharacterSprite(
  context: CanvasRenderingContext2D, sprite: TransparentCharacterSprite,
  x: number, y: number, width: number, height: number,
) {
  const crop = sprite.crop;
  context.drawImage(sprite.image, crop.x, crop.y, crop.width, crop.height, x, y, width, height);
}

// Retain the walking preview API while sharing the same renderer with idle sprites.
export const drawTransparentWalkSprite = drawTransparentCharacterSprite;
