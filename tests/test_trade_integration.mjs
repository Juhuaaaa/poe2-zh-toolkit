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

function walkFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(abs));
    else out.push(abs);
  }
  return out;
}

function createSandbox() {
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
    URLSearchParams,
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

console.log("Running PoE2 clean-room Trade & CN quick-buy tests...\n");

// 1. Manifest v1.2.1 & least privilege
const manifest = JSON.parse(readExt("manifest.json"));
check("Manifest v1.2.1 references only existing files and follows least privilege", () => {
  assert.equal(manifest.manifest_version, 3);
  assert.equal(manifest.version, "1.2.1");
  assert.ok(manifest.permissions.includes("storage"));
  assert.ok(manifest.permissions.includes("activeTab"));
  assert.ok(!manifest.permissions.includes("tabs"));
  assert.deepEqual(manifest.host_permissions, ["https://poe.ninja/*"]);
  assert.ok(fs.existsSync(path.join(EXT_DIR, manifest.action.default_popup)));
  for (const p of Object.values(manifest.icons)) {
    assert.ok(fs.existsSync(path.join(EXT_DIR, p)), `missing icon: ${p}`);
  }
  for (const cs of manifest.content_scripts) {
    for (const js of cs.js) {
      assert.ok(fs.existsSync(path.join(EXT_DIR, js)), `missing content script: ${js}`);
    }
  }
  for (const war of manifest.web_accessible_resources) {
    for (const r of war.resources) {
      assert.ok(fs.existsSync(path.join(EXT_DIR, r)), `missing WAR: ${r}`);
    }
  }
});

// 2. Zero innerHTML & zero legacy poe2_trade_cn identifiers
check("Zero innerHTML and zero legacy poe2_trade_cn identifiers across extension/", () => {
  const legacyMarkers = ["poe2_trade_cn", "poe-trade-cn", "__POE_CN_", "PoeCnCore", "PoeCnRates", "poe-cn-panel", "poe-cn-num"];
  for (const file of walkFiles(EXT_DIR)) {
    if (!/\.(js|css|html|json)$/i.test(file)) continue;
    const rel = path.relative(EXT_DIR, file);
    if (rel.startsWith("data/")) continue; // Ninja poe2db dicts are huge pure JSON
    const content = fs.readFileSync(file, "utf8");
    if (rel.endsWith(".js")) {
      assert.ok(!content.includes("innerHTML"), `Found innerHTML in ${rel}`);
    }
    for (const marker of legacyMarkers) {
      assert.ok(!content.includes(marker), `Found legacy marker ${marker} in ${rel}`);
    }
  }
});

// 3. Clean-room official Trade data bundles + engine.js
const engineCtx = createSandbox();
for (const rel of [
  "trade/data/trade_zh_cn.js",
  "trade/data/trade_zh_tw.js",
  "trade/src/engine.js",
]) {
  vm.runInContext(readExt(rel), engineCtx, { filename: rel });
}
const E = engineCtx.Poe2TkTradeEngine;
const dictCn = engineCtx.__POE2_TK_TRADE_CN__;
const dictTw = engineCtx.__POE2_TK_TRADE_TW__;

check("Clean-room CN & TW trade bundles have full official API coverage", () => {
  assert.ok(Object.keys(dictCn.stats).length > 8000);
  assert.ok(Object.keys(dictTw.stats).length > 6500);
  assert.ok(Object.keys(dictCn.types).length > 3000);
  assert.ok(Object.keys(dictTw.types).length > 3000);
  assert.ok(Object.keys(dictCn.static).length > 500);
  assert.ok(Object.keys(dictTw.static).length > 500);
  assert.ok(Object.keys(dictCn.ui).length > 3000);
  assert.ok(Object.keys(dictTw.ui).length > 3000);
  console.log(`    CN stats=${Object.keys(dictCn.stats).length}, types=${Object.keys(dictCn.types).length}, static=${Object.keys(dictCn.static).length}`);
  console.log(`    TW stats=${Object.keys(dictTw.stats).length}, types=${Object.keys(dictTw.types).length}, static=${Object.keys(dictTw.static).length}`);
});

check("engine.translateText handles UI, items, levels, and relative times", () => {
  assert.equal(E.translateText("Search", dictCn), "搜索");
  assert.equal(E.translateText("Search", dictTw), "搜尋");
  assert.equal(E.translateText("Divine Orb", dictCn), "神圣石");
  assert.equal(E.translateText("Divine Orb", dictTw), "神聖石");
  assert.equal(E.translateText("3 hours ago", dictCn), "3 小时前");
  assert.equal(E.translateText("3 hours ago", dictTw), "3 小時前");
});

check("engine.translateStatsPayload translates stats preserving official IDs", () => {
  const sampleId = "explicit.stat_3372524247";
  const payload = {
    result: [
      { id: "explicit", label: "Explicit", entries: [{ id: sampleId, text: "+#% to Fire Resistance", type: "explicit" }] },
    ],
  };
  E.translateStatsPayload(payload, dictCn);
  assert.equal(payload.result[0].entries[0].id, sampleId);
  assert.ok(/[\u3400-\u9fff]/.test(payload.result[0].entries[0].text));
});

check("engine.translateFiltersPayload translates filter options preserving IDs", () => {
  const payload = {
    result: [
      {
        id: "status_filters",
        filters: [
          { id: "status", option: { options: [{ id: "securable", text: "Instant Buyout" }] } },
        ],
      },
    ],
  };
  E.translateFiltersPayload(payload, dictCn);
  assert.equal(payload.result[0].filters[0].option.options[0].id, "securable");
  assert.equal(payload.result[0].filters[0].option.options[0].text, "立即购买");
});

check("engine.translateFetchPayload translates baseType & rolled object/string mods", () => {
  const fireId = "explicit.stat_3372524247";
  const baseKey = "Prismatic Ring";
  const payloadCn = {
    result: [
      {
        item: {
          baseType: baseKey,
          typeLine: baseKey,
          explicitMods: [
            { hash: `stat.${fireId}`, description: "+38% to Fire Resistance" },
          ],
        },
      },
    ],
  };
  E.translateFetchPayload(payloadCn, dictCn);
  console.log(`    fetch CN -> ${payloadCn.result[0].item.baseType} | ${payloadCn.result[0].item.explicitMods[0].description}`);
  assert.ok(/[\u3400-\u9fff]/.test(payloadCn.result[0].item.baseType));
  assert.ok(payloadCn.result[0].item.explicitMods[0].description.includes("38"));
  assert.ok(/[\u3400-\u9fff]/.test(payloadCn.result[0].item.explicitMods[0].description));

  const payloadTw = {
    result: [
      {
        item: {
          baseType: baseKey,
          typeLine: baseKey,
          explicitMods: [
            { hash: `stat.${fireId}`, description: "+38% to Fire Resistance" },
          ],
        },
      },
    ],
  };
  E.translateFetchPayload(payloadTw, dictTw);
  console.log(`    fetch TW -> ${payloadTw.result[0].item.baseType} | ${payloadTw.result[0].item.explicitMods[0].description}`);
  assert.ok(payloadTw.result[0].item.explicitMods[0].description.includes("38"));
  assert.ok(/[\u3400-\u9fff]/.test(payloadTw.result[0].item.explicitMods[0].description));
});

// 4. highlighter.js
const hlCtx = createSandbox();
vm.runInContext(readExt("trade/src/highlighter.js"), hlCtx, { filename: "highlighter.js" });
check("highlighter.js highlights rolled percentages/signs and skips plain prices", () => {
  const H = hlCtx.Poe2TkHighlighter;
  assert.equal(H.isModLine("火焰抗性 +38%"), true);
  assert.equal(H.isModLine("2 divine"), false);
  const segs = H.splitSegments("火焰抗性 +38%");
  assert.ok(segs.some((s) => s.roll && s.text.includes("+38%")));
});

// 5. widget/rates.js
const ratesCtx = createSandbox();
vm.runInContext(readExt("trade/widget/rates.js"), ratesCtx, { filename: "rates.js" });
check("widget/rates.js computes D->C, E->C, D->E accurately", () => {
  const R = ratesCtx.Poe2TkRates;
  const res = R.computeExchangeRates({
    lines: [
      { id: "chaos", primaryValue: 1 },
      { id: "divine", primaryValue: 198 },
      { id: "exalted", primaryValue: 4.5 },
    ],
  });
  assert.equal(res.divineToChaos, 198);
  assert.equal(res.exaltedToChaos, 4.5);
  assert.equal(res.divineToExalted, 44);
  assert.equal(R.formatRate(res.divineToChaos), "198");
});

// 6. trade/src/bridge.js
check("trade/src/bridge.js syncs canonical language keys and reloads cleanly", () => {
  for (const [stored, expected] of [["zh-CN", "cn"], ["zh-TW", "tw"], ["off", "off"], ["tw", "tw"], ["cn", "cn"]]) {
    const ls = new Map();
    const ss = new Map([["poe2tk_lang_guard", "cn"]]);
    let reloaded = false;
    let onChange = null;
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
          onChanged: { addListener: (cb) => { onChange = cb; } },
        },
      },
    });
    vm.runInContext(readExt("trade/src/bridge.js"), ctx, { filename: "bridge.js" });
    assert.equal(ls.get("poe2tk_lang"), expected);
    assert.equal(reloaded, expected !== "cn");
    if (onChange) {
      reloaded = false;
      onChange({ lang: { newValue: "zh-TW" } }, "local");
      assert.equal(ls.get("poe2tk_lang"), "tw");
      assert.equal(reloaded, true);
      assert.equal(ss.has("poe2tk_lang_guard"), false);
    }
  }
});

