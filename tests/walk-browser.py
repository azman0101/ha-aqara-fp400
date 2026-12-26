"""Run directly with Python Playwright, Chromium and Node.js 22. Synthetic data only."""
import json
import os
from pathlib import Path
import subprocess

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
MOCK = """
() => {
  const card = document.createElement("aqara-fp400-zone-card");
  document.body.replaceChildren(card);
  const zone = "sensor.test_zones";
  const people = "sensor.test_tracked_people";
  const states = {};
  const set = (key, state, attributes = {}) => { states[key] = {state, attributes}; };
  set(zone, "0", {zones: [], grid_cols: 16, grid_rows: 20});
  set("sensor.test_regions", "1", {regions:{monitoring:Array.from({length:320},(_,i)=>[i>>4,i%16])}});
  set("select.test_install_mode", "side_mount");
  set("select.test_side_install_position", "left_corner");
  set("select.test_coordinate_reverse", "auto");
  set("number.test_install_height", "2000");
  window.writes = [];
  const entity = {device_id:"test"};
  const hass = {
    language: "fr", states, entities:{[zone]:entity, [people]:entity, "sensor.test_regions":entity},
    callService: (...args) => window.writes.push(args),
  };
  card.setConfig({entity:zone, crop:true});
  window.emit = (i, n=1) => {
    const targets = Array.from({length:n}, (_,j) => ({
      id:90+j, type:"person", x:i*10, y:100, row:2, col:8, zones:[], activity:"active"
    }));
    set(people, String(n), {updated:new Date(1700000000000+i*500).toISOString(), live_tracking:true, targets});
    card.hass = hass;
  };
  window.moveSensor = () => { set("number.test_install_height", "2100"); card.hass = hass; };
  emit(0);
}
"""


