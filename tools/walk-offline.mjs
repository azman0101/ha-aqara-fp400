// Generate a standalone, offline-only viewer on stdout. No user data is embedded.
import {readFileSync} from "node:fs";
const read = path => readFileSync(new URL(path,import.meta.url),"utf8");
const card = read("../custom_components/aqara_fp400/www/aqara-fp400-zone-card.js");
const page = read("./walk-replay.html")
  .replace('<meta charset="utf-8">',`<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">`)
  .replace('import { parseWalk, walkPaths } from "/card.js";',() => card)
  .replace('  data = null;', '  data = null; document.querySelector("aqara-fp400-zone-card")?.remove();')
  .replace("    data = next;",`    data = next;
    if (data.mount !== "ceiling") {
      const c = document.createElement("aqara-fp400-zone-card");
      c.setConfig({entity:"sensor.offline_zones",mount:data.mount});
      const box = c.shadowRoot.querySelector(".preview");
      const sheet = c.shadowRoot.querySelector("style");
      c.shadowRoot.replaceChildren(sheet, box);
      box.classList.add("walk");
      document.body.appendChild(c);
      c._hass = {states:{},language:navigator.language};
      c._previewWalk(box,{snapshot:() => data,samples:data.samples,mount:data.mount});
    }`);
process.stdout.write(page + "\n<!--\n" + read("../LICENSE") + "\n-->\n");
