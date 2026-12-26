# Walk & Map · independent offline review

Review the perimeter preview in a desktop browser. No Home Assistant instance,
sensor, account, extension or package installation is needed for the manual checks.

## Run the kit

1. Download [viewer.html](viewer.html), [synthetic-l.json](synthetic-l.json),
   [synthetic-gap.json](synthetic-gap.json), [synthetic-tie.json](synthetic-tie.json) and [synthetic-open.json](synthetic-open.json)
   from the same commit using GitHub's **Download raw file** button. Keep the file extensions.
2. Disconnect from the network and open the saved HTML in a modern browser.
   GitHub's source preview will only show the code. For a network audit, open
   Developer Tools → Network before loading the page and check for HTTP requests.
3. Choose each JSON file in turn. Scroll below the replay slider for the proposal.
   The slider moves the trajectory through time. The proposal always uses every lap.
   The viewer has no live mask, so **Unknown monitoring** is expected.
4. Start with the default 25 cm margin. Compare with 0 and 50 cm before editing.
   Reload the sample to discard local changes. Keep real room recordings private.

## Expected results

Each count is the number of included cells before manual changes. A question mark
indicates a tie awaiting a decision. Tied cells are excluded from the count.

| Synthetic file | 0 cm | 25 cm | 50 cm |
|---|---:|---:|---:|
| L-shaped room | 95 | 140 | 145 |
| Two different squares | 16 included, 20 ties | 32 included, 28 ties | 36 included, 28 ties |
| Open walk | No proposal | No proposal | No proposal |

- **L shape.** At 0 cm the top rectangle covers 10 × 6 cells and the lower leg
  covers 5 × 7. Check that the missing corner stays outside. Tap a cell, change
  margin and dismiss the confirmation. The edit should remain. Confirm a second
  change to discard the edit and recalculate.
- **Two squares.** At 0 cm the 4 × 4 square lies inside the 6 × 6 square. Each
  lap carries one vote. Tap a question mark once to include, again to exclude.
  Either choice resolves one tie. The other 19 remain unresolved.
- **Blind spot (synthetic-gap.json).** Expect no automatic proposal after four seconds
  of missing positions followed by a new target ID. The linking step opens directly.
  Tap the missing bend 13 cells from the left and 8 down from the top. Undo, repeat
  and confirm. Expect 95 cells at 0 cm. Leaving the draft removes the proposal.
- **Open walk.** The trace stays visible. Expect an open-loop warning and no
  proposal grid, even immediately after a valid sample. The manual action can
  close the loop with one link.

## Verify the files against the code

The [generator](../../tools/walk-offline.mjs) embeds the shipped zone card and
replay page. The [fixture generator](../../tools/walk-fixtures.py) takes only
hard-coded synthetic vertices. From the repository root in a disposable checkout
use Node.js 22 and Python 3.11 or newer.

```sh
node --test tests/walk-map.test.mjs
python3 tools/walk-fixtures.py
git diff --exit-code -- docs/walk-map
```

The Node suite checks the HTML byte for byte, the sample outcomes and the
Python/JavaScript coordinate conversions. To refresh the HTML after changing the
card, run `node tools/walk-offline.mjs > docs/walk-map/viewer.html` and review the diff.

For automated browser checks, follow the [Playwright setup](../../README.md#testing-walk--map).
Then run `python3 tests/walk-offline.py`. Chromium opens the distributed HTML with
networking disabled at 390 and 1100 px. This is separate from the Node CI job.

## What to report

Include the commit SHA, browser version, sample filename, margin, action,
expected and observed counts, and any unexpected requests. Share synthetic
screenshots only. The kit tests geometry and interaction. It cannot establish
physical corner alignment, read current zones or change a radar. Physical
calibration remains required before step 3.
