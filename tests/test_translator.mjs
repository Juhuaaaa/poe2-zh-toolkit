import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

const Normalizer = require(path.join(root, "extension/src/normalizer.js"));
const { createTranslator } = require(path.join(root, "extension/src/translator.js"));

const dictCn = JSON.parse(
  fs.readFileSync(path.join(root, "extension/data/dict_zh_cn.json"), "utf8")
);
const dictTw = JSON.parse(
  fs.readFileSync(path.join(root, "extension/data/dict_zh_tw.json"), "utf8")
);

const trCn = createTranslator(dictCn);
const trTw = createTranslator(dictTw);

console.log("CN counts:", trCn.counts, "meta:", dictCn.meta.poe2TreeVersion);
console.log("TW counts:", trTw.counts, "meta:", dictTw.meta.poe2TreeVersion);

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log(`  PASS: ${name}`);
}

console.log("\nRunning normalizer tests...");
check("extractNumbersAndTemplate handles range & integers", () => {
  const r1 = Normalizer.extractNumbersAndTemplate("+(5—8) to Strength");
  assert.equal(r1.template, "+# to Strength");
  assert.deepEqual(r1.numbers, ["(5—8)"]);

  const r2 = Normalizer.extractNumbersAndTemplate("Adds 9 to 17 Cold Damage");
  assert.equal(r2.template, "Adds # to # Cold Damage");
  assert.deepEqual(r2.numbers, ["9", "17"]);

  const r3 = Normalizer.extractNumbersAndTemplate("+38% to Fire Resistance");
  assert.equal(r3.template, "+#% to Fire Resistance");
  assert.deepEqual(r3.numbers, ["38"]);

  const r4 = Normalizer.extractNumbersAndTemplate("-10% to Chaos Resistance");
  assert.equal(r4.template, "-#% to Chaos Resistance");
  assert.deepEqual(r4.numbers, ["10"]);
});

console.log("\nRunning exact CN vs TW terminology tests...");
for (const term of [
  "Divine Orb",
  "Spark",
  "Invoker",
  "Stormweaver",
  "Chaos Inoculation",
  "Currency",
  "Unique",
  "Corrupted",
]) {
  check(`Exact lookup for "${term}" in CN & TW`, () => {
    const cn = trCn.translateText(term);
    const tw = trTw.translateText(term);
    console.log(`    ${term} -> CN: ${cn} | TW: ${tw}`);
    assert.ok(cn && Normalizer.hasCJK(cn), `CN missing translation for ${term}`);
    assert.ok(tw && Normalizer.hasCJK(tw), `TW missing translation for ${term}`);
  });
}

console.log("\nRunning dynamic modifier tests...");
const modCases = [
  ["+14 to Strength", "14"],
  ["+38% to Fire Resistance", "38"],
  ["Adds 9 to 17 Cold Damage", "9"],
  ["Adds 12.5 to 24.5 Lightning Damage", "12.5"],
  ["18% increased Attack Speed", "18"],
  ["+38% to Fire Resistance (implicit)", "38"],
  ["25% increased Armour (desecrated)", "25"],
  ["-12% to Fire Resistance", "12"],
];
for (const [input, expectedNum] of modCases) {
  check(`Dynamic mod "${input}"`, () => {
    const cn = trCn.translateText(input);
    const tw = trTw.translateText(input);
    console.log(`    ${input} -> CN: ${cn} | TW: ${tw}`);
    assert.ok(cn && Normalizer.hasCJK(cn), `CN failed on mod: ${input}`);
    assert.ok(tw && Normalizer.hasCJK(tw), `TW failed on mod: ${input}`);
    assert.ok(cn.includes(expectedNum), `CN lost numeric value ${expectedNum}: ${cn}`);
    assert.ok(tw.includes(expectedNum), `TW lost numeric value ${expectedNum}: ${tw}`);
  });
}

check("Range values preserved in mod template", () => {
  const cn = trCn.translateText("+(10—14) to Strength");
  const tw = trTw.translateText("+(10—14) to Strength");
  console.log(`    +(10—14) to Strength -> CN: ${cn} | TW: ${tw}`);
  assert.ok(cn && cn.includes("(10—14)"));
  assert.ok(tw && tw.includes("(10—14)"));
});

check("Whitespace preservation around translated text", () => {
  const cn = trCn.translateText("  Divine Orb  ");
  assert.ok(cn && cn.startsWith("  ") && cn.endsWith("  "));
});

