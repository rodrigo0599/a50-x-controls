import { catalog, type Kind } from "./catalog.ts";
import { freshness, balanceLabel, type Field } from "./model.ts";
import type { Hub } from "./hub.ts";
export const geometry: Record<string, string> = {
  volume: "M2 9h4l5-5v16l-5-5H2z M15 8c3 2 3 6 0 8 M18 5c5 4 5 10 0 14",
  minus: "M2 9h4l5-5v16l-5-5H2z M15 12h7",
  plus: "M2 9h4l5-5v16l-5-5H2z M15 12h7 M18.5 8.5v7",
  battery: "M2 7h17v11H2z M22 10v5 M5 10h4v5H5z",
  signal: "M3 17c5 0 6-10 11-10h6 M3 12c3 0 4-5 8-5 M14 17h6 M17 14l3 3-3 3",
  balance: "M2 12h20 M7 6v12 M17 8v8 M4.5 9h5v6h-5z",
  left: "M3 12l5-5 M3 12l5 5 M3 12h13 M19 6v12",
  right: "M21 12l-5-5 M21 12l-5 5 M21 12H8 M5 6v12",
  center: "M2 12h6l-3-3 M8 12l-3 3 M22 12h-6l3-3 M16 12l3 3 M12 4v16",
  mic: "M4 13V9a8 8 0 0 1 16 0v4 M3 12h4v7H3z M17 12h4v7h-4z M10 12l2-3 2 6 2-3",
  eq: "M4 3v5 M4 13v8 M1.5 8h5v5h-5z M12 3v10 M12 18v3 M9.5 13h5v5h-5z M20 3v3 M20 11v10 M17.5 6h5v5h-5z",
  window: "M2 4h20v15H2z M13 7h6v4h-6z M8 22h8",
  launch: "M4 5h9 M4 5v15h15v-8 M11 13l9-9 M14 4h6v6",
  retry:
    "M3 10a9 9 0 0 1 16-4l2 3 M21 3v6h-6 M21 14a9 9 0 0 1-16 4l-2-3 M3 21v-6h6",
};
const esc = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (c) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&apos;",
      })[c]!,
  );
const labels: Record<Kind, string> = {
  volume: "VOLUME",
  "volume-up": "LOUDER",
  "volume-down": "SOFTER",
  balance: "BALANCE",
  game: "GAME +",
  voice: "VOICE +",
  center: "CENTER",
  battery: "BATTERY",
  status: "SYNC",
  sidetone: "SIDETONE",
  eq: "PRESET",
  launch: "G HUB",
  overlay: "OVERLAY",
  reconnect: "RELINK",
};
const text = (
  x: number,
  y: number,
  v: string,
  size: number,
  color: string,
  weight: number,
) =>
  '<text x="' +
  x +
  '" y="' +
  y +
  '" font-size="' +
  size +
  '" font-weight="' +
  weight +
  '" fill="' +
  color +
  '">' +
  esc(v) +
  "</text>";
