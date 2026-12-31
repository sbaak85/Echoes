import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";

// 章節選單「3D 版」用的場景頁面（只在開發伺服器提供）。
// 頁面由各場景的 build.cjs 產生，不進版本庫；還沒產生時回 404，選單會顯示原因。
//   /3d/ship_interior/index.html   → output/ship-interior/Ship_Interior.html
//   /3d/ship_interior/public/...   → output/ship-interior/public/...
//   /3d/scene_3/index.html         → scenes-3d/Scene_3/Scene_3.html
const PAGES: Record<string, { folder: string; page: string; build: string }> = {
  ship_interior: { folder: "../output/ship-interior/", page: "Ship_Interior.html", build: "scenes-3d/Ship_Interior" },
  scene_2: { folder: "../scenes-3d/Scene_2/", page: "Scene_2.html", build: "scenes-3d/Scene_2" },
  scene_3: { folder: "../scenes-3d/Scene_3/", page: "Scene_3.html", build: "scenes-3d/Scene_3" },
  scene_6: { folder: "../scenes-3d/Scene_6/", page: "Scene_6.html", build: "scenes-3d/Scene_6" },
};
const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
  ".webp": "image/webp", ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".wav": "audio/wav", ".woff2": "font/woff2",
};

/** 網址對應的檔案；不屬於 3D 頁面，或想離開該資料夾時回傳 null */
export function resolveScene3dFile(pathname: string) {
  const match = /^\/3d\/([a-z0-9_]+)\/(index\.html|public\/.+)$/.exec(pathname);
  const entry = match && Object.hasOwn(PAGES, match[1]) ? PAGES[match[1]] : null;
  if (!match || !entry) return null;
  const folder = fileURLToPath(new URL(entry.folder, import.meta.url));
  if (match[2] === "index.html") return { file: path.join(folder, entry.page), build: entry.build };
  const file = path.resolve(folder, match[2]);
  return file.startsWith(path.join(folder, "public") + path.sep) ? { file, build: entry.build } : null;
}

/** 從磁碟送出一個檔案，支援從中間讀起 */
export function sendFile(request: IncomingMessage, response: ServerResponse, file: string, size: number) {
  response.setHeader("Content-Type", TYPES[path.extname(file).toLowerCase()] ?? "application/octet-stream");
  response.setHeader("Cache-Control", "no-cache");
  response.setHeader("Accept-Ranges", "bytes");
  // 音檔要能從中間讀起，瀏覽器才能接續與循環播放
  const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.range ?? "");
  const start = range ? Number(range[1]) : 0;
  const end = range?.[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
  if (range && start > end) {
    response.statusCode = 416;
    response.setHeader("Content-Range", `bytes */${size}`);
    response.end();
    return;
  }
  if (range) { response.statusCode = 206; response.setHeader("Content-Range", `bytes ${start}-${end}/${size}`); }
  response.setHeader("Content-Length", Math.max(0, end - start + 1));
  if (request.method === "HEAD" || size === 0) { response.end(); return; }
  createReadStream(file, { start, end }).on("error", () => response.destroy()).pipe(response);
}

export function scene3dPagesPlugin(): Plugin {
  return {
    name: "echoes-scene3d-pages",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        let pathname: string;
        try { pathname = decodeURIComponent(new URL(request.url ?? "/", "http://localhost").pathname); } catch { next(); return; }
        if (!pathname.startsWith("/3d/")) { next(); return; }
        const found = resolveScene3dFile(pathname);
        const info = found ? await stat(found.file).catch(() => null) : null;
        if (!found || !info?.isFile()) {
          response.statusCode = 404;
          response.setHeader("Content-Type", "text/plain; charset=utf-8");
          response.end(found ? `找不到 ${path.basename(found.file)}，請在 ${found.build} 執行 node build.cjs。` : "Not found");
          return;
        }
        sendFile(request, response, found.file, info.size);
      });
    },
  };
}
