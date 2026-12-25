# Upstream review for fork 1.3.7

Fork afea079 vs RAR d7c7fa3. Reproduce with `git log --reverse afea079..d7c7fa3`
after fetching both histories. 58 upstream-only commits, 28 fork-only commits.
A trial merge reported 21 conflicting paths. Compare final files across the two
domain directories, since equivalent changes have different commit hashes.

Keep `aqara_fp400` and the existing registry, resource URLs and services.
A rename would require migrating config entries, unique IDs, resource URLs,
dashboard calls and automation references. Upstream migration may mistake this
fork for a legacy install. Run only one implementation. Reconsider a rename
only after a reversible registry migration has been tested on a copy.
Retain the fork's stream throttling, diagnostics and Walk & Map recorder.
The radar display is optional. No dashboard is replaced.

| Upstream | Subject | Disposition |
|---|---|---|
| [f3b217a](https://github.com/RAR/ha-aqara-fp400/commit/f3b217a) | 1.3.1: regions revert to the device's value on a failed write, unknown motion codes, cell-spec validation | Covered by existing motion handling, install settings, target decoding, labels or icon |
| [f26c9d1](https://github.com/RAR/ha-aqara-fp400/commit/f26c9d1) | 1.3.2: the card finds the side-install select by its real entity ID | Covered by existing motion handling, install settings, target decoding, labels or icon |
| [a57ce35](https://github.com/RAR/ha-aqara-fp400/commit/a57ce35) | Add the integration icon (1.3.3) | Covered by existing motion handling, install settings, target decoding, labels or icon |
| [282fc8c](https://github.com/RAR/ha-aqara-fp400/commit/282fc8c) | Report the target type and SNR of tracked targets (1.3.4) | Covered by existing motion handling, install settings, target decoding, labels or icon |
| [27c98b4](https://github.com/RAR/ha-aqara-fp400/commit/27c98b4) | Decode targets per Aqara's official struct (1.3.5) | Covered by existing motion handling, install settings, target decoding, labels or icon |
| [5265d4e](https://github.com/RAR/ha-aqara-fp400/commit/5265d4e) | Call the zone flag what it is: proximity detection (1.3.6) | Covered by existing motion handling, install settings, target decoding, labels or icon |
| [6f336e2](https://github.com/RAR/ha-aqara-fp400/commit/6f336e2) | Validate with hassfest and the HACS action | Separate CI review, keep pinned actions and fork metadata |
| [c1d9cff](https://github.com/RAR/ha-aqara-fp400/commit/c1d9cff) | Sort the manifest keys the way hassfest wants | Separate CI review, keep pinned actions and fork metadata |
| [d44c30b](https://github.com/RAR/ha-aqara-fp400/commit/d44c30b) | Send zone fields under both label sets so writes work on matterjs-server 1.5.6 | Covered by existing motion handling, install settings, target decoding, labels or icon |
| [af8c9ef](https://github.com/RAR/ha-aqara-fp400/commit/af8c9ef) | Accept the errorCode label in zone command responses | Covered by existing motion handling, install settings, target decoding, labels or icon |
| [3f4d295](https://github.com/RAR/ha-aqara-fp400/commit/3f4d295) | Name the target tracking fields as Aqara defines them | Covered by existing motion handling, install settings, target decoding, labels or icon |
| [6383578](https://github.com/RAR/ha-aqara-fp400/commit/6383578) | README: #1269 shipped in server 1.6.0; note the planned 1.2.0.6 vendor ID change | Adapt server and firmware guidance, retire blanket repair |
| [cf3ae1a](https://github.com/RAR/ha-aqara-fp400/commit/cf3ae1a) | Derive a target's activity from its dynamic point count | Covered by existing motion handling, install settings, target decoding, labels or icon |
| [0fbd3c4](https://github.com/RAR/ha-aqara-fp400/commit/0fbd3c4) | Rename the domain to aqara_fp400_matter and migrate existing setups | Skip upstream domain migration and upstream HACS instructions |
| [5d8d911](https://github.com/RAR/ha-aqara-fp400/commit/5d8d911) | Never touch the old aqara_fp400 folder or a foreign integration under it | Skip upstream domain migration and upstream HACS instructions |
| [665a0a2](https://github.com/RAR/ha-aqara-fp400/commit/665a0a2) | README: HACS needs a remove and re-download across the domain change | Skip upstream domain migration and upstream HACS instructions |
| [2ebd779](https://github.com/RAR/ha-aqara-fp400/commit/2ebd779) | Touch the old aqara_fp400 setup only when the old folder proves it is ours | Skip upstream domain migration and upstream HACS instructions |
| [269572e](https://github.com/RAR/ha-aqara-fp400/commit/269572e) | README: the integration is in the default HACS catalog | Skip upstream domain migration and upstream HACS instructions |
| [307e078](https://github.com/RAR/ha-aqara-fp400/commit/307e078) | Per-zone occupancy binary sensors (#16) | Covered by fork node and platforms |
| [887248d](https://github.com/RAR/ha-aqara-fp400/commit/887248d) | Zone card: distances in feet for US customary setups (#17) | Covered by fork editor and mapping |
| [36e4139](https://github.com/RAR/ha-aqara-fp400/commit/36e4139) | Add Dutch translation (#19) | Port translations without obsolete repair |
| [3743b86](https://github.com/RAR/ha-aqara-fp400/commit/3743b86) | Version 1.5.2 | Upstream release metadata only |
| [71d4013](https://github.com/RAR/ha-aqara-fp400/commit/71d4013) | Zone card: keep the imperial ruler on cell edges (#17) | Covered by fork editor and mapping |
| [da1af31](https://github.com/RAR/ha-aqara-fp400/commit/da1af31) | README: firmware 1.2.0.6 no longer needs the 0xFFF1 fabric | Adapt server and firmware guidance, retire blanket repair |
| [13c73b6](https://github.com/RAR/ha-aqara-fp400/commit/13c73b6) | Zone card: ceiling layout (#20) | Covered by fork editor and mapping |
| [4c94514](https://github.com/RAR/ha-aqara-fp400/commit/4c94514) | Ceiling mount: map tracked positions from the middle of the window (#20, #21) | Covered by fork editor and mapping |
| [c950fa8](https://github.com/RAR/ha-aqara-fp400/commit/c950fa8) | Retry setup when Matter unloads during the legacy-migration awaits (#23) | No migration awaits between loaded check and get_matter here |
| [325ef7c](https://github.com/RAR/ha-aqara-fp400/commit/325ef7c) | Zone card: optional crop to the monitored area (#24) | Covered by fork editor and mapping |
| [fefd2e6](https://github.com/RAR/ha-aqara-fp400/commit/fefd2e6) | Release 1.6.2 | Upstream release metadata only |
| [09a7eed](https://github.com/RAR/ha-aqara-fp400/commit/09a7eed) | Zone card: follow the Home Assistant language, add Dutch (#25) | Covered by fork editor and mapping |
| [1f276a2](https://github.com/RAR/ha-aqara-fp400/commit/1f276a2) | Release 1.6.3 | Upstream release metadata only |
| [2aafabe](https://github.com/RAR/ha-aqara-fp400/commit/2aafabe) | Forget zone enter/access events when the room empties (#26) | Covered by fork node and platforms |
| [c2881e0](https://github.com/RAR/ha-aqara-fp400/commit/c2881e0) | Add German translation (#27) | Port translations without obsolete repair |
| [c88e309](https://github.com/RAR/ha-aqara-fp400/commit/c88e309) | Release 1.6.4 | Upstream release metadata only |
| [c839c1e](https://github.com/RAR/ha-aqara-fp400/commit/c839c1e) | End the device's location stream when live tracking is switched off (#28) | Covered by fork node and platforms |
| [d00039b](https://github.com/RAR/ha-aqara-fp400/commit/d00039b) | Don't count approach events as zone presence (#29) | Covered by fork node and platforms |
| [a2f4ca9](https://github.com/RAR/ha-aqara-fp400/commit/a2f4ca9) | Release 1.6.5 | Upstream release metadata only |
| [9bf42d3](https://github.com/RAR/ha-aqara-fp400/commit/9bf42d3) | Software zones: rectangles in cm matched against tracked positions (#30) | Covered by fork node and platforms |
| [52150ab](https://github.com/RAR/ha-aqara-fp400/commit/52150ab) | Create dependabot.yml | Separate CI review, keep pinned actions and fork metadata |
| [9c40405](https://github.com/RAR/ha-aqara-fp400/commit/9c40405) | Dependabot: track GitHub Actions (the config had an empty ecosystem) | Separate CI review, keep pinned actions and fork metadata |
| [efa07a5](https://github.com/RAR/ha-aqara-fp400/commit/efa07a5) | Bump actions/checkout from 4 to 7 (#31) | Separate CI review, keep pinned actions and fork metadata |
| [8f3fba1](https://github.com/RAR/ha-aqara-fp400/commit/8f3fba1) | Software zones: optional `targets` setting to count every tracked target (#32) | Covered by fork node and platforms |
| [e38f962](https://github.com/RAR/ha-aqara-fp400/commit/e38f962) | Zone card: software zones outlined on every layer, snap grid, move and resize (#30) | Covered by fork editor and mapping |
| [cd53f60](https://github.com/RAR/ha-aqara-fp400/commit/cd53f60) | Release 1.7.1 | Upstream release metadata only |
| [e6ff1e7](https://github.com/RAR/ha-aqara-fp400/commit/e6ff1e7) | Zone card: snap menu on the Software layer (#35) (#36) | Covered by fork editor and mapping |
| [340654f](https://github.com/RAR/ha-aqara-fp400/commit/340654f) | Release 1.7.2 | Upstream release metadata only |
| [a6977e8](https://github.com/RAR/ha-aqara-fp400/commit/a6977e8) | Target hold: optionally keep the last positions after the device reports nobody (#33) (#34) | Covered by fork node and platforms |
| [ebae430](https://github.com/RAR/ha-aqara-fp400/commit/ebae430) | Release 1.7.3 | Upstream release metadata only |
| [d5e9aef](https://github.com/RAR/ha-aqara-fp400/commit/d5e9aef) | feat(i18n): Add Spanish translation (#38) | Port translations without obsolete repair |
| [406c17a](https://github.com/RAR/ha-aqara-fp400/commit/406c17a) | feat(i18n): Add Basque translation (#39) | Port translations without obsolete repair |
| [ff59cad](https://github.com/RAR/ha-aqara-fp400/commit/ff59cad) | Last motion sensors: keep the last event across restarts (#37) (#40) | Covered by fork node and platforms |
| [a508c37](https://github.com/RAR/ha-aqara-fp400/commit/a508c37) | Release 1.7.4 | Upstream release metadata only |
| [a37d39d](https://github.com/RAR/ha-aqara-fp400/commit/a37d39d) | feat(i18n): add Turkish translation (#41) | Port translations without obsolete repair |
| [ad596b3](https://github.com/RAR/ha-aqara-fp400/commit/ad596b3) | Add Aqara FP400 radar card (#42) | Port final radar card and outline fixes, opt-in stop |
| [bf8468d](https://github.com/RAR/ha-aqara-fp400/commit/bf8468d) | Release 1.8.0 | Upstream release metadata only |
| [3c88465](https://github.com/RAR/ha-aqara-fp400/commit/3c88465) | Let the radar card turn live tracking off again (#43) | Port final radar card and outline fixes, opt-in stop |
| [de10dfe](https://github.com/RAR/ha-aqara-fp400/commit/de10dfe) | Radar card: make the turn-off button opt-in (turn_off_button) | Port final radar card and outline fixes, opt-in stop |
| [d7c7fa3](https://github.com/RAR/ha-aqara-fp400/commit/d7c7fa3) | Release 1.8.1 | Upstream release metadata only |
