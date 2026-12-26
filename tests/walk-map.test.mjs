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

import {walkCells, walkPreview} from "../custom_components/aqara_fp400/www/aqara-fp400-zone-card.js";

const square = [[2,2],[8,2],[8,8],[2,8],[2,2]];
function lap(poly=square, lap=1, n=10) {
  const samples = [];
  for (let i=1; i<poly.length; i++) {
    for (let j=i===1 ? 0 : 1; j<=n; j++) {
      const [x,y] = poly[i].map((v,k) => poly[i-1][k]+(v-poly[i-1][k])*j/n);
      samples.push({x:(8-x)*50,y:y*50,ms:samples.length*500,lap,target:1,segment:lap});
    }
  }
  return samples;
}
const preview = (samples,margin=0) => walkPreview({mount:"left_corner",samples},margin);
test("raster uses cell centres, Euclidean margins and native bounds", () => {
  assert.equal(preview(lap()).cells.size,36);
  assert.equal(preview(lap(),25).cells.size,60);
  assert.equal(preview(lap(),50).cells.size,64);
  assert.equal(walkCells([[0,0],[16,0],[16,20],[0,20]],50).size,320);
  assert.equal(walkCells([[0.5,0.5],[1.5,0.5],[1.5,1.5],[0.5,1.5]],0).size,4);
  assert.throws(() => preview(lap(),100));
});
test("L-shaped walk preserves recess", () => {
  const result = preview(lap([[2,2],[8,2],[8,5],[5,5],[5,8],[2,8],[2,2]]));
  assert.equal(result.cells.size,27);
  assert.ok(!result.cells.has(6*16+6));
});
test("gaps, interruptions, identity changes and impossible speeds cannot vote", () => {
  for (const change of [{ms:6001},{ms:5100,x:180},{target:2},{reason:"ambiguous"},{reason:"changed"},{x:500}]) {
    const samples = lap();
    Object.assign(samples[9],change);
    assert.equal(preview(samples).results[0].error,"gap");
  }
  assert.throws(() => walkPreview({mount:"ceiling",samples:lap()}));
});
test("open, short, flat and crossed loops rejected", () => {
  assert.equal(preview(lap().slice(0,-4)).results[0].error,"open");
  assert.equal(preview(lap(square,1,4)).results[0].error,"short");
  assert.equal(preview(lap([[2,2],[8,2],[2,2]])).results[0].error,"flat");
  assert.equal(preview(lap([[2,2],[8,8],[8,2],[2,8],[2,2]])).results[0].error,"cross");
  assert.equal(preview(lap().slice(0,-2)).count,1);
});
test("one vote per valid lap, explicit ties, no bias from duration", () => {
  const small = lap([[2,2],[6,2],[6,6],[2,6],[2,2]],2,40);
  const two = [...lap(),...small,...lap(square,3).slice(0,4)];
  const p = preview(two);
  assert.deepEqual([p.count,p.cells.size,p.ties.size],[2,16,20]);
  const three = preview([...two,...lap(square,4)]);
  assert.deepEqual([three.cells.size,three.ties.size,three.disputed.size],[36,0,20]);
});

import {spawnSync} from "node:child_process";
import {walkNativeCell} from "../custom_components/aqara_fp400/www/aqara-fp400-zone-card.js";

test("native cell parity with Python across signed values, ties and ceiling offset", () => {
  const script = `
import runpy, json
cell = runpy.run_path("custom_components/aqara_fp400/const.py")["cell_from_position"]
print(json.dumps([[x,y,c,cell(x,y,ceiling=c)] for c in (False,True)
    for x in range(-399,401) for y in ([-400,-351,-350,-1,0,49,50,399] if c else [0,49,50,999])]))
`;
  const result = spawnSync("python3",["-B","-c",script],{encoding:"utf8"});
  assert.equal(result.status,0,result.stderr);
  for (const [x,y,ceiling,expected] of JSON.parse(result.stdout)) {
    assert.deepEqual(walkNativeCell(x,y,ceiling ? "ceiling" : "left_corner"),expected);
  }
  assert.equal(walkNativeCell(-400,0,"wall"),null);
  assert.equal(walkNativeCell(0,-1,"right_corner"),null);
});

import {readFileSync} from "node:fs";

test("public offline viewer matches the generator byte for byte", () => {
  const built = spawnSync(process.execPath, ["tools/walk-offline.mjs"]);
  assert.equal(built.status, 0, built.stderr.toString());
  assert.ok(built.stdout.equals(readFileSync("docs/walk-map/viewer.html")),
    "Refresh with node tools/walk-offline.mjs > docs/walk-map/viewer.html");
});