export function tile(
  kind: Kind,
  hub: Hub,
  enabled: boolean,
  settings: Record<string, unknown>,
  pressed = false,
) {
  const field: Field | undefined = kind.startsWith("volume")
    ? "volume"
    : ["game", "voice", "center", "balance"].includes(kind)
      ? "balance"
      : ["battery", "sidetone", "eq"].includes(kind)
        ? (kind as Field)
        : undefined;
  const s = field ? hub.values[field] : undefined,
    status = hub.status(),
    quality = freshness(s);
  const live = status === "active" && quality === "live";
  const cyan =
    settings.accent === "amber"
      ? "#FFD38A"
      : settings.accent === "blue"
        ? "#8ABBFF"
        : "#62DDF4";
  let ink = cyan,
    value = "",
    rail = "",
    caption = "",
    second = "";
  const rect = (x: number, y: number, w: number, h: number, c: string, r = 2) =>
    '<rect x="' +
    x +
    '" y="' +
    y +
    '" width="' +
    w +
    '" height="' +
    h +
    '" rx="' +
    r +
    '" fill="' +
    c +
    '"/>';
  const meter = (n: number) =>
    rect(13, 118, 118, 6, "#34434F", 3) +
    (n > 0 ? rect(13, 118, 1.18 * n, 6, ink, 3) : "");
  if (field && !live) {
    const stale = status === "stale" || quality === "stale";
    ink = stale ? "#F6BB62" : "#FF827B";
    value = stale ? "STALE" : "—";
    caption = stale ? "LAST READ" : "UNAVAILABLE";
  } else if (field === "balance") {
    const offset = Number(s!.value) - hub.max! / 2;
    value =
      offset === 0
        ? "MID"
        : balanceLabel(Number(s!.value), hub.max!).replace(" ", " +");
    const cx = 72,
      marker = 131 - (118 * Number(s!.value)) / hub.max!;
    rail =
      rect(13, 119, 118, 4, "#465361") +
      rect(71, 115, 2, 12, "#AFBFCC", 1) +
      rect(Math.min(cx, marker), 119, Math.abs(cx - marker), 4, ink) +
      rect(marker - 3, 115, 6, 12, ink, 3);
  } else if (field === "eq") {
    const words = String(s!.value).trim().split(/\s+/);
    const lines = [""];
    for (const w of words) {
      if ((lines.at(-1)! + " " + w).trim().length > 11 && lines.at(-1))
        lines.push("");
      lines[lines.length - 1] += (lines.at(-1) ? " " : "") + w;
    }
    value = lines[0].slice(0, 12);
    second = lines.slice(1).join(" ");
    if (second.length > 12) second = second.slice(0, 11) + "…";
  } else if (field) {
    value = s!.value + "%";
    if (field === "battery") {
      ink = s!.charging
        ? "#73E4B0"
        : Number(s!.value) <= 20
          ? "#FFC16A"
          : "#9AE5BA";
      caption = s!.charging ? "CHARGING" : "";
    }
    rail = meter(Number(s!.value));
  } else if (kind === "status") {
    const ok =
      status === "active" &&
      ["volume", "balance"].every(
        (f) => freshness(hub.values[f as Field]) === "live",
      );
    value = ok
      ? "LIVE"
      : status === "active" || status === "stale"
        ? "STALE"
        : status === "offline"
          ? "OFFLINE"
          : "WAIT";
    ink = ok ? "#7DE6AF" : value === "STALE" ? "#FFC16A" : "#FF827B";
    caption = ok ? "CONNECTED" : status === "ambiguous" ? "MULTIPLE" : "G HUB";
  } else if (kind === "overlay") {
    value = enabled ? "ON" : "OFF";
    caption = "WINDOWS";
  } else {
    value = kind === "launch" ? "OPEN" : "SYNC";
    caption = kind === "launch" ? "LOGITECH" : "RECONNECT";
  }
  const icon = catalog.find((a) => a[0] === kind)![3];
  const fs =
    field === "eq"
      ? 21
      : value.length > 6
        ? 25
        : value.length > 4
          ? 31
          : value.length > 3
            ? 39
            : 48;
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144"><rect width="144" height="144" rx="13" fill="' +
    (pressed ? "#294755" : "#121B24") +
    '"/><rect x="2" y="2" width="140" height="140" rx="12" fill="none" stroke="' +
    (pressed ? ink : "#34444F") +
    '" stroke-width="' +
    (pressed ? 4 : 2) +
    '"/><g transform="translate(12 14) scale(1.12)" stroke="' +
    ink +
    '" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" fill="none"><path d="' +
    geometry[icon] +
    '"/></g><g font-family="Segoe UI,Arial,sans-serif">' +
    text(
      44,
      33,
      labels[kind],
      labels[kind].length > 6 ? 16 : 18,
      "#C8D6E0",
      650,
    ) +
    text(
      12,
      field === "eq" ? 80 : 94,
      value,
      fs,
      kind === "status" ? ink : "#F3F7FA",
      700,
    ) +
    (second ? text(13, 107, second, 17, "#B5C6D1", 500) : "") +
    (caption ? text(13, rail ? 111 : 123, caption, 14, ink, 600) : "") +
    rail +
    "</g></svg>"
  );
}