// 7. trade/src/hook.js clean 'off' exit
check("trade/src/hook.js clears stale trade cache and exits when poe2tk_lang is 'off'", () => {
  const lsMap = new Map([
    ["poe2tk_lang", "off"],
    ["lscache-trade-stats", "stale"],
    ["keep-me", "ok"],
  ]);
  const attrs = {};
  const ctx = vm.createContext({
    console,
    localStorage: {
      getItem: (k) => (lsMap.has(k) ? lsMap.get(k) : null),
      setItem: (k, v) => lsMap.set(k, v),
      removeItem: (k) => lsMap.delete(k),
    },
    Object: Object.assign(Object.create(Object), {
      keys: (obj) => (obj === ctx.localStorage ? Array.from(lsMap.keys()) : Object.keys(obj)),
    }),
    document: { documentElement: { setAttribute: (k, v) => { attrs[k] = v; } } },
  });
  ctx.globalThis = ctx;
  vm.runInContext(readExt("trade/src/hook.js"), ctx, { filename: "hook.js" });
  assert.equal(attrs["data-poe2tk-lang"], "off");
  assert.equal(ctx.__POE2_TK_TRADE_ACTIVE__, undefined);
  assert.equal(lsMap.has("lscache-trade-stats"), false);
  assert.equal(lsMap.get("keep-me"), "ok");
  assert.equal(lsMap.get("poe2tk_cache_ver"), "off");
});

