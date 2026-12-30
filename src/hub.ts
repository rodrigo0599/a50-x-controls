import { AgentSocket, type Message } from "./transport.ts";
import {
  selectDevice,
  mixRange,
  sample,
  freshness,
  boundedStep,
  hardwareTarget,
  type Sample,
  type Field,
  type Link,
} from "./model.ts";

export const paths = (id: string) => ({
  volume: "/audio/" + id + "/centurion/volume",
  balance: "/audio/" + id + "/centurion_mix",
  range: "/audio/" + id + "/centurion_mix_info",
  sidetone: "/audio/" + id + "/sidetone",
  battery: "/battery/" + id + "/state",
});
type Connection = Pick<AgentSocket, "request" | "subscribe" | "close">;
type Connect = (
  ready: () => void,
  event: (m: Message) => void,
  close: () => void,
) => Connection;
type Target = { socket: Connection; id: string; epoch: number };
export class Hub {
  link: Link = "connecting";
  values: Partial<Record<Field, Sample>> = {};
  max?: number;
  private socket?: Connection;
  private id?: string;
  private epoch = 0;
  private retry?: NodeJS.Timeout;
  private timer?: NodeJS.Timeout;
  private delay = 400;
  private pollToken?: symbol;
  private activeAt = 0;
  private eqSlot?: string;
  private defaultCard?: string;
  private serial: Promise<unknown> = Promise.resolve();
  private connect: Connect;
  constructor(
    change: (moved: boolean, field?: Field) => void,
    connect: Connect = (...args) => new AgentSocket(...args),
  ) {
    this.notify = change;
    this.connect = connect;
  }
  private notify: (moved: boolean, field?: Field) => void;
  start() {
    this.stop();
    this.link = "connecting";
    const s = this.connect(
      () => {
        if (this.socket !== s) return;
        s.subscribe("/devices/state/changed");
        s.subscribe("/battery/state/changed");
        void this.poll(s);
        this.timer = setInterval(() => void this.poll(s), 1600);
      },
      (m) => {
        if (this.socket === s) this.event(s, m);
      },
      () => {
        if (this.socket !== s) return;
        this.stop();
        this.link = "offline";
        this.notify(false);
        this.retry = setTimeout(() => this.start(), this.delay);
        this.delay = Math.min(8000, this.delay * 2);
      },
    );
    this.socket = s;
    this.notify(false);
  }
  stop() {
    clearInterval(this.timer);
    clearTimeout(this.retry);
    this.pollToken = undefined;
    const old = this.socket;
    this.socket = undefined;
    this.clear();
    this.link = "offline";
    old?.close();
  }
  private clear() {
    this.epoch++;
    this.id = undefined;
    this.values = {};
    this.max = undefined;
    this.eqSlot = undefined;
    this.defaultCard = undefined;
    this.activeAt = 0;
  }
  status() {
    return this.link === "active" && Date.now() - this.activeAt > 5500
      ? "stale"
      : this.link;
  }
  private current(t: Target) {
    return (
      this.socket === t.socket && this.id === t.id && this.epoch === t.epoch
    );
  }
  private record(field: Field, p: any) {
    const val = sample(field, p, this.max);
    if (!val) {
      delete this.values[field];
      this.notify(false);
      return;
    }
    const prev = this.values[field];
    this.values[field] = val;
    const moved =
      (field === "volume" || field === "balance") &&
      freshness(prev) === "live" &&
      prev!.value !== val.value;
    this.notify(moved, field);
  }
  private event(s: Connection, m: Message) {
    if (m.path === "/devices/state/changed") {
      if (
        m.payload?.id === this.id &&
        m.payload?.state &&
        m.payload.state !== "ACTIVE"
      ) {
        this.clear();
        this.link = "offline";
        this.notify(false);
      }
      void this.poll(s);
      return;
    }
    if (!this.id || this.status() !== "active") return;
    const path = paths(this.id);
    if (m.path === path.volume) this.record("volume", m.payload);
    else if (m.path === path.balance) this.record("balance", m.payload);
    else if (
      m.path === "/battery/state/changed" &&
      m.payload?.deviceId === this.id
    )
      this.record("battery", m.payload);
  }
  private async poll(s: Connection) {
    if (this.pollToken || this.socket !== s) return;
    const token = (this.pollToken = Symbol());
    try {
      const response = await s.request("/devices/list");
      if (this.socket !== s) return;
      const { device, ambiguous } = selectDevice(
        Array.isArray(response?.deviceInfos) ? response.deviceInfos : [],
      );
      if (!device) {
        this.clear();
        this.link = ambiguous ? "ambiguous" : "offline";
        this.notify(false);
        return;
      }
      if (this.id && device.id !== this.id) {
        this.start();
        return;
      }
      const first = !this.id;
      this.id = device.id;
      this.link = "active";
      this.activeAt = Date.now();
      this.delay = 400;
      const t = { id: device.id, socket: s, epoch: this.epoch },
        path = paths(t.id);
      this.eqSlot = Object.keys(device.slots || {}).find(
        (k) =>
          k === "a50x_unified_equalizer_preset_1" &&
          device.slots[k].attribute === "UNIFIED_EQUALIZER_PRESET" &&
          !device.slots[k].disabled,
      );
      this.defaultCard = this.eqSlot
        ? device.slots[this.eqSlot].defaultCard
        : undefined;
      if (first) {
        s.subscribe(path.volume);
        s.subscribe(path.balance);
      }
      if (!this.max) {
        const range = await s.request(path.range).catch(() => undefined);
        if (!this.current(t)) return;
        this.max = mixRange(range);
      }
      const reads = (["volume", "balance", "sidetone", "battery"] as const).map(
        async (field) => {
          const prior = this.values[field],
            p = await s.request(path[field]);
          if (!this.current(t) || this.values[field] !== prior) return;
          if (field === "battery" && p?.deviceId !== t.id) return;
          this.record(field, p);
        },
      );
      if (this.eqSlot) reads.push(this.readEQ(t, this.eqSlot));
      await Promise.allSettled(reads);
    } catch {
      if (
        this.socket === s &&
        (!this.activeAt || Date.now() - this.activeAt > 12000)
      )
        this.start();
    } finally {
      if (this.pollToken === token) this.pollToken = undefined;
    }
  }
  private async readEQ(t: Target, slot: string) {
    const prior = this.values.eq;
    const { id } = await t.socket.request("/profile/active");
    const profile = await t.socket.request("/profile", "GET", { id });
    const assignment = profile?.assignments?.find(
      (a: any) => a.slotId === slot,
    );
    if (!assignment) {
      if (this.current(t)) {
        delete this.values.eq;
        this.notify(false);
      }
      return;
    }
    const card = await t.socket.request("/card", "GET", {
      id: assignment.cardId,
    });
    if (
      this.current(t) &&
      this.values.eq === prior &&
      card?.id === assignment.cardId
    )
      this.record("eq", card);
  }
  control(kind: string, step: unknown) {
    const requestedEpoch = this.epoch;
    const run = this.serial.then(() => this.write(kind, step, requestedEpoch));
    this.serial = run.catch(() => {});
    return run;
  }
  async preset(mode: "capture" | "default" | "recall", saved?: string) {
    const epoch = this.epoch;
    const run = this.serial.then(async () => {
      const s = this.socket,
        slot = this.eqSlot;
      if (
        epoch !== this.epoch ||
        !this.id ||
        !s ||
        !slot ||
        this.status() !== "active"
      )
        throw Error("Headphone EQ unavailable");
      const t = { socket: s, id: this.id, epoch };
      const profile = (await s.request("/profile/active")).id;
      const current = async () =>
        (await s.request("/profile", "GET", { id: profile })).assignments?.find(
          (a: any) => a.slotId === slot,
        )?.cardId;
      const original = await current();
      const id =
        mode === "capture"
          ? original
          : mode === "default"
            ? this.defaultCard
            : saved;
      if (typeof id !== "string" || !/^[-0-9a-f]{36}$/i.test(id))
        throw Error("Capture a headphone preset first");
      const card = await s.request("/card", "GET", { id });
      if (card.id !== id || !sample("eq", card, undefined) || !this.current(t))
        throw Error("Incompatible headphone preset");
      if (mode !== "capture") {
        const active = await s.request("/devices/list");
        const p = await s.request("/profile/active");
        if (
          !this.current(t) ||
          p.id !== profile ||
          selectDevice(active.deviceInfos || []).device?.id !== t.id
        )
          throw Error("Profile or device changed");
        await s.request("/assignment", "SET", {
          profile,
          slotId: slot,
          card: { id },
        });
        if (
          (await current()) !== id ||
          (await s.request("/profile/active")).id !== profile ||
          !this.current(t)
        )
          throw Error("Preset readback differs");
        this.record("eq", card);
      }
      return { id, name: String(card.name) };
    });
    this.serial = run.catch(() => {});
    return run;
  }
  private async write(kind: string, step: unknown, requestedEpoch: number) {
    if (
      requestedEpoch !== this.epoch ||
      !this.id ||
      !this.socket ||
      this.status() !== "active"
    )
      throw Error("Device unavailable");
    const t = { id: this.id, socket: this.socket, epoch: this.epoch };
    const field = kind.startsWith("volume-")
      ? "volume"
      : kind === "sidetone"
        ? "sidetone"
        : "balance";
    const path = paths(t.id)[field];
    const before = await t.socket.request(path);
    const data = sample(field, before, this.max);
    if (!this.current(t) || !data) throw Error("Current setting unavailable");
    let body: object, expected: number;
    if (field === "volume") {
      const direction =
        kind === "volume-up" ? 1 : kind === "volume-down" ? -1 : 0;
      if (!direction) throw Error("Unknown volume action");
      expected =
        step === "one-detent" || step === "two-detents"
          ? hardwareTarget(
              Number(data.value),
              direction,
              step === "two-detents" ? 2 : 1,
            )
          : Math.min(
              100,
              Math.max(
                0,
                Number(data.value) + direction * boundedStep(step, 5, 15),
              ),
            );
      body = { channel: "OUTPUT", muted: before.muted, gain: expected / 100 };
    } else if (field === "sidetone") {
      const next = before.step === 0 ? 1 : 0;
      expected = Math.round((100 * next) / (before.steps - 1));
      body = {
        channel: "SIDETONE",
        muted: next === 0,
        gain: expected / 100,
        steps: before.steps,
      };
    } else {
      if (!this.max || !["game", "voice", "center"].includes(kind))
        throw Error("Unrecognized balance setting");
      const delta =
        boundedStep(step, 1, this.max / 2) * (kind === "game" ? 1 : -1);
      expected =
        kind === "center"
          ? this.max / 2
          : Math.max(0, Math.min(this.max, Number(data.value) + delta));
      body = { balance: expected };
    }
    // Query device presence immediately before sending. An epoch belongs to one connection and headset.
    const devices = await t.socket.request("/devices/list");
    if (
      !this.current(t) ||
      selectDevice(devices?.deviceInfos || []).device?.id !== t.id
    )
      throw Error("Headset changed");
    await t.socket.request(path, "SET", body);
    if (!this.current(t)) throw Error("Connection changed during write");
    const readback = await t.socket.request(path);
    if (!this.current(t)) throw Error("Connection changed during readback");
    this.record(field, readback);
    if (this.values[field]?.value !== expected)
      throw Error("Device readback differs from requested setting");
  }
}
