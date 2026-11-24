# Petlibro Cards

Friendly, app-style dashboard cards for Home Assistant and the [jjjonesjr33/petlibro](https://github.com/jjjonesjr33/petlibro) integration.

- **Petlibro Feeder** (`custom:petlibro-feeder-card`): Granary Smart Camera Feeder (PLAF203)
- **Petlibro Fountain** (`custom:petlibro-fountain-card`): Dockstream Smart Fountain (PLWF106)

One JavaScript file, no dependencies, visual editor included.

| Light | Dark |
|---|---|
| ![Light mode](images/preview.png) | ![Dark mode](images/preview-dark.png) |

## Install

### Home Assistant Marketplace (2026.11 and newer)

[![Open your Home Assistant instance and add this repository to the Marketplace.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=val3ryu&repository=petlibro-cards&category=plugin)

Or by hand:

1. Go to **Settings → Marketplace**.
2. Select **Add from link** (top right).
3. Enter `https://github.com/val3ryu/petlibro-cards`. If asked for a type, choose **Dashboard**.
4. Open **Petlibro Cards** and select **Download / Install**.
5. Reload the browser.

The Marketplace adds the dashboard resource for you and shows updates when a new release is published.

### HACS (Home Assistant 2026.10 and older)

**HACS → ⋮ → Custom repositories**, add `https://github.com/val3ryu/petlibro-cards` with type **Dashboard**, then download it and reload the browser.

### Manual

1. Download `petlibro-cards.js` from the [latest release](https://github.com/val3ryu/petlibro-cards/releases/latest) (or from `dist/`).
2. Copy it to `/config/www/petlibro-cards.js`.
3. **Settings → Dashboards → ⋮ → Resources → Add resource**: URL `/local/petlibro-cards.js?v=1`, type **JavaScript module**.
4. Hard-refresh the browser. After each manual update, raise the `?v=` number.

## Add the card (UI)

1. Open your dashboard → **✏️ Edit** → **+ Add card**.
2. Search for **Petlibro**. You'll see **Petlibro Feeder** and **Petlibro Fountain**, each with a live preview.
   Your device is detected automatically.
3. In the visual editor:
   - **Petlibro device**: pick your feeder or fountain from the dropdown.
   - **Pet's name**: optional; personalises the messages.
   - **Camera** (feeder): start hidden, pick another camera, set the refresh rate.
   - **Tank capacity** (fountain): set your tank size so the water % is right.
   - **Sections**: choose which sections start collapsed (Meal plans / Water flow, Care, Settings).
   - **Header**: header gradient colours.
   - **Colours**: titles, card background, sections background, tiles, buttons, icons and switches. Leave any field empty to use the theme or default.
   - **Advanced**: manual entity prefixes. Only needed if device detection doesn't work.
4. **Save**.

YAML still works if you prefer it:

```yaml
type: custom:petlibro-feeder-card
device_id: 1a2b3c...       # set by the UI device picker
pet_name: Mochi
```

### All options

| Option | Card | Default | Notes |
|---|---|---|---|
| `device_id` | both | – | Petlibro device picked in the UI; prefixes are resolved from it |
| `camera` | feeder | – | Use a different camera entity |
| `device` | both | `granary_feeder` / `fountain` | Fallback entity-ID prefix (the part after `sensor.`) when no device is picked |
| `camera_device` | feeder | `kitchen_granary_feeder` | Prefix for camera, motion and sound entities |
| `name` | both | `Granary Feeder` / `Water Fountain` | Title |
| `pet_name` | both | – | e.g. "Good evening, Mochi!" |
| `hide_camera` | feeder | `false` | Start with the illustration instead of the camera (the camera button on the card still switches) |
| `camera_refresh` | feeder | `10` | Snapshot refresh in seconds |
| `tank_capacity` | fountain | `2500` | Tank size in ml |
| `collapse_plans` | feeder | `false` | Start with “Meal plans” collapsed |
| `collapse_flow` | fountain | `false` | Start with “Water flow” collapsed |
| `collapse_care` | both | `false` | Start with “Care” collapsed |
| `hide_plans` | feeder | `false` | Remove the “Meal plans” section |
| `hide_flow` | fountain | `false` | Remove the “Water flow” section |
| `hide_care` | both | `false` | Remove the “Care” section |
| `hide_settings` | both | `false` | Remove the “Settings” section from the card |
| `expand_settings` | both | `false` | Start with “Settings” open |
| `accent` / `accent_2` | both | orange / aqua | **Header** gradient only. `accent_2` empty = a lighter shade of `accent` |
| `title_color` | both | theme | Section titles. Empty = follows your theme |
| `card_background` | both | theme | The card itself (no longer colours the inner tiles). Empty = follows your theme |
| `section_background` | both | `#f5f7f8` / subtle tint | Background of the sections. Empty = light grey in light mode, `rgba(255,255,255,0.05)` in dark mode |
| `tile_color` | both | = card background | Small tiles inside the sections (stats, meals, chips, steppers) |
| `button_color` | both | orange / blue | Feed now, Done/Replaced, −/+ steppers, selected chips, progress |
| `icon_color` | both | = buttons | Icons in the detail rows and section titles |
| `switch_color` | both | = buttons | Switches when on |
| `entities` | both | – | Override any single entity, see below |

### Overriding entities

If one of your entity IDs differs, override just that key:

```yaml
type: custom:petlibro-feeder-card
entities:
  today_schedule: binary_sensor.granary_feeder_today_s_feeding_schedule
  camera: camera.my_feeder
```

Feeder keys: `wifi_ssid, wifi_signal, desiccant_days, battery_state, battery_percent, today_weight, today_volume, today_times, last_time, last_weight, last_volume, next_time, next_weight, next_volume, buttons_lock, camera_resolution, night_vision, rec_enabled, rec_switch, rec_mode, battery_type, battery_last_replaced, manual_feed, schedule_on, schedule_off, indicator_on, indicator_off, desiccant_reset, plan_enable, plan_disable, plan_delete, plan_skip, plan_unskip, today_on, today_off, battery_replaced, food_dispenser, food_low, online, sleep_mode, battery_status, indicator, today_schedule, schedule, battery_low, motion, sound, desiccant_frequency, portion, plan_select, today_plan_select, firmware, camera`

Fountain keys: `wifi_ssid, wifi_signal, cleaning_days, water, water_2, today_ml, yesterday_ml, filter_days, today_time, avg_time, today_count, yesterday_count, indicator_on, indicator_off, cleaning_reset, filter_reset, online, indicator, dispensing, low_threshold, cleaning_cycle, filter_cycle, interval, duration, mode, firmware`

## Compatibility

- Built for Home Assistant 2026.11. It uses the official custom-card APIs: `getConfigForm` for the visual editor, `getGridOptions` for sizing in sections view, and `getStubConfig(hass, entities)` for the card picker.
- It doesn't rely on Home Assistant's internal components to build the editor.
- When you pick a device, entities are matched by their `translation_key`, so entities you've renamed are still found. The guessed entity IDs (`device:` prefix) are only a fallback.
- Older wall tablets whose browser lacks CSS `color-mix` get plain fallback colours.
- The old options `show_camera: false` and `collapse_settings: false` still work.

## Behaviour notes

- **Confirmations:** Feed now and the reset buttons need a second tap within 3.5 s.
- **Feed now:** sets `number.*_manual_feed_quantity` to the chosen portions, then presses `button.*_manual_feed`.
- **Toggles:** the schedule toggles and the indicator light press the matching enable/disable button, depending on the current binary sensor.
- **Number steppers:** −/+ steppers send `number.set_value` 0.7 s after your last tap.
- **Tap for history:** tapping most values opens the Home Assistant more-info dialog, where you'll find history and the live camera stream.

Colour fields accept any CSS colour, e.g. `#16a34a`, `rgb(22,163,74)`, `teal`, or a theme variable like `var(--primary-color)`.