// 8. src/cn_trade_link.js real poe.ninja URL conversion
const ninjaCnDict = JSON.parse(readExt("data/dict_zh_cn.json"));
const cnMap = new Map();
for (const src of [ninjaCnDict.exact || {}, ninjaCnDict.ui || {}]) {
  for (const [k, v] of Object.entries(src)) {
    if (k && v) cnMap.set(k.toLowerCase(), v);
  }
}
const lookupCn = (en) => cnMap.get(String(en).trim().toLowerCase()) || null;

const linkCtx = createSandbox();
vm.runInContext(readExt("src/cn_trade_link.js"), linkCtx, { filename: "cn_trade_link.js" });
const L = linkCtx.Poe2TkCnTradeLink;

check("cn_trade_link.js converts real poe.ninja Prismatic Ring trade URL to CN server", () => {
  const qObj = {
    query: {
      status: { option: "available" },
      stats: [
        {
          type: "and",
          filters: [
            { id: "pseudo.pseudo_total_elemental_resistance", value: { min: 67 } },
            { id: "explicit.stat_4220027924", value: { min: 38 }, disabled: true },
          ],
        },
      ],
      type: "Prismatic Ring",
    },
    sort: { price: "asc" },
  };
  const intlUrl = `https://www.pathofexile.com/trade2/search/Conquerors%20of%20Wraeclast?q=${encodeURIComponent(JSON.stringify(qObj))}`;
  const cnUrl = L.convertIntlToCnTradeUrl(intlUrl, lookupCn);
  assert.ok(cnUrl && cnUrl.startsWith("https://poe.game.qq.com/trade2/search/poe2/"));
  assert.ok(cnUrl.includes(encodeURIComponent("瓦尔克拉斯征服者")));
  const parsed = JSON.parse(new URL(cnUrl).searchParams.get("q"));
  assert.equal(parsed.query.status.option, "securable");
  assert.equal(parsed.query.type, lookupCn("Prismatic Ring"));
  assert.equal(parsed.query.stats[0].filters[0].id, "pseudo.pseudo_total_elemental_resistance");
  assert.equal(parsed.query.stats[0].filters[0].value.min, 67);
  assert.equal(parsed.query.stats[0].filters[1].disabled, true);
  console.log(`    CN type -> ${parsed.query.type}, league -> 瓦尔克拉斯征服者, status -> ${parsed.query.status.option}`);
});

