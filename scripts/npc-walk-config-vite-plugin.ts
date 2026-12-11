import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Plugin } from "vite";

import { normalizeNpcWalkTuning } from "../app/npc-walk-config.ts";

// 遊戲內「選項 → 進階 → 迴聲走路動態」的「寫入專案」：只改 app/npc-walk-config.ts 裡該角色那一行
const API_PATH = "/api/npc-walk-config";
const TARGET_PATH = fileURLToPath(new URL("../app/npc-walk-config.ts", import.meta.url));

function sendJson(response: ServerResponse, statusCode: number, payload: Record<string, unknown>) {
  response.statusCode = statusCode;
  response.setHeader("Content-Type", "application/json; charset=utf-8");
  response.end(JSON.stringify(payload));
}

async function readJsonBody(request: IncomingMessage) {
  let source = "";
  for await (const chunk of request) {
    source += chunk;
    if (source.length > 16 * 1024) throw new Error("payload-too-large");
  }
  return JSON.parse(source) as unknown;
}

/** 把 `  <id>: { animationRate: …, moveRate: … },` 換成新值；沒有這一行就加在設定物件最後 */
export function replaceNpcWalkConfigEntry(source: string, characterId: string, tuning: { animationRate: number; moveRate: number }) {
  const line = `  ${characterId}: { animationRate: ${tuning.animationRate}, moveRate: ${tuning.moveRate} },`;
  const entry = new RegExp(`^  ${characterId}: \\{[^}\\n]*\\},$`, "m");
  if (entry.test(source)) return source.replace(entry, line);
  const objectEnd = /(export const NPC_WALK_PROJECT_CONFIG = \{\r?\n[\s\S]*?)(\r?\n\} as const;)/;
  if (!objectEnd.test(source)) return null;
  return source.replace(objectEnd, `$1\n${line}$2`);
}

export function npcWalkConfigWriterPlugin(): Plugin {
  return {
    name: "echoes-npc-walk-config-writer",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const pathname = new URL(request.url ?? "/", "http://localhost").pathname;
        if (pathname !== API_PATH) {
          next();
          return;
        }
        if (request.method !== "POST") {
          sendJson(response, 405, { ok: false, message: "只接受 POST。" });
          return;
        }
        let body: unknown;
        try {
          body = await readJsonBody(request);
        } catch {
          sendJson(response, 400, { ok: false, message: "設定內容不是有效的 JSON。" });
          return;
        }
        const candidate = body as { characterId?: unknown; tuning?: unknown } | null;
        const characterId = typeof candidate?.characterId === "string" && /^[a-z][a-z0-9_-]*$/i.test(candidate.characterId)
          ? candidate.characterId : null;
        const tuning = normalizeNpcWalkTuning(candidate?.tuning);
        if (!characterId || !tuning) {
          sendJson(response, 400, { ok: false, message: "角色 id 或走路動態數值超出允許範圍。" });
          return;
        }
        try {
          const source = await readFile(TARGET_PATH, "utf8");
          const next = replaceNpcWalkConfigEntry(source, characterId, tuning);
          if (next === null) throw new Error("找不到 NPC_WALK_PROJECT_CONFIG。");
          // 內容沒變就不寫（寫檔會觸發 Vite 重新載入頁面）
          if (next !== source) await writeFile(TARGET_PATH, next, "utf8");
          sendJson(response, 200, { ok: true, path: "app/npc-walk-config.ts", characterId, tuning });
        } catch (error) {
          sendJson(response, 500, {
            ok: false,
            message: "無法寫入 app/npc-walk-config.ts。",
            detail: error instanceof Error ? error.message : String(error),
          });
        }
      });
    },
  };
}