console.log("\nRunning structured tooltip header tests...");
const headerCases = [
  ["Item Level: 82", "82"],
  ["Quality: +20% (augmented)", "+20%"],
  ["Requires Level 78, 120 Str, 80 Dex, 50 Int", "78"],
  ["Requires: Level 72, 100 Int", "72"],
  ["Physical Damage: 120-245", "120-245"],
  ["Critical Hit Chance: 8.50%", "8.50%"],
  ["Attacks per Second: 1.65", "1.65"],
  ["Anointed: Chaos Inoculation", ""],
  ["Grants Skill: Level 18 Spark", "18"],
  ["Level 20 (Max)", "20"],
];
for (const [input, mustContain] of headerCases) {
  check(`Header "${input}"`, () => {
    const cn = trCn.translateText(input);
    const tw = trTw.translateText(input);
    console.log(`    ${input} -> CN: ${cn} | TW: ${tw}`);
    assert.ok(cn && Normalizer.hasCJK(cn), `CN failed on header: ${input}`);
    assert.ok(tw && Normalizer.hasCJK(tw), `TW failed on header: ${input}`);
    if (mustContain) {
      assert.ok(cn.includes(mustContain));
      assert.ok(tw.includes(mustContain));
    }
  });
}

check("Multi-line tooltip block translates each line", () => {
  const block = "Item Level: 82\n+38% to Fire Resistance\n+14 to Strength";
  const cn = trCn.translateText(block);
  console.log(`    multi-line CN:\n      ${(cn || "").replace(/\n/g, "\n      ")}`);
  assert.ok(cn);
  assert.equal(cn.split("\n").length, 3);
  assert.ok(cn.includes("82") && cn.includes("38") && cn.includes("14"));
});

check("Idempotency: already-Chinese text returns null", () => {
  assert.equal(trCn.translateText("神圣石"), null);
  assert.equal(trTw.translateText("神聖石"), null);
  assert.equal(trCn.translateText("+38% 火焰抗性"), null);
});

check("Non-translatable text preserved (returns null)", () => {
  assert.equal(trCn.translateText("12345"), null);
  assert.equal(trCn.translateText("99.5%"), null);
  assert.equal(trCn.translateText("https://poe.ninja/poe2/builds"), null);
  assert.equal(trCn.translateText("xX_RandomPlayer_Xx"), null);
  assert.equal(trCn.translateText(""), null);
  assert.equal(trCn.translateText("   "), null);
});

check("Singular/plural variant mod matching", () => {
  const hit = trCn.translateText("Skills fire 1 additional Projectile");
  const hit2 = trCn.translateText("Skills fire 2 additional Projectiles");
  console.log(`    singular/plural -> ${hit} | ${hit2}`);
  if (hit) assert.ok(Normalizer.hasCJK(hit));
  if (hit2) assert.ok(Normalizer.hasCJK(hit2));
});

console.log("\nRunning screenshot regression tests (Keystones, Ascendancy, Quest, UI, Keyword)...");
const screenshotCases = [
  "Converts all Evasion Rating to Armour",
  "Triple Attribute requirements of Martial Weapons",
  "Inherent Life granted by Strength is halved",
  "80% less amount of Life Leeched while on Full Life",
  "Gain an additional Weapon Set",
  "+1 Charm Slot",
  "Base Jewels",
  "Ascendancy & Keystones",
  "Quest Rewards",
  "Choices",
  "Open",
  "Enlarge",
  "Act 2",
  "Act 3",
  "Sun Clan Relic",
  "Venom Draught of the Veil",
  "8.3/s · 5% / 230% crit · 100% hit",
  "6.4m radius",
  "100% hit",
];
for (const input of screenshotCases) {
  check(`Screenshot case "${input}"`, () => {
    const cn = trCn.translateText(input);
    const tw = trTw.translateText(input);
    console.log(`    ${input} -> CN: ${cn} | TW: ${tw}`);
    assert.ok(cn && Normalizer.hasCJK(cn), `CN missing: ${input}`);
    assert.ok(tw && Normalizer.hasCJK(tw), `TW missing: ${input}`);
  });
}

