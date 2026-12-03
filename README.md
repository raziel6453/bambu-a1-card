# Bambu Lab A1 Card

[![HACS](https://img.shields.io/badge/HACS-Custom-41BDF5.svg)](https://hacs.xyz)
[![Release](https://img.shields.io/github/v/release/raziel6453/bambu-a1-card)](https://github.com/raziel6453/bambu-a1-card/releases)
[![Lint and Test](https://github.com/raziel6453/bambu-a1-card/actions/workflows/lint.yml/badge.svg)](https://github.com/raziel6453/bambu-a1-card/actions/workflows/lint.yml)

> **Fork** of [hudsonbrendon/bambu-a1-card](https://github.com/hudsonbrendon/bambu-a1-card)
> by Hudson Brendon (MIT). The card itself is the original; this fork adds one
> optional feature and its install instructions.

## What is different in this fork

- **Spoolman spool per AMS slot**: an optional section with one button per slot,
  in the filament colour from Spoolman, to assign or unassign spools. It works
  together with the [BambuBuddy](https://github.com/raziel6453/bambu_telegram_bot)
  Telegram bot, so changes made in Telegram and on the dashboard stay in sync.
- Slots are laid out as the AMS Lite sits (1, 3 / 2, 4). Changes are locked
  while printing, and nothing is shown as saved until the bot confirms it.
- Hebrew translation for the new section.
- Everything else, and every existing option, behaves as in the original. Without
  the new options the card is the original card.

| Dark | Light |
|---|---|
| ![Spool assignments, dark theme](assets/spool-assignments-dark.png) | ![Spool assignments, light theme](assets/spool-assignments-light.png) |

Setup: [Install](#install) and [Spoolman AMS assignment](#spoolman-ams-assignment-optional).

---

Animated Lovelace card for the **Bambu Lab A1** and its **AMS lite**, through
the `bambulab` integration (formerly `bambulab_local`) or
the [`bambu_lab`](https://github.com/greghesp/ha-bambulab) integration. Same
layout and minimal grey/white drawing as the vacuum, HP printer and MiSTer
cards.

![states](assets/states.png)

- **Illustration**: the A1 redrawn after the product photos (white base, black
  textured plate, aluminium arch with grey caps, X beam with the white toolhead
  and its gold cutter knob, touchscreen) and the AMS lite next to it (four
  spools in an X around the hub on its stand, PTFE tubes arching to the
  toolhead). Each spool shows its **real filament colour** and how much is
  **left** (the wound filament shrinks); the active spool turns and its tube is
  lit.
- **States**: printing (the toolhead shuttles, the bed slings, the part grows in
  the active filament colour and the gantry rises with it), preparing (stage in
  the status: heating, leveling...), paused, error / failed (warning), finished
  (check), idle, offline, unavailable. Hot nozzle glows, hot bed shimmers, the
  toolhead LED lights the plate.
- **Job**: cover image, task name, progress bar, layer `n/total`, time left and
  end time.
- **AMS slots**: colour, material and remaining % per slot (+ external spool
  when loaded); the active slot is highlighted.
- **Stats**: nozzle and bed temperature with their target and **−/+** to change
  it, speed profile while printing, total use when idle.
- **Toolbar**: pause / resume, stop (with confirmation), clear error, chamber
  light, speed profile (Silent / Standard / Sport / Ludicrous), cool down, home,
  bed leveling (with confirmation) and your own shortcuts (preheat scripts...).
- **Tips**: Wi-Fi signal, nozzle diameter, part fan, HMS errors, firmware
  update.
- Entities are found by the integrations' `translation_key`, so it works in
  any Home Assistant language. Visual editor, entity suggestion, en + pt-BR,
  dark mode, `prefers-reduced-motion`.

## Install

This is [raziel6453's fork](https://github.com/raziel6453/bambu-a1-card) of
[hudsonbrendon/bambu-a1-card](https://github.com/hudsonbrendon/bambu-a1-card).
It adds optional Spoolman AMS slot assignment. The card type stays
`custom:bambu-a1-card`, so existing dashboards keep working.

### Replace the original card with this fork

Both use the same element name and install folder, so only one can be present.
The HACS steps need a published release of this fork (0.4.0 or later).

1. Back up Home Assistant, and copy your dashboard YAML (**Edit → Raw
   configuration editor**) to a private file. Note the installed card version.
2. **HACS → Bambu Lab A1 Card (original) → ⋮ → Remove**. Do not delete the card
   from your dashboard; it shows an error until the fork is installed.
3. **HACS → ⋮ → Custom repositories** → add
   `https://github.com/raziel6453/bambu-a1-card`, type **Dashboard**. Open it and
   **Download** version 0.4.0.
4. **Settings → Dashboards → ⋮ → Resources**: there must be exactly one
   `bambu-a1-card.js` entry. Remove old manual ones.
5. Reload the browser without cache (in the mobile app: **Settings → Companion
   app → Debugging → Reset frontend cache**). The browser console shows
   `BAMBU-A1-CARD v0.4.0`.

Manual alternative: copy `dist/bambu-a1-card.js` to `/config/www/` and add
`/local/bambu-a1-card.js?v=0.4.0` as a JavaScript module resource (remove the
other resource first).

### Roll back

Remove the fork in HACS, remove its custom repository, reinstall the original
card, restore your saved dashboard YAML (the original ignores the two
`spool_assignment_*` options, so restoring is optional) and reload without cache.

## Spoolman AMS assignment (optional)

Requires [BambuBuddy 2.1.0+](https://github.com/raziel6453/bambu_telegram_bot)
with its [MQTT sync](https://github.com/raziel6453/bambu_telegram_bot/blob/main/docs/ams-ha-sync.md)
configured. Add to the card YAML, in numeric slot order, using the entity IDs
shown on the **BambuBuddy** device in Home Assistant:

```yaml
spool_assignment_entities:
  - select.bambubuddy_ams_slot_1_spool
  - select.bambubuddy_ams_slot_2_spool
  - select.bambubuddy_ams_slot_3_spool
  - select.bambubuddy_ams_slot_4_spool
spool_assignment_result_entity: sensor.bambubuddy_ams_assignment_result
```

- Slots are drawn as the AMS Lite sits: 1, 3 / 2, 4 (also in right-to-left
  languages).
- Each slot is one button in the filament colour from Spoolman (neutral when
  Spoolman has no colour), labelled with the spool ID and name. The list is
  sorted by spool ID; hovering shows the remaining grams.
- A choice is not shown as saved until BambuBuddy publishes it. Rejections, and
  no answer within 30 seconds, are reported under the selectors.
- Selectors are locked unless the printer is idle, finished or failed. The bot
  enforces the same rule itself.
- The section follows `show_ams`.

## Configuration

```yaml
type: custom:bambu-a1-card
device: <printer device id>   # pick it in the visual editor
# name: Bambu Lab A1
# temperature_step: 5         # °C per −/+ press
# entities:                   # optional overrides, by card key
#   cover: image.bambu_a1_cover_image
shortcuts:
  - name: PLA
    icon: mdi:printer-3d-nozzle-heat
    service: script.bambu_a1_pre_aquecer_pla
  - name: PETG
    icon: mdi:printer-3d-nozzle-heat
    service: script.bambu_a1_pre_aquecer_petg
```

The AMS lite and external spool are separate devices; the card finds them
through the device registry (same config entry or `via_device`).

| Option | Default | Description |
| --- | --- | --- |
| `device` | — | Printer device id (`bambulab`, the older `bambulab_local`, or `bambu_lab`). |
| `entities` | — | Overrides per card key (handy to mix both integrations). |
| `name` | device name | Title under the illustration. |
| `show_name` / `show_status` / `show_ams` / `show_toolbar` | `true` | Toggle sections. |
| `compact_view` | `false` | Hide the illustration, job and stats. |
| `temperature_step` | `5` | °C per −/+ press on the nozzle / bed target. |
| `shortcuts` | `[]` | Extra idle buttons `{ name, icon, service, service_data, target }`. |
| `language` | HA language | Force `en` or `pt-BR`. |

Spools without RFID always report 100 %. To show your own estimate, point
`remain_entities` at four entities with the remaining % of slots 1 to 4
(tapping a slot opens the entity, so you can correct it):

```yaml
remain_entities:
  - input_number.ams_lite_bandeja_1_restante
  - input_number.ams_lite_bandeja_2_restante
  - input_number.ams_lite_bandeja_3_restante
  - input_number.ams_lite_bandeja_4_restante
```

Card keys: `online`, `print_status`, `stage`, `progress`, `remaining`,
`end_time`, `layer`, `total_layers`, `nozzle_temp`, `nozzle_target`,
`bed_temp`, `bed_target`, `part_fan`, `speed`, `speed_profile`, `light`,
`task`, `cover`, `camera`, `hms`, `print_error`, `wifi`, `nozzle_size`,
`total_hours`, `firmware`, `pause`, `resume`, `stop`, `clear_error`, `home`,
`cooldown`, `bed_level`, `external_spool`, `tray_1` … `tray_4`.

Tapping the printer opens the camera; tapping a slot, a stat or a tip opens
that entity.

## Development

```bash
npm install
npm test && npm run lint && npm run typecheck
npm run build   # dist/bambu-a1-card.js
```

## License

MIT
