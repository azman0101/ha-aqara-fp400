# Changelog

Releases of the azman0101 fork. Earlier versions are
[RAR/ha-aqara-fp400](https://github.com/RAR/ha-aqara-fp400) releases.

## 1.3.10b4 (pre-release)

- Walk & Map is laid out in three steps: walk, link, check. One main action is shown at a time. Statistics, export and extra laps move to **Details and options**.
- After an interrupted lap, the linking step opens directly. **Link everything straight** confirms all remaining links at once, and one undo reverts them.
- Leaving a draft with confirmed links asks first. The recorded walk is kept. Nothing is written to the radar.

## 1.3.10b3 (pre-release)

- Walk & Map follows the target you confirm and ignores other people and leftover tracks until its ID disappears. With several targets, choose yours by distance and movement.
- A manual draft no longer fails when the walk crosses itself: its outer outline is used. A loop that ends away from its start can be closed with one more link. The card states the result, or why the path was rejected.

## 1.3.10b2 (pre-release)

- Walk & Map no longer pauses again after each confirmation when the radar keeps the old, frozen track of a walker who left and came back. The new ID still needs one confirmation.
- The resume button is hidden during tracking loss, when there is no target to confirm. Progress towards three stable observations is shown.

## 1.3.10b1 (pre-release)

- Walk & Map can resume after a tracking loss: earlier segments are kept and the card waits for fresh positions.
- When no automatic lap qualifies, a separate local draft can link the segments of a split lap. Each link is confirmed by hand. Unobserved segments are drawn dashed.
- Preview only: nothing is written to the radar. Physical verification is still outstanding.

## 1.3.9

- The Home Assistant card picker can suggest the zone card for the selected FP400. Renamed or translated sensors and installation controls are discovered on the same device.
- Region editing is read-only if the card cannot verify the source mask. Missing, ambiguous or mismatched sensors no longer seed empty edits. If the reported mask changes while you draw, discard the draft and check the new mask before retrying.
- The standalone Walk & Map viewer has been regenerated. Perimeter proposals remain local previews. Physical corner calibration is still required before device application.
- Added Hassfest and HACS checks and weekly GitHub Actions dependency updates.

## 1.3.8

- Walk & Map now previews the monitoring perimeter after a walk. Compare multiple laps, choose a 0, 25 or 50 cm margin, and resolve disputed cells locally.
- Short tracking gaps and small overshoots at the start point are tolerated within documented limits. The card still asks before discarding an exported walk.
- Try the standalone offline viewer and three synthetic walks in [the review kit](docs/walk-map/README.md).
- Preview only. No perimeter is written to the radar. Ceiling mounts remain capture-only. Physical corner calibration is still required before step 3.

## 1.3.7

- Keep the existing aqara_fp400 domain, entity registrations and services.
- Include software zones, target hold, ceiling support, last-motion restoration and
  Walk & Map capture (step 1 only) from the fork since 1.3.6.
- Add an optional radar card and improve visibility of overlapping boundary lines.
- Add Dutch, German, Spanish, Basque and Turkish translations.
- Clear obsolete fabric warnings. Actual read failures still appear in the logs.

## 1.3.6

- Position updates are limited to two per second. While someone moves, the device
  streams about 7 frames per second, and each one rewrote the tracked people sensor
  (and the target x/y sensors when enabled), adding rows to the Recorder database.
  Now the first frame is shown at once, later frames within 0.5 s are merged, and the
  write at the end of the interval always carries the latest frame, so the card stays
  live and never ends on a stale position. Forgetting a target and clearing an empty
  room still update immediately.

## 1.3.5

- The zone card now draws corner-mounted sensors in their corner. It looked for
  `select.<name>_radar_side_install`, but Home Assistant names that entity
  `select.<name>_radar_side_install_position` (from "Side install position"), so the
  sensor was always drawn as wall-mounted unless `mount:` was set in the card. The old
  name is still tried as a fallback. README entity names corrected.
- After updating, reload the dashboard: the new version number makes browsers fetch
  the new card.

## 1.3.4

- The integration has its own icon, shipped in `custom_components/aqara_fp400/brand/`
  (`icon.png` 256×256 and `icon@2x.png` 512×512). Home Assistant 2026.10 and later
  serve brand images from a custom integration's `brand` folder, so the icon shows
  on the integration and device pages without a change to the `home-assistant/brands`
  repository. Logos and dark variants fall back to the same icon.

## 1.3.3

The integration was nearly silent when something was wrong. It now says why:

- **Repairs:** a warning appears under Settings → System → Repairs when the FP400 is
  controlled through a Matter fabric with vendor ID 0x134B (the Home Assistant
  Matter Server add-on's default). The FP400 refuses its zones, regions, settings
  and position stream from that fabric. The warning explains that every device must
  be commissioned again after changing the vendor ID; restarting the server is not
  enough.
- **Diagnostics:** the integration can now download diagnostics: Matter nodes with
  their vendor and product IDs, whether each is recognised as an FP400, the fabric
  vendor ID, the sensor's state and its vendor-cluster attributes. No serial numbers
  or zone names.
- **Warnings without debug logging:** when no FP400 is found on the Matter server
  (listing the nodes it does see), and the first time reading the zones from the
  device fails (naming the fabric vendor ID). A later success is logged once.
- README: new Troubleshooting section.

## 1.3.2

Fixes found while reviewing the integration for this fork. Not sent upstream yet:
they will be proposed once validated on a live installation.

- A `MotionDetected` code the integration does not know (for example one added by
  a firmware update) no longer breaks the last motion sensors. They show
  `unrecognized` instead, and the raw code is logged once as a warning. Before,
  the value fell outside the sensors' enum options, so Home Assistant refused to
  write the state and the entities notified after it in the same update were
  skipped too.
- The `"rows,cols"` cell format of `set_zones` and `set_region` now rejects
  reversed ranges (`"10-5,0-15"`), out-of-grid ranges and malformed specs
  (missing comma, `"1-"`) with a clear error. Before, a reversed range silently
  gave no cells, and for the monitoring region no cells means the whole grid.

## 1.3.1

Same code as upstream 1.3.0. Fork maintenance only:

- `manifest.json` points `codeowners`, `documentation` and `issue_tracker` to the
  azman0101 fork.
- `NOTICE.md` credits Andrew Rankin (@RAR) as the original author and states the
  fork's maintenance. A copy of `LICENSE` and `NOTICE.md` is in
  `custom_components/aqara_fp400`, so the folder HACS downloads carries them.
- The README installs from the fork and links to the new `docs/INSTALL.md`, which
  explains how to switch between RAR's repository and this fork in HACS without
  losing entities, zone names or history.

After updating, restart Home Assistant. Publish a `v1.3.1` GitHub release so HACS
offers the update.