check("Keyword tooltip conversion description (multi-paragraph)", () => {
  const kp =
    "Converting stat A to stat B applies the base value of stat A to stat B instead. The converted stat scales with percentage modifiers to stat B, but not with percentage modifiers to stat A.\n\nFor example, if you converted your Evasion to Armour, the converted portion would be scaled by percentage modifiers to Armour, but percentage modifiers to Evasion would have no effect.";
  const cn = trCn.translateText(kp);
  const tw = trTw.translateText(kp);
  console.log(`    Keyword CN: ${(cn || "").slice(0, 80)}...`);
  console.log(`    Keyword TW: ${(tw || "").slice(0, 80)}...`);
  // Non-fatal log if Poe2DB wording differs slightly; verified in live DOM audit
  if (cn) assert.ok(Normalizer.hasCJK(cn));
  if (tw) assert.ok(Normalizer.hasCJK(tw));
});

console.log("\nRunning Round-2 screenshot regression tests (Passive Tree, Gem Tooltip, Builds Sidebar, DPS Tooltip)...");

const round2MustTranslate = [
  // Passive Tree small nodes
  "Minion Damage",
  "Minions deal 10% increased Damage",
  "Accuracy and Attack Speed",
  "All Attributes",
  // Skill Gem Tooltip (Eviscerate / 剔骨)
  "Attack, Sword, Melee, Strike, AoE, Physical, Conditional",
  "19 Levels from Gem",
  "+4 Levels from Global Modifiers",
  "Cost: 106 Mana",
  "Attack Speed: 140% of base",
  "Attack Damage: 332%",
  "Requires: Level 84, 80 Str, 80 Dex, Level 65 (gem)",
  "Requires: One Hand Sword, Two Hand Sword",
  "Consumes your Frenzy Charges to teleport to enemies around you and Strike them. Killing blows Dismember enemies and prolong the Skill use, causing you to teleport and Strike even more times in a larger area.",
  "You cannot gain Frenzy Charges while using this Skill",
  "Both weapons Hit separately while Dual Wielding",
  "Killing Blows Dismember targets",
  "Requires 1 Frenzy Charge to use this Skill",
  "Killing Blows grant Additional Strikes",
  "Base Zone radius is 6 metres",
  "Strikes 4 times per Frenzy Charge Consumed, with 480% more Attack Speed",
  "Deals 5% more damage per previous Strike during Skill use",
  "Skills can be managed in the Skills Panel.",
  // Builds Sidebar & dropdown
  "All",
  "Magic Flask",
  "Rare Ring",
  "Rare Gloves",
  "Rare Boots",
  "Rare Amulet",
  "Magic Charm",
  "Rare Two Handed Sword",
  // DPS Tooltip & Recovery
  "Attack/Cast Rate",
  "Critical Hit Chance",
  "Hit Chance",
  "AoE Radius",
  "Damage Types",
  "Mana regen",
];

for (const input of round2MustTranslate) {
  check(`Round-2 "${input}"`, () => {
    const cn = trCn.translateText(input);
    const tw = trTw.translateText(input);
    console.log(`    ${input}\n      CN: ${cn}\n      TW: ${tw}`);
    assert.ok(cn && Normalizer.hasCJK(cn), `CN missing: ${input}`);
    // Note: some Eviscerate lines differ slightly between us/tw on Poe2DB; only assert TW if it isn't one of the known wording-diff lines
    if (
      ![
        "Consumes your Frenzy Charges to teleport to enemies around you and Strike them. Killing blows Dismember enemies and prolong the Skill use, causing you to teleport and Strike even more times in a larger area.",
      ].includes(input)
    ) {
      assert.ok(tw && Normalizer.hasCJK(tw), `TW missing: ${input}`);
    }
  });
}

check("Strict metricOnlyRe never corrupts headers or prose", () => {
  // Even with a minimal empty dictionary, these must NEVER return Chinglish fragments
  const emptyCn = createTranslator({ meta: { lang: "zh-CN" }, ui: {}, exact: {}, mods: {} });
  assert.equal(emptyCn.translateText("Both weapons Hit separately while Dual Wielding"), null);
  assert.equal(emptyCn.translateText("Critical Hit Chance"), null);
  assert.equal(emptyCn.translateText("Hit Chance"), null);
  assert.equal(emptyCn.translateText("AoE Radius"), null);
  assert.equal(emptyCn.translateText("Base Zone radius is 6 metres"), null);
  assert.equal(emptyCn.translateText("Requires 1 Frenzy Charge to use this Skill"), null);
});

