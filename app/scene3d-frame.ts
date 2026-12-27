// 3D 版章節：把 3D 場景頁面（scenes-3d/ 建出的單一 HTML）放進遊戲頁面裡，當作遊戲的「地圖空間」。
// 頁面本身不顯示：遊戲（movement-lab）每幀請它走一步、畫一張，再貼到遊戲畫布上（world3d.ts）。
//   openScene3dChapter → 在看不見的狀態下載入；ready 之後 3D 頁面停住不畫，不和序章搶顯示卡
// 頁面由開發伺服器的 scripts/scene3d-vite-plugin.ts 提供。
import { resolveRuntimePublicAssetUrl } from "./public-asset-url.ts";
import type { World3d, World3dPage } from "./world3d.ts";

/** 已能從頭玩到尾的 3D 章節與頁面位置 */
export const SCENE3D_CHAPTER_PAGES: Readonly<Record<number, string>> = { 2: "3d/ship_interior/index.html" };
export const hasScene3dChapter = (chapter: number) => chapter in SCENE3D_CHAPTER_PAGES;

const READY_TIMEOUT_MS = 90000;

export type Scene3dChapter = {
  ready: Promise<World3d>;
  dispose: () => void;
};

type ScenePage = Window & { Chapter02?: unknown; world3d?: World3dPage };

export function openScene3dChapter(chapter: number): Scene3dChapter {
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
      if (disposed || (frame.contentWindow as ScenePage | null)?.Chapter02) return;
      stop();
      reject(new Error("找不到 3D 場景，請先建立 3D 場景檔案。"));
    });
    stop = () => { window.clearTimeout(timer); window.removeEventListener("message", onMessage); };
  });
  // 序章播放中就失敗時，等到要進場才處理
  ready.catch(() => {});
  frame.src = `${resolveRuntimePublicAssetUrl(SCENE3D_CHAPTER_PAGES[chapter])}?embed=1`;
  document.body.appendChild(frame);
  return { ready, dispose: () => { disposed = true; stop(); frame.remove(); } };
}
