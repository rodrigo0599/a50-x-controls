const el = (id) => document.getElementById(id);
window.connectElgatoStreamDeckSocket = (port, context, register, info, raw) => {
  const action = JSON.parse(raw),
    kind = action.action.split(".").at(-1),
    ws = new WebSocket("ws://127.0.0.1:" + port);
  const post = (event, payload) =>
    ws.send(JSON.stringify({ event, context, action: action.action, payload }));
  let settings = { ...action.payload.settings };
  const volume = ["volume-up", "volume-down"].includes(kind),
    mix = ["game", "voice"].includes(kind);
  el("appearance").open = kind === "overlay" || kind === "battery";
  el("form").onsubmit = (e) => e.preventDefault();
  el("stepRow").hidden = !(volume || mix);
  const options = (id, pairs) =>
    pairs.forEach(([v, text]) => el(id).add(new Option(text, v)));
  options(
    "step",
    volume
      ? [
          [5, "One hardware step (about 5%)"],
          [10, "Two hardware steps (about 10%)"],
        ]
      : Array.from({ length: 6 }, (_, i) => [i + 1, String(i + 1)]),
  );
  el("modeRow").hidden = !["eq", "sidetone"].includes(kind);
  options(
    "mode",
    kind === "eq"
      ? [
          ["display", "Display only"],
          ["recall", "Recall saved preset"],
          ["default", "Apply factory default"],
        ]
      : [
          ["toggle", "Off / first step"],
          ["display", "Display only"],
        ],
  );
  options(
    "position",
    [
      "top-right",
      "top-center",
      "top-left",
      "bottom-right",
      "bottom-center",
      "bottom-left",
    ].map((v) => [v, v.charAt(0).toUpperCase() + v.slice(1).replace("-", " ")]),
  );
  const shared = [
    "position",
    "display",
    "size",
    "opacity",
    "duration",
    "animation",
    "margin",
  ];
  const configure = (patch) =>
    post("sendToPlugin", { request: "appearance", patch });
  for (const n of [20, 10, 5]) {
    const label = document.createElement("label"),
      c = document.createElement("input");
    c.type = "checkbox";
    c.value = n;
    c.onchange = () =>
      configure({
        warnings: [...el("warnings").querySelectorAll(":checked")].map((e) =>
          Number(e.value),
        ),
      });
    label.append(c, n + "%");
    el("warnings").append(label);
  }
  const sync = () => {
    el("step").value = volume
      ? Number(settings.step) >= 8
        ? 10
        : 5
      : settings.step || 1;
    el("accent").value = settings.accent || "teal";
    el("mode").value = settings.mode || (kind === "eq" ? "display" : "toggle");
    el("hint").textContent =
      kind === "eq" && el("mode").value === "recall"
        ? "Hold for one second to capture the current preset. Tap to recall. " +
          (settings.presetName ? "Saved: " + settings.presetName : "")
        : volume
          ? "The A50 X wheel uses discrete levels. Actual percentage changes vary by starting level."
          : "";
  };
  sync();
  ws.onopen = () => {
    ws.send(JSON.stringify({ event: register, uuid: context }));
    post("sendToPlugin", { request: "init" });
  };
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.event === "didReceiveSettings") {
      settings = m.payload.settings;
      sync();
    }
    if (m.event !== "sendToPropertyInspector") return;
    const p = m.payload;
    if (typeof p.current === "string" && kind === "eq") {
      el("current").hidden = false;
      el("current").textContent = "Current preset: " + p.current;
    }
    if (p.displays) {
      while (el("display").options.length > 2) el("display").remove(2);
      for (const spec of p.displays) {
        const [id, dpi, wh] = spec.split(" ");
        el("display").add(
          new Option(
            "Display " +
              id.slice(7) +
              " · " +
              wh +
              " · " +
              Math.round((dpi / 96) * 100) +
              "%",
            id,
          ),
        );
      }
    }
    if (p.appearance) {
      const v = p.appearance;
      for (const id of shared) el(id).value = v[id];
      el("color").value = v.accent;
      for (const c of el("warnings").querySelectorAll("input"))
        c.checked = v.warnings.includes(Number(c.value));
    }
  };
  for (const id of ["step", "mode", "accent"])
    el(id).onchange = () => {
      settings[id] = id === "step" ? Number(el(id).value) : el(id).value;
      post("setSettings", settings);
      sync();
    };
  for (const id of shared)
    el(id).onchange = () => {
      if (el(id).checkValidity())
        configure({
          [id]: el(id).type === "number" ? Number(el(id).value) : el(id).value,
        });
    };
  el("color").onchange = () => configure({ accent: el("color").value });
  el("preview").onclick = () => post("sendToPlugin", { request: "preview" });
};