test("public review fixtures reproduce the documented outcomes", () => {
  for (const [name, sizes, ties] of [
    ["l", [95, 140, 145], [0, 0, 0]],
    ["tie", [16, 32, 36], [20, 28, 28]],
    ["open", [0, 0, 0], [0, 0, 0]],
  ]) {
    const data = parseWalk(readFileSync("docs/walk-map/synthetic-" + name + ".json", "utf8"));
    for (const s of data.samples) {
      assert.deepEqual(walkNativeCell(s.x, s.y, data.mount), [s.row, s.col]);
    }
    for (const [i, margin] of [0, 25, 50].entries()) {
      const result = walkPreview(data, margin);
      assert.equal(result.cells.size, sizes[i]);
      assert.equal(result.ties.size, ties[i]);
      if (name === "open") assert.equal(result.results[0].error, "open");
      else assert.equal(result.count, name === "tie" ? 2 : 1);
    }
  }
});

test("short losses are bridged, rejected ends are ignored", () => {
  const missing = s => ({ms:s.ms, lap:s.lap, segment:s.segment, reason:"missing"});
  const holed = lap();
  holed[9] = missing(holed[9]);
  holed[10].reason = holed[11].reason = "waiting";
  assert.equal(preview(holed).cells.size, 36);
  const ends = lap();
  const tail = {ms:ends.at(-1).ms + 500, lap:1, segment:1, reason:"missing"};
  assert.equal(preview([missing(ends[0]), ...ends.slice(1), tail]).cells.size, 36);
  const lost = lap();
  for (const i of [9,10,11]) lost[i] = missing(lost[i]);
  assert.equal(preview(lost).results[0].error, "gap");
});

test("a recorded pause within the limits does not void the lap", () => {
  const w = new WalkRecorder("wall");
  const at = n => new Date(1700000000000 + n * 500).toISOString();
  const frames = lap().map(s => ({id:1, type:"person", x:s.x, y:s.y, row:2, col:8}));
  frames.forEach((f, i) => {
    if (i === 20) { w.pause(); w.resume(at(i)); return; }
    w.observe(at(i), [f]);
  });
  assert.equal(walkPreview(w.snapshot(), 0).count, 1);
});

test("walking past the start is trimmed before the crossing check", () => {
  for (const beyond of [0.5, 1, 1.5, 2.4]) {
    const samples = lap();
    const end = samples.at(-1);
    for (let i = 1; i <= Math.ceil(beyond * 2); i++) {
      const col = 2 + beyond * i / Math.ceil(beyond * 2);
      samples.push({...end, x:(8-col)*50, ms:end.ms + i*500});
    }
    assert.equal(preview(samples).cells.size, 36, "beyond " + beyond);
  }
});

test("ambiguity and target changes only void a lap when a later position would bridge them", () => {
  for (const reason of ["ambiguous", "changed"]) {
    const rejected = s => ({ms:s.ms + 250, lap:1, segment:1, reason, target:reason === "changed" ? 2 : undefined});
    const done = lap();
    const complete = preview([...done, rejected(done.at(-1))]);
    assert.deepEqual([complete.count, complete.cells.size], [1, 36], reason);
    const open = lap().slice(0, -4);
    const unfinished = preview([...open, rejected(open.at(-1))]);
    assert.deepEqual([unfinished.count, unfinished.results[0].error], [0, "open"], reason);
    const between = lap();
    between.splice(20, 0, rejected(between[19]));
    assert.equal(preview(between).results[0].error, "gap", reason);
  }
});

import {suggestedZones, relatedEntity} from "../custom_components/aqara_fp400/www/aqara-fp400-zone-card.js";

function registry(entries) {
  const states = {}, entities = {};
  for (const [id, device_id, attributes, platform="aqara_fp400"] of entries) {
    states[id] = {attributes};
    entities[id] = {device_id, platform};
  }
  return {states, entities};
}

test("zone suggestions follow the selected FP400, even when translated", () => {
  const zones = {zones:[],max_zones:8};
  const h = registry([
    ["sensor.unrelated_zones","X",zones,"other"],
    ["sensor.one_zones","A",zones],
    ["sensor.plan","B",zones],
    ["sensor.positions","B",{targets:[]}],
    ["switch.incomplete","C",{}],
  ]);
  assert.equal(suggestedZones(h),null);
  assert.equal(suggestedZones(h,"sensor.unrelated_zones"),null);
  assert.equal(suggestedZones(h,"sensor.positions"),"sensor.plan");
  assert.equal(suggestedZones(h,"switch.incomplete"),null);
  assert.equal(relatedEntity(h,{entity:"sensor.plan"},"targets"),"sensor.positions");
  assert.equal(relatedEntity(h,{entity:"sensor.one_zones"},"targets"),null);
});

