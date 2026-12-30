export type Field = "volume" | "balance" | "battery" | "sidetone" | "eq";
export type Sample = { value: number | string; at: number; charging?: boolean };
export type Link = "connecting" | "active" | "offline" | "ambiguous";
export const fields: Field[] = [
  "volume",
  "balance",
  "battery",
  "sidetone",
  "eq",
];
export const pct = (n: unknown): n is number =>
  typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 1;
export function whole(n: unknown, max: number): n is number {
  return typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= max;
}
export function selectDevice(devices: any[]) {
  const found = devices.filter(
    (d) =>
      d?.deviceModel === "a50_x" &&
      d.pid === 0x0b0b &&
      d.state === "ACTIVE" &&
      /^dev[0-9a-f]+$/i.test(d.id),
  );
  return {
    device: found.length === 1 ? found[0] : undefined,
    ambiguous: found.length > 1,
  };
}
export function mixRange(p: any): number | undefined {
  if (
    p?.leftSource === "VOICE_AUDIO" &&
    p.rightSource === "GAME_AUDIO" &&
    whole(p.maxStep, 100) &&
    p.maxStep > 0 &&
    p.maxStep % 2 === 0
  )
    return p.maxStep;
}
export function sample(
  field: Field,
  p: any,
  max: number | undefined,
  now = Date.now(),
): Sample | undefined {
  if (!p) return;
  if (field === "volume" && p.channel === "OUTPUT" && pct(p.gain))
    return { value: Math.round(p.gain * 100), at: now };
  if (
    field === "sidetone" &&
    p.channel === "SIDETONE" &&
    pct(p.gain) &&
    whole(p.step, 100) &&
    whole(p.steps, 101) &&
    p.step < p.steps &&
    p.steps > 1
  )
    return { value: Math.round(p.gain * 100), at: now };
  if (field === "balance" && max !== undefined) {
    // G HUB serializes full Voice as a typed Mix with its zero scalar omitted.
    // Require the exact observed envelope. Empty and malformed replies stay unknown.
    const typedZero =
      p["@type"] === "type.googleapis.com/logi.protocol.audio.Mix" &&
      Object.keys(p).length === 1;
    const balance = typedZero ? 0 : p.balance;
    if (whole(balance, max)) return { value: balance, at: now };
  }
  if (
    field === "battery" &&
    !p.isBatteryRemoved &&
    whole(p.percentage, 100) &&
    typeof p.charging === "boolean"
  )
    return { value: p.percentage, charging: p.charging, at: now };
  if (
    field === "eq" &&
    typeof p.name === "string" &&
    p.name.trim() &&
    p.attribute === "UNIFIED_EQUALIZER_PRESET" &&
    p.unifiedEqualizerPreset?.instance === 1
  )
    return { value: p.name, at: now };
}
export function freshness(s?: Sample, now = Date.now()) {
  if (!s || now - s.at > 12000) return "unavailable";
  return now - s.at > 5500 ? "stale" : "live";
}
export function balanceLabel(n: number, max: number) {
  const offset = n - max / 2;
  if (!offset) return "CENTER";
  return (offset > 0 ? "GAME " : "VOICE ") + Math.abs(offset);
}
export function boundedStep(step: unknown, fallback: number, max: number) {
  const n = Number(step);
  return Number.isInteger(n) && n >= 1 && n <= max ? n : fallback;
}

// Physical A50 X wheel readings on firmware 1.2.18, including both endpoints.
export const wheelLevels = [
  0, 4, 9, 14, 19, 23, 28, 33, 38, 42, 47, 52, 57, 61, 66, 71, 76, 80, 85, 90,
  95, 100,
] as const;
export function volumeSteps(setting: unknown) {
  return Number(setting) >= 8 ? "two-detents" : "one-detent";
}
export function hardwareTarget(value: number, direction: 1 | -1, count: 1 | 2) {
  const next =
    direction === 1
      ? wheelLevels.findIndex((n) => n > value)
      : wheelLevels.findLastIndex((n) => n < value);
  if (next < 0) return direction === 1 ? 100 : 0;
  return wheelLevels[
    Math.max(
      0,
      Math.min(wheelLevels.length - 1, next + direction * (count - 1)),
    )
  ];
}
