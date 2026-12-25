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
    language: "fr", states, entities:{[zone]:entity, [people]:entity},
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
    assert "Plusieurs" in page.locator(".progress").inner_text()
    tap("resume")
    page.evaluate("for(let i=7;i<=10;i++) emit(i)")
    assert page.locator(".line").get_attribute("d").count("M") == 2
    tap("finish")
    with page.expect_download() as download:
        tap("export")
    trace = download.value.path().read_bytes()
    assert len(json.loads(trace)["samples"]) == 10
    tap("lap")
    page.evaluate("moveSensor()")
    assert "Montage" in page.locator(".progress").inner_text()
    assert page.evaluate("writes") == []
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
