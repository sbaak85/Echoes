import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { createNewAudioResolver } from "../scripts/new-audio-vite-plugin.ts";

test("伺服器啟動後才加入的音檔也找得到；原有的、不存在的、資料夾外的都不處理", () => {
  const root = mkdtempSync(path.join(os.tmpdir(), "echoes-audio-")), folder = path.join(root, "audio");
  try {
    mkdirSync(path.join(folder, "voice"), { recursive: true });
    writeFileSync(path.join(folder, "old.mp3"), "a");
    writeFileSync(path.join(root, "secret.txt"), "x");
    const resolve = createNewAudioResolver(folder);
    assert.equal(resolve("/audio/new.mp3"), null);
    writeFileSync(path.join(folder, "new.mp3"), "b");
    writeFileSync(path.join(folder, "voice", "line.mp3"), "c");
    assert.equal(resolve("/audio/new.mp3"), path.join(folder, "new.mp3"));
    assert.equal(resolve("/audio/voice/line.mp3"), path.join(folder, "voice", "line.mp3"));
    for (const other of ["/audio/old.mp3", "/audio/", "/audio/../secret.txt", "/images/new.mp3"]) assert.equal(resolve(other), null, other);
  } finally { rmSync(root, { recursive: true, force: true }); }
});