def exercise(browser, url, width):
    page = browser.new_page(viewport={"width": width, "height": 900}, has_touch=True)
    page.set_default_timeout(3500)
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.goto(url)
    page.wait_for_function("() => !!customElements.get('aqara-fp400-zone-card')")
    radar = ROOT / "custom_components/aqara_fp400/www/aqara-fp400-radar-card.js"
    page.add_script_tag(content=radar.read_text(), type="module")
    page.wait_for_function("() => !!customElements.get('aqara-fp400-radar-card')")
    page.evaluate(MOCK)
    page.evaluate("""() => {
      const radar = document.createElement('aqara-fp400-radar-card');
      radar.setConfig({entity:"sensor.test_zones"});
      document.body.appendChild(radar);
      radar.hass = document.querySelector("aqara-fp400-zone-card")._hass;
      if (!radar.shadowRoot.querySelector("svg") || radar._config.turn_off_button) throw Error("radar");
      radar.remove();
    }""")
    page.evaluate("""() => {
      const c = document.querySelector("aqara-fp400-zone-card");
      const picker = window.customCards.find(card => card.type === "aqara-fp400-zone-card");
      const states = {}, entities = {};
      const add = (id, state, attributes, device_id="second") => {
        states[id] = {state, attributes};
        entities[id] = {device_id, platform:"aqara_fp400"};
      };
      add("sensor.first_zones", 0, {zones:[],max_zones:8}, "first");
      add("sensor.second_zones", 0, {zones:[],max_zones:8});
      add("sensor.personnes", 0, {targets:[], live_tracking:true});
      add("sensor.secteurs", 0, {regions:{monitoring:[[0,1]]}});
      add("select.pose","side_mount",{options:["side_mount","top_mount"]});
      add("select.coin","right_corner",{options:["wall","left_corner","right_corner"]});
      add("select.sens","auto",{options:["auto","disabled","enabled"]});
      add("number.hauteur",2000,{device_class:"distance"});
      const h = {states,entities,callService: (...args) => window.writes.push(args)};
      const config = picker.getEntitySuggestion(h,"select.coin").config;
      if (config.entity !== "sensor.second_zones" ||
          c.constructor.getStubConfig(h,["select.coin"]).entity !== config.entity ||
          c.constructor.getStubConfig(h).entity !== "sensor.select_fp400_zones") throw Error("picker");
      c.setConfig(config);
      c.hass = h;
      if (c._walkSetup()?.mount !== "right_corner" || c._regionsEntity() !== "sensor.secteurs")
        throw Error("translated controls");
      if (window.writes.length) throw Error("unexpected service call");
    }""")
    page.evaluate(MOCK)
    for case in ("missing", "unknown", "unavailable", "mismatch", "ambiguous", "valid", "lost", "changed"):
        page.evaluate(MOCK)
        page.evaluate("""scenario => {
          const c = document.querySelector("aqara-fp400-zone-card"), h = c._hass;
          const id = "sensor.test_regions";
          if (scenario === "missing") delete h.states[id];
          if (["unknown","unavailable"].includes(scenario)) h.states[id].state = scenario;
          if (scenario === "mismatch") {
            h.entities = {...h.entities,[id]:{device_id:"other"}};
            c.setConfig({entity:"sensor.test_zones",regions_entity:id});
          }
          if (scenario === "ambiguous") {
            h.entities = {...h.entities,"sensor.other":{device_id:"test"}};
            h.states["sensor.other"] = h.states[id];
          }
          c.hass = h;
          window.changeRegion = () => {
            if (scenario === "lost") delete h.states[id];
            if (scenario === "changed") h.states[id].attributes.regions.monitoring.pop();
            c.hass = h;
          };
        }""",case)
        page.locator(".layer").filter(has_text="Surveillance").tap()
        page.locator('[data-index="17"]').tap()
        save = page.locator(".footer .actions button:last-child")
        if case in ("lost","changed"):
            assert save.is_enabled()
            page.evaluate("changeRegion()")
            assert page.locator(".footer .ghost").is_enabled()
        if case == "valid":
            save.tap()
            assert page.evaluate("writes.length === 1 && writes[0][1] === 'set_region' && writes[0][2].cells.length === 319")
        else:
            assert save.is_disabled(), case
            assert page.locator(".panel button").is_disabled()
            assert "bloquée" in page.locator(".footer .hint").inner_text()
            page.evaluate("document.querySelector('aqara-fp400-zone-card')._saveRegion()")
            assert page.evaluate("writes") == [], case
        assert page.evaluate("document.body.scrollWidth <= innerWidth")
    page.evaluate(MOCK)
    page.locator(".layer").filter(has_text="Surveillance").tap()

    def tap(name):
        page.locator(f'[data-action="{name}"]').tap()

    tap("start")
    page.evaluate("window.dispatchEvent(new Event('offline'))")
    tap("resume")
    page.evaluate("for(let i=1;i<=5;i++) emit(i)")
    assert "L" in page.locator(".line").get_attribute("d")
    assert page.evaluate("document.body.scrollWidth <= innerWidth")
    page.evaluate("emit(6,2)")
    assert "Plusieurs" not in page.locator(".progress").inner_text()  # confirmed target is followed
    tap("pause")
    follow = page.locator('[data-action="resume"]')
    assert follow.count() == 2 and "Suivre" in follow.first.inner_text()
    follow.first.tap()
    page.evaluate("for(let i=7;i<=10;i++) emit(i)")
    assert page.locator(".line").get_attribute("d").count("M") == 2
    page.evaluate("emit(11,0)")
    assert "Suivi perdu" in page.locator(".progress").inner_text()
    assert page.locator('[data-action="resume"]').count() == 0
    assert "trois" in page.locator(".progress").inner_text()
    page.evaluate("for(let i=20;i<=23;i++) emit(i)")
    assert page.locator(".line").get_attribute("d").count("M") == 3
    tap("finish")
    page.locator(".walk summary").tap()
    with page.expect_download() as download:
        tap("export")
    trace = download.value.path().read_bytes()
    assert len(json.loads(trace)["samples"]) == 15
    tap("lap")
    page.evaluate("moveSensor()")
    assert "Montage" in page.locator(".progress").inner_text()
    assert page.evaluate("writes") == []
    page.evaluate(MOCK)
    page.evaluate("""() => {
      const c = document.querySelector("aqara-fp400-zone-card");
      c._mode = "monitoring";
      c._beginWalk();
      const points = [[3,2],[3,2],[13,2],[13,8],[8,8],[8,15],[3,15],[3,2]];
      let i = 0;
      for (let k=1; k<points.length; k++) {
        for (let j=0; j<=12; j++) {
          const [x,y] = points[k].map((v,d) => points[k-1][d]+(v-points[k-1][d])*j/12);
          c._walk.observe(new Date(1700000010000+i++*500).toISOString(),
            [{id:1,type:"person",x:(8-x)*50,y:y*50,row:Math.floor(y),col:Math.floor(x)-(Number.isInteger(x) && x%2 ? 1 : 0)}]);
        }
      }
      c._walk.status = "finished";
      c._render();
    }""")
    assert page.locator(".proposal button").count() == 320
    page.locator('[data-margin="0"]').tap()
    assert page.locator('.proposal [aria-pressed=true]').count() == 95
    cell = page.locator('[data-cell="0"]')
    cell.tap()
    assert cell.get_attribute("aria-pressed") == "true"
    page.locator('[data-margin="25"]').tap()  # dismissed confirmation
    assert cell.get_attribute("aria-pressed") == "true"
    page.once("dialog", lambda dialog: dialog.accept())
    page.locator('[data-margin="25"]').tap()
    assert cell.get_attribute("aria-pressed") == "false"
    assert page.evaluate("document.body.scrollWidth <= innerWidth && writes.length === 0")
    # An unconfirmed second person pauses, then a choice keeps recording.
    page.evaluate(MOCK)
    page.locator(".layer").filter(has_text="Surveillance").tap()
    tap("start")
    page.evaluate("for(let i=1;i<=4;i++) emit(i)")
    page.evaluate("emit(5,2)")
    assert "Plusieurs" in page.locator(".progress").inner_text()
    page.locator('[data-action="resume"]').first.tap()
    page.evaluate("for(let i=6;i<=12;i++) emit(i,2)")
    assert "Enregistrement" in page.locator(".progress").inner_text()
    # A split walk that crosses itself and ends far from its start is closed by hand.
    page.evaluate(MOCK)
    page.evaluate("""() => {
      const c = document.querySelector("aqara-fp400-zone-card");
      c._mode = "monitoring";
      c._beginWalk();
      const points = [[3,2],[9,2],[9,3.5],[8,1],[8,2],[13,2],[13,12],[3,12]];
      let i = 0;
      for (let k=1; k<points.length; k++) for (let j=0; j<=12; j++) {
        const [x,y] = points[k].map((v,d) => points[k-1][d]+(v-points[k-1][d])*j/12);
        c._walk.observe(new Date(1700000010000+(i++*500)+(k>5 ? 9000 : 0)).toISOString(),
          [{id:1,type:"person",x:(8-x)*50,y:y*50,row:Math.floor(y),col:Math.floor(x)}]);
      }
      c._walk.status = "finished";
      c._render();
    }""")
    assert not page.locator(".grid").is_visible()
    assert "Relier" in page.locator(".steps [aria-current]").inner_text()
    page.get_by_text("Tout relier en ligne droite (2)").tap()
    assert page.get_by_text("Circuit fermé").count() == 1
    assert "Vérifier" in page.locator(".steps [aria-current]").inner_text()
    page.get_by_text("Annuler la dernière étape").tap()  # undoes the whole batch
    assert page.get_by_text("Raccord 1/2").count() == 1
    page.get_by_text("Valider ce raccord").tap()
    page.get_by_text("Quitter le tracé manuel").tap()  # dismissed confirmation
    assert page.get_by_text("Retour au départ").count() == 1
    page.get_by_text("Valider ce raccord").tap()
    assert page.get_by_text("Circuit fermé").count() == 1
    assert page.get_by_text("se recoupe").count() == 1
    assert page.locator('.proposal [aria-pressed=true]').count() > 80
    assert page.evaluate("document.body.scrollWidth <= innerWidth && writes.length === 0")
    if os.getenv("WALK_SCREENSHOT") and width == 390:
        page.locator("ha-card").screenshot(path=os.environ["WALK_SCREENSHOT"])
        page.get_by_text("Annuler la dernière étape").tap()
        page.locator("ha-card").screenshot(path=os.environ["WALK_SCREENSHOT"].replace(".png", "-link.png"))
    page.goto(url)
    page.locator('input[type=file]').set_input_files(
        {"name": "synthetic.json", "mimeType": "application/json", "buffer": trace}
    )
    page.locator("button").click()
    page.wait_for_function("() => document.querySelector('#line').getAttribute('d')?.length > 0")
    assert not errors, errors
    page.close()
    print(f"Passed {width}px")


if __name__ == "__main__":
    server = subprocess.Popen(
        [os.getenv("NODE", "node"), "tools/walk-replay.mjs"], cwd=ROOT, stdout=subprocess.PIPE, text=True
    )
    try:
        url = server.stdout.readline().strip()
        with sync_playwright() as pw:
            browser = pw.chromium.launch()
            for width in (390, 1100):
                exercise(browser, url, width)
            browser.close()
    finally:
        server.terminate()
        server.wait()
