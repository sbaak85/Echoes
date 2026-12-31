import { existsSync, readdirSync } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";
import { sendFile } from "./scene3d-vite-plugin.ts";

// 開發伺服器只認得啟動當下就有的 public 檔案，之後靠監看補上；但 public/audio 刻意不監看
// （音檔被剪輯軟體鎖住時會讓伺服器掛掉），所以啟動後新增的音檔要在這裡直接從資料夾讀。
// 啟動時就有的音檔照原本的方式提供。
const AUDIO_FOLDER = fileURLToPath(new URL("../public/audio/", import.meta.url));

/** 啟動後才加入的音檔在磁碟上的位置；原本就有、不存在或想離開資料夾時回傳 null */
export function createNewAudioResolver(folder: string) {
  const list = existsSync(folder) ? readdirSync(folder, { recursive: true, encoding: "utf8" }) : [];
  const known = new Set(list.map((name) => name.split(path.sep).join("/")));
  return (pathname: string) => {
    if (!pathname.startsWith("/audio/")) return null;
    const file = path.resolve(folder, pathname.slice("/audio/".length));
    const relative = path.relative(folder, file);
    if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) return null;
    return known.has(relative.split(path.sep).join("/")) || !existsSync(file) ? null : file;
  };
}

export function newAudioPlugin(): Plugin {
  return {
    name: "echoes-new-audio",
    apply: "serve",
    configureServer(server) {
      const resolve = createNewAudioResolver(AUDIO_FOLDER);
      server.middlewares.use(async (request, response, next) => {
        let file: string | null = null;
        try { file = resolve(decodeURIComponent(new URL(request.url ?? "/", "http://localhost").pathname)); } catch { /* 網址無法解讀：交給下一個 */ }
        const info = file ? await stat(file).catch(() => null) : null;
        if (!file || !info?.isFile()) { next(); return; }
        sendFile(request, response, file, info.size);
      });
    },
  };
}