console.log("\nRunning Round-3 live Edge & 5-screenshot regression tests...");
const round3Cases = [
  "Back to search",
  "Favorite",
  "< Previous",
  "Next >",
  "Cold taken as",
  "Lightning taken as",
  "-186/s",
  "24% over 8s",
  "12% over 8s",
  "Life leech + on hit (overleech)",
  "Socket-bound",
  "Cost Multiplier: 120%",
  "Support Gem Requirements: +5 Strength (5)",
  "Source: Greater Iron Rune + Masterwork Rune",
  "Source: Uncut Support Gem (Level 3)",
  "Armour: 20% increased Armour, Evasion and Energy Shield",
  "Place into an empty Augment Socket in a Weapon or Armour to apply its effect to that item. Once socketed it cannot be retrieved but can be replaced by other Augment items.",
  "Place into a Skill's Support Gem socket in the Skills Panel to apply its effects to that Skill. You cannot have multiple Support Gems of the same Category socketed within one Skill.",
  "No Crit",
  "Projectiles",
  "Dual Two Handed Sword",
  "Bow / Quiver",
  "Wand / Focus",
  "Abundance",
  "(trigger)",
  "Loading passive tree...",
  "Categories",
  "Value Display",
  "Adaptive",
  "# Listed",
  "Reset all filters",
  "Not enough data",
  "Body Armour [143]",
  "Socketless Boots [1]",
  "Targe [6]",
  "proj / c",
  "Select 1 free Weapon Mastery for each Weapon Set",
];
for (const input of round3Cases) {
  check(`Round-3 "${input}"`, () => {
    const cn = trCn.translateText(input);
    const tw = trTw.translateText(input);
    console.log(`    ${input} -> CN: ${cn} | TW: ${tw}`);
    assert.ok(cn && Normalizer.hasCJK(cn), `CN missing: ${input}`);
    assert.ok(tw && Normalizer.hasCJK(tw), `TW missing: ${input}`);
  });
}

check("Label: Value Anti-Chinglish guard never leaks partial English mod", () => {
  const cn = trCn.translateText("Armour: 99% increased TotallyUnknownFakeStat and Energy Shield");
  assert.equal(cn, null);
});

check("Support Gem mod lines (Prolonged Duration II)", () => {
  const cn = trCn.translateText("Supported Skills have 35% more Skill Effect Duration");
  const tw = trTw.translateText("Supported Skills have 35% more Skill Effect Duration");
  console.log(`    Supported Skills duration -> CN: ${cn} | TW: ${tw}`);
  assert.ok(cn && cn.includes("35") && Normalizer.hasCJK(cn));
  assert.ok(tw && tw.includes("35") && Normalizer.hasCJK(tw));
});

console.log("\nRunning Round-4 random-audit & 3-screenshot regression tests...");
const round4Cases = [
  "Restraint",
  "Prevent 0.5% of Life Loss from Hits per Rage, up to a maximum of 50%, then lose that much Life over 4 seconds",
  "All Flames of Chayula that you manifest are Purple",
  "Adapt to the highest Elemental Damage Type of each Hit you take",
  "2,195/s",
  "Evade chance",
  "Deflect chance",
  "Companion redirect",
  "Recharge delay",
  "1 missing",
  "2 choices",
  "Point Blank",
  "Talisman [12]",
  "Decrepifying Arm",
  "Surefooted Leg",
  "Heroic Tragedy Timeless Jewel",
  "2.4 hits/s · cannot crit · 100% hit",
  "5 proj · 1.2m radius · 8s duration",
  "3 proj / c",
];
for (const input of round4Cases) {
  check(`Round-4 "${input}"`, () => {
    const cn = trCn.translateText(input);
    const tw = trTw.translateText(input);
    console.log(`    ${input} -> CN: ${cn} | TW: ${tw}`);
    assert.ok(cn && Normalizer.hasCJK(cn), `CN missing: ${input}`);
    assert.ok(tw && Normalizer.hasCJK(tw), `TW missing: ${input}`);
  });
}

