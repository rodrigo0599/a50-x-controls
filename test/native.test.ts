import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { sample } from "../src/model.ts";

test("full Voice uses G HUB's confirmed typed zero while malformed packets remain unavailable", () => {
  const mix = { "@type": "type.googleapis.com/logi.protocol.audio.Mix" };
  assert.equal(sample("balance", mix, 12)?.value, 0);
  for (const invalid of [
    {},
    { "@type": "different" },
    { ...mix, balance: null },
    { ...mix, unknown: true },
  ])
    assert.equal(sample("balance", invalid, 12), undefined);
  assert.equal(sample("balance", mix, undefined), undefined);
});

function runNative(entry: string, args: string[] = []) {
  const dir = mkdtempSync(join(tmpdir(), "a50-layout-"));
  try {
    const exe = join(dir, entry + ".exe");
    const csc = join(
      process.env.WINDIR!,
      "Microsoft.NET",
      "Framework64",
      "v4.0.30319",
      "csc.exe",
    );
    execFileSync(csc, [
      "/nologo",
      "/target:exe",
      "/main:" + entry,
      "/out:" + exe,
      "/r:System.Windows.Forms.dll",
      "/r:System.Drawing.dll",
      ...["Layout", "Painter", "Overlay", "Native"].map((n) =>
        resolve("overlay", n + ".cs"),
      ),
      resolve("test", entry + ".cs"),
    ]);
    return execFileSync(exe, args, { encoding: "utf8" });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const windows = { skip: process.platform !== "win32" };
test(
  "native geometry and pipe parser at varied monitor scales, offsets and taskbar edges",
  windows,
  () => {
    assert.match(runNative("GeometryTest"), /540 placements/);
  },
);
test(
  "Game and Voice endpoints, center, custom color and all mix steps",
  windows,
  () => {
    assert.match(runNative("PainterTest", ["mix"]), /PASS mix/);
  },
);
test("gradient fill and interpolated volume and mix positions", windows, () => {
  assert.match(runNative("PainterTest", ["motion"]), /PASS motion/);
});
test(
  "simulated preview and battery warnings at three sizes and five DPIs",
  windows,
  () => {
    assert.match(runNative("PainterTest", ["modes"]), /PASS modes/);
  },
);
