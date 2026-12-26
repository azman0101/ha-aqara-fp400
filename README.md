# Aqara FP400 (Matter) for Home Assistant

> This is the [azman0101](https://github.com/azman0101)-maintained fork of
> [RAR/ha-aqara-fp400](https://github.com/RAR/ha-aqara-fp400) by Andrew Rankin. Report issues with this fork
> [here](https://github.com/azman0101/ha-aqara-fp400/issues). See [NOTICE.md](NOTICE.md).

Zones, live people positions and setup commands for the Aqara Spatial Multi-Sensor FP400 in Matter/Thread mode —
the parts the Aqara app does (when it works) that plain Matter does not expose.

It rides on Home Assistant's Matter integration: same server connection, same fabric, no extra pairing. Entities land
on a "<device> radar" device linked to the sensor's Matter device.

Running the FP400 on Zigbee instead? This integration does not apply; see
[bobtekkk/aqara-fp400-zone-card](https://github.com/bobtekkk/aqara-fp400-zone-card) (Zigbee2MQTT converter + card).

<p align="center">
  <img src="docs/zone-card.png" alt="The zone card: sensor at the top, a painted zone with a tracked person in it, the monitoring range outlined" width="360">
</p>

## Installation

1. Add `https://github.com/azman0101/ha-aqara-fp400` as a custom repository in HACS (category: Integration) and install it,
   or copy `custom_components/aqara_fp400` into your `config/custom_components`.
2. Restart Home Assistant and add the **Aqara FP400 (Matter)** integration from Settings → Devices & services. It finds
   every FP400 on the Matter integration by itself.
3. Add the zone card to a dashboard (see below). The integration registers the card resource itself.

This fork uses `aqara_fp400`. Upstream 1.4.0 and later use `aqara_fp400_matter`.
Read [docs/INSTALL.md](docs/INSTALL.md) before switching providers. Never enable both for one radar.

## Requirements

- Home Assistant 2026.9 or newer with the Matter integration and the FP400 commissioned.
- A Matter server that knows the FP400's vendor clusters: the [OHF Matter Server](https://github.com/matter-js/matterjs-server)
  1.5.0 or newer (it gained them in [#1079](https://github.com/matter-js/matterjs-server/pull/1079)). The Home
  Assistant Matter Server add-on has it from version 9.3.0. Reading works without it; zone commands and the position
  stream need it, and fail on older servers with "Attribute … on cluster 291503114 unknown".
- Upstream reports that firmware 1.2.0.6 accepts the default Matter fabric (0x134B).
  On older firmware check for failed vendor reads and firmware updates before considering
  a fabric change. Changing fabric can require commissioning every device again.
  Matter Server 1.6.0 introduced official cluster labels. This fork supports both label sets.

## Optional radar display

Add a manual card with `type: custom:aqara-fp400-radar-card`. Select the zones sensor
with `entity` for installations with several devices. The live tracking switch can be
turned on here. Keep `turn_off_button` disabled on shared screens to avoid stopping tracking.
YAML resource users should add `/aqara_fp400/aqara-fp400-radar-card.js` as a module.
This fork retains `aqara_fp400`. Avoid running both integrations for the same device.

## What you get

<p align="center">
  <img src="docs/device-page.png" alt="The device page in Home Assistant: sensors, configuration selects and numbers, diagnostic entities" width="560">
</p>

| Entity | Meaning |
|---|---|
| `sensor.<name>_radar_zones` | number of zones; attribute `zones` holds `[{id, name, type, enabled, cells: [[row, col], …]}]`; `learning_until` / `learning_zones` while and after background learning |
| `sensor.<name>_radar_regions` | number of non-empty regions; attribute `regions` holds `{entry_exit, interference, monitoring: [[row, col], …]}` |
| `sensor.<name>_radar_tracked_people` | people currently tracked; attribute `targets` = `[{id, x, y, row, col, activity, zones}]` (cm) |
| `sensor.<name>_radar_target_N_x` / `_y` | position of target N (disabled by default; enable for radar map cards) |
| `sensor.<name>_radar_last_motion` | last motion event: enter / left / left_in / right_out / right_in / left_out / access / away; attributes `zone`, `zone_name`, `at` |
| `sensor.<name>_radar_zone_N_last_motion` | the same per zone — one sensor per configured zone, created and removed with the zones |
| `sensor.<name>_radar_activity_state` / `_human_count` | activity (unknown/active/still) and the device's own people count — its estimate from the radar, reported whether or not live tracking is on; *tracked people* above is the number of targets in the position stream, so the two can differ |
| `sensor.<name>_radar_install_status` / `_install_angle` | orientation from the tilt sensor (diagnostic) |
| `select.<name>_radar_install_mode` / `_side_install_position` / `_coordinate_reverse` / `_detection_direction` / `_proximity_distance_level` | install and detection settings |
| `number.<name>_radar_install_height` | mounting height in mm (limits from the device) |
| `switch.<name>_radar_live_tracking` | keeps the position stream alive (~7 frames/s while someone moves; the position entities are updated at most twice a second, always ending on the latest frame) |
| `button.<name>_radar_start_background_learning` | starts the AI space background learning |
| `button.<name>_radar_clear_zones` | removes all zones |

Zones themselves show up through the Matter integration as extra occupancy sensors (one child endpoint per zone) after
a re-interview of the node — they are motion-triggered with the zone's own hold time.

To get rid of the integration, delete its entry (Settings → Devices & services → Aqara FP400 → ⋮ → Delete). Deleting
just the radar *device* is refused while the FP400 is still on the Matter server, since it would come back on reload.

## Services

```yaml
action: aqara_fp400.set_zones
data:
  device_id: <the FP400 device>
  zones:
    - id: 1
      cells: "3-4,6-10"        # rows 3-4, columns 6-10
    - id: 2
      cells: [[2, 8], [2, 9]]  # explicit [row, column] cells
      enabled: true
```

`aqara_fp400.clear_zones`, `aqara_fp400.subscribe_location` (timeout in seconds, max 3600) and
`aqara_fp400.start_learning` take just `device_id`. `aqara_fp400.remove_target` (`device_id`, `target_id`) makes the
sensor drop one tracked target — a ghost from a fan or curtain; a real person is picked up again within seconds. The
card does the same when you click a dot on the map; to silence a spot for good, paint it into the interference region.

Regions (the entry/exit, interference and monitoring-range areas, drawn as cell masks on the same grid) are set the
same way:

```yaml
action: aqara_fp400.set_region
data:
  device_id: <the FP400 device>
  region: entry_exit        # or: interference, monitoring
  cells: "6-7,4-6"          # rows,cols range, or explicit [[row, col], …]
```

`aqara_fp400.set_zone_name` (`device_id`, `zone_id`, `name`) names a zone. The sensor has no name field, so names are
kept by Home Assistant (per sensor serial, so they survive re-pairing) and show up in the `zones` attribute, the per-zone
motion sensors and the card; an empty name clears it.

`aqara_fp400.clear_region` takes `device_id` and `region`. Clearing the `monitoring` region means the full grid (the
device would detect nobody if the range were empty). The zone card can paint zones and all three regions —
switch layers with the buttons above the grid.

## The grid

16 columns × 20 rows of roughly 50 cm cells. Row 0 is the row nearest the sensor, column 8 is straight ahead;
columns grow as `x` decreases (column ≈ 8 − round((x + 25) / 50), row ≈ y / 50). `x`/`y` in the target attributes are
centimetres (`y` = distance from the sensor). The layout was verified by letting the device assign a person to
single-column test zones.

## Zone card

Choose an FP400 entity in the card picker to suggest the zone card for that
device. With several radars, select the intended Zones sensor explicitly if
the picker cannot identify a unique match. Replace the placeholder
`sensor.select_fp400_zones` before saving.

The card looks for regions, targets, installation height and mounting selects
on the same device by their attributes. This works with translated or renamed
entities. Existing default names remain a fallback. Explicit `regions_entity`
and `targets_entity` settings take precedence. A known device mismatch is
rejected. For ambiguous installation controls you can specify
`install_mode_entity`, `side_install_entity`, `install_height_entity` and
`coordinate_reverse_entity`. Walk & Map requires an unambiguous setup.

Region edits replace the entire device mask. The editor switches to read-only
when the regions sensor cannot be associated with the selected device, the
region is unavailable, the monitoring mask is empty or a write is unconfirmed.
If the reported mask changes while you draw, discard the draft and review the
new mask before editing again. This check uses Home Assistant state and does
not force a fresh Matter read.

To add the card manually, use this example.

```yaml
type: custom:aqara-fp400-zone-card
entity: sensor.aqara_spatial_multi_sensor_fp400_radar_zones
title: Master bedroom      # optional
sensor_at: top             # optional; top (like the Aqara app) or bottom
mount: wall                # optional; wall, left_corner or right_corner — defaults to the device's side-install setting
```

A complete example dashboard, with the card, presence tiles, a 24-hour history, motion per zone and the installation
settings, is in [docs/dashboard.yaml](docs/dashboard.yaml). Paste it into a new dashboard's raw configuration editor;
if your device is not named "Aqara Spatial Multi-Sensor FP400", replace `aqara_spatial_multi_sensor_fp400` with your
prefix.

Corner mounts use the same cell grid; the card draws the sensor in that corner (verified on a left-corner unit, where
the cell next to the sensor is row 0, column 0; right-corner mirrors it, untested). Set the mounting in the Aqara app
or with `select.<name>_radar_side_install_position`. The card reads that select to place the sensor; set `mount:`
(`wall`, `left_corner` or `right_corner`) in the card's configuration to override it.

Pick a layer at the top (Zones, or one of the three regions), select a zone chip or **Add zone**, then click or drag on
the grid to paint (painting over another zone's cell moves the cell; **Erase** removes cells from any zone). The panel
under the chips names, enables/disables or deletes the selected zone. **Learn** runs the sensor's AI background learning
(it proposes zones itself after watching the room for about half a minute); the card counts down and reloads the zones. Regions are drawn as outlines and painted as a fill while
you edit them. **Save** writes the change to the device. Tracked people are drawn as dots (hollow when still); cells
outside the monitoring range are shaded. Turn on the live tracking switch to see people move.

## Troubleshooting

The integration logs little at the default level. To see what it does:

- **Diagnostics:** Settings → Devices & services → Aqara FP400 (Matter) → ⋮ → Download diagnostics. It lists the nodes
  on the Matter server with their vendor and product IDs, whether each is recognised as an FP400, the fabric vendor ID,
  and the vendor-cluster attributes the server holds. No serial numbers or zone names.
- **Debug logs:** same menu → Enable debug logging, or in `configuration.yaml`:

  ```yaml
  logger:
    logs:
      custom_components.aqara_fp400: debug
  ```

Warnings are logged without debug when no FP400 is found on the Matter server (with the vendor and product IDs of the
nodes it does see), and the first time reading the zones from the device fails.

### The FP400 is not on the Matter server

If the warning says *No Aqara FP400 found* and lists only other nodes (for example an Aqara Hub M3), the FP400 was
never commissioned into Home Assistant. A hub does not make it visible: the Hub M3 bridges its Zigbee devices to Home
Assistant, but an FP400 added in Matter mode under the hub stays on Aqara's fabric only. Home Assistant needs the FP400
as its own Matter node.

If the FP400 is already in the Aqara Home app, share it from there (multi-admin):

1. In Aqara Home, open the **FP400** page (not the hub's) and use its Matter sharing option ("Add to other platforms" /
   "Share pairing code"; the label varies by app version). The app opens a pairing window and shows a temporary code.
2. In Home Assistant, within those few minutes: Settings → Devices & services → Add device → Matter → "No QR code" →
   enter that temporary code.

The code printed on the sensor only works on a factory-new or reset device. On a device that already belongs to a
fabric, use the temporary code from the app. The FP400 stays in Aqara Home at the same time.

### Commissioning fails: the Thread network is unreachable (IPv6)

**Symptoms.** Adding the FP400 runs for about three minutes, then fails with:

```
Commission failed: discovery of node with discriminator 3 failed: No device could be commissioned
(1 of 1 started attempt(s) failed, 1 discovered)
```

The Matter Server add-on's log (Settings → Add-ons → Matter Server → Log) shows that it found the FP400 at a Thread
address and could not reach it, a few milliseconds after starting:

```
Operational address for undefined set to udp://[fdbe:cc00:44fd:1:a4a0:da5b:b4a5:c23]:5540
WARN Address udp://[fdbe:cc00:44fd:1:a4a0:da5b:b4a5:c23]:5540 unreachable
```

**Cause.** The FP400 is a Matter-over-Thread device. Its address belongs to the Thread network, behind a Thread border
router (for example the Aqara Hub M3). The Home Assistant host reaches it through an IPv6 route that the border router
announces on the local network (router advertisements). Without that route, the operating system refuses to send the
packets, so the code, the vendor ID and the integration are not involved. This is common when Home Assistant runs in a
virtual machine.

**Checks**, in order:

1. Settings → System → Network → your interface → **IPv6: Automatic** (not disabled or static).
2. If Home Assistant runs in a virtual machine, its network must be **bridged** to the local network, not NAT or
   "shared". Behind NAT it never receives the border router's announcements.
3. From the *Terminal & SSH* add-on, check the route and reach the sensor (use the prefix and address from the log):

   ```
   ip -6 route | grep fdbe
   ping -6 -c 3 fdbe:cc00:44fd:1:a4a0:da5b:b4a5:c23
   ```

   Expect a line such as `fdbe:cc00:44fd:1::/64 via fe80::… dev enp0s5 proto ra` and replies to the ping. If the route
   is missing, see points 1 and 2; some routers and Wi-Fi access points also filter IPv6 multicast, which carries these
   announcements.
4. Routes learnt this way expire if the border router does not refresh them in time. If the route comes and goes,
   check it several times with `ip -6 route show <prefix>`, and retry commissioning while it is present.

Then generate a **new** temporary code (they expire after a few minutes) and add the device again. Once the route is
there, commissioning takes a few seconds.

Other messages in the same log:

- `This device is already commissioned into this fabric`: the code belongs to a device Home Assistant already has
  (often the hub itself), not to the FP400.
- `DCL revocation lookup failed`: harmless, unrelated to commissioning.

## Walk & Map · perimeter preview

**[Try the offline review kit](docs/walk-map/README.md)** with three synthetic walks,
expected results and a standalone HTML viewer. No Home Assistant setup is required.

The **Monitoring** layer has a read-only perimeter recorder. After a continuous lap it previews the
perimeter on a separate local grid. No mask is written and no background learning starts. See the
[implementation plan](docs/FP400_WALK_AND_MAP_IMPLEMENTATION_PLAN.md) for subsequent phases.

1. Check the physical mount, height and coordinate direction. Enable live tracking separately and finish any edits.
   Use installation controls and a targets sensor from the same device as the zones sensor.
   If a monitoring mask is already active, the sensor may be unable to follow you outside it.
2. Select **Monitoring → Record perimeter**. Walk alone along the walls and return to your starting point.
   Keep the view open. Three consecutive observations of one person start a segment. A gap over 1.5 seconds,
   loss of tracking or a jump over 2 m/s breaks the line. Green shows the measured path, orange marks
   new segments and red marks rejected in-grid positions. Corner and ceiling coordinates still need field validation.
3. Confirm the target to resume after ambiguity, an ID change, a hidden tab or a disconnect.
   Finish the lap, then optionally add another. A changed mounting setup requires a new recording.
4. Pause or finish and open **Details and options**, then choose **Export private JSON**. Check your downloads before leaving.
   The recorder keeps up to 7,200 observations in memory. Navigation or unloading the card can discard them.
   A browser or mobile webview may suppress the exit warning or block blob downloads.

### Resuming after a blind spot

Keep recording while out of sight. Return alone and wait for three fresh positions.
If the radar assigns a different ID, choose **Confirm target and resume** once you are back.
The old track can stay frozen for several seconds where you left. It is ignored if it has
the exact last position recorded while you were alone and almost no radar points. If several
targets remain, the card offers one button for each with its distance and whether it moves:
choose yours. The confirmed target is then followed and other people are ignored until its
ID disappears. If two people cross, the radar can swap their IDs without notice.
The previous segment stays in the same lap.
Finish near the starting point. Export the private JSON before leaving the card.

If no lap qualifies automatically, the linking step opens (or **Fill blind spots on lap**
with several laps) for a wall or corner lap with at least 10 seconds between the first and last accepted positions.
Only proceed if all segments belong to you. Green shows accepted sections. For each
orange gap, tap any missing bends in order from A to B (25 cm snapping), then confirm.
Confirm without adding bends only for a straight path. **Link everything straight**
confirms all remaining links at once, and one undo reverts them. Undo lets you revise a link.
A loop that ends more than 75 cm from its start needs one more link back to the start. If the
path crosses itself, its outer outline is used. This separate draft skips median smoothing
to preserve bends, contributes no automatic votes and never changes the device or JSON.
Leaving the draft discards manual work. Existing recordings can be reviewed offline.
A drawn connector does not extend the physical field of view.

### Reviewing the proposal

Wait for three samples at the start. Walk for at least 10 seconds, finish within
75 cm of the start and stay within the grid. Within a lap, samples are filtered with a three-sample
median. A short loss of tracking is bridged by a straight line if the two positions are no more than
1.5 s and 1 m apart. A longer break excludes the lap from automatic voting. So do an ambiguity or a change of target
between two positions used for the contour, a crossing or an invalid loop. After the last accepted
position they are ignored: a completed loop still counts if it passes every check on its own, and an
open one stays open. If a second person arrives once you are back at the start, choose **Finish lap**
rather than resuming. Walking up to about 1.5 m past the start is trimmed.
The contour follows recesses and is simplified at 20 cm. Ceiling is recording only.

A cell centre inside, on the line or within 0, 25 (default) or 50 cm counts as inside.
Each valid lap casts one vote. Orange marks disagreements. Tap a question mark once
to include or twice to exclude. Corrections stay in memory and are absent from JSON.
The comparison uses the displayed monitoring snapshot. Empty or missing masks
are unknown. Check hardware and software zone warnings before interpreting the result.
Corner alignment remains unverified. This preview cannot apply settings.

### Private replay without Home Assistant

For a standalone file run `node tools/walk-offline.mjs > /tmp/fp400.html`.
Open it in a browser and select the exported JSON. The proposal always uses the
whole trace. The time slider controls only the trajectory. The offline viewer
has no current monitoring mask or zone information.

For the trajectory alone, use the local replay server below.


With Node.js 22, run the following from the repository root on the computer where you will view the recording.

```sh
node tools/walk-replay.mjs
```

Open the printed loopback URL, choose a file and press Play or scrub the timeline. Stop the local viewer with
Ctrl+C. It serves only the page and the card script. Your browser reads the file locally.
Schema version 1 includes the grid dimensions, mount, relative milliseconds, lap, segment, temporary target
number, centimetre coordinates, row, column and rejection reason where applicable. A missing reason indicates
an accepted position. The trace can reveal a floor plan. Keep it private, outside Git, including issue attachments.
Only use synthetic data for public reports and fixtures.

### Testing Walk & Map

Run `node --test tests/walk-map.test.mjs` with Node.js 22 and Python 3 for cell parity. No npm dependencies are needed.
For touch and download checks, install Playwright in an isolated Python environment and run:

```sh
python -m pip install playwright==1.56.0
python -m playwright install chromium
python tests/walk-browser.py
```

The browser smoke test uses synthetic Home Assistant state at 390 and 1100 pixels. It requires no credentials.
To roll back, export any needed trace and restore the previous card module, then reload the frontend.
No radar settings or database migrations are involved.

## Development

Tests run inside a Home Assistant core checkout so they can reuse the Matter test fixtures:

```
ln -s $PWD/custom_components/aqara_fp400 <core>/tests/testing_config/custom_components/aqara_fp400
cp tests/test_integration.py <core>/tests/components/matter/test_zz_aqara_fp400.py
cd <core> && pytest tests/components/matter/test_zz_aqara_fp400.py
```

The `aqara_presence_fp400` node fixture referenced by the tests is part of the Home Assistant change that adds the
FP400 entities to the Matter integration.

## License

MIT, see [LICENSE](LICENSE). Attribution and fork maintenance: [NOTICE.md](NOTICE.md).
