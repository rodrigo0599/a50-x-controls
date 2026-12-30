import { mkdir, writeFile, cp, readFile } from "node:fs/promises";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { build } from "esbuild";
import { Resvg } from "@resvg/resvg-js";
import { zipSync, strToU8 } from "fflate";
import { catalog, uuid } from "../src/catalog.ts";
import { geometry } from "../src/render.ts";
const dest = uuid + ".sdPlugin";
for (const d of [dest + "/bin", dest + "/imgs", "dist"])
  await mkdir(d, { recursive: true });
await cp("ui", dest + "/ui", { recursive: true });
const profile = "A50 X Controls";
const actions = catalog.map(([id, name, , icon, tip]) => ({
  UUID: uuid + "." + id,
  Name: name,
  Tooltip: tip,
  Icon: "imgs/" + icon,
  Controllers: ["Keypad"],
  UserTitleEnabled: false,
  SupportedInMultiActions: false,
  PropertyInspectorPath: "ui/inspector.html",
  States: [{ Image: "imgs/" + icon }],
}));
const manifest = {
  Name: "A50 X Controls",
  Category: "A50 X Controls",
  Author: "Local hardware integration",
  UUID: uuid,
  Version: "1.2.0.0",
  Description:
    "ASTRO A50 X device volume, hardware mix and telemetry from the local G HUB agent.",
  CategoryIcon: "imgs/category",
  Icon: "imgs/plugin",
  CodePath: "bin/plugin.mjs",
  Software: { MinimumVersion: "7.1" },
  SDKVersion: 3,
  Nodejs: { Version: "24" },
  OS: [{ Platform: "windows", MinimumVersion: "10" }],
  Actions: actions,
  Profiles: [
    {
      Name: profile,
      DeviceType: 0,
      AutoInstall: false,
      DontAutoSwitchWhenInstalled: true,
      Readonly: false,
    },
  ],
};
await writeFile(dest + "/manifest.json", JSON.stringify(manifest, null, 2));
for (const [icon, path] of Object.entries({
  ...geometry,
  category: geometry.volume,
  plugin: geometry.volume,
})) {
  const side = icon === "plugin" ? 256 : icon === "category" ? 28 : 40;
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
    side +
    '" height="' +
    side +
    '" viewBox="0 0 24 24"><path d="' +
    path +
    '" fill="none" stroke="white" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/></svg>';
  await writeFile(dest + "/imgs/" + icon + ".svg", svg);
  if (icon === "plugin") {
    for (const [suffix, width] of [
      ["", 256],
      ["@2x", 512],
    ])
      await writeFile(
        dest + "/imgs/plugin" + suffix + ".png",
        new Resvg(svg, {
          fitTo: { mode: "width", value: width },
          background: "#1b272e",
        })
          .render()
          .asPng(),
      );
  }
}
const root = "85BD3823-FBB8-419A-99B9-CF53646D4810.sdProfile/",
  page = "3b619556-a7ac-456e-b773-9dc55356ff15";
const keys = Object.fromEntries(
  actions.map((a, i) => [
    (i % 5) + "," + Math.floor(i / 5),
    {
      ActionID: "152dc616-e0dc-4acf-b05b-" + String(i + 1).padStart(12, "0"),
      UUID: a.UUID,
      Name: a.Name,
      Settings: {},
      State: 0,
      States: [{}],
      LinkedTitle: true,
      Plugin: { Name: manifest.Name, UUID: uuid, Version: manifest.Version },
    },
  ]),
);
const defaultPage = "104fe244-23dc-4c74-b166-56890f313bb3";
const rootData = {
  Device: { Model: "20GAA9902", UUID: "" },
  Name: profile,
  Pages: { Current: page, Default: defaultPage, Pages: [page] },
  Version: "3.0",
};
const pageData = {
  Name: "",
  Icon: "",
  Controllers: [{ Type: "Keypad", Actions: keys }],
};
const zip = zipSync({
  [root + "manifest.json"]: strToU8(JSON.stringify(rootData)),
  [root + "Profiles/" + page.toUpperCase() + "/manifest.json"]: strToU8(
    JSON.stringify(pageData),
  ),
  [root + "Profiles/" + defaultPage.toUpperCase() + "/manifest.json"]: strToU8(
    JSON.stringify({
      Name: "",
      Controllers: [{ Type: "Keypad", Actions: {} }],
    }),
  ),
});
await writeFile(dest + "/" + profile + ".streamDeckProfile", zip);
const fx = join(
  process.env.windir,
  "Microsoft.NET",
  "Framework64",
  "v4.0.30319",
);
execFileSync(
  join(fx, "csc.exe"),
  [
    "/nologo",
    "/optimize+",
    "/target:winexe",
    "/out:" + join(dest, "bin", "A50Overlay.exe"),
    "/r:System.Drawing.dll",
    "/r:System.Windows.Forms.dll",
    ...["Overlay.cs", "Layout.cs", "Painter.cs", "Native.cs"].map((file) =>
      join("overlay", file),
    ),
  ],
  { stdio: "inherit" },
);
await build({
  entryPoints: ["src/plugin.ts"],
  bundle: true,
  platform: "node",
  target: "node24",
  outfile: dest + "/bin/plugin.mjs",
  format: "esm",
  banner: {
    js: 'import { createRequire } from "node:module"; const require = createRequire(import.meta.url);',
  },
  external: ["bufferutil", "utf-8-validate"],
  legalComments: "eof",
});
// Preserve dependency notices in the distributed installer.
for (const [i, p] of [
  "@elgato/streamdeck",
  "@streamdeck/core",
  "@elgato/utils",
  "ws",
].entries()) {
  const { readdir } = await import("node:fs/promises");
  const dir = "node_modules/" + p;
  const file = (await readdir(dir)).find((n) => /^licen[sc]e(?:\.|$)/i.test(n));
  if (file) {
    await mkdir(dest + "/licenses", { recursive: true });
    await cp(
      dir + "/" + file,
      dest + "/licenses/" + p.replace(/[^a-z0-9]/gi, "-") + ".txt",
    );
  }
}
