# A50 X Controls

Control the **ASTRO A50 X** from an Elgato Stream Deck and see what changes when you turn the headset wheel. The keys and Windows overlay follow the headset’s own volume and Game/Voice mix, even with Logitech G HUB minimized.

**[Download v1.2 for Windows](https://github.com/rodrigo0599/a50-x-controls/releases/download/v1.2.0/A50-X-Controls-1.2.streamDeckPlugin)** · [Install](#install) · [Key layout](#key-layout) · [Overlay settings](docs/guide.md#customize-the-overlay) · [Troubleshooting](docs/guide.md#troubleshooting) · [Build from source](docs/development.md)

> **Gaming with the overlay?** In the game’s video settings, set **Display Mode** to **Borderless Fullscreen** (also called **Borderless Windowed**). Fullscreen mode can hide the volume and Game/Voice popup.

![The 14-key A50 X profile beside two Windows overlays showing a volume adjustment and a two-step shift toward Game](docs/images/overview.png)

*The optional 15-key layout and two overlay states, shown with sample values. One key stays free.*

## Install

You’ll need Windows, the A50 X base station connected to your PC, Logitech G HUB running in the background, and the Stream Deck desktop app. The plugin targets Stream Deck software 7.1 or later. Hardware testing used Windows 11 and a 15-key Stream Deck (2019).

1. Download **A50-X-Controls-1.2.streamDeckPlugin** using the link above. The [v1.2 release](https://github.com/rodrigo0599/a50-x-controls/releases/tag/v1.2.0) also includes the optional profile and SHA-256 checksums.
2. Open the file and choose **Install** in Stream Deck. The Windows overlay is included.
3. In the action list, expand **A50 X Controls**. Drag **Device volume**, **Game/Voice balance** and **Connection and sync** onto three keys. To use the full layout instead, import the optional **A50-X-Controls.streamDeckProfile** from the same release and select it in the profile menu.
4. Wait for **LIVE**, minimize G HUB and turn the wheel one step. The percentage on the key should change and the overlay should briefly appear.

**Upgrading from v1.1?** Install the new plugin over the existing version. Keep your current profile. Your key assignments and overlay preferences carry over.

## Key layout

Every action works independently. The optional profile arranges them like this.

| Row | 1 | 2 | 3 | 4 | 5 |
| --- | --- | --- | --- | --- | --- |
| Top | Volume | Softer | Louder | Battery | Sync |
| Middle | Balance | Game + | Voice + | Center | Sidetone |
| Bottom | Preset | Overlay | Open G HUB | Reconnect | Free |

- **Softer and Louder** move one or two physical wheel steps. A single step usually changes the reading by four or five percentage points.
- **Game + and Voice +** shift the mix. **Center** restores an equal mix, shown as **MID** on the key.
- **Battery** shows charge and charging status. Optional alerts are available at 20%, 10% and 5%.
- **Preset** displays the active headphone EQ. You can also [save a preset to a key](docs/guide.md#save-a-headphone-preset) for one-tap recall.

## Windows overlay

Version 1.2 highlights the control you just adjusted. A fixed center mark makes it easy to see how far the mix has moved. The popup ignores clicks, leaves keyboard focus alone and hides 1.8 seconds after the last adjustment by default.

Select an A50 X key, expand **Windows overlay** and choose **Preview overlay** to try a new position, color or size without changing headset settings. [See all preferences and examples](docs/guide.md#customize-the-overlay).

## Compatibility and privacy

The plugin reads device values through G HUB’s local agent. It never falls back to Windows output volume. The agent must keep running, and changes to its undocumented interface may affect compatibility.

The plugin connects locally to Stream Deck and G HUB. It has no cloud account or analytics service. If you report an issue, please omit personal profiles, unredacted logs and device identifiers.

[Testing and limitations](docs/development.md#verification) · [Setup and troubleshooting](docs/guide.md)

## Support the project

A50 X Controls is free. Sponsorships help fund hardware testing and future updates.

<a href="https://github.com/sponsors/rodrigo0599"><img src="docs/images/sponsor.png" alt="Sponsor on GitHub" width="214" height="42"></a>

## License

A50 X Controls is available under the [MIT License](LICENSE). Third-party dependencies retain their own licenses.

This is an independent community project. Logitech, ASTRO and Elgato do not sponsor or endorse it.
