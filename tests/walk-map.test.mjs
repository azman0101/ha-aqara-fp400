import test from "node:test";
import assert from "node:assert/strict";
import { WalkRecorder, parseWalk, walkPaths, walkPoint } from "../custom_components/aqara_fp400/www/aqara-fp400-zone-card.js";

const time = n => new Date(1700000000000 + n * 500).toISOString();
const target = (id = 987654, x = 25) => ({ id, x, y: 120, row: 2, col: 7, type: "person", zones: ["private"] });
function stable(w, start = 0, id) {
  for (let i = 0; i < 4; i++) w.observe(time(start + i), [target(id, 25 + i)]);
}
const replay = w => parseWalk(JSON.stringify(w.snapshot()));

test("wait for a stable target, deduplicate frames and export relative values only", () => {
  const w = new WalkRecorder("left_corner");
  stable(w);
  w.observe(time(3), [target()]);
  const data = replay(w);
  assert.deepEqual(data.samples.map(s => s.reason), ["waiting", "waiting", undefined, undefined]);
  assert.deepEqual(data.samples.map(s => s.ms), [0, 500, 1000, 1500]);
  assert.doesNotMatch(JSON.stringify(data), /987654|private|1700000000000|T\d\d:/);
  assert.equal(walkPaths(data, 999).line, "");
  assert.match(walkPaths(data).line, /^M[^L]+L/);
});

test("ambiguity and ID changes require explicit confirmation", () => {
  for (const targets of [[target(4)], [target(), target(4)]]) {
    const w = new WalkRecorder("wall");
    stable(w);
    w.observe(time(4), targets);
    assert.equal(w.status, targets.length === 2 ? "ambiguous" : "changed");
    stable(w, 5, 4);
    assert.equal(w.samples.length, 5);
    w.resume(time(8));
    stable(w, 9, 4);
    assert.equal(walkPaths(replay(w)).line.match(/M/g).length, 2);
  }
});

test("gaps, missing targets and malformed frames break the path", () => {
  for (const [stamp, frame, reason] of [
    [time(4), [], "missing"], [time(4), [{...target(), type:"fan"}], "missing"],
    [time(4), [target(undefined, 900)], "outside"], [time(4), [target(undefined, 250)], "jump"],
    [time(4), [target(undefined, NaN)], "invalid"], [time(2), [target()], "late"],
    ["invalid", [target()], "late"],
  ]) {
    const w = new WalkRecorder("right_corner");
    stable(w);
    w.observe(stamp, frame);
    assert.equal(w.samples.at(-1).reason, reason);
    stable(w, 5);
    assert.equal(replay(w).samples.at(-1).segment, 2);
  }
  const w = new WalkRecorder("wall");
  stable(w);
  stable(w, 8);
  assert.equal(w.segment, 2);
});

test("pausing and laps never bridge paths, last lap can be replaced", () => {
  const w = new WalkRecorder("wall");
  stable(w);
  w.pause();
  w.observe(time(4), [target()]);
  w.resume(time(4));
  stable(w, 5);
  w.pause("finished");
  w.resume(time(8), true);
  stable(w, 9);
  assert.equal(w.segment, 3);
  w.pause();
  w.discardLap();
  w.resume(time(12), true);
  stable(w, 13);
  assert.equal(replay(w).samples.at(-1).lap, 2);
});

test("mount and signed coordinates, raw observations remain unchanged", () => {
  assert.deepEqual(walkPoint(0, -50, "ceiling"), [8, 7]);
  assert.equal(walkPoint(0, -50, "wall"), null);
  const w = new WalkRecorder("ceiling");
  stable(w);
  assert.match(walkPaths(replay(w), Infinity, true).line, / 5.6/);
  assert.equal(w.samples[0].y, 120);
});

test("reject malformed replay input and inconsistent segments", () => {
  const w = new WalkRecorder("wall");
  stable(w);
  const d = replay(w);
  for (const v of [{}, {...d, rows: 16}, {...d, mount:"invalid"}, {...d, samples:[]},
    {...d, samples:[{...d.samples[3], segment:0}]}, {...d, samples:[...d.samples, d.samples[0]]}]) {
    assert.throws(() => parseWalk(JSON.stringify(v)));
  }
});

test("no recording during a disconnect or on replay of stale observations", () => {
  const w = new WalkRecorder("wall");
  stable(w);
  w.pause("offline");
  stable(w, 4);
  assert.equal(w.samples.length, 4);
  w.resume(time(7));
  stable(w, 4);
  assert.equal(w.samples.length, 4);
  stable(w, 8);
  assert.ok(walkPaths(replay(w)).breaks);
});

test("capture stays bounded even if left running", () => {
  const w = new WalkRecorder("wall");
  for (let i = 0; i < 7300; i++) w.observe(time(i), [target()]);
  assert.equal(w.status, "limit");
  assert.equal(replay(w).samples.length, 7200);
});
