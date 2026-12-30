import test from "node:test";
import assert from "node:assert/strict";
import {
  appearance,
  defaults,
  positions,
  batteryWarning,
} from "../src/preferences.ts";
import { hardwareTarget, volumeSteps, wheelLevels } from "../src/model.ts";
import { command, preview } from "../src/overlay-command.ts";
import { tile } from "../src/render.ts";
import type { Hub } from "../src/hub.ts";
test("first launch and legacy global settings select top right and 1.8 seconds", () => {
  assert.deepEqual(appearance(null), defaults);
  assert.deepEqual(appearance({ overlayEnabled: false }), defaults);
});
test("all positions and preferences survive JSON persistence", () => {
  for (const position of positions) {
    const prefs = appearance({
      position,
      display: "display2",
      size: "large",
      opacity: 70,
      accent: "#12aBcF",
      duration: 3400,
      animation: 0,
      margin: 48,
      warnings: [5, 20, 7],
    });
    assert.equal(prefs.position, position);
    assert.equal(prefs.display, "display2");
    assert.equal(prefs.accent, "#12ABCF");
    assert.deepEqual(prefs.warnings, [20, 5]);
    assert.deepEqual(appearance(JSON.parse(JSON.stringify(prefs))), prefs);
  }
});
test("corrupt preferences cannot place arbitrary text in the overlay pipe", () => {
  const p = appearance({
    position: "unit",
    display: "display1\nhide",
    opacity: -3,
    accent: "blue;hide",
    duration: 1e20,
    animation: NaN,
    margin: 999,
  });
  assert.equal(p.display, "primary");
  assert.equal(p.position, "top-right");
  assert.equal(p.opacity, 45);
  assert.equal(p.duration, 8000);
  assert.equal(p.margin, 120);
  assert.equal(p.accent, defaults.accent);
  assert.equal(p.animation, 100);
});
test("battery thresholds warn once per discharge and suppress alerts on charge", () => {
  const levels = [20, 10, 5];
  let seen: number[] = [];
  for (const [percent, charging, warn] of [
    [21, false, false],
    [20, false, true],
    [19, false, false],
    [10, false, true],
    [4, false, true],
    [6, true, false],
    [8, false, false],
    [26, true, false],
    [19, false, true],
  ] as const) {
    const result = batteryWarning(percent, charging, levels, seen);
    assert.equal(result.warn, warn, percent + "%");
    seen = result.seen;
  }
  assert.deepEqual(batteryWarning(3, false, [], []), { seen: [], warn: false });
  assert.deepEqual(batteryWarning(3, false, levels, []), {
    seen: levels,
    warn: true,
  });
});
test("preview is explicitly simulated and independent of device data", () => {
  assert.match(preview(defaults), /^v11 preview volume 64 8 12 /);
  assert.equal(preview(defaults).trim().split(/\s+/).length, 15);
  const live = command(
    {
      mode: "live",
      field: "balance",
      volume: 0,
      balance: 0,
      max: 12,
      battery: 0,
    },
    defaults,
  );
  assert.match(live, /^v11 live balance 0 0 12 /);
});
test("both directions select only observed physical levels and clamp at the ends", () => {
  for (const [i, n] of wheelLevels.entries())
    for (const direction of [-1, 1] as const)
      for (const count of [1, 2] as const) {
        assert.equal(
          hardwareTarget(n, direction, count),
          wheelLevels[Math.min(21, Math.max(0, i + direction * count))],
        );
      }
  assert.equal(hardwareTarget(43, -1, 1), 42);
  assert.equal(hardwareTarget(43, 1, 1), 47);
  assert.equal(volumeSteps(1), "one-detent");
  assert.equal(volumeSteps(10), "two-detents");
});
test("LCD gives distinct pressed, offline, low battery and healthy states", () => {
  const h = {
    status: () => "active",
    values: {
      battery: { at: Date.now(), value: 9, charging: false },
      volume: { at: Date.now(), value: 38 },
      balance: { at: Date.now(), value: 6 },
    },
    max: 12,
  } as unknown as Hub;
  assert.match(tile("battery", h, true, {}), /#FFC16A/);
  assert.match(tile("volume", h, true, {}), />38%/);
  assert.match(tile("status", h, true, {}), />LIVE/);
  assert.notEqual(
    tile("volume-up", h, true, {}),
    tile("volume-up", h, true, {}, true),
  );
  const off = { status: () => "offline", values: {} } as unknown as Hub;
  assert.match(tile("volume", off, true, {}), /UNAVAILABLE/);
  assert.doesNotMatch(tile("volume", off, true, {}), />0%/);
});
