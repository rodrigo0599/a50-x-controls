import test from "node:test";
import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";
import { Hub, paths } from "../src/hub.ts";
import type { Message } from "../src/transport.ts";

function fixture() {
  const id = "dev00000000",
    p = paths(id);
  let active = true,
    gain = 0.33,
    mix = 6,
    ignoreWrites = false;
  let broadcast: (m: Message) => void = () => {},
    disconnect: () => void = () => {};
  let connections = 0;
  const mutations: string[] = [],
    changes: boolean[] = [];
  const read = async (path: string, verb = "GET", payload?: any) => {
    if (path === "/devices/list")
      return {
        deviceInfos: active
          ? [{ id, pid: 2827, deviceModel: "a50_x", state: "ACTIVE" }]
          : [],
      };
    if (verb === "SET") {
      mutations.push(path);
      if (!ignoreWrites) {
        if (path === p.volume) gain = payload.gain;
        if (path === p.balance) mix = payload.balance;
      }
      return {};
    }
    if (path === p.volume) return { channel: "OUTPUT", gain, muted: false };
    if (path === p.balance) return { balance: mix };
    if (path === p.range)
      return {
        leftSource: "VOICE_AUDIO",
        rightSource: "GAME_AUDIO",
        maxStep: 12,
      };
    if (path === p.battery)
      return { deviceId: id, percentage: 99, charging: true };
    if (path === p.sidetone)
      return { channel: "SIDETONE", steps: 7, step: 0, gain: 0 };
    throw Error("Unexpected read " + path);
  };
  const hub = new Hub(
    (m) => changes.push(m),
    (ready, event, closed) => {
      connections++;
      broadcast = event;
      disconnect = closed;
      queueMicrotask(ready);
      return { close() {}, subscribe() {}, request: read };
    },
  );
  return {
    hub,
    p,
    changes,
    mutations,
    connections: () => connections,
    ignore: () => {
      ignoreWrites = true;
    },
    disconnect: () => disconnect(),
    absent: () => {
      active = false;
      broadcast({
        path: "/devices/state/changed",
        verb: "BROADCAST",
        payload: { id, state: "INACTIVE" },
      });
    },
    emit: (path: string, payload: object) =>
      broadcast({ path, verb: "BROADCAST", payload }),
  };
}
test("baseline, unchanged frames and unrelated devices never trigger the popup", async (t) => {
  const f = fixture();
  t.after(() => f.hub.stop());
  f.hub.start();
  await wait(10);
  assert.equal(f.hub.values.volume?.value, 33);
  assert.ok(!f.changes.includes(true));
  f.emit(f.p.volume, { channel: "OUTPUT", gain: 0.33 });
  f.emit("/audio/dev00000000/volume", { channel: "OUTPUT", gain: 1 });
  f.emit("/battery/state/changed", {
    deviceId: "dev00000001",
    percentage: 0,
    charging: false,
  });
  assert.equal(f.hub.values.battery?.value, 99);
  assert.ok(!f.changes.includes(true));
  f.emit(f.p.volume, { channel: "OUTPUT", gain: 0.28 });
  assert.equal(f.changes.at(-1), true);
  assert.equal(f.hub.values.volume?.value, 28);
});
test("concurrent keypresses serialize, read current state, and reject mismatched readback", async (t) => {
  const f = fixture();
  t.after(() => f.hub.stop());
  f.hub.start();
  await wait(10);
  await Promise.all([
    f.hub.control("volume-up", 5),
    f.hub.control("volume-up", 5),
  ]);
  assert.equal(f.hub.values.volume?.value, 43);
  await f.hub.control("voice", 1);
  assert.equal(f.hub.values.balance?.value, 5);
  await f.hub.control("center", 1);
  assert.equal(f.hub.values.balance?.value, 6);
  f.ignore();
  await assert.rejects(f.hub.control("volume-down", 5), /readback/);
  assert.equal(f.hub.values.volume?.value, 43);
});
test("disconnection clears telemetry, prevents writes, and reconnects with a new baseline", async (t) => {
  const f = fixture();
  t.after(() => f.hub.stop());
  f.hub.start();
  await wait(10);
  f.disconnect();
  assert.equal(f.hub.link, "offline");
  assert.deepEqual(f.hub.values, {});
  await assert.rejects(f.hub.control("game", 1));
  await wait(500);
  assert.equal(f.connections(), 2);
  assert.equal(f.hub.values.volume?.value, 33);
  assert.ok(!f.changes.includes(true));
});
test("inactive headset immediately invalidates data and disables queued controls", async (t) => {
  const f = fixture();
  t.after(() => f.hub.stop());
  f.hub.start();
  await wait(10);
  const press = f.hub.control("game", 1);
  f.absent();
  await assert.rejects(press);
  await wait(10);
  assert.deepEqual(f.mutations, []);
  assert.equal(f.hub.status(), "offline");
  assert.deepEqual(f.hub.values, {});
});
