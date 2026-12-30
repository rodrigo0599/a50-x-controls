import streamDeck, {
  SingletonAction,
  type WillAppearEvent,
  type WillDisappearEvent,
  type DidReceiveSettingsEvent,
  type KeyDownEvent,
  type KeyUpEvent,
  type KeyAction,
} from "@elgato/streamdeck";
import { spawn } from "node:child_process";
import type { JsonObject } from "@elgato/utils";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { Hub } from "./hub.ts";
import { Overlay } from "./overlay.ts";
import { tile } from "./render.ts";
import { freshness, volumeSteps } from "./model.ts";
import { catalog, uuid, type Kind } from "./catalog.ts";
import { appearance, batteryWarning } from "./preferences.ts";

const log = (s: string) => streamDeck.logger.info(s);
const overlay = new Overlay(log);
let globalData: JsonObject = {};
let seen: number[] = [];
let saveQueue: Promise<void> = Promise.resolve();
function persist() {
  globalData = {
    ...globalData,
    overlayEnabled: overlay.enabled,
    appearance: { ...overlay.settings },
    batteryWarningsSeen: [...seen],
  };
  const snapshot = structuredClone(globalData);
  const run = saveQueue.then(() =>
    streamDeck.settings.setGlobalSettings(snapshot),
  );
  saveQueue = run.catch((err) => {
    streamDeck.logger.warn(String(err));
  });
  return run;
}
type View = {
  key: KeyAction<JsonObject>;
  kind: Kind;
  settings: Record<string, unknown>;
  last?: string;
  busy?: boolean;
  pressed?: boolean;
};
const views = new Map<string, View>();
let redraw: NodeJS.Timeout | undefined;
let inspectorValue = "";
function refresh() {
  if (!redraw)
    redraw = setTimeout(() => {
      redraw = undefined;
      for (const v of views.values()) void paint(v);
      if (streamDeck.ui.action?.manifestId === uuid + ".eq") {
        const name =
          freshness(hub.values.eq) === "live" && hub.status() === "active"
            ? String(hub.values.eq!.value)
            : "Unavailable";
        if (name !== inspectorValue) {
          inspectorValue = name;
          void streamDeck.ui.sendToPropertyInspector({ current: name });
        }
      } else inspectorValue = "";
    }, 30);
}
const hub = new Hub((moved, field) => {
  overlay.update(hub, moved, field);
  const b = hub.values.battery;
  if (
    field === "battery" &&
    overlay.enabled &&
    b &&
    freshness(b) === "live" &&
    hub.status() === "active"
  ) {
    const next = batteryWarning(
      Number(b.value),
      b.charging === true,
      overlay.settings.warnings,
      seen,
    );
    if (next.seen.join() !== seen.join()) {
      seen = next.seen;
      void persist().catch(() => {});
    }
    if (next.warn) overlay.battery(Number(b.value));
  }
  refresh();
});
async function paint(v: View) {
  if (v.busy) return;
  const svg = tile(v.kind, hub, overlay.enabled, v.settings, v.pressed);
  if (svg === v.last) return;
  v.busy = true;
  try {
    await v.key.setImage(
      "data:image/svg+xml;base64," + Buffer.from(svg).toString("base64"),
    );
    v.last = svg;
    if (["volume", "balance"].includes(v.kind))
      log(
        "Key image sent " +
          v.kind +
          " " +
          (hub.values[v.kind as "volume" | "balance"]?.value ?? "unavailable"),
      );
  } catch (e) {
    streamDeck.logger.warn(String(e));
  } finally {
    v.busy = false;
  }
}
class HeadsetKey extends SingletonAction {
  readonly manifestId: string;
  private kind: Kind;
  private down = new Map<string, number>();
  constructor(kind: Kind) {
    super();
    this.kind = kind;
    this.manifestId = uuid + "." + kind;
  }
  onWillAppear(e: WillAppearEvent) {
    if (!e.action.isKey()) return;
    views.set(e.action.id, {
      key: e.action,
      kind: this.kind,
      settings: e.payload.settings,
    });
    refresh();
    log(
      "Assigned " + this.kind + " key " + JSON.stringify(e.action.coordinates),
    );
  }
  onWillDisappear(e: WillDisappearEvent) {
    views.delete(e.action.id);
    this.down.delete(e.action.id);
  }
  onDidReceiveSettings(e: DidReceiveSettingsEvent) {
    const v = views.get(e.action.id);
    if (v) {
      v.settings = e.payload.settings;
      refresh();
    }
  }
  async onKeyDown(e: KeyDownEvent) {
    if (!e.action.isKey()) return;
    const kind = this.kind;
    const view = views.get(e.action.id);
    if (view) {
      view.pressed = true;
      refresh();
    }
    if (kind === "eq") {
      this.down.set(e.action.id, Date.now());
      return;
    }
    try {
      if (kind === "launch") {
        const file = join(
          process.env.ProgramW6432 ||
            process.env.ProgramFiles ||
            "C:\\Program Files",
          "LGHUB",
          "lghub.exe",
        );
        if (!existsSync(file)) throw Error("G HUB executable unavailable");
        await new Promise<void>((ok, fail) => {
          const p = spawn(file, [], {
            detached: true,
            stdio: "ignore",
            windowsHide: false,
          });
          p.once("error", fail);
          p.once("spawn", () => {
            p.unref();
            ok();
          });
        });
      } else if (kind === "reconnect") {
        hub.start();
      } else if (kind === "overlay") {
        overlay.enabled = !overlay.enabled;
        if (!overlay.enabled) overlay.close();
        await persist();
        refresh();
      } else if (
        [
          "volume-up",
          "volume-down",
          "game",
          "voice",
          "center",
          "sidetone",
        ].includes(kind)
      ) {
        if (kind === "sidetone" && e.payload.settings.mode === "display")
          return;
        await hub.control(
          kind,
          kind.startsWith("volume-")
            ? volumeSteps(e.payload.settings.step)
            : e.payload.settings.step,
        );
        log("Key readback verified " + kind);
      } else return;
      await e.action.showOk();
    } catch (err) {
      streamDeck.logger.warn(kind + " " + String(err));
      await e.action.showAlert();
    }
  }
  async onKeyUp(e: KeyUpEvent) {
    const view = views.get(e.action.id);
    if (view) {
      view.pressed = false;
      refresh();
    }
    if (this.kind !== "eq" || !e.action.isKey()) return;
    const start = this.down.get(e.action.id);
    this.down.delete(e.action.id);
    if (start === undefined) return;
    const settings = e.payload.settings,
      mode = settings.mode;
    try {
      if (mode === "recall" && Date.now() - start >= 900) {
        const saved = await hub.preset("capture");
        await e.action.setSettings({
          ...settings,
          presetId: saved.id,
          presetName: saved.name,
        });
      } else if (mode === "recall" || mode === "default")
        await hub.preset(
          mode,
          typeof settings.presetId === "string" ? settings.presetId : undefined,
        );
      else return;
      await e.action.showOk();
    } catch (err) {
      streamDeck.logger.warn(String(err));
      await e.action.showAlert();
    }
  }
}
for (const [kind] of catalog)
  streamDeck.actions.registerAction(new HeadsetKey(kind));
