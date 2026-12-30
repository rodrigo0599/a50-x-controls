import {
  spawn,
  execFile,
  type ChildProcessWithoutNullStreams,
} from "node:child_process";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";
import { createHash, randomUUID } from "node:crypto";
import {
  mkdirSync,
  readFileSync,
  writeFileSync,
  renameSync,
  rmSync,
} from "node:fs";
import { createInterface } from "node:readline";
import { freshness } from "./model.ts";
import type { Hub } from "./hub.ts";
import { defaults, type Appearance } from "./preferences.ts";
import { command, preview } from "./overlay-command.ts";

// Stream Deck replaces the whole plugin directory during an update. Running a
// Windows image or holding a working directory there can prevent that rename.
function companionPath() {
  const image = readFileSync(join(process.cwd(), "bin", "A50Overlay.exe"));
  const digest = createHash("sha256").update(image).digest("hex");
  const dir = join(
    process.env.LOCALAPPDATA || tmpdir(),
    "A50XControls",
    "Overlay",
    digest,
  );
  mkdirSync(dir, { recursive: true });
  const file = join(dir, "A50Overlay.exe");
  const matches = () => {
    try {
      return readFileSync(file).equals(image);
    } catch {
      return false;
    }
  };
  if (!matches()) {
    const stage = join(dir, randomUUID() + ".tmp");
    try {
      writeFileSync(stage, image, { flag: "wx" });
      try {
        renameSync(stage, file);
      } catch (err) {
        if (!matches()) throw err;
      }
    } finally {
      rmSync(stage, { force: true });
    }
  }
  return file;
}

export class Overlay {
  enabled = true;
  settings: Appearance = defaults;
  private liveVisible = false;
  private child?: ChildProcessWithoutNullStreams;
  private report: (s: string) => void;
  constructor(report: (s: string) => void) {
    this.report = report;
  }
  displays(): Promise<string[]> {
    return new Promise((resolve) => {
      try {
        execFile(
          companionPath(),
          ["--displays"],
          { windowsHide: true, timeout: 2500 },
          (err, out) =>
            resolve(
              err
                ? []
                : out
                    .trim()
                    .split(/\r?\n/)
                    .filter((l) => /^display\d+ \d+ \d+x\d+$/.test(l)),
            ),
        );
      } catch {
        resolve([]);
      }
    });
  }
  preview() {
    this.liveVisible = false;
    this.send(preview(this.settings));
  }
  battery(value: number) {
    if (this.enabled) {
      this.liveVisible = false;
      this.send(
        command(
          {
            mode: "battery",
            field: "battery",
            volume: 0,
            balance: 0,
            max: 2,
            battery: value,
          },
          this.settings,
        ),
      );
    }
  }
  update(hub: Hub, moved: boolean, field?: string) {
    if (
      !this.enabled ||
      hub.status() !== "active" ||
      freshness(hub.values.volume) !== "live" ||
      freshness(hub.values.balance) !== "live" ||
      !hub.max
    ) {
      if (this.liveVisible && this.child && !this.child.stdin.destroyed)
        this.child.stdin.write("hide\n");
      this.liveVisible = false;
      return;
    }
    if (!moved || (field !== "volume" && field !== "balance")) return;
    this.liveVisible = true;
    this.send(
      command(
        {
          mode: "live",
          field,
          volume: Number(hub.values.volume!.value),
          balance: Number(hub.values.balance!.value),
          max: hub.max,
          battery: 0,
        },
        this.settings,
      ),
    );
  }
  private send(line: string) {
    if (!this.child) {
      let file: string;
      try {
        file = companionPath();
      } catch (e) {
        this.report("Cannot prepare overlay: " + String(e));
        return;
      }
      const child = spawn(file, [], {
        cwd: dirname(file),
        stdio: "pipe",
        windowsHide: true,
      });
      this.child = child;
      createInterface({ input: child.stdout }).on("line", (line) =>
        this.report("Overlay " + line),
      );
      child.stdin.on("error", () => {});
      child.on("error", (e) => this.report(e.message));
      child.on("close", () => {
        if (this.child === child) this.child = undefined;
      });
    }
    if (!this.child.stdin.destroyed) this.child.stdin.write(line);
  }
  close() {
    this.child?.stdin.end();
    this.child = undefined;
  }
}