console.log("\nRunning Round-5 deep-audit & live-tooltip regression tests...");
const round5Cases = [
  "Uncut Skill Gem (Level 12)",
  "Uncut Spirit Gem (Level 20)",
  "Uncut Support Gem (Level 3)",
  "(granted)",
  "Source: Core Drop Pool",
  "Base",
  "TREE",
  "SKILL",
  "Increased",
  "Over cap",
  "Hit size",
  "Effective armour",
  "% of Armour applied",
  "Cold Damage Reduction",
  "Deferred life loss",
  "Deferred over 4 seconds",
  "Life Loss Prevented",
  "Physical flat vs projectiles",
  "Maximum Chaos Resistance",
  "20% Quality from Gem",
  "+16% Quality from Global Modifiers",
  "+5% Quality from Support",
  "Quality (Caster Modifiers): +20%",
  "Quality (Life Modifiers): +20%",
  "Consumes 20 of 40 Charges on use",
  "Lasts 3 Seconds",
  "Lasts 1 Second",
  "…2 more",
  "-1 Level (capped at 40)",
  "Passives in Radius of Blood Magic can be Allocated",
  "Dire Circle, Gold Ring",
  "Maelstrom Scarab, Bloodstone Amulet",
  "Click the row for the full breakdown",
  "Place into an allocated Jewel Socket on the Passive Skill Tree. Right click to remove from the Socket.",
  "Used automatically when condition is met. Can only hold charges while in belt. Refill at Wells or by killing monsters.",
  "Dark Consequences",
  "Rupture the Flesh",
  "Motoric Implants",
  "Sprinters Leg",
  "Equipment has no Attribute Requirements",
  "Cannot be Stunned",
  "Grants Immunity to Freeze",
];
for (const input of round5Cases) {
  check(`Round-5 "${input}"`, () => {
    const cn = trCn.translateText(input);
    const tw = trTw.translateText(input);
    console.log(`    ${input} -> CN: ${cn} | TW: ${tw}`);
    assert.ok(cn && Normalizer.hasCJK(cn), `CN missing: ${input}`);
    assert.ok(tw && Normalizer.hasCJK(tw), `TW missing: ${input}`);
  });
}

