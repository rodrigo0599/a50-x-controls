// Run from the source directory with Node 24. No settings are written.
import { Hub } from "../src/hub.ts";
import { freshness, fields } from "../src/model.ts";
const limit = Number(process.argv[2] || 60);
if (!Number.isFinite(limit) || limit < 1 || limit > 3600)
  throw Error("Supply a duration from 1 to 3600 seconds.");
let last = "";
const hub = new Hub(() => show());
function show() {
  const data = Object.fromEntries(
    fields.map((field) => {
      const s = hub.values[field],
        quality = freshness(s);
      return [
        field,
        quality === "live" && hub.status() === "active"
          ? { value: s!.value, charging: s!.charging, quality }
          : { quality },
      ];
    }),
  );
  const state = JSON.stringify({
    connection: hub.status(),
    balanceMax: hub.max,
    data,
  });
  if (state !== last) {
    console.log(
      JSON.stringify({ at: new Date().toISOString(), ...JSON.parse(state) }),
    );
    last = state;
  }
}
hub.start();
const tick = setInterval(show, 500);
setTimeout(() => {
  clearInterval(tick);
  hub.stop();
}, limit * 1000);
