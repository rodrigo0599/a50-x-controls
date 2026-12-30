import test from "node:test";
import assert from "node:assert/strict";
import {
  selectDevice,
  mixRange,
  sample,
  balanceLabel,
  freshness,
  boundedStep,
} from "../src/model.ts";
const device = {
  deviceModel: "a50_x",
  pid: 2827,
  id: "dev00000000",
  state: "ACTIVE",
};
test("only a single active A50 X with the expected USB identity is eligible", () => {
  assert.equal(selectDevice([device]).device, device);
  for (const patch of [
    { pid: 1 },
    { state: "INACTIVE" },
    { deviceModel: "a50_gen5" },
    { id: "other/device" },
  ])
    assert.equal(selectDevice([{ ...device, ...patch }]).device, undefined);
  assert.equal(
    selectDevice([device, { ...device, id: "dev00000001" }]).ambiguous,
    true,
  );
});
test("device gain requires an output channel and normalized finite data", () => {
  for (const gain of [undefined, NaN, Infinity, -1, 1.1, "0.4"])
    assert.equal(sample("volume", { channel: "OUTPUT", gain }, 12), undefined);
  assert.equal(sample("volume", { channel: "INPUT", gain: 1 }, 12), undefined);
  assert.equal(
    sample("volume", { channel: "OUTPUT", gain: 0.33 }, 12)?.value,
    33,
  );
});
test("battery 0 is valid and missing charge data is unknown", () => {
  assert.equal(
    sample("battery", { percentage: 0, charging: false }, 12)?.value,
    0,
  );
  for (const p of [
    { percentage: 90 },
    { percentage: -1, charging: false },
    { percentage: 99, charging: true, isBatteryRemoved: true },
  ])
    assert.equal(sample("battery", p, 12), undefined);
});
test("balance endpoints, center, orientation and invalid metadata", () => {
  assert.equal(
    mixRange({
      maxStep: 12,
      leftSource: "VOICE_AUDIO",
      rightSource: "GAME_AUDIO",
    }),
    12,
  );
  assert.equal(
    mixRange({
      maxStep: 12,
      leftSource: "GAME_AUDIO",
      rightSource: "VOICE_AUDIO",
    }),
    undefined,
  );
  assert.deepEqual(
    [0, 5, 6, 7, 12].map((n) => balanceLabel(n, 12)),
    ["VOICE 6", "VOICE 1", "CENTER", "GAME 1", "GAME 6"],
  );
  for (const v of [-1, 13, 1.1])
    assert.equal(sample("balance", { balance: v }, 12), undefined);
  assert.equal(sample("balance", { balance: 6 }, undefined), undefined);
});
test("freshness and step validation", () => {
  const s = { at: 1000, value: 0 };
  assert.equal(freshness(s, 1200), "live");
  assert.equal(freshness(s, 7000), "stale");
  assert.equal(freshness(s, 13500), "unavailable");
  for (const v of [0, 40, {}, -2, 1.3]) assert.equal(boundedStep(v, 5, 15), 5);
});
test("headphone card scope and sidetone range", () => {
  assert.equal(
    sample(
      "eq",
      {
        name: "Mic",
        attribute: "UNIFIED_EQUALIZER_PRESET",
        unifiedEqualizerPreset: { instance: 0 },
      },
      12,
    ),
    undefined,
  );
  assert.equal(
    sample(
      "sidetone",
      { channel: "SIDETONE", gain: 0.17, step: 1, steps: 7 },
      12,
    )?.value,
    17,
  );
  assert.equal(
    sample("sidetone", { channel: "SIDETONE", gain: 1, step: 7, steps: 7 }, 12),
    undefined,
  );
});