test("ambiguous roles require explicit same-device selection", () => {
  const h = registry([
    ["sensor.plan","A",{zones:[],max_zones:8}],
    ["sensor.a","A",{targets:[]}], ["sensor.b","A",{targets:[]}],
    ["sensor.c","B",{targets:[]}], ["number.a","A",{unit_of_measurement:"mm"}],
  ]);
  const config = {entity:"sensor.plan"};
  assert.equal(relatedEntity(h,config,"targets"),null);
  assert.equal(relatedEntity(h,{...config,targets_entity:"sensor.b"},"targets"),"sensor.b");
  assert.equal(relatedEntity(h,{...config,targets_entity:"sensor.c"},"targets"),null);
  assert.equal(relatedEntity(h,{...config,targets_entity:"number.a"},"targets"),null);
  assert.equal(relatedEntity(h,config,"install_height"),"number.a");
  assert.equal(relatedEntity(h,config,"regions"),null);
});

test("legacy names remain usable without attributes and never override a known mismatch", () => {
  const h = registry([
    ["sensor.a_zones","A",{}], ["sensor.a_regions","B",{}],
    ["sensor.a_tracked_people","A",{}], ["select.a_side_install","A",{}],
  ]);
  const config = {entity:"sensor.a_zones"};
  assert.equal(relatedEntity(h,config,"regions"),null);
  assert.equal(relatedEntity(h,config,"targets"),"sensor.a_tracked_people");
  assert.equal(relatedEntity(h,config,"side_install"),"select.a_side_install");
});

import {AqaraFp400ZoneCard} from "../custom_components/aqara_fp400/www/aqara-fp400-zone-card.js";

function regionCard() {
  const c = new AqaraFp400ZoneCard();
  c._config = {entity:"sensor.a_zones"};
  c._mode = "monitoring";
  c._hass = registry([
    ["sensor.a_zones","A",{zones:[],max_zones:8}],
    ["sensor.a_regions","A",{regions:{monitoring:[[0,0],[0,1]], entry_exit:[]}}],
  ]);
  const sensor = c._hass.states["sensor.a_regions"];
  sensor.state = "1";
  c._runService = async () => assert.fail("unexpected region write");
  return {c, sensor};
}

test("unreadable masks never seed a blank edit, including direct save calls", async () => {
  for (const raw of [null,undefined,[],[null],[[0,16]],[[20,0]],[[-1,0]],[[1,2.1]]]) {
    const {c,sensor} = regionCard();
    sensor.attributes.regions.monitoring = raw;
    c._paintRegion(17,true);
    assert.ok(!c._regionEdit);
    await c._saveRegion();
  }
  const {c} = regionCard();
  assert.equal(c._startRegionEdit("entry_exit").size,0);
});

test("recheck sensor identity, mask content and availability before sending a draft", async () => {
  for (const change of [
    (c,s) => { s.state = "unavailable"; },
    (c,s) => { s.attributes.regions.monitoring = [[0,0],[0,2]]; },
    (c,s) => { s.attributes.pending = {monitoring:true}; },
    (c,s) => { s.attributes.error = {monitoring:"failed"}; },
    c => { c._hass.connected = false; },
    c => { delete c._hass.states["sensor.a_regions"]; },
    c => { c._hass.entities["sensor.a_regions"].device_id = "B"; },
  ]) {
    const {c,sensor} = regionCard();
    c._paintRegion(17,true);
    assert.equal(c._regionEdit.cells.size,3);
    change(c,sensor);
    assert.equal(c._canEditRegion("monitoring"),false);
    await c._saveRegion();
  }
});

import {walkFragments, manualContour} from "../custom_components/aqara_fp400/www/aqara-fp400-zone-card.js";

test("a blind corner requires explicit manual repair and never becomes a vote", () => {
  const raw = readFileSync("docs/walk-map/synthetic-gap.json","utf8");
  const data = parseWalk(raw);
  assert.equal(walkPreview(data).count, 0);
  const parts = walkFragments(data, 1);
  assert.equal(parts.length, 2);
  assert.equal(manualContour(parts, [], 0).error, "gap");
  assert.equal(manualContour(parts, [[[13,8]]], 0).cells.size, 95);
  const crossed = manualContour(parts, [[[1,10]]], 0);
  assert.ok(crossed.crossed && crossed.cells.size > 0);
  assert.equal(manualContour([parts[0],parts[1].slice(0,4)], [[]], 0).error, "open");
  assert.equal(walkPreview(data).count, 0);
  assert.deepEqual(data, JSON.parse(raw));
});

