// 3D 版章節：把 3D 場景頁面（scenes-3d/ 建出的單一 HTML）放進遊戲頁面裡，當作遊戲的「地圖空間」。
// 頁面本身不顯示：遊戲（movement-lab）每幀請它走一步、畫一張，再貼到遊戲畫布上（world3d.ts）。
//   openScene3d → 在看不見的狀態下載入；ready 之後 3D 頁面停住不畫，不和序章搶顯示卡
// 頁面由開發伺服器的 scripts/scene3d-vite-plugin.ts 提供。
import { resolveRuntimePublicAssetUrl } from "./public-asset-url.ts";
import type { World3d, World3dPage } from "./world3d.ts";

/** 已接進遊戲的 3D 場景與頁面位置；其他場景在 3D 版裡暫時沿用 2D 地圖 */
export const SCENE3D_PAGES: Readonly<Record<string, string>> = {
  ship_interior: "3d/ship_interior/index.html",
  Scene_2: "3d/scene_2/index.html",
  Scene_3: "3d/scene_3/index.html",
  Scene_6: "3d/scene_6/index.html",
};
/** 3D 版可以選的章節從哪個場景開始 */
const CHAPTER_START_SCENES: Readonly<Record<number, string>> = { 2: "ship_interior", 3: "Scene_3" };
export const hasScene3d = (sceneId: string) => sceneId in SCENE3D_PAGES;
export const hasScene3dChapter = (chapter: number) => chapter in CHAPTER_START_SCENES;
export const getScene3dChapterStart = (chapter: number) => CHAPTER_START_SCENES[chapter];
/** 接續存檔時要先載入哪個 3D 場景：存檔所在的場景還沒有 3D 版時，載入回得去的營地 */
export const getScene3dForResume = (sceneId: string) => sceneId in SCENE3D_PAGES ? sceneId : CHAPTER_START_SCENES[3];

const READY_TIMEOUT_MS = 90000;

export type Scene3dSession = {
  sceneId: string;
  ready: Promise<World3d>;
  dispose: () => void;
};

type ScenePage = Window & { world3d?: World3dPage };

export function openScene3d(sceneId: string): Scene3dSession {
  const frame = document.createElement("iframe");
  frame.title = "3D 場景";
  // 保持實際大小（3D 畫面要依畫面尺寸準備），但看不到也點不到
  frame.style.cssText = "position:fixed;left:0;top:0;width:100%;height:100%;border:0;background:#000;z-index:-1;opacity:0;pointer-events:none";
  frame.tabIndex = -1;
  frame.setAttribute("aria-hidden", "true");
  let disposed = false;
  let stop = () => {};
  const ready = new Promise<World3d>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error("3D 場景載入逾時。")), READY_TIMEOUT_MS);
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== frame.contentWindow) return;
      if (event.data?.source !== "echoes-3d" || event.data.type !== "ready") return;
      const page = (frame.contentWindow as ScenePage).world3d;
      if (!page) return;
      stop();
      resolve(Object.assign(page, {
        resize: (width: number, height: number) => {
          const next = { width: `${width}px`, height: `${height}px` };
          if (frame.style.width === next.width && frame.style.height === next.height) return;
          Object.assign(frame.style, next);
          page.fit();
        },
      }));
    };
    window.addEventListener("message", onMessage);
    frame.addEventListener("load", () => {
      // 頁面不存在時伺服器仍會回一個錯誤頁：沒有場景程式就不必等到逾時
      if (disposed || frame.contentDocument?.querySelector('script[type="importmap"]')) return;
      stop();
      reject(new Error("找不到 3D 場景，請先建立 3D 場景檔案。"));
    });
    stop = () => { window.clearTimeout(timer); window.removeEventListener("message", onMessage); };
  });
  // 序章播放中就失敗時，等到要進場才處理
  ready.catch(() => {});
  frame.src = `${resolveRuntimePublicAssetUrl(SCENE3D_PAGES[sceneId])}?embed=1`;
  document.body.appendChild(frame);
  return { sceneId, ready, dispose: () => { disposed = true; stop(); frame.remove(); } };
}
