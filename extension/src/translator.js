(function (root) {
  "use strict";

  const Normalizer =
    root.Poe2ZhNormalizer ||
    (typeof require !== "undefined" ? require("./normalizer.js") : null);

  if (!Normalizer) {
    throw new Error("Poe2ZhNormalizer must be loaded before Poe2ZhTranslator");
  }

  const PURE_SYMBOL_OR_NUM_RE = /^[\s\d.,+\-*/%():;!?#@&|~^<>[\]{}"'`\\—–−·•]+$/;
  const URL_RE = /^(?:https?:\/\/|www\.)\S+$/i;

  const MOD_TAG_SUFFIX_RE =
    /^(.*?)\s*\((implicit|crafted|enchant|enchanted|desecrated|fractured|rune|augmented|corrupted|bonded|scourge|mutated|sanctified|veiled|max|trigger)\)\s*$/i;

  const TAG_LABELS = {
    "zh-CN": {
      trigger: "触发",
      implicit: "基底",
      crafted: "工艺",
      enchant: "附魔",
      enchanted: "附魔",
      desecrated: "渎灵",
      fractured: "分裂",
      rune: "符文",
      augmented: "已增幅",
      corrupted: "已腐化",
      bonded: "绑定",
      scourge: "天灾",
      mutated: "变异",
      sanctified: "圣化",
      veiled: "隐匿",
      max: "满级",
      requires: "需求",
      level: "等级",
      lv: "等级",
      str: "力量",
      dex: "敏捷",
      int: "智慧",
      itemLevel: "物品等级",
      quality: "品质",
      anointed: "涂油",
      allocates: "配置天赋",
      grantsSkill: "赋予技能",
      socketed: "已镶嵌",
      prefixMod: "前缀词缀",
      suffixMod: "后缀词缀",
      implicitMod: "基底词缀",
      explicitMod: "显式词缀",
    },
    "zh-TW": {
      trigger: "觸發",
      implicit: "固定",
      crafted: "工藝",
      enchant: "附魔",
      enchanted: "附魔",
      desecrated: "瀆靈",
      fractured: "破裂",
      rune: "符文",
      augmented: "已增幅",
      corrupted: "已汙染",
      bonded: "綁定",
      scourge: "災變",
      mutated: "變異",
      sanctified: "聖化",
      veiled: "隱匿",
      max: "滿級",
      requires: "需求",
      level: "等級",
      lv: "等級",
      str: "力量",
      dex: "敏捷",
      int: "智慧",
      itemLevel: "物品等級",
      quality: "品質",
      anointed: "塗油",
      allocates: "配置天賦",
      grantsSkill: "賦予技能",
      socketed: "已插槽",
      prefixMod: "前綴詞綴",
      suffixMod: "後綴詞綴",
      implicitMod: "固定詞綴",
      explicitMod: "顯性詞綴",
    },
  };

  const STAT_HEADER_LABELS = {
    "zh-CN": {
      "Item Level": "物品等级",
      "Area Level": "区域等级",
      "Quality": "品质",
      "Physical Damage": "物理伤害",
      "Elemental Damage": "元素伤害",
      "Fire Damage": "火焰伤害",
      "Cold Damage": "冰霜伤害",
      "Lightning Damage": "闪电伤害",
      "Chaos Damage": "混沌伤害",
      "Attack Damage": "攻击伤害",
      "Attack Speed": "攻击速度",
      "Cast Speed": "施法速度",
      "Effectiveness of Added Damage": "附加伤害效用",
      "Added Damage Effectiveness": "附加伤害效用",
      "Base Radius": "基础范围",
      "Crit Chance": "暴击率",
      "Critical Hit Chance": "暴击率",
      "Critical Strike Chance": "暴击率",
      "Attack/Cast Rate": "攻击/施法频率",
      "Hit Chance": "命中率",
      "AoE Radius": "范围半径",
      "Attacks per Second": "每秒攻击次数",
      "Reload Time": "装填时间",
      "Weapon Range": "武器范围",
      "Cost Multiplier": "消耗倍率",
      "Support Gem Requirements": "辅助宝石需求",
      "Source": "来源",
      "Martial Weapon": "战斗武器",
      "Martial Weapons": "战斗武器",
      "Wand or Staff": "法杖或长杖",
      "Weapon": "武器",
      "Weapons": "武器",
      "Body Armour": "胸甲",
      "Helmet": "头盔",
      "Helmets": "头盔",
      "Gloves": "手套",
      "Boots": "鞋子",
      "Shield": "盾牌",
      "Shields": "盾牌",
      "Armoured Shield": "护甲盾牌",
      "Melee Martial Weapon": "近战战斗武器",
      "Additional Reservation": "额外保留",
      "Cost & Reservation Multiplier": "消耗与保留倍率",
      "Reservation Multiplier": "保留倍率",
      "Use Time": "使用时间",
      "Passives": "天赋",
      "Anoints": "涂油",
      "Physical Max Hit": "物理最大承受击中",
      "Fire Max Hit": "火焰最大承受击中",
      "Cold Max Hit": "冰霜最大承受击中",
      "Lightning Max Hit": "闪电最大承受击中",
      "Chaos Max Hit": "混沌最大承受击中",
      "Physical Damage Reduction": "物理伤害减免",
      "Taken as Physical": "承受为物理伤害",
      "Taken as Fire": "承受为火焰伤害",
      "Taken as Cold": "承受为冰霜伤害",
      "Taken as Lightning": "承受为闪电伤害",
      "Taken as Chaos": "承受为混沌伤害",
      "Fire Damage Taken": "承受火焰伤害",
      "Cold Damage Taken": "承受冰霜伤害",
      "Lightning Damage Taken": "承受闪电伤害",
      "Focus": "法器",
      "Foci": "法器",
      "Wand": "法杖",
      "Wands": "法杖",
      "Staff": "长杖",
      "Staves": "长杖",
      "Sceptre": "短杖",
      "Sceptres": "短杖",
      "Bow": "弓",
      "Bows": "弓",
      "Crossbow": "弩",
      "Crossbows": "弩",
      "Quarterstaff": "细杖",
      "Quarterstaves": "细杖",
      "Spear": "长矛",
      "Spears": "长矛",
      "Armour": "护甲",
      "Evasion Rating": "闪避值",
      "Evasion": "闪避",
      "Energy Shield": "能量护盾",
      "Block chance": "格挡率",
      "Block Chance": "格挡率",
      "Spirit": "精魂",
      "Spirit Reservation": "精魂保留",
      "Charm Slots": "护符槽位",
      "Stack Size": "堆叠数量",
      "Sockets": "插槽",
      "Radius": "范围",
      "Limited to": "限额",
      "Duration": "持续时间",
      "Charges": "充能",
      "Mana Cost": "魔力消耗",
      "Cost": "消耗",
      "Cast Time": "施法时间",
      "Attack Time": "攻击时间",
      "Cooldown Time": "冷却时间",
      "Reservation": "保留",
      "Recovers": "恢复",
      "Waystone Tier": "换界石阶级",
      "Map Tier": "地图阶级",
      "Monster Level": "怪物等级",
      "Monster Pack Size": "怪物群规模",
      "Item Rarity": "物品稀有度",
      "Item Quantity": "物品数量",
      "Uses Remaining": "剩余使用次数",
      "Tier": "阶级",
      "Level": "等级",
      "Category": "分类",
      "Base Type": "底材",
      "Skill": "技能",
      "Support": "辅助",
      "Ascendancy": "升华",
      "Class": "职业",
      "DPS": "秒伤",
      "Life": "生命",
      "Mana": "魔力",
      "Resistances": "抗性",
      "Fire Resistance": "火焰抗性",
      "Cold Resistance": "冰霜抗性",
      "Lightning Resistance": "闪电抗性",
      "Chaos Resistance": "混沌抗性",
      "Strength": "力量",
      "Dexterity": "敏捷",
      "Intelligence": "智慧",
      "Ward": "结界",
      "Rarity": "稀有度",
      "Corrupted": "已腐化",
      "Mirrored": "已复制",
      "Unidentified": "未鉴定",
    },
    "zh-TW": {
      "Item Level": "物品等級",
      "Area Level": "區域等級",
      "Quality": "品質",
      "Physical Damage": "物理傷害",
      "Elemental Damage": "元素傷害",
      "Fire Damage": "火焰傷害",
      "Cold Damage": "冰冷傷害",
      "Lightning Damage": "閃電傷害",
      "Chaos Damage": "混沌傷害",
      "Attack Damage": "攻擊傷害",
      "Attack Speed": "攻擊速度",
      "Cast Speed": "施放速度",
      "Effectiveness of Added Damage": "附加傷害效用",
      "Added Damage Effectiveness": "附加傷害效用",
      "Base Radius": "基礎範圍",
      "Crit Chance": "暴擊率",
      "Critical Hit Chance": "暴擊率",
      "Critical Strike Chance": "暴擊率",
      "Attack/Cast Rate": "攻擊/施放頻率",
      "Hit Chance": "命中率",
      "AoE Radius": "範圍半徑",
      "Attacks per Second": "每秒攻擊次數",
      "Reload Time": "裝填時間",
      "Weapon Range": "武器範圍",
      "Cost Multiplier": "消耗倍率",
      "Support Gem Requirements": "輔助寶石需求",
      "Source": "來源",
      "Martial Weapon": "軍用武器",
      "Martial Weapons": "軍用武器",
      "Wand or Staff": "法杖或長杖",
      "Weapon": "武器",
      "Weapons": "武器",
      "Body Armour": "胸甲",
      "Helmet": "頭盔",
      "Helmets": "頭盔",
      "Gloves": "手套",
      "Boots": "鞋子",
      "Shield": "盾牌",
      "Shields": "盾牌",
      "Armoured Shield": "護甲盾牌",
      "Melee Martial Weapon": "近戰軍用武器",
      "Additional Reservation": "額外保留",
      "Cost & Reservation Multiplier": "消耗與保留倍率",
      "Reservation Multiplier": "保留倍率",
      "Use Time": "使用時間",
      "Passives": "天賦",
      "Anoints": "塗油",
      "Physical Max Hit": "物理最大承受擊中",
      "Fire Max Hit": "火焰最大承受擊中",
      "Cold Max Hit": "冰冷最大承受擊中",
      "Lightning Max Hit": "閃電最大承受擊中",
      "Chaos Max Hit": "混沌最大承受擊中",
      "Physical Damage Reduction": "物理傷害減免",
      "Taken as Physical": "承受為物理傷害",
      "Taken as Fire": "承受為火焰傷害",
      "Taken as Cold": "承受為冰冷傷害",
      "Taken as Lightning": "承受為閃電傷害",
      "Taken as Chaos": "承受為混沌傷害",
      "Fire Damage Taken": "承受火焰傷害",
      "Cold Damage Taken": "承受冰冷傷害",
      "Lightning Damage Taken": "承受閃電傷害",
      "Focus": "法器",
      "Foci": "法器",
      "Wand": "法杖",
      "Wands": "法杖",
      "Staff": "長杖",
      "Staves": "長杖",
      "Sceptre": "短杖",
      "Sceptres": "短杖",
      "Bow": "弓",
      "Bows": "弓",
      "Crossbow": "弩",
      "Crossbows": "弩",
      "Quarterstaff": "細杖",
      "Quarterstaves": "細杖",
      "Spear": "長矛",
      "Spears": "長矛",
      "Armour": "護甲",
      "Evasion Rating": "閃避值",
      "Evasion": "閃避",
      "Energy Shield": "能量護盾",
      "Block chance": "格擋率",
      "Block Chance": "格擋率",
      "Spirit": "精魂",
      "Spirit Reservation": "精魂保留",
      "Charm Slots": "護符欄位",
      "Stack Size": "堆疊數量",
      "Sockets": "插槽",
      "Radius": "範圍",
      "Limited to": "限制",
      "Duration": "持續時間",
      "Charges": "充能",
      "Mana Cost": "魔力消耗",
      "Cost": "消耗",
      "Cast Time": "施放時間",
      "Attack Time": "攻擊時間",
      "Cooldown Time": "冷卻時間",
      "Reservation": "保留",
      "Recovers": "回復",
      "Waystone Tier": "換界石階級",
      "Map Tier": "地圖階級",
      "Monster Level": "怪物等級",
      "Monster Pack Size": "怪物群數量",
      "Item Rarity": "物品稀有度",
      "Item Quantity": "物品數量",
      "Uses Remaining": "剩餘使用次數",
      "Tier": "階級",
      "Level": "等級",
      "Category": "分類",
      "Base Type": "基底",
      "Skill": "技能",
      "Support": "輔助",
      "Ascendancy": "昇華",
      "Class": "職業",
      "DPS": "秒傷",
      "Life": "生命",
      "Mana": "魔力",
      "Resistances": "抗性",
      "Fire Resistance": "火焰抗性",
      "Cold Resistance": "冰冷抗性",
      "Lightning Resistance": "閃電抗性",
      "Chaos Resistance": "混沌抗性",
      "Strength": "力量",
      "Dexterity": "敏捷",
      "Intelligence": "智慧",
      "Ward": "守護",
      "Rarity": "稀有度",
      "Corrupted": "已汙染",
      "Mirrored": "已複製",
      "Unidentified": "未鑑定",
    },
  };

  const INC_RED_FLIP = {
    "zh-CN": [
      [/增加/g, "减少"],
      [/提高/g, "降低"],
      [/更多/g, "更少"],
      [/减少/g, "增加"],
      [/降低/g, "提高"],
      [/更少/g, "更多"],
    ],
    "zh-TW": [
      [/增加/g, "減少"],
      [/提高/g, "降低"],
      [/更多/g, "更少"],
      [/減少/g, "增加"],
      [/降低/g, "提高"],
      [/更少/g, "更多"],
    ],
  };

  function buildCaseInsensitiveMap(map) {
    const lower = new Map();
    for (const [k, v] of map.entries()) {
      const lk = k.toLowerCase();
      if (!lower.has(lk)) lower.set(lk, v);
    }
    return lower;
  }

  function createTranslator(dict) {
    const lang = dict && dict.meta && dict.meta.lang === "zh-TW" ? "zh-TW" : "zh-CN";
    const labels = TAG_LABELS[lang];
    const headerLabels = STAT_HEADER_LABELS[lang];
    const headerLowerMap = new Map();
    for (const [k, v] of Object.entries(headerLabels)) {
      headerLowerMap.set(k.toLowerCase(), v);
    }

    const uiMap = new Map();
    if (dict && dict.ui) {
      for (const [k, v] of Object.entries(dict.ui)) {
        const nk = Normalizer.normalizeWhitespace(k);
        if (nk && v) uiMap.set(nk, v);
      }
    }
    const uiLowerMap = buildCaseInsensitiveMap(uiMap);

    const exactMap = new Map();
    if (dict && dict.exact) {
      for (const [k, v] of Object.entries(dict.exact)) {
        const nk = Normalizer.normalizeWhitespace(k);
        if (nk && v) exactMap.set(nk, v);
      }
    }
    const exactLowerMap = buildCaseInsensitiveMap(exactMap);

    const modMap = new Map();
    const modLowerMap = new Map();
    const signNeutralModMap = new Map();
    if (dict && dict.mods) {
      for (const [k, v] of Object.entries(dict.mods)) {
        const nk = Normalizer.normalizeWhitespace(k);
        if (!nk || !v) continue;
        modMap.set(nk, v);
        const lk = nk.toLowerCase();
        if (!modLowerMap.has(lk)) modLowerMap.set(lk, v);
        const snk = Normalizer.getSignNeutralKey(lk);
        if (snk && !signNeutralModMap.has(snk)) {
          signNeutralModMap.set(snk, v);
        }
      }
    }

    function lookupExact(text) {
      if (!text) return null;
      if (uiMap.has(text)) return uiMap.get(text);
      if (exactMap.has(text)) return exactMap.get(text);
      if (text.length >= 3) {
        const lt = text.toLowerCase();
        if (uiLowerMap.has(lt)) return uiLowerMap.get(lt);
        if (exactLowerMap.has(lt)) return exactLowerMap.get(lt);
      }
      return null;
    }

    function lookupModTemplate(template, numbers) {
      // 1. Direct exact template
      if (modMap.has(template)) {
        return Normalizer.fillTemplate(modMap.get(template), numbers);
      }
      // 2. Case-insensitive template
      const lt = template.toLowerCase();
      if (modLowerMap.has(lt)) {
        return Normalizer.fillTemplate(modLowerMap.get(lt), numbers);
      }
      // 3. Negative-to-positive sign flip: "-#" -> "+#"
      if (template.includes("-#")) {
        const posTpl = template.replace(/-#/g, "+#");
        const posHit = modMap.get(posTpl) || modLowerMap.get(posTpl.toLowerCase());
        if (posHit) {
          const flipped = posHit.replace(/\+#/g, "-#");
          return Normalizer.fillTemplate(flipped, numbers);
        }
      }
      // 4. Positive-to-negative sign flip (rare, e.g. PoE2DB stores "-#" and roll is "+#")
      if (template.includes("+#")) {
        const negTpl = template.replace(/\+#/g, "-#");
        const negHit = modMap.get(negTpl) || modLowerMap.get(negTpl.toLowerCase());
        if (negHit) {
          const flipped = negHit.replace(/-#/g, "+#");
          return Normalizer.fillTemplate(flipped, numbers);
        }
      }
      // 5. Singular / plural variants
      const variants = Normalizer.getSingularPluralVariants(template);
      for (let i = 0; i < variants.length; i++) {
        const v = variants[i];
        const hit = modMap.get(v) || modLowerMap.get(v.toLowerCase());
        if (hit) {
          return Normalizer.fillTemplate(hit, numbers);
        }
      }
      // 6. Sign-neutral fallback
      const snk = Normalizer.getSignNeutralKey(lt);
      if (signNeutralModMap.has(snk)) {
        let zhTpl = signNeutralModMap.get(snk);
        // Preserve leading +/- when the source has one and target omitted it
        if (template.startsWith("+") && !zhTpl.startsWith("+") && zhTpl.startsWith("#")) {
          zhTpl = "+" + zhTpl;
        } else if (template.startsWith("-") && !zhTpl.startsWith("-") && zhTpl.startsWith("#")) {
          zhTpl = "-" + zhTpl;
        }
        return Normalizer.fillTemplate(zhTpl, numbers);
      }
      // 7. increased <-> reduced fallback (swap word and flip zh word once)
      if (/\breduced\b/i.test(template)) {
        const swapped = template.replace(/\breduced\b/gi, "increased");
        const hit = modMap.get(swapped) || modLowerMap.get(swapped.toLowerCase());
        if (hit) {
          const zh = hit
            .replace(lang === "zh-TW" ? /增加/g : /增加/g, lang === "zh-TW" ? "減少" : "减少")
            .replace(/提高/g, "降低");
          return Normalizer.fillTemplate(zh, numbers);
        }
      } else if (/\bincreased\b/i.test(template)) {
        const swapped = template.replace(/\bincreased\b/gi, "reduced");
        const hit = modMap.get(swapped) || modLowerMap.get(swapped.toLowerCase());
        if (hit) {
          const zh = hit
            .replace(lang === "zh-TW" ? /減少/g : /减少/g, "增加")
            .replace(/降低/g, "提高");
          return Normalizer.fillTemplate(zh, numbers);
        }
      }
      // Unused constant guard kept clean
      void INC_RED_FLIP;
      return null;
    }

    function translateSuffixTag(tag) {
      const key = tag.toLowerCase();
      return labels[key] || tag;
    }

    function translateHeader(text) {
      const isTw = lang === "zh-TW";
      // 1. "Requires: Level 78, 120 Str, 80 Dex, 50 Int", "Requires: Dagger", "Requires: Bow or Crossbow",
      //    "Requires: Any Martial Weapon", or "Requires: One Hand Sword, Two Hand Sword"
      // Strictly avoid matching gameplay sentences like "Requires 1 Frenzy Charge to use this Skill"
      let m = text.match(/^(Requires)(?::\s+(.+)|\s+(Level\s+\d+.*))$/i);
      if (m) {
        const hasColon = m[2] !== undefined;
        let rest = (hasColon ? m[2] : m[3]).trim();
        const translateReqItem = (raw) => {
          const item = raw.trim();
          if (!item) return null;
          const direct = lookupExact(item) || headerLowerMap.get(item.toLowerCase());
          if (direct) return direct;
          const anyM = item.match(/^Any\s+(.+)$/i);
          if (anyM) {
            const innerKey = anyM[1].trim();
            const innerZh = lookupExact(innerKey) || headerLowerMap.get(innerKey.toLowerCase());
            if (innerZh) return isTw ? `任意${innerZh}` : `任意${innerZh}`;
          }
          if (/\s+or\s+/i.test(item)) {
            const orParts = item.split(/\s+or\s+/i);
            const orZh = orParts.map((p) => translateReqItem(p));
            if (orZh.every(Boolean)) {
              return orZh.join(isTw ? " 或 " : " 或 ");
            }
          }
          return null;
        };
        const singleReqZh = translateReqItem(rest);
        if (singleReqZh) {
          return `${labels.requires}${hasColon ? ":" : ""} ${singleReqZh}`;
        }
        if (rest.includes(",")) {
          const parts = rest.split(",").map((p) => p.trim());
          const mapped = parts.map((p) => translateReqItem(p));
          if (mapped.every(Boolean)) {
            return `${labels.requires}${hasColon ? ":" : ""} ${mapped.join(", ")}`;
          }
        }
        rest = rest
          .replace(/\(\s*gem\s*\)/gi, isTw ? "(寶石)" : "(宝石)")
          .replace(/\bLevel\b/gi, labels.level)
          .replace(/\bStr\b/gi, labels.str)
          .replace(/\bDex\b/gi, labels.dex)
          .replace(/\bInt\b/gi, labels.int)
          .replace(/\bStrength\b/gi, headerLabels["Strength"])
          .replace(/\bDexterity\b/gi, headerLabels["Dexterity"])
          .replace(/\bIntelligence\b/gi, headerLabels["Intelligence"]);
        if (/[A-Za-z]{2,}/.test(rest)) {
          return null;
        }
        return `${labels.requires}${hasColon ? ":" : ""} ${rest}`;
      }

      // 1b. Gem level / quality breakdown:
      // "19 Levels from Gem", "+4 Levels from Global Modifiers", "20% Quality from Gem", "+16% Quality from Global Modifiers", "+5% Quality from Support"
      m = text.match(/^([+-]?\d+)\s+Levels?\s+from\s+Gem$/i);
      if (m) {
        return isTw ? `來自寶石: ${m[1]} 級` : `来自宝石: ${m[1]} 级`;
      }
      m = text.match(/^([+-]?\d+)\s+Levels?\s+from\s+Global\s+Modifiers?$/i);
      if (m) {
        return isTw ? `來自全域詞綴: ${m[1]} 級` : `来自全局词缀: ${m[1]} 级`;
      }
      m = text.match(/^([+-]?\d+)\s+Levels?\s+from\s+(.+)$/i);
      if (m) {
        const src = m[2].trim();
        const zhSrc = lookupExact(src);
        if (zhSrc) {
          return isTw ? `來自${zhSrc}: ${m[1]} 級` : `来自${zhSrc}: ${m[1]} 级`;
        }
      }
      m = text.match(/^([+-]?\d+%)\s+Quality\s+from\s+Gem$/i);
      if (m) {
        return isTw ? `來自寶石: ${m[1]} 品質` : `来自宝石: ${m[1]} 品质`;
      }
      m = text.match(/^([+-]?\d+%)\s+Quality\s+from\s+Global\s+Modifiers?$/i);
      if (m) {
        return isTw ? `來自全域詞綴: ${m[1]} 品質` : `来自全局词缀: ${m[1]} 品质`;
      }
      m = text.match(/^([+-]?\d+%)\s+Quality\s+from\s+Support$/i);
      if (m) {
        return isTw ? `來自輔助: ${m[1]} 品質` : `来自辅助: ${m[1]} 品质`;
      }
      // 1c. "Quality (Caster Modifiers): +20%"
      m = text.match(/^Quality\s*\(([^)]+)\):\s*(.+)$/i);
      if (m) {
        const catZh = lookupExact(m[1].trim());
        if (catZh) {
          return `${headerLabels["Quality"]} (${catZh}): ${m[2].trim()}`;
        }
      }

      // 2. "Level 20" / "Level 20 (Max)" / "Lv. 20"
      m = text.match(/^(?:Level|Lv\.?)\s+(\d+)(?:\s*\((Max)\))?$/i);
      if (m) {
        return m[2]
          ? `${labels.level} ${m[1]} (${labels.max})`
          : `${labels.level} ${m[1]}`;
      }

      // 3. "Anointed: <Notable>" / "Allocates <Notable>" / "Allocates: <Notable>"
      m = text.match(/^(Anointed|Allocates)(:?)\s+(.+)$/i);
      if (m) {
        const prefix =
          m[1].toLowerCase() === "anointed" ? labels.anointed : labels.allocates;
        const inner = m[3].trim();
        const zhInner = lookupExact(inner) || inner;
        return `${prefix}${m[2] || " "} ${zhInner}`.replace(/\s{2,}/g, " ");
      }

      // 4. "Grants Skill: Level 18 Spark" or "Grants Skill: Spark"
      m = text.match(/^(Grants Skill)(:?)\s+(?:(Level)\s+(\d+)\s+)?(.+)$/i);
      if (m) {
        const namePart = m[5].trim();
        const zhName = lookupExact(namePart) || namePart;
        if (m[3] && m[4]) {
          return `${labels.grantsSkill}${m[2] || ":"} ${labels.level} ${m[4]} ${zhName}`;
        }
        return `${labels.grantsSkill}${m[2] || ":"} ${zhName}`;
      }

      // 5. "Socketed: <Item or Mod>"
      m = text.match(/^(Socketed)(:?)\s+(.+)$/i);
      if (m) {
        const inner = m[3].trim();
        const zhInner = lookupExact(inner) || translateDynamicMod(inner) || translateStructuredPattern(inner);
        if (zhInner && zhInner !== inner) {
          return `${labels.socketed}${m[2] || ":"} ${zhInner}`;
        }
        return null;
      }

      // 6. "Prefix Modifier \"...\"" / "Suffix Modifier \"...\""
      m = text.match(/^(Prefix|Suffix|Implicit|Explicit)\s+Modifier\b(.*)$/i);
      if (m) {
        const kind = m[1].toLowerCase();
        const zhKind =
          kind === "prefix"
            ? labels.prefixMod
            : kind === "suffix"
              ? labels.suffixMod
              : kind === "implicit"
                ? labels.implicitMod
                : labels.explicitMod;
        return `${zhKind}${m[2]}`;
      }

      // 7. Generic "Label: Value" header where Value may end with "(Augmented)" / "(Max)"
      //    Supports recursive mod/pattern translation and prevents Chinglish fallback!
      m = text.match(/^([A-Za-z][A-Za-z /&]{1,36}):\s*(.+)$/);
      if (m) {
        const labelKey = m[1].trim().toLowerCase();
        const zhLabel = headerLowerMap.get(labelKey);
        if (zhLabel) {
          let val = m[2].trim();

          // 7a. Support Gem Requirements: "+5 Strength (5)", "+5 Dexterity"
          if (labelKey === "support gem requirements") {
            const outVal = val
              .replace(/\bStrength\b/gi, headerLabels["Strength"])
              .replace(/\bDexterity\b/gi, headerLabels["Dexterity"])
              .replace(/\bIntelligence\b/gi, headerLabels["Intelligence"])
              .replace(/\bStr\b/gi, labels.str)
              .replace(/\bDex\b/gi, labels.dex)
              .replace(/\bInt\b/gi, labels.int);
            return `${zhLabel}: ${outVal}`;
          }

          // 7b. Source: "Greater Iron Rune + Masterwork Rune" / "Uncut Support Gem (Level 3)"
          if (labelKey === "source") {
            const parts = val.split(/(\s*\+\s*|\s*,\s*)/);
            let anyHit = false;
            const outParts = parts.map((part) => {
              if (/^\s*[+,]\s*$/.test(part)) return part;
              let p = part.trim();
              if (!p) return part;
              let pSuffix = "";
              const sm = p.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
              if (sm && sm[1].trim()) {
                p = sm[1].trim();
                const inside = sm[2].trim();
                const lvlM = inside.match(/^Level\s+(\d+)$/i);
                if (lvlM) {
                  pSuffix = ` (${labels.level} ${lvlM[1]})`;
                  anyHit = true;
                } else {
                  const zhIn = lookupExact(inside);
                  if (zhIn) {
                    pSuffix = ` (${zhIn})`;
                    anyHit = true;
                  } else {
                    pSuffix = ` (${inside})`;
                  }
                }
              }
              const zhP = lookupExact(p);
              if (zhP) {
                anyHit = true;
                return zhP + pSuffix;
              }
              return p + pSuffix;
            });
            if (!anyHit) return null;
            const joined = outParts.join("");
            const engLeft = joined.replace(/\([^)]*\)/g, "").match(/[A-Za-z]{2,}/g) || [];
            if (engLeft.length >= 2) return null;
            return `${zhLabel}: ${joined}`;
          }

          // 7b2. Category: Support Gem category names (also try tiered gem names like "<X> I" / "<X> II")
          if (labelKey === "category") {
            const catDirect = lookupExact(val);
            if (catDirect) return `${zhLabel}: ${catDirect}`;
            for (const tier of [" I", " II", " III"]) {
              const tZh = lookupExact(val + tier);
              if (tZh) {
                const stripped = tZh.replace(/\s*(?:I|II|III|1|2|3)$/, "").trim();
                if (stripped) return `${zhLabel}: ${stripped}`;
              }
            }
            return null;
          }

          // 7c. Strip trailing "(Augmented)" / "(Max)" / "(Corrupted)" / "(Unmet)"
          let trailingTag = "";
          val = val.replace(/\s*\((augmented|max|corrupted|unmet)\)\s*$/i, (_, tag) => {
            trailingTag = ` (${translateSuffixTag(tag)})`;
            return "";
          });

          // 7c2. Cooldown Time with uses: "0.25s (6 uses)"
          if (labelKey === "cooldown time") {
            const cdUses = val.match(/^(\d+(?:\.\d+)?s)\s*\((\d+)\s+uses?\)$/i);
            if (cdUses) {
              return `${zhLabel}: ${cdUses[1]} (${cdUses[2]} 次)${trailingTag}`;
            }
          }

          // 7d. Exact match on value
          const valExact = lookupExact(val);
          if (valExact) {
            return `${zhLabel}: ${valExact}${trailingTag}`;
          }

          // 7e. "% of base" and scalar resource values (incl. Ward, "per second", comma pairs)
          const baseMatch = val.match(/^(\d+(?:\.\d+)?)%\s+of\s+base$/i);
          if (baseMatch) {
            return `${zhLabel}: ${isTw ? `基礎的 ${baseMatch[1]}%` : `基础的 ${baseMatch[1]}%`}${trailingTag}`;
          }
          if (
            /^\d+(?:\.\d+)?%?\s+(?:Mana|Life|Spirit|Energy Shield|Ward)(?:\s+per\s+second)?(?:\s*,\s*\d+(?:\.\d+)?%?\s+(?:Mana|Life|Spirit|Energy Shield|Ward)(?:\s+per\s+second)?)*$/i.test(
              val
            )
          ) {
            const rVal = val
              .replace(/(\d+(?:\.\d+)?%?)\s+Mana\b/gi, "$1 魔力")
              .replace(/(\d+(?:\.\d+)?%?)\s+Life\b/gi, "$1 生命")
              .replace(/(\d+(?:\.\d+)?%?)\s+Spirit\b/gi, "$1 精魂")
              .replace(/(\d+(?:\.\d+)?%?)\s+Ward\b/gi, isTw ? "$1 守護" : "$1 结界")
              .replace(/\bEnergy Shield\b/gi, isTw ? "能量護盾" : "能量护盾")
              .replace(/\bper\s+second\b/gi, "每秒");
            return `${zhLabel}: ${rVal}${trailingTag}`;
          }

          // 7f. Recursively translate dynamic mod / structured pattern (e.g. Rune "Armour: 20% increased Armour, Evasion and Energy Shield")
          const valMod = translateDynamicMod(val);
          if (valMod && valMod !== val) {
            return `${zhLabel}: ${valMod}${trailingTag}`;
          }
          const valPat = translateStructuredPattern(val);
          if (valPat && valPat !== val) {
            return `${zhLabel}: ${valPat}${trailingTag}`;
          }

          // 7g. Anti-Chinglish guard: if value contains >= 2 English words and did NOT translate,
          // do NOT emit half-Chinese "护甲: 20% increased Armour..."
          const engWords = val.match(/[A-Za-z]{2,}/g) || [];
          if (engWords.length >= 2) {
            return null;
          }

          return `${zhLabel}: ${val}${trailingTag}`;
        }
      }

      return null;
    }

    function translateDynamicMod(text) {
      // Check trailing parenthesized tag like "(implicit)" / "(desecrated)"
      let suffixZh = "";
      let core = text;
      const tagMatch = text.match(MOD_TAG_SUFFIX_RE);
      if (tagMatch && tagMatch[1].trim()) {
        core = tagMatch[1].trim();
        suffixZh = ` (${translateSuffixTag(tagMatch[2])})`;
      }

      const { template, numbers } = Normalizer.extractNumbersAndTemplate(core);
      if (numbers.length > 0 && template.includes("#")) {
        const hit = lookupModTemplate(template, numbers);
        if (hit) return hit + suffixZh;
      }

      // If there was a parenthesized tag, try exact lookup on the core too
      if (suffixZh) {
        const coreExact = lookupExact(core);
        if (coreExact) return coreExact + suffixZh;
      }

      return null;
    }

    const JEWEL_BASES = [
      "Time-Lost Diamond",
      "Time-Lost Emerald",
      "Time-Lost Ruby",
      "Time-Lost Sapphire",
      "Timeless Jewel",
      "Diamond",
      "Emerald",
      "Ruby",
      "Sapphire",
    ];

    function translateStructuredPattern(text) {
      const isTw = lang === "zh-TW";
      // 1. "Act 1".."Act 6" / "Cruel Act 1".."Cruel Act 3"
      let m = text.match(/^(Cruel\s+)?Act\s+(\d+)$/i);
      if (m) {
        const cruel = m[1] ? (isTw ? "殘酷 " : "残酷 ") : "";
        return `${cruel}第 ${m[2]} 章`;
      }

      // 2. "Level 99 Titan" -> "等级 99 泰坦"
      m = text.match(/^Level\s+(\d+)\s+([A-Za-z][A-Za-z '\-]+)$/);
      if (m) {
        const cls = lookupExact(m[2].trim());
        if (cls) {
          return `${labels.level} ${m[1]} ${cls}`;
        }
      }

      // 3. "Found 124,079 characters."
      m = text.match(/^Found\s+([\d,]+)\s+characters?\.?$/i);
      if (m) {
        return isTw ? `共找到 ${m[1]} 個角色。` : `共找到 ${m[1]} 个角色。`;
      }

      // 4. Time Machine labels: "Week 1", "Day 6", "Hour 18"
      m = text.match(/^(Week|Day|Hour)\s+(\d+)$/i);
      if (m) {
        const unit = m[1].toLowerCase();
        const zhUnit =
          unit === "week" ? (isTw ? "週" : "周") : unit === "day" ? "天" : isTw ? "小時" : "小时";
        return `第 ${m[2]} ${zhUnit}`;
      }

      // 5. Relative timestamps: "1 hour ago", "5 minutes ago", "3 days ago"
      m = text.match(/^(\d+)\s+(second|minute|hour|day|week|month)s?\s+ago$/i);
      if (m) {
        const map = {
          second: "秒",
          minute: isTw ? "分鐘" : "分钟",
          hour: isTw ? "小時" : "小时",
          day: "天",
          week: isTw ? "週" : "周",
          month: isTw ? "個月" : "个月",
        };
        return `${m[1]} ${map[m[2].toLowerCase()]}前`;
      }

      // 6. "<League Name> League"
      m = text.match(/^(.+?)\s+League$/);
      if (m && m[1].length >= 3) {
        const base = lookupExact(m[1].trim()) || m[1].trim();
        return `${base} ${isTw ? "聯盟" : "赛季"}`;
      }

      // 6b. Standalone per-second rates including negative & comma-formatted (e.g. "-186/s", "2,195/s")
      m = text.match(/^(-?[\d,]+(?:\.\d+)?)\/s$/i);
      if (m) {
        return `${m[1]}次/秒`;
      }

      // 6c. Quest missing/choices badges: "1 missing", "2 missing", "2 choices"
      m = text.match(/^(\d+)\s+missing$/i);
      if (m) {
        return isTw ? `缺少 ${m[1]} 項` : `缺失 ${m[1]} 项`;
      }
      m = text.match(/^(\d+)\s+choices?$/i);
      if (m) {
        return isTw ? `${m[1]} 個選項` : `${m[1]} 个选项`;
      }

      // 6d. Uncut Gem with level: "Uncut Skill Gem (Level 12)", "Uncut Spirit Gem (Level 4)", "Uncut Support Gem (Level 3)"
      m = text.match(/^(Uncut\s+(?:Skill|Spirit|Support)\s+Gem)\s*\(Level\s+(\d+)\)$/i);
      if (m) {
        const zhGem = lookupExact(m[1]);
        if (zhGem) {
          return `${zhGem} (${labels.level} ${m[2]})`;
        }
      }

      // 6e. Flask / Charm lines & UI ellipsis counts
      m = text.match(/^Consumes\s+(\d+)\s+of\s+(\d+)\s+Charges\s+on\s+use$/i);
      if (m) {
        return isTw ? `使用時消耗 ${m[1]} / ${m[2]} 充能` : `使用时消耗 ${m[1]} / ${m[2]} 充能`;
      }
      m = text.match(/^Lasts\s+(\d+(?:\.\d+)?)\s+Seconds?$/i);
      if (m) {
        return isTw ? `持續 ${m[1]} 秒` : `持续 ${m[1]} 秒`;
      }
      m = text.match(/^([….]|\.{3})\s*(\d+)\s+more$/i);
      if (m) {
        return isTw ? `…還有 ${m[2]} 項` : `…还有 ${m[2]} 项`;
      }
      m = text.match(/^([+-]?\d+)\s+Level\s*\(capped\s+at\s+(\d+)\)$/i);
      if (m) {
        return isTw ? `${m[1]} 等級（上限 ${m[2]}）` : `${m[1]} 等级（上限 ${m[2]}）`;
      }
      m = text.match(/^Passives\s+in\s+Radius\s+of\s+(.+?)\s+can\s+be\s+Allocated$/i);
      if (m) {
        const ks = lookupExact(m[1].trim());
        if (ks) {
          return isTw ? `範圍內靠近「${ks}」的天賦可被配置` : `范围内靠近「${ks}」的天赋可被配置`;
        }
      }
      // Rare item comma title: "Dire Circle, Gold Ring" -> "Dire Circle, 金戒指"
      // Guard: skip if first part is itself a known PoE2 tag/term (e.g. "Support, Attack", "Buff, Persistent")
      m = text.match(/^([A-Z][a-z'’]+(?: [A-Z][a-z'’]+){0,2}),\s+([A-Z][A-Za-z'’ \-]{2,35})$/);
      if (m && !lookupExact(m[1].trim())) {
        const zhBase = lookupExact(m[2].trim());
        if (zhBase) {
          return `${m[1]}, ${zhBase}`;
        }
      }

      // 6f. Recoup duration (e.g. "24% over 8s", "12% over 8s")
      m = text.match(/^(\d+(?:\.\d+)?)%\s+over\s+(\d+(?:\.\d+)?)s$/i);
      if (m) {
        return isTw ? `${m[2]}秒內 ${m[1]}%` : `${m[2]}秒内 ${m[1]}%`;
      }

      // 6d. Augment / Socketable generic usage hint
      m = text.match(
        /^Place into an empty Augment Socket in (?:a|an) (.+?) to apply its effect to that item\.\s*Once socketed it cannot be retrieved\s*(but can be replaced by other Augment items|or replaced)\.$/i
      );
      if (m) {
        const slotRaw = m[1].trim();
        const slotZh = slotRaw
          .split(/\s+or\s+/i)
          .map((s) => lookupExact(s.trim()) || s.trim())
          .join("或");
        const tail = /other Augment/i.test(m[2])
          ? isTw
            ? "一旦鑲嵌後便無法取回，但可被其他鑲嵌物替換。"
            : "一旦镶嵌后便无法取回，但可被其他镶嵌物替换。"
          : isTw
            ? "一旦鑲嵌後便無法取回或替換。"
            : "一旦镶嵌后便无法取回或替换。";
        return isTw
          ? `放入${slotZh}的空鑲嵌插槽中，將其效果套用至該物品。${tail}`
          : `放入${slotZh}的空镶嵌插槽中，将其效果应用至该物品。${tail}`;
      }

      // 6e. Support Gem / Meta Gem generic usage hint
      if (
        /^Place into a Skill's Support Gem socket in the Skills Panel to apply its effects to that Skill\.\s*You cannot have multiple Support Gems of the same Category socketed within one Skill\.$/i.test(
          text
        )
      ) {
        return isTw
          ? "放入技能面板中技能的輔助寶石插槽，將其效果套用至該技能。同一個技能內不能鑲嵌多個相同分類的輔助寶石。"
          : "放入技能面板中技能的辅助宝石插槽，将其效果应用至该技能。同一个技能内不能镶嵌多个相同分类的辅助宝石。";
      }
      if (
        /^Place one or more Skill Gems into this Meta Gem's sockets in the Skills Panel\.\s*The socketed Skills will be incorporated into the Meta Gem's effect\.$/i.test(
          text
        )
      ) {
        return isTw
          ? "在技能面板中將一顆或多顆技能寶石放入此元寶石的插槽。鑲嵌的技能將融入此元寶石的效果中。"
          : "在技能面板中将一颗或多颗技能宝石放入此元宝石的插槽。镶嵌的技能将融入此元宝石的效果中。";
      }

      // 7. Skill metric lines under Main Skills (STRICT token-only match + must contain a digit!)
      // e.g. "1.0/s · cannot crit · 100% hit", "1.6m radius · 8s duration", "2.4 hits/s · 5 proj · 100% hit"
      // Strictly rejects prose like "Both weapons Hit separately..." or headers like "Hit Chance" / "AoE Radius".
      if (
        /\d/.test(text) &&
        /(?:hits\/s|\/s|\bcrit\b|\bhit\b|\bproj\b|\bradius\b|\bduration\b)/i.test(text) &&
        text.length <= 100
      ) {
        const metricOnlyRe =
          /^(?:\d+(?:\.\d+)?(?:hits\/s|\/s|%|m|s)?|·|•|\/|cannot\s+crit|crit|hits\/s|hit|proj|c|radius|duration|\s)+$/i;
        if (metricOnlyRe.test(text)) {
          const out = text
            .replace(/(\d+(?:\.\d+)?)\s*hits\/s\b/gi, isTw ? "$1擊/秒" : "$1击/秒")
            .replace(/\bhits\/s\b/gi, isTw ? "擊/秒" : "击/秒")
            .replace(/(\d+(?:\.\d+)?)\/s\b/gi, "$1次/秒")
            .replace(/\bcannot crit\b/gi, isTw ? "無法暴擊" : "无法暴击")
            .replace(/\bcrit\b/gi, isTw ? "暴擊" : "暴击")
            .replace(/\bhit\b/gi, "命中")
            .replace(/\bproj\s*\/\s*c\b/gi, "投射物 / 施放")
            .replace(/\bproj\b/gi, "投射物")
            .replace(/(\d+(?:\.\d+)?)m\s+radius\b/gi, isTw ? "$1米 範圍" : "$1米 范围")
            .replace(/\bradius\b/gi, isTw ? "範圍" : "范围")
            .replace(/(\d+(?:\.\d+)?)s\s+duration\b/gi, isTw ? "$1秒 持續" : "$1秒 持续");
          if (out !== text) return out;
        }
      }

      // 7b. Economy Type filter badges with counts: "Body Armour [143]" -> "胸甲 [143]"
      m = text.match(/^([A-Za-z][A-Za-z \-]{1,35})\s+(\[\d+\])$/);
      if (m) {
        const zhType = lookupExact(m[1].trim());
        if (zhType) {
          return `${zhType} ${m[2]}`;
        }
      }

      // 7b. Sidebar Rarity + Item Type (e.g. "Magic Flask", "Rare Ring", "Rare Two Handed Sword")
      m = text.match(/^(Normal|Magic|Rare|Unique)\s+([A-Za-z][A-Za-z \-]{1,35})$/);
      if (m) {
        const rarityMap = {
          normal: "普通",
          magic: "魔法",
          rare: "稀有",
          unique: isTw ? "傳奇" : "暗金",
        };
        const rest = m[2].trim();
        const zhRest = lookupExact(rest);
        if (zhRest) {
          return `${rarityMap[m[1].toLowerCase()]} ${zhRest}`;
        }
      }

      // 7c. Weapon Configuration pairs: "Dual <Item>" and "<Item A> / <Item B>"
      if (/^Dual\s+[A-Za-z][A-Za-z \-]{1,30}$/.test(text)) {
        const inner = text.slice(5).trim();
        const zhInner = lookupExact(inner);
        if (zhInner) {
          return `${isTw ? "雙持" : "双持"} ${zhInner}`;
        }
      }
      if (text.includes(" / ") && text.length <= 60 && !/\d/.test(text)) {
        const parts = text.split(" / ").map((p) => p.trim());
        if (parts.length === 2) {
          const z0 = lookupExact(parts[0]);
          const z1 = lookupExact(parts[1]);
          if (z0 && z1) {
            return `${z0} / ${z1}`;
          }
        }
      }

      // 7d. Comma-separated Gem Tags / Item Class Lists
      // e.g. "Attack, Sword, Melee, Strike, AoE, Physical, Conditional"
      if (text.includes(", ") && !/[.!?]$/.test(text) && text.length <= 140) {
        const parts = text.split(", ").map((p) => p.trim());
        if (parts.length >= 2 && parts.length <= 12) {
          const translatedParts = [];
          let allHit = true;
          for (let i = 0; i < parts.length; i++) {
            const p = parts[i];
            if (!p || p.length > 35 || /\s{2,}/.test(p)) {
              allHit = false;
              break;
            }
            const zhP = lookupExact(p);
            if (!zhP) {
              allHit = false;
              break;
            }
            translatedParts.push(zhP);
          }
          if (allHit) {
            return translatedParts.join(", ");
          }
        }
      }

      // 8. "<Unique Jewel> <Jewel Base>" (e.g. "Flesh Crucible Diamond")
      for (let i = 0; i < JEWEL_BASES.length; i++) {
        const base = JEWEL_BASES[i];
        if (text.endsWith(" " + base)) {
          const uName = text.slice(0, -(base.length + 1)).trim();
          const zhName = lookupExact(uName);
          const zhBase = lookupExact(base);
          if (zhName && zhBase) return `${zhName} ${zhBase}`;
        }
      }

      // 9. Compound "A - B" headings (e.g. "Valley of the Titans - Clan Relics")
      if (text.includes(" - ") && text.length <= 100) {
        const parts = text.split(" - ");
        if (parts.length === 2 || parts.length === 3) {
          let hitCount = 0;
          const mapped = parts.map((p) => {
            const tp = p.trim();
            const zh = lookupExact(tp) || translateStructuredPattern(tp);
            if (zh) {
              hitCount += 1;
              return zh;
            }
            return tp;
          });
          if (hitCount > 0) {
            return mapped.join(" - ");
          }
        }
      }

      return null;
    }

    function translateSingleLine(line, mode) {
      if (!line) return null;
      if (line.length <= 1) return null;
      if (PURE_SYMBOL_OR_NUM_RE.test(line)) return null;
      if (URL_RE.test(line)) return null;
      if (Normalizer.hasCJK(line)) return null;

      // Exact match first (for UI / items / gems / passives / static mods)
      const exact = lookupExact(line);
      if (exact && exact !== line) return exact;

      // Structured tooltip header
      const header = translateHeader(line);
      if (header && header !== line) return header;

      // Structured PoE2 Ninja build/quest/skill metric patterns
      const pat = translateStructuredPattern(line);
      if (pat && pat !== line) return pat;

      // Dynamic mod template
      const dyn = translateDynamicMod(line);
      if (dyn && dyn !== line) return dyn;

      void mode;
      return null;
    }

    function translateText(rawText, options) {
      if (rawText == null || typeof rawText !== "string") return null;
      const mode = options && options.mode ? options.mode : "full";

      const leadMatch = rawText.match(/^\s*/);
      const trailMatch = rawText.match(/\s*$/);
      const lead = leadMatch ? leadMatch[0] : "";
      const trail = trailMatch ? trailMatch[0] : "";
      const trimmed = Normalizer.normalizeWhitespace(rawText);

      if (!trimmed) return null;
      if (Normalizer.hasCJK(trimmed)) return null;
      if (PURE_SYMBOL_OR_NUM_RE.test(trimmed)) return null;
      if (URL_RE.test(trimmed)) return null;

      // Multi-line text: try whole-block exact/mod first, then paragraph-by-paragraph, then line-by-line
      if (trimmed.includes("\n")) {
        const wholeExact = lookupExact(trimmed);
        if (wholeExact && wholeExact !== trimmed) return lead + wholeExact + trail;

        const { template, numbers } = Normalizer.extractNumbersAndTemplate(trimmed);
        if (numbers.length > 0 && template.includes("#")) {
          const wholeMod = lookupModTemplate(template, numbers);
          if (wholeMod && wholeMod !== trimmed) return lead + wholeMod + trail;
        }

        if (/\n\s*\n/.test(trimmed)) {
          const paras = trimmed.split(/\n\s*\n+/);
          let pChanged = false;
          const outParas = paras.map((para) => {
            const pTrim = para.trim();
            const pExact = lookupExact(pTrim);
            if (pExact && pExact !== pTrim) {
              pChanged = true;
              return pExact;
            }
            const pt = Normalizer.extractNumbersAndTemplate(pTrim);
            if (pt.numbers.length > 0 && pt.template.includes("#")) {
              const pMod = lookupModTemplate(pt.template, pt.numbers);
              if (pMod && pMod !== pTrim) {
                pChanged = true;
                return pMod;
              }
            }
            const lines = pTrim.split("\n");
            let lChanged = false;
            const outLines = lines.map((line) => {
              const t = translateSingleLine(line, mode);
              if (t !== null && t !== line) {
                lChanged = true;
                return t;
              }
              return line;
            });
            if (lChanged) {
              pChanged = true;
              return outLines.join("\n");
            }
            return para;
          });
          return pChanged ? lead + outParas.join("\n\n") + trail : null;
        }

        const lines = trimmed.split("\n");
        let changed = false;
        const outLines = lines.map((line) => {
          const t = translateSingleLine(line, mode);
          if (t !== null && t !== line) {
            changed = true;
            return t;
          }
          return line;
        });
        return changed ? lead + outLines.join("\n") + trail : null;
      }

      const translated = translateSingleLine(trimmed, mode);
      if (translated === null || translated === trimmed) return null;
      return lead + translated + trail;
    }

    function translateModOnly(rawText) {
      return translateText(rawText, { mode: "mod" });
    }

    return {
      lang,
      meta: (dict && dict.meta) || {},
      counts: {
        ui: uiMap.size,
        exact: exactMap.size,
        mods: modMap.size,
      },
      translateText,
      translateModOnly,
    };
  }

  const api = { createTranslator };
  root.Poe2ZhTranslator = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