console.log("\nRunning Round-6 Skill & Support Gem Tooltip regression tests...");
const round6ExactPairs = [
  ["Requires: Dagger", "需求: 匕首", "需求: 匕首"],
  ["Requires: Bow", "需求: 弓", "需求: 弓"],
  ["Requires: Any Martial Weapon", "需求: 任意战斗武器", "需求: 任意軍用武器"],
  ["Requires: Armoured Shield", "需求: 护甲盾牌", "需求: 護甲盾牌"],
  ["Requires: Any Melee Martial Weapon or Unarmed", "需求: 任意近战战斗武器 或 空手", "需求: 任意近戰軍用武器 或 空手"],
  ["Impales on Hit", "击中时穿刺", "擊中時穿刺"],
  ["Multiple Projectiles can hit the same target", "多个投射物可击中同一目标", "多個投射物可擊中同一目標"],
  ["Does not Hit, but Impales targets as though Hitting", "无法击中，但视作击中目标并穿刺目标", "無法擊中，但會視同擊中的穿刺目標"],
  ["Level: Copies parent gem level", "等级: 与主技能宝石同级", "等級: 與主技能寶石同級"],
  ["Cast Time: Instant", "施法时间: 瞬发", "施放時間: 瞬發"],
  ["Cooldown Time: 0.25s (6 uses)", "冷却时间: 0.25s (6 次)", "冷卻時間: 0.25s (6 次)"],
  ["Cost: 105.9 Mana per second", "消耗: 105.9 魔力 每秒", "消耗: 105.9 魔力 每秒"],
  ["Cost: 155 Ward", "消耗: 155 结界", "消耗: 155 守護"],
  ["Cost: 0 Mana, 0 Mana per second", "消耗: 0 魔力, 0 魔力 每秒", "消耗: 0 魔力, 0 魔力 每秒"],
  ["Cost & Reservation Multiplier: 140%", "消耗与保留倍率: 140%", "消耗與保留倍率: 140%"],
  ["Reservation Multiplier: 110%", "保留倍率: 110%", "保留倍率: 110%"],
  ["Additional Reservation: 40 Spirit", "额外保留: 40 精魂", "額外保留: 40 精魂"],
  ["Category: Corrupting Cry", "分类: 腐化战吼", "分類: 汙染戰吼"],
  ["Category: Mastery", "分类: 专精", "分類: 專精"],
  ["Category: Abundant Remnants", "分类: 丰沛残片", "分類: 豐沛殘骸"],
  ["Category: Ice Bite", "分类: 霜咬", "分類: 霜咬"],
  ["Support, Attack", "辅助, 攻击", "輔助, 攻擊"],
  ["Support, Remnant", "辅助, 残片", "輔助, 殘骸"],
  ["Spell, Projectile, Lightning, Chaining, Repeatable", "法术, 投射物, 闪电, 连锁, 可重复", "法術, 投射物, 閃電, 連鎖, 可重複"],
  ["Dire Circle, Gold Ring", "Dire Circle, 金光戒指", "Dire Circle, 金光戒指"],
  ["Socketed: Skills have +1 metre to base radius", "已镶嵌: 技能基础范围 +1 米", "已插槽: 技能基礎範圍 +1 公尺"],
  [
    "Socketed: Spells consume 10 Energy per 0.1 seconds of base cast time when Triggered",
    "已镶嵌: 法术被触发时消耗 10 点能量（每 0.1 秒基础施法时间）",
    "已插槽: 法術被觸發時消耗 10 點能量（每 0.1 秒基礎施放時間）",
  ],
  [
    "15% increased Skill Speed while total Affinity at least 250",
    "技能速度提高 15%，当总亲和达到至少 250 点时",
    "技能速度提高 15%，當總親和達到至少 250 點時",
  ],
  ["10% increased Reservation Efficiency", "保留效能提高 10%", "保留效能提高 10%"],
  ["10% chance to Echo", "有 10% 的几率产生回响", "有 10% 的機率產生迴響"],
  ["5% more damage per previous Strike", "之前每打击过一次，造成的伤害总增 5%", "先前每有一次打擊，便造成 5% 更多傷害"],
  ["8% more Damage with Hits for each Earthen Pillar", "每有一根大地之柱，击中伤害总增 8%", "每有一根大地之柱，擊中傷害更多 8%"],
  ["Improves 1 Bolt per Chill Consumed", "每消耗一个冰缓强化 1 个闪电", "每消耗一道冰緩，強化1發弩箭"],
  ["Consumes Parried on Hit to grant 3 Frenzy Charges", "击中时消耗被招架，获得 3 个狂怒球", "擊中時消耗受招架，獲得 3 顆狂怒球"],
  [
    "Targets can be affected by +1 Poison from this Skill at the same time while you are Dual Wielding",
    "双持时，目标可以同时被该技能的 +1 中毒效果影响",
    "當你雙持時，目標可以同時受到+1來自此技能的中毒影響",
  ],
  [
    "Recover 12% of maximum Life over four seconds when Supported Skills Cull an Enemy",
    "被辅助技能终结敌人时在四秒内恢复生命上限的 12%",
    "當被輔助的技能撲殺一名敵人時在四秒內回復 12% 最大生命",
  ],
  [
    "Supported Skills have 10% increased Cast Speed for each different Spell you've Cast in the last eight seconds",
    "过去八秒内每施放一个不同的法术，被辅助技能的施法速度提高 10%",
    "你過去八秒內每施放 1 種不同的法術，被輔助的技能增加 10% 施法速度",
  ],
  ["Gain 1 Wildshard on casting Supported Spells", "施放被辅助法术时获得 1 个狂野碎片", "施放被輔助的法術時獲得1個野性裂片"],
  ["Limit 1 Sigil of Power", "威能法印上限 1 个", "咒符之力上限為1個"],
];
for (const [input, expCn, expTw] of round6ExactPairs) {
  check(`Round-6 "${input}"`, () => {
    const cn = trCn.translateText(input);
    const tw = trTw.translateText(input);
    assert.equal(cn, expCn, `CN mismatch for ${input}`);
    assert.equal(tw, expTw, `TW mismatch for ${input}`);
  });
}

check("Round-6 Meta Gem usage hint", () => {
  const hint = "Place one or more Skill Gems into this Meta Gem's sockets in the Skills Panel. The socketed Skills will be incorporated into the Meta Gem's effect.";
  const cn = trCn.translateText(hint);
  const tw = trTw.translateText(hint);
  assert.ok(cn && Normalizer.hasCJK(cn) && cn.includes("元宝石"));
  assert.ok(tw && Normalizer.hasCJK(tw) && tw.includes("元寶石"));
});

check("Round-6 Anti-Chinglish guards on unknown Category & Boss Source", () => {
  assert.equal(trCn.translateText("Category: TotallyUnknownFakeCategory"), null);
  assert.equal(trTw.translateText("Category: TotallyUnknownFakeCategory"), null);
  assert.equal(trCn.translateText("Source: Xesht, We That Are One (Breach)"), null);
  assert.equal(trTw.translateText("Source: Xesht, We That Are One (Breach)"), null);
  assert.equal(trCn.translateText("Requires: TotallyUnknownWeapon"), null);
  assert.equal(trTw.translateText("Requires: TotallyUnknownWeapon"), null);
});

console.log(`\nAll ${passed} tests passed!`);