check("cn_trade_link.js converts Unique item name and skips non-portable search IDs", () => {
  const qUnique = { query: { name: "Headhunter", type: "Heavy Belt", status: { option: "securable" } } };
  const intl = `https://www.pathofexile.com/trade2/search/Standard?q=${encodeURIComponent(JSON.stringify(qUnique))}`;
  const cn = L.convertIntlToCnTradeUrl(intl, lookupCn);
  assert.ok(cn.includes(encodeURIComponent("永久")));
  const parsed = JSON.parse(new URL(cn).searchParams.get("q"));
  assert.equal(parsed.query.name, lookupCn("Headhunter"));
  assert.equal(parsed.query.type, lookupCn("Heavy Belt"));
  assert.equal(L.convertIntlToCnTradeUrl("https://www.pathofexile.com/trade2/search/poe2/Ab12Cd34", lookupCn), null);
});

// 9. Exact live Cradle of Blood (血色摇篮) & Ezomyte Peak regression tests
check("Live Cradle of Blood explicitMods & Flask properties translate completely in CN & TW", () => {
  const makeFlask = () => ({
    result: [{
      item: {
        name: "Cradle of Blood",
        typeLine: "Blood Flask",
        baseType: "Blood Flask",
        rarity: "Unique",
        properties: [
          { name: "[Flask]", values: [], displayMode: 0 },
          { name: "Consumes {0} of {1} Charges on use", values: [["0", 1], ["169", 1]], displayMode: 3 },
          { name: "Currently has {0} Charges", values: [["0", 0]], displayMode: 3 },
        ],
        explicitMods: [
          { hash: "stat.explicit.stat_1057926091", description: "No Mana Recovery" },
          { hash: "stat.explicit.stat_3213228749", description: "Gains 5 Charges when you use a skill per 1% of maximum Life in that Skill's Upfront Cost" },
          { hash: "stat.explicit.stat_1366840608", description: "239% increased maximum Charges" },
          { hash: "stat.explicit.stat_239702896", description: "Requires no charge to use\nCannot be used more than once per second" },
          { hash: "stat.explicit.stat_3108160764", description: "Consumes all charges when used to grant [Bloodwell] for 11 seconds" },
        ],
      },
    }],
  });

  const cnP = makeFlask();
  E.translateFetchPayload(cnP, dictCn);
  const cnItem = cnP.result[0].item;
  console.log("    Cradle CN props:", cnItem.properties.map((p) => p.name));
  console.log("    Cradle CN mods:", cnItem.explicitMods.map((m) => m.description));
  assert.equal(cnItem.properties[0].name, "[Flask|药剂]");
  assert.equal(cnItem.properties[1].name, "使用时消耗 {0} / {1} 点充能");
  assert.equal(cnItem.properties[2].name, "当前拥有 {0} 点充能");
  assert.equal(cnItem.explicitMods[0].description, "无法回复魔力");
  assert.ok(cnItem.explicitMods[1].description.includes("5") && cnItem.explicitMods[1].description.includes("1%"));
  assert.ok(cnItem.explicitMods[2].description.includes("239"));
  assert.ok(cnItem.explicitMods[3].description.includes("使用时无需充能") && cnItem.explicitMods[3].description.includes("每秒最多只能使用一次"));
  assert.ok(cnItem.explicitMods[4].description.includes("11") && /[\u3400-\u9fff]/.test(cnItem.explicitMods[4].description));

  const twP = makeFlask();
  E.translateFetchPayload(twP, dictTw);
  const twItem = twP.result[0].item;
  console.log("    Cradle TW mods:", twItem.explicitMods.map((m) => m.description));
  assert.equal(twItem.properties[0].name, "[Flask|藥劑]");
  assert.ok(/[\u3400-\u9fff]/.test(twItem.explicitMods[0].description));
  assert.ok(twItem.explicitMods[1].description.includes("5") && /[\u3400-\u9fff]/.test(twItem.explicitMods[1].description));
  assert.ok(twItem.explicitMods[2].description.includes("239"));
  assert.ok(twItem.explicitMods[3].description.includes("不需充能即可使用") && twItem.explicitMods[3].description.includes("每秒最多只能使用一次"));
  assert.ok(twItem.explicitMods[4].description.includes("11") && /[\u3400-\u9fff]/.test(twItem.explicitMods[4].description));
});

