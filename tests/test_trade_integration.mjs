import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const ROOT = path.resolve(import.meta.dirname, "..");
const EXT_DIR = path.join(ROOT, "extension");

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log(`  PASS: ${name}`);
}

function readExt(rel) {
  return fs.readFileSync(path.join(EXT_DIR, rel), "utf8");
}

function createWindowSandbox() {
  const ctx = {
    console,
    Date,
    RegExp,
    Object,
    Array,
    String,
    Number,
    Math,
    JSON,
    URL,
    Headers: class Headers {
      constructor() { this.map = new Map(); }
      set(k, v) { this.map.set(k.toLowerCase(), v); }
      get(k) { return this.map.get(k.toLowerCase()) || null; }
    },
    setTimeout,
    clearTimeout,
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  return vm.createContext(ctx);
}

console.log("Running PoE2 Trade integration tests...\n");

// 1. Manifest & file integrity
const manifest = JSON.parse(readExt("manifest.json"));
check("Manifest v1.1.0 references only existing files and follows least privilege", () => {
  assert.equal(manifest.manifest_version, 3);
  assert.equal(manifest.version, "1.1.0");
  assert.ok(manifest.permissions.includes("storage"));
  assert.ok(manifest.permissions.includes("activeTab"));
  assert.ok(!manifest.permissions.includes("tabs"), "should use activeTab instead of broad tabs permission");
  assert.deepEqual(manifest.host_permissions, ["https://poe.ninja/*"]);
  assert.ok(fs.existsSync(path.join(EXT_DIR, manifest.action.default_popup)));
  assert.ok(manifest.icons["32"], "32x32 icon should be declared");
  assert.ok(manifest.action.default_icon["32"], "32x32 action icon should be declared");
  for (const p of Object.values(manifest.icons)) {
    assert.ok(fs.existsSync(path.join(EXT_DIR, p)), `missing icon: ${p}`);
  }
  for (const cs of manifest.content_scripts) {
    assert.ok(!cs.matches.some((m) => m.endsWith("/trade/*") && m.includes("www.pathofexile.com")), "PoE1 /trade/* should not be matched");
    for (const js of cs.js) {
      assert.ok(fs.existsSync(path.join(EXT_DIR, js)), `missing content script: ${js}`);
    }
  }
  for (const war of manifest.web_accessible_resources) {
    for (const r of war.resources) {
      assert.ok(fs.existsSync(path.join(EXT_DIR, r)), `missing WAR: ${r}`);
    }
  }
  assert.ok(!fs.existsSync(path.join(EXT_DIR, "trade/data/poe1.js")), "poe1.js must be omitted");
});

check("Zero innerHTML usage across extension scripts", () => {
  const dirs = ["src", "popup", "trade/content", "trade/panel"];
  for (const relDir of dirs) {
    const absDir = path.join(EXT_DIR, relDir);
    for (const entry of fs.readdirSync(absDir)) {
      if (!entry.endsWith(".js")) continue;
      const content = fs.readFileSync(path.join(absDir, entry), "utf8");
      assert.ok(!content.includes("innerHTML"), `Found innerHTML in ${relDir}/${entry}`);
    }
  }
});

check("panel/host.js points iframe to trade/panel/panel.html", () => {
  const hostJs = readExt("trade/panel/host.js");
  assert.ok(hostJs.includes("chrome.runtime.getURL('trade/panel/panel.html')"));
  assert.ok(!hostJs.includes("chrome.runtime.getURL('panel/panel.html')"));
});

// 2. Trade data + core.js smoke test (CN & TW)
const coreCtx = createWindowSandbox();
for (const rel of [
  "trade/data/ui.js",
  "trade/data/ui.tw.js",
  "trade/data/poe2.js",
  "trade/data/poe2.tw.js",
  "trade/content/core.js",
]) {
  vm.runInContext(readExt(rel), coreCtx, { filename: rel });
}
const C = coreCtx.PoeCnCore;
const dataCn = Object.assign({}, coreCtx.__POE_CN_DATA__, {
  lang: "cn",
  ui: Object.assign({}, coreCtx.__POE_CN_UI__.map || {}, coreCtx.__POE_CN_DATA__.ui || {}),
  patterns: coreCtx.__POE_CN_UI__.patterns || [],
});
const dataTw = Object.assign({}, coreCtx.__POE_CN_DATA_TW__, {
  lang: "tw",
  ui: Object.assign({}, coreCtx.__POE_CN_UI_TW__.map || {}, coreCtx.__POE_CN_DATA_TW__.ui || {}),
  patterns: coreCtx.__POE_CN_UI_TW__.patterns || [],
});

check("CN & TW trade payloads loaded with substantial stats/items/ui", () => {
  assert.ok(Object.keys(dataCn.stats || {}).length > 1000);
  assert.ok(Object.keys(dataTw.stats || {}).length > 1000);
  assert.ok(Object.keys(dataCn.items || {}).length > 100);
  assert.ok(Object.keys(dataTw.items || {}).length > 100);
  assert.ok(Object.keys(dataCn.ui || {}).length > 100);
  assert.ok(Object.keys(dataTw.ui || {}).length > 100);
  console.log(`    CN stats=${Object.keys(dataCn.stats).length}, items=${Object.keys(dataCn.items).length}, ui=${Object.keys(dataCn.ui).length}`);
  console.log(`    TW stats=${Object.keys(dataTw.stats).length}, items=${Object.keys(dataTw.items).length}, ui=${Object.keys(dataTw.ui).length}`);
});

check("translateItemText translates sample UI/items in CN & TW", () => {
  assert.equal(C.translateItemText("Search", dataCn), "搜索");
  const cnBase = C.translateItemText("Divine Orb", dataCn);
  const twBase = C.translateItemText("Divine Orb", dataTw);
  console.log(`    Divine Orb -> CN: ${cnBase} | TW: ${twBase}`);
  assert.ok(cnBase && /[\u3400-\u9fff]/.test(cnBase));
  assert.ok(twBase && /[\u3400-\u9fff]/.test(twBase));
});

check("translateStats translates sample API stats payload", () => {
  const sampleId = Object.keys(dataCn.stats)[0];
  const payload = {
    result: [
      { id: "explicit", label: "Explicit", entries: [{ id: sampleId, text: "Sample Stat" }] },
    ],
  };
  C.translateStats(payload, dataCn);
  assert.notEqual(payload.result[0].entries[0].text, "Sample Stat");
});

check("translateFetch translates item baseType & rolled explicit mod", () => {
  const sampleStatId = "explicit.stat_3372524247";
  assert.ok(dataCn.stats[sampleStatId], "Expected Fire Resistance explicit stat in PoE2 CN data");
  assert.ok(dataTw.stats[sampleStatId], "Expected Fire Resistance explicit stat in PoE2 TW data");
  const sampleBase = Object.keys(dataCn.types || {})[0];
  assert.ok(sampleBase, "Expected base types in PoE2 CN data");
  const fetchPayload = {
    result: [
      {
        item: {
          typeLine: sampleBase,
          baseType: sampleBase,
          explicitMods: [{ hash: `stat.${sampleStatId}`, description: "+25% to Fire Resistance" }],
        },
      },
    ],
  };
  C.translateFetch(fetchPayload, dataCn);
  console.log(`    fetch CN baseType -> ${fetchPayload.result[0].item.baseType} | mod -> ${fetchPayload.result[0].item.explicitMods[0].description}`);
  assert.ok(/[\u3400-\u9fff]/.test(fetchPayload.result[0].item.baseType));
  assert.ok(/[\u3400-\u9fff]/.test(fetchPayload.result[0].item.explicitMods[0].description));
  assert.ok(fetchPayload.result[0].item.explicitMods[0].description.includes("25"));

  const fetchTw = {
    result: [
      {
        item: {
          typeLine: sampleBase,
          baseType: sampleBase,
          explicitMods: [{ hash: `stat.${sampleStatId}`, description: "+25% to Fire Resistance" }],
        },
      },
    ],
  };
  C.translateFetch(fetchTw, dataTw);
  console.log(`    fetch TW explicitMod -> ${fetchTw.result[0].item.explicitMods[0].description}`);
  assert.ok(/[\u3400-\u9fff]/.test(fetchTw.result[0].item.explicitMods[0].description));
  assert.ok(fetchTw.result[0].item.explicitMods[0].description.includes("25"));
});

// 3. highlight.js
const hlCtx = createWindowSandbox();
vm.runInContext(readExt("trade/content/highlight.js"), hlCtx, { filename: "highlight.js" });
check("highlight.js highlights rolled percentages/signs and skips plain prices", () => {
  const H = hlCtx.PoeTradeCnHighlight;
  assert.equal(H.interesting("+25% 火焰抗性"), true);
  assert.equal(H.interesting("10 divine"), false);
  const segs = H.segments("+25% 火焰抗性");
  assert.ok(segs.some((s) => s.num && s.text.includes("25%")));
});

// 4. panel/rates.js
const ratesCtx = createWindowSandbox();
vm.runInContext(readExt("trade/panel/rates.js"), ratesCtx, { filename: "rates.js" });
check("panel/rates.js computes D->C, E->C, D->E accurately", () => {
  const R = ratesCtx.PoeCnRates;
  const rates = R.computeRates({
    lines: [
      { id: "chaos", primaryValue: 1 },
      { id: "divine", primaryValue: 200 },
      { id: "exalted", primaryValue: 5 },
    ],
  });
  assert.equal(rates.chaosPerDivine, 200);
  assert.equal(rates.chaosPerExalted, 5);
  assert.equal(rates.divinePerExalted, 40);
  assert.equal(R.fmt(rates.chaosPerDivine), "200");
});

// 5. lang.js unified mapping (zh-CN->cn, zh-TW->tw, off->off)
check("trade/content/lang.js maps canonical storage keys and reloads on change", () => {
  const cases = [
    ["zh-CN", "cn"],
    ["zh-TW", "tw"],
    ["off", "off"],
    ["cn", "cn"],
    ["tw", "tw"],
  ];
  for (const [stored, expected] of cases) {
    const ls = new Map();
    const ss = new Map([["poe-cn-lang-applied", "cn"]]);
    let reloaded = false;
    let onChangeCb = null;
    const ctx = vm.createContext({
      localStorage: { setItem: (k, v) => ls.set(k, v), getItem: (k) => ls.get(k) || null },
      sessionStorage: {
        setItem: (k, v) => ss.set(k, v),
        getItem: (k) => ss.get(k) || null,
        removeItem: (k) => ss.delete(k),
      },
      document: { documentElement: { getAttribute: () => "cn" } },
      location: { reload: () => { reloaded = true; } },
      chrome: {
        storage: {
          local: { get: (_d, cb) => cb({ lang: stored }) },
          onChanged: { addListener: (cb) => { onChangeCb = cb; } },
        },
      },
    });
    vm.runInContext(readExt("trade/content/lang.js"), ctx, { filename: "lang.js" });
    assert.equal(ls.get("poe-cn-lang"), expected, `initial map for ${stored}`);
    assert.equal(reloaded, expected !== "cn", `initial reload flag for ${stored}`);
    if (onChangeCb) {
      reloaded = false;
      onChangeCb({ lang: { newValue: "zh-TW" } }, "local");
      assert.equal(ls.get("poe-cn-lang"), "tw");
      assert.equal(reloaded, true);
      assert.equal(ss.has("poe-cn-lang-applied"), false);
    }
  }
});

// 6. main.js respects stored === 'off' and clears stale lscache-trade* keys
check("trade/content/main.js aborts cleanly when poe-cn-lang is 'off'", () => {
  const lsMap = new Map([
    ["poe-cn-lang", "off"],
    ["lscache-trade-stats", "stale"],
    ["unrelated-key", "keep"],
  ]);
  const attrs = {};
  const ctx = vm.createContext({
    console,
    localStorage: {
      getItem: (k) => (lsMap.has(k) ? lsMap.get(k) : null),
      setItem: (k, v) => lsMap.set(k, v),
      removeItem: (k) => lsMap.delete(k),
      length: 0,
    },
    Object: Object.assign(Object.create(Object), {
      keys: (obj) => (obj === ctx.localStorage ? Array.from(lsMap.keys()) : Object.keys(obj)),
      assign: Object.assign,
    }),
    document: { documentElement: { setAttribute: (k, v) => { attrs[k] = v; } } },
    __POE_CN_DATA__: { lang: "cn", version: "test" },
    PoeCnCore: {},
  });
  ctx.window = ctx;
  vm.runInContext(readExt("trade/content/main.js"), ctx, { filename: "main.js" });
  assert.equal(attrs["data-poe-cn-lang"], "off");
  assert.equal(ctx.__POE_CN_ACTIVE__, undefined);
  assert.equal(lsMap.has("lscache-trade-stats"), false);
  assert.equal(lsMap.get("unrelated-key"), "keep");
  assert.equal(lsMap.get("poe-cn-cache-version"), "off");
});

console.log(`\nAll ${passed} trade integration tests passed!`);
