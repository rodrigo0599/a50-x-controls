[A50 X Controls](../README.md) / Development

# Build and verify v1.2

Use a clean source tree on 64-bit Windows with Node.js 24, npm and the .NET Framework 4.x C# compiler in `%WINDIR%\Microsoft.NET\Framework64\v4.0.30319`. The lockfile includes the Elgato CLI. No global CLI install is needed.

```powershell
npm.cmd ci
npm.cmd test
npm.cmd run build
npm.cmd run validate
npm.cmd run pack
```

The build generates `dev.local.a50x.sdPlugin/`. Packaging writes `dist/dev.local.a50x.streamDeckPlugin`. The optional keypad profile is generated from [the action catalog](../src/catalog.ts) with empty settings and a blank device UUID. The release uses a friendlier filename for the installer. The package manifest uses version `1.2.0.0`.

The automated tests use fixtures and temporary Windows executables. They do not require a physical headset. Windows runs the full native suite. Other platforms skip the native checks.

## How it works

- [Transport](../src/transport.ts) connects to the local G HUB agent at `ws://127.0.0.1:9010`. The plugin opens no listening port.
- [Hub](../src/hub.ts) subscribes to device notifications and refreshes readings about every 1.6 seconds. It rechecks the active device before changes and verifies returned settings. The agent interface is undocumented and may change with a G HUB update.
- [Model](../src/model.ts) checks device identity, measurement ranges and data freshness. A sample ages to stale after 5.5 seconds and unavailable after 12 seconds. A disconnect can invalidate it sooner.
- [Stream Deck actions](../src/plugin.ts) draw [SVG keys](../src/render.ts) and store preferences through the SDK. A saved EQ key can contain a preset name and identifier.
- [Overlay](../src/overlay.ts) starts the [Windows companion](../overlay/Overlay.cs) on demand. A private standard-input stream carries the display values. The companion exits when its input closes. No game hooks or injection are involved.

For local diagnostics, `node scripts/observe.ts 30` reads values for 30 seconds without issuing setting changes. Its output can contain personal preset names. Keep raw output and Stream Deck logs private.

## Verification

The v1.2 checks used an ASTRO A50 X on firmware 1.2.18, G HUB 2026.8, Windows 11 and Stream Deck 7.6.1 with a 15-key Stream Deck (2019). Other combinations may behave differently.

| Check | Result and scope |
| --- | --- |
| Clean build | All 22 automated tests passed on Windows. The Elgato CLI validated and packaged the plugin. |
| Headset and G HUB | With the window minimized and again in the tray, SDK test events exercised volume in both directions, both mix directions, center and reconnect. An independent local client verified the real headset settings and their restoration. |
| Installed plugin | After a Stream Deck restart, the installed plugin sent updated key images and showed the popup when the device settings changed through G HUB. |
| Windows overlay | Six positions and three sizes passed on both 4K displays at 150%. Tests also covered simulated work areas at five scaling levels. |
| Rapid changes | Two simulated bursts of 50 updates each produced one popup per burst. Both hid about 1.8 seconds after the final update. |
| Focus and input | A borderless test window kept keyboard focus and remained the pointer target. |
| In-game display mode | A player reported that the overlay was hidden in **Fullscreen** and appeared after switching the same game to **Borderless**. Results can vary by game. |

Physical headset controls and Deck button presses were tested in v1.1. The v1.2 checks used SDK events and independent device reads. They did not repeat manual button presses, headset power cycling, EQ or sidetone writes, or an agent restart. Low-battery warnings used simulated values. **LIVE** describes current G HUB readings for the base and headset. The base can remain active when the headset radio is off.