check("Live Ezomyte Peak bracketed properties/requirements & Trade2 UI chrome translate", () => {
  const ez = {
    result: [{
      item: {
        name: "Ezomyte Peak",
        typeLine: "Soldier Greathelm",
        baseType: "Soldier Greathelm",
        rarity: "Unique",
        properties: [{ name: "[Armour]", values: [["134", 1]] }],
        requirements: [{ name: "[Strength|Str]", values: [["19", 0]] }],
        explicitMods: [{ hash: "stat.explicit.stat_1062208444", description: "67% increased [Armour|Armour]" }],
      },
    }],
  };
  E.translateFetchPayload(ez, dictCn);
  assert.equal(ez.result[0].item.properties[0].name, "[Armour|护甲]");
  assert.equal(ez.result[0].item.requirements[0].name, "[Strength|力量]");
  assert.ok(ez.result[0].item.explicitMods[0].description.includes("67"));

  assert.equal(E.translateText("HISTORY", dictCn), "历史记录");
  assert.equal(E.translateText("Travel to Hideout", dictCn), "传送至藏身处");
  assert.equal(E.translateText("FEE:", dictCn), "手续费:");
  assert.equal(E.translateText("SHOWING 50 RESULTS (2893 MATCHED)", dictCn), "显示 50 条结果（共匹配 2893 条）");
  assert.equal(E.translateText("listed 1 minute ago", dictCn), "1 分钟前上架");
  assert.equal(E.translateText("listed 2 hours ago", dictCn), "2 小时前上架");
  assert.equal(E.translateText("Conquerors of Wraeclast", dictCn), "瓦尔克拉斯征服者");
  assert.equal(E.translateText("Conquerors of Wraeclast", dictTw), "瓦爾克拉斯征服者");
});

// 10. XHR addEventListener ordering test (listener registered BEFORE send())
check("hook.js wraps XHR addEventListener registered before send() so page sees translated JSON", () => {
  function FakeXHR() {
    this._listeners = {};
    this.readyState = 0;
    this.responseType = "";
    this.responseText = "";
  }
  FakeXHR.prototype.open = function () {};
  FakeXHR.prototype.addEventListener = function (type, fn) {
    (this._listeners[type] = this._listeners[type] || []).push(fn);
  };
  FakeXHR.prototype.send = function () {
    this.readyState = 4;
    this.responseText = JSON.stringify({
      result: [{
        item: {
          name: "Cradle of Blood",
          baseType: "Blood Flask",
          typeLine: "Blood Flask",
          rarity: "Unique",
          explicitMods: [{ hash: "stat.explicit.stat_1057926091", description: "No Mana Recovery" }],
        },
      }],
    });
    const ls = this._listeners.load || [];
    for (const fn of ls) fn.call(this);
  };

  const lsMap = new Map([["poe2tk_lang", "cn"]]);
  const ctx = vm.createContext({
    console,
    URL,
    location: { href: "https://www.pathofexile.com/trade2/search/poe2/test" },
    XMLHttpRequest: FakeXHR,
    localStorage: {
      getItem: (k) => (lsMap.has(k) ? lsMap.get(k) : null),
      setItem: (k, v) => lsMap.set(k, v),
      removeItem: (k) => lsMap.delete(k),
    },
    Object: Object.assign(Object.create(Object), {
      keys: (obj) => (obj === ctx.localStorage ? Array.from(lsMap.keys()) : Object.keys(obj)),
      defineProperty: Object.defineProperty,
    }),
    document: {
      readyState: "complete",
      documentElement: { setAttribute: () => {} },
      addEventListener: () => {},
    },
    MutationObserver: class { observe() {} },
    setTimeout: () => 0,
    __POE2_TK_TRADE_CN__: dictCn,
    __POE2_TK_TRADE_TW__: dictTw,
    Poe2TkTradeEngine: E,
  });
  ctx.globalThis = ctx;
  vm.runInContext(readExt("trade/src/hook.js"), ctx, { filename: "hook.js" });

  let seenByPage = null;
  const xhr = new FakeXHR();
  xhr.open("GET", "/api/trade2/fetch/abc123?query=xyz");
  xhr.addEventListener("load", function () {
    seenByPage = JSON.parse(this.responseText);
  });
  xhr.send();

  assert.ok(seenByPage, "page listener must have fired");
  assert.equal(seenByPage.result[0].item.explicitMods[0].description, "无法回复魔力");
});

console.log(`\nAll ${passed} clean-room trade & CN quick-buy tests passed!`);
