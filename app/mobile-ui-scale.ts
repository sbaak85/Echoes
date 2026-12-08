// 手機／平板的整體 UI 縮放比例（--ui-scale）。遊戲主畫面（movement-lab）與序章畫面（prologue-player）共用，
// 兩邊的對話框、訊息回顧才會是同樣大小。

/** 與 movement-lab 的 MOBILE_HUD_MEDIA_QUERY、stage-fullscreen.ts 相同：手機版版面 */
export const MOBILE_LAYOUT_MEDIA_QUERY = "(max-width: 680px), (hover: none) and (pointer: coarse)";
/** 手機版（直向與橫向）整體 UI 縮放比例；文字隨元件一起縮放 */
export const MOBILE_UI_SCALE = 0.6;
/** 平板（觸控、寬 700 以上且高 560 以上）畫面較寬裕：UI 比例再放大 12%（直向與橫向） */
const TABLET_MEDIA_QUERY =
  "(hover: none) and (pointer: coarse) and (min-width: 700px) and (min-height: 560px)";
/** 平板螢幕短邊至少 600 CSS px（手機約 360～440）：避免手機在電腦版網站模式或特殊縮放下被誤判成平板 */
const TABLET_MIN_SCREEN_SHORT_SIDE = 600;
const TABLET_UI_SCALE_FACTOR = 1.12;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const mediaQueryListCache = new Map<string, MediaQueryList>();
function matchesMediaQuery(query: string) {
  if (typeof window === "undefined") return false;
  let list = mediaQueryListCache.get(query);
  if (!list) {
    list = window.matchMedia(query);
    mediaQueryListCache.set(query, list);
  }
  return list.matches;
}

export function isTabletDevice() {
  if (typeof window === "undefined") return false;
  const shortSide = Math.min(window.screen.width, window.screen.height);
  return shortSide >= TABLET_MIN_SCREEN_SHORT_SIDE && matchesMediaQuery(TABLET_MEDIA_QUERY);
}
/** 手機排版的參考螢幕短邊（CSS px）：以 412 寬（Android 預設顯示大小）的版面為基準 */
const PHONE_REFERENCE_SHORT_SIDE = 412;
/** 窄於參考寬度的手機不再放大最低多少（極端值保護） */
const PHONE_DENSITY_MIN_FACTOR = 0.8;
/**
 * 手機螢幕比參考寬度窄時（例如系統顯示大小調大、Chrome 100% 只剩約 365px），
 * UI 比例與地圖縮放一起乘上「螢幕短邊 ÷ 412」，讓版面看起來和 412 寬的手機相同，只是整體等比縮小。
 * 平板、桌機與 412 以上的手機維持 1。螢幕尺寸以 CSS px 計，與方向無關。
 */
export function getPhoneDensityFactor() {
  if (typeof window === "undefined" || !matchesMediaQuery(MOBILE_LAYOUT_MEDIA_QUERY) || isTabletDevice()) return 1;
  const shortSide = Math.min(window.screen.width, window.screen.height);
  if (!(shortSide > 0)) return 1;
  return clamp(shortSide / PHONE_REFERENCE_SHORT_SIDE, PHONE_DENSITY_MIN_FACTOR, 1);
}
/** 預覽用：網址加上 ?mobileUiScale=0.7 可暫時覆蓋手機 UI 比例（0.3～1）；網址只在載入時解析一次 */
let previewMobileUiScale: number | null | undefined;
export function getMobileUiScale() {
  if (typeof window === "undefined") return MOBILE_UI_SCALE;
  if (previewMobileUiScale === undefined) {
    const preview = Number(new URLSearchParams(window.location.search).get("mobileUiScale"));
    previewMobileUiScale = Number.isFinite(preview) && preview >= 0.3 && preview <= 1 ? preview : null;
  }
  if (previewMobileUiScale !== null) return previewMobileUiScale;
  return isTabletDevice() ? MOBILE_UI_SCALE * TABLET_UI_SCALE_FACTOR : MOBILE_UI_SCALE * getPhoneDensityFactor();
}

/**
 * 舞台的 UI 比例：手機版用固定比例（手機 0.6×密度、平板 0.672）；
 * 桌機在舞台小於 1024×576 時依比例縮小（下限 0.6）
 */
export function getStageUiScale(stageWidth: number, stageHeight: number) {
  if (matchesMediaQuery(MOBILE_LAYOUT_MEDIA_QUERY)) return getMobileUiScale();
  return Math.min(1, Math.max(0.6, Math.min(stageWidth / 1024, stageHeight / 576)));
}
