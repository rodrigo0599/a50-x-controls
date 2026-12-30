[A50 X Controls](../README.md) / User guide

# Set up your keys

Start with **Device volume**, **Game/Voice balance** and **Connection and sync**. Each key works on its own. The optional profile fills 14 positions on a 5 × 3 keypad and leaves the bottom-right key available.

## Customize the overlay

Select any A50 X key in Stream Deck, expand **Windows overlay** and scroll inside the settings panel. Select **Preview overlay** to see a labeled example. Changes apply across profiles. The separate **Key accent** setting affects only the selected key.

| Volume adjustment | Game/Voice adjustment |
| --- | --- |
| ![Device volume at 61 percent with a centered mix](images/volume.png) | ![Game highlighted two steps to the left of center](images/balance.png) |

These screenshots use sample values. A volume change highlights the headphone icon and meter. A balance change highlights the mix and its marker. The white center notch stays fixed. Game is on the left and Voice is on the right.

| Setting | Default | Options |
| --- | --- | --- |
| Position | Top right | Left, center or right along the top or bottom edge |
| Display | Primary display | Primary, active application or a specific display |
| Size | Standard | Compact, standard or large |
| Accent color | `#58DAF4` | Color picker |
| Opacity | 96% | 45–100% |
| Display time | 1,800 ms | 500–8,000 ms after the last adjustment |
| Animation | 100 ms | 0–350 ms |
| Edge margin | 28 DIP | 0–120 device-independent pixels within the work area |
| Battery alerts | Off | Choose any combination of 20%, 10% and 5% |

The default popup is 300 × 132 device-independent pixels. At 150% scaling it occupies 450 × 198 screen pixels. Windows display scaling and taskbar placement determine its final position.

| Preview button | Low-battery alert |
| --- | --- |
| ![The simulated preview label above the volume meter](images/preview.png) | ![Example amber battery warning at 10 percent](images/low-battery.png) |

The **Overlay** key switches automatic popups and battery alerts on or off. The preview button still works when automatic popups are off. Alerts pause while the headset charges. After an alert, that threshold becomes eligible again when the battery recovers by five percentage points above it.

## Choose a step size

- **Volume increase** and **Volume decrease** each have an **Increment** setting. One hardware step changes the displayed percentage by about 5 points. Two steps change it by about 10. The measured wheel levels are uneven and the endpoints clamp at 0% and 100%.
- **Balance toward Game** and **Balance toward Voice** accept one to six steps per press. There are six steps on each side of center. The **Center balance** key restores the midpoint immediately.
- **Sidetone** can show the current level or toggle between off and the first positive step. It does not control microphone mute.

## Save a headphone preset

1. Assign **Headphone EQ preset**. In **Key press**, select **Recall saved preset**.
2. In G HUB, select the desired headphone EQ for the active profile.
3. Hold the Stream Deck key for one second. Check the saved name in the key settings.
4. Tap the key to recall the preset. Recall affects the active G HUB profile, which can change when you switch applications.

Use **Display only** to keep the key read-only. **Apply factory default** selects the G HUB headphone default for the current profile.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| **WAIT**, **OFFLINE** or **MULTIPLE** | Start the G HUB agent, connect the base to the PC and check that exactly one A50 X is active. Press **Reconnect**. |
| **STALE** or **UNAVAILABLE** | The plugin lacks a fresh sample. Wait for **LIVE**. If that fails, reopen G HUB and confirm that it shows the headset. |
| Windows volume and the key differ | They are separate settings. Turn the physical A50 X wheel to check the headset reading. |
| The keys update without a popup | Enable **Overlay**, check the selected display and try **Preview overlay**. A fresh volume and balance reading must both be available. Reconnecting alone does not trigger a popup. |
| The overlay disappears in a game | In the game’s video settings, set **Display Mode** to **Borderless Fullscreen** (also called **Borderless Windowed**). Apply the change and turn the headset wheel one step to check the popup. |
| **Launch G HUB** fails | The action expects the standard Windows Program Files installation of G HUB. Start it manually if it lives elsewhere. |

For a useful issue report, include the app versions, the action name, what you expected and what happened. Use the simulated preview for screenshots. Leave out account names, serial numbers, personal presets, complete logs and exported profiles.
