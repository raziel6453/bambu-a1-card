# Bambu Lab A1 Card

[![HACS](https://img.shields.io/badge/HACS-Custom-41BDF5.svg)](https://hacs.xyz)
[![Release](https://img.shields.io/github/v/release/hudsonbrendon/bambu-a1-card)](https://github.com/hudsonbrendon/bambu-a1-card/releases)
[![Lint and Test](https://github.com/hudsonbrendon/bambu-a1-card/actions/workflows/lint.yml/badge.svg)](https://github.com/hudsonbrendon/bambu-a1-card/actions/workflows/lint.yml)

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

HACS → Frontend → ⋮ → *Custom repositories* → add
`https://github.com/hudsonbrendon/bambu-a1-card` as *Dashboard*, then install
**Bambu Lab A1 Card**. Manual: copy `dist/bambu-a1-card.js` to `/config/www/`
and add it as a JavaScript module resource.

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


## Optional Spoolman AMS assignment controls

Requires the compatible [BambuBuddy MQTT bridge](https://github.com/raziel6453/bambu_telegram_bot/blob/feature/ams-ha-sync/docs/ams-ha-sync.md), configured with your existing Home Assistant MQTT broker, and optionally the Spoolman HA integration for descriptive labels and remaining grams.

Add these options to your existing card YAML (replace the entity IDs with the actual discovered MQTT entities, in numeric slot order):

```yaml
spool_assignment_entities:
  - select.ams_slot_1_spool
  - select.ams_slot_2_spool
  - select.ams_slot_3_spool
  - select.ams_slot_4_spool
spool_assignment_result_entity: sensor.ams_assignment_result
```

The optional section displays slots 1, 3 / 2, 4 in the physical AMS Lite arrangement. Choices come from the bot's MQTT select options; 0 means Unassigned. When matching Spoolman sensors are available, labels include spool name and remaining grams. The original AMS telemetry and printer controls are unchanged. The selector waits for authoritative HA state rather than showing an optimistic change; the bot rejects duplicates and changes while printing. This does not program the printer's own filament metadata.

Do not load both the upstream card JavaScript and this fork simultaneously: they register the same custom element. Once a tested release is available, replace the upstream resource with the fork. This development branch contains source changes, not a rebuilt release bundle. Run lint, typecheck, tests and build before installing.