let ready!: () => void;
const initialized = new Promise<void>((resolve) => {
  ready = resolve;
});
streamDeck.ui.onSendToPlugin(async (ev) => {
  await initialized;
  inspectorValue = "";
  refresh();
  const message = ev.payload as {
    request?: string;
    patch?: Record<string, unknown>;
  };
  if (!message || typeof message !== "object") return;
  if (message.request === "preview") {
    overlay.preview();
    return;
  }
  if (message.request === "appearance" && message.patch) {
    overlay.settings = appearance({ ...overlay.settings, ...message.patch });
    await persist();
  }
  if (message.request === "init" || message.request === "appearance") {
    const id = ev.action.id;
    const displays =
      message.request === "init" ? await overlay.displays() : undefined;
    if (streamDeck.ui.action?.id === id)
      await streamDeck.ui.sendToPropertyInspector({
        appearance: { ...overlay.settings },
        ...(displays ? { displays } : {}),
      });
  }
});
await streamDeck.connect();
const settings = await streamDeck.settings.getGlobalSettings();
globalData = settings ?? {};
overlay.settings = appearance(globalData.appearance);
seen = Array.isArray(globalData.batteryWarningsSeen)
  ? globalData.batteryWarningsSeen.filter(
      (n): n is number => typeof n === "number" && [20, 10, 5].includes(n),
    )
  : [];
overlay.enabled = settings?.overlayEnabled !== false;
ready();
log(
  "Connected to Stream Deck " +
    JSON.stringify(
      [...streamDeck.devices].map((d) => ({
        name: d.name,
        size: d.size,
        type: d.type,
      })),
    ),
);
hub.start();
setInterval(refresh, 500);
process.on("exit", () => {
  overlay.close();
  hub.stop();
});
