import type { Appearance } from "./preferences.ts";
export type Frame = {
  mode: "live" | "preview" | "battery";
  volume: number;
  balance: number;
  max: number;
  battery: number;
  field: "volume" | "balance" | "battery";
};
export function command(frame: Frame, p: Appearance) {
  // Versioned, bounded local IPC. Fields containing free text are never inserted.
  return (
    [
      "v11",
      frame.mode,
      frame.field,
      frame.volume,
      frame.balance,
      frame.max,
      frame.battery,
      p.position,
      p.display,
      p.size,
      p.opacity,
      p.accent,
      p.duration,
      p.animation,
      p.margin,
    ].join(" ") + "\n"
  );
}
export function preview(p: Appearance) {
  return command(
    {
      mode: "preview",
      field: "volume",
      volume: 64,
      balance: 8,
      max: 12,
      battery: 0,
    },
    p,
  );
}
