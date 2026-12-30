export const positions = [
  "top-right",
  "top-center",
  "top-left",
  "bottom-right",
  "bottom-center",
  "bottom-left",
] as const;
export type Appearance = {
  position: (typeof positions)[number];
  display: string;
  size: "compact" | "standard" | "large";
  opacity: number;
  accent: string;
  duration: number;
  animation: number;
  margin: number;
  warnings: number[];
};
export const defaults: Appearance = {
  position: "top-right",
  display: "primary",
  size: "standard",
  opacity: 96,
  accent: "#58DAF4",
  duration: 1800,
  animation: 100,
  margin: 28,
  warnings: [],
};
const integer = (v: unknown, min: number, max: number, fallback: number) =>
  typeof v === "number" && Number.isFinite(v)
    ? Math.max(min, Math.min(max, Math.round(v)))
    : fallback;
export function appearance(value: unknown): Appearance {
  const v = (value && typeof value === "object" ? value : {}) as Record<
    string,
    unknown
  >;
  return {
    position: positions.find((p) => p === v.position) ?? defaults.position,
    display:
      typeof v.display === "string" &&
      (["primary", "foreground"].includes(v.display) ||
        /^display[0-9]{1,3}$/i.test(v.display))
        ? v.display.toLowerCase()
        : "primary",
    size: v.size === "compact" || v.size === "large" ? v.size : "standard",
    opacity: integer(v.opacity, 45, 100, 96),
    duration: integer(v.duration, 500, 8000, 1800),
    animation: integer(v.animation, 0, 350, 100),
    margin: integer(v.margin, 0, 120, 28),
    accent:
      typeof v.accent === "string" && /^#[0-9a-f]{6}$/i.test(v.accent)
        ? v.accent.toUpperCase()
        : defaults.accent,
    warnings: [20, 10, 5].filter(
      (n) => Array.isArray(v.warnings) && v.warnings.includes(n),
    ),
  };
}
export function batteryWarning(
  percent: number,
  charging: boolean,
  enabled: number[],
  prior: number[],
) {
  const armed = [20, 10, 5].filter((n) => enabled.includes(n));
  const blocked = prior.filter((n) => armed.includes(n) && percent < n + 5);
  const crossed = armed.filter((n) => percent <= n && !blocked.includes(n));
  if (charging || !crossed.length) return { seen: blocked, warn: false };
  return {
    seen: [...new Set([...blocked, ...crossed])].sort((a, b) => b - a),
    warn: true,
  };
}