test("every break needs its own confirmation even with an unchanged ID", () => {
  const data = parseWalk(readFileSync("docs/walk-map/synthetic-l.json","utf8"));
  for (const s of data.samples) s.segment = s.ms < 5000 ? 1 : s.ms < 15000 ? 2 : 3;
  const parts = walkFragments(data, 1);
  assert.equal(parts.length, 3);
  assert.equal(manualContour(parts, [[]], 0).error, "gap");
  assert.equal(manualContour(parts, [[],[]], 0).cells.size, 95);
});

test("a frozen leftover track does not block resuming under a new ID", () => {
  const at = (id, x, points) => ({...target(id, x), dynamic_points: points, micro_motion_points: points});
  const run = (leftover) => {
    const w = new WalkRecorder("wall");
    for (let i = 0; i < 4; i++) w.observe(time(i), [at(1, 25 + i, 20)]);
    w.observe(time(16), [leftover(16), at(2, 60, 20)]);
    const first = w.status;
    w.resume(time(16));
    for (let i = 17; i < 21; i++) w.observe(time(i), [leftover(i), at(2, 60 + i, 20)]);
    return [first, w.status, w.segment, w.samples.at(-1).reason];
  };
  assert.deepEqual(run(() => at(1, 28, 0)), ["changed", "recording", 2, undefined]);
  // A second person who moves, or still returns radar points, remains ambiguous.
  assert.deepEqual(run(i => at(1, 28 + i, 0)).slice(0, 2), ["ambiguous", "ambiguous"]);
  assert.deepEqual(run(() => at(1, 28, 20)).slice(0, 2), ["ambiguous", "ambiguous"]);
  // Someone never seen alone is never ignored.
  assert.deepEqual(run(() => at(3, 28, 0)).slice(0, 2), ["ambiguous", "ambiguous"]);
});

test("a wobbling path that crosses itself still gives its enclosed area", () => {
  const corners = [[3,2],[13,2],[13,12],[3,12],[3,2]], path = [];
  for (let k = 1; k < corners.length; k++) for (let j = 0; j < 20; j++) {
    const back = j % 5 === 4 ? j - 3 : j, side = j % 2 ? 0.1 : -0.1;
    path.push(corners[k].map((v,d) => corners[k-1][d] + (v-corners[k-1][d])*back/20 + side));
  }
  path.splice(10, 0, [9,2], [9,3.5], [8,1]); // hesitation at the wall
  path.push([3,2.5]);
  const inner = manualContour([path], [], 0);
  assert.equal(inner.crossed, true);
  for (let i = 0; i < 320; i++) {
    const x = i%16, y = i>>4;
    if (x >= 4 && x <= 11 && y >= 3 && y <= 10) assert.ok(inner.cells.has(i), `${x},${y}`);
    if (x < 2 || x > 13 || y < 1 || y > 12) assert.ok(!inner.cells.has(i), `${x},${y}`);
  }
  // Ends too far apart: one more link closes the loop.
  const open = path.slice(0, 70);
  assert.equal(manualContour([open], [], 0).error, "open");
  assert.ok(manualContour([open], [[]], 0).cells.size > 0);
  assert.equal(manualContour([[[3,2],[9,2],[3,2]]], [], 0).error, "flat");
});

test("a confirmed target is followed among other people until its ID is lost", () => {
  const w = new WalkRecorder("wall");
  stable(w, 0, 1);
  w.observe(time(4), [target(1, 30), target(2, 90)]);
  assert.equal(w.status, "ambiguous");
  w.resume(time(4), false, 1);
  for (let i = 5; i < 9; i++) w.observe(time(i), [target(2, 90 + i), target(1, 30 + i)]);
  assert.equal(w.status, "recording");
  assert.deepEqual([w.segment, w.samples.at(-1).target, w.samples.at(-1).x], [2, 1, 38]);
  w.observe(time(9), [target(2, 99)]);
  assert.equal(w.status, "changed");
  parseWalk(JSON.stringify(w.snapshot()));
  // A different lone person right after confirming is not accepted silently.
  w.resume(time(9), false, 1);
  w.observe(time(10), [target(2, 99)]);
  assert.equal(w.status, "changed");
});
