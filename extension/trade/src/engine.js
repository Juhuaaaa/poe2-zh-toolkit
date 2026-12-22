/* Clean-room PoE2 Official Trade localization engine.
 * Pure JSON & string transforms — zero DOM access, safe for MAIN world & Node tests. */
(function (root) {
  "use strict";

  var CJK_RE = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/;
  var NUM_RE = /[+-]?\d+(?:\.\d+)?/g;
  var MOD_ARRAY_KEYS = [
    "explicitMods",
    "implicitMods",
    "enchantMods",
    "fracturedMods",
    "craftedMods",
    "desecratedMods",
    "runeMods",
    "mutatedMods",
    "utilityMods",
    "scourgeMods",
    "veiledMods",
    "crucibleMods",
    "sanctumMods",
  ];

  var POLARITY_PAIRS = {
    cn: [
      ["总增", "总降"],
      ["提高", "降低"],
      ["增加", "减少"],
      ["延长", "缩短"],
      ["加快", "减慢"],
    ],
    tw: [
      ["總增", "總降"],
      ["增加", "減少"],
      ["提高", "降低"],
      ["更多", "更少"],
      ["延長", "縮短"],
      ["加快", "減慢"],
    ],
  };

  function normText(s) {
    if (s == null) return "";
    return String(s).replace(/\u00a0/g, " ").replace(/[ \t]+/g, " ").trim();
  }

  function stripMarkup(s) {
    return normText(String(s || "").replace(/\[([^\]|]+)\|([^\]]+)\]/g, "$2").replace(/\[([^\]]+)\]/g, "$1"));
  }

  function extractUnsignedNumbers(s) {
    var matches = String(s || "").match(/\d+(?:\.\d+)?/g);
    return matches ? matches.slice() : [];
  }

  function toTemplateKey(s) {
    return stripMarkup(s).replace(NUM_RE, "#");
  }

  function alignPolarity(zhTemplate, enText, lang) {
    if (!zhTemplate || !enText) return zhTemplate;
    var low = String(enText).toLowerCase();
    var hasDown = /\b(?:less|reduced|slower|shorter)\b/.test(low);
    var hasUp = /\b(?:more|increased|faster|longer)\b/.test(low);
    if (hasDown === hasUp) return zhTemplate;

    var pairs = lang === "tw" ? POLARITY_PAIRS.tw : POLARITY_PAIRS.cn;
    var out = zhTemplate;
    for (var i = 0; i < pairs.length; i++) {
      var upWord = pairs[i][0];
      var downWord = pairs[i][1];
      if (hasDown && out.indexOf(upWord) !== -1 && out.indexOf(downWord) === -1) {
        out = out.replace(upWord, downWord);
        break;
      }
      if (hasUp && out.indexOf(downWord) !== -1 && out.indexOf(upWord) === -1) {
        out = out.replace(downWord, upWord);
        break;
      }
    }
    return out;
  }

  function backfillNumbers(zhTemplate, enDescription) {
    if (!zhTemplate) return "";
    if (zhTemplate.indexOf("#") === -1) return zhTemplate;

    var enNums = extractUnsignedNumbers(enDescription);
    if (!enNums.length) return "";

    var slots = (zhTemplate.match(/#/g) || []).length;
    if (slots !== enNums.length) return "";

    var idx = 0;
    var filled = zhTemplate.replace(/#/g, function () {
      return enNums[idx++];
    });

    // Preserve explicit negative sign when English description starts with negative value
    var enTrim = String(enDescription || "").trim();
    if (/^-\d/.test(enTrim) && filled.indexOf("+") === -1 && filled.indexOf("-") === -1) {
      filled = filled.replace(enNums[0], "-" + enNums[0]);
    }
    return filled;
  }

  function translateText(raw, dict) {
    if (!raw || !dict) return raw;
    var text = normText(raw);
    if (!text || CJK_RE.test(text)) return raw;

    var ui = dict.ui;
    if (ui && ui[text]) return ui[text];
    if (dict.types && dict.types[text]) return dict.types[text];
    if (dict.names && dict.names[text]) return dict.names[text];

    var isTw = dict.meta && dict.meta.lang === "zh-TW";

    // Level / Tier suffix: "Uncut Skill Gem (Level 12)"
    var lvM = text.match(/^(.+?)\s*\((Level|Tier)\s+(\d+)\)$/i);
    if (lvM) {
      var baseZh = translateText(lvM[1], dict);
      if (baseZh && baseZh !== lvM[1]) {
        var unit = lvM[2].toLowerCase() === "level" ? (isTw ? "等級" : "等级") : isTw ? "階級" : "阶级";
        return baseZh + "（" + unit + " " + lvM[3] + "）";
      }
    }

    // Relative listed time: "3 hours ago", "5 minutes ago", "2 days ago"
    var agoM = text.match(/^(\d+)\s+(second|minute|hour|day|week|month)s?\s+ago$/i);
    if (agoM) {
      var uMap = {
        second: "秒",
        minute: isTw ? "分鐘" : "分钟",
        hour: isTw ? "小時" : "小时",
        day: "天",
        week: isTw ? "週" : "周",
        month: isTw ? "個月" : "个月",
      };
      return agoM[1] + " " + uMap[agoM[2].toLowerCase()] + "前";
    }

    // Item level / stack / quality shorthand
    var colonM = text.match(/^(Item Level|Level|Quality|Stack Size|Requires|Exact Price|Asking Price|Negotiable Price):\s*(.+)$/i);
    if (colonM && ui) {
      var key = colonM[1] + ":";
      var labelZh = ui[key] || ui[colonM[1]];
      if (labelZh) {
        var val = colonM[2].trim();
        var valZh = translateText(val, dict);
        return labelZh + " " + valZh;
      }
    }

    return raw;
  }

  function translateStatsPayload(payload, dict) {
    if (!payload || !Array.isArray(payload.result) || !dict) return payload;
    var groups = dict.statGroups || {};
    var stats = dict.stats || {};
    var statOpts = dict.statOptions || {};

    for (var i = 0; i < payload.result.length; i++) {
      var g = payload.result[i];
      if (!g) continue;
      if (g.id && groups[g.id]) g.label = groups[g.id];
      var entries = g.entries;
      if (!Array.isArray(entries)) continue;
      for (var j = 0; j < entries.length; j++) {
        var e = entries[j];
        if (!e || !e.id) continue;
        if (stats[e.id]) e.text = stats[e.id];
        if (e.option && Array.isArray(e.option.options) && statOpts[e.id]) {
          var om = statOpts[e.id];
          for (var k = 0; k < e.option.options.length; k++) {
            var opt = e.option.options[k];
            if (opt && opt.id != null && om[String(opt.id)]) {
              opt.text = om[String(opt.id)];
            }
          }
        }
      }
    }
    return payload;
  }

  function translateItemsPayload(payload, dict) {
    if (!payload || !Array.isArray(payload.result) || !dict) return payload;
    var groups = dict.itemGroups || {};
    var types = dict.types || {};
    var names = dict.names || {};

    for (var i = 0; i < payload.result.length; i++) {
      var g = payload.result[i];
      if (!g) continue;
      if (g.id && groups[g.id]) g.label = groups[g.id];
      var entries = g.entries;
      if (!Array.isArray(entries)) continue;
      for (var j = 0; j < entries.length; j++) {
        var e = entries[j];
        if (!e) continue;
        var label = "";
        if (e.name && names[e.name]) {
          label = names[e.name];
        }
        if (e.type && types[e.type]) {
          label = label ? label + " " + types[e.type] : types[e.type];
        }
        if (label) e.text = label;
      }
    }
    return payload;
  }

  function translateStaticPayload(payload, dict) {
    if (!payload || !Array.isArray(payload.result) || !dict) return payload;
    var groups = dict.staticGroups || {};
    var entriesMap = dict.static || {};

    for (var i = 0; i < payload.result.length; i++) {
      var g = payload.result[i];
      if (!g) continue;
      if (g.id && groups[g.id]) g.label = groups[g.id];
      var entries = g.entries;
      if (!Array.isArray(entries)) continue;
      for (var j = 0; j < entries.length; j++) {
        var e = entries[j];
        if (!e || !e.id) continue;
        if (entriesMap[e.id]) e.text = entriesMap[e.id];
      }
    }
    return payload;
  }

  function translateFiltersPayload(payload, dict) {
    if (!payload || !Array.isArray(payload.result) || !dict) return payload;
    var groups = dict.filterGroups || {};
    var fText = dict.filters || {};
    var fOpts = dict.filterOptions || {};

    for (var i = 0; i < payload.result.length; i++) {
      var g = payload.result[i];
      if (!g) continue;
      if (g.id && groups[g.id]) g.title = groups[g.id];
      var filters = g.filters;
      if (!Array.isArray(filters)) continue;
      for (var j = 0; j < filters.length; j++) {
        var f = filters[j];
        if (!f || !f.id) continue;
        var fk = g.id + "." + f.id;
        if (fText[fk]) f.text = fText[fk];
        if (f.option && Array.isArray(f.option.options) && fOpts[fk]) {
          var om = fOpts[fk];
          for (var k = 0; k < f.option.options.length; k++) {
            var opt = f.option.options[k];
            if (opt && opt.id != null && om[String(opt.id)]) {
              opt.text = om[String(opt.id)];
            }
          }
        }
      }
    }
    return payload;
  }

  function translateSingleModString(desc, dict, lang) {
    if (!desc || CJK_RE.test(desc)) return desc;
    var tpl = toTemplateKey(desc);
    var modMap = dict.modText || {};
    var hit = modMap[tpl] || modMap[tpl.toLowerCase()];
    if (!hit || !CJK_RE.test(hit)) return desc;
    hit = alignPolarity(hit, desc, lang);
    var rendered = backfillNumbers(hit, desc);
    return rendered || desc;
  }

  function translateItemObject(item, dict) {
    if (!item || typeof item !== "object" || !dict) return item;
    var lang = dict.meta && dict.meta.lang === "zh-TW" ? "tw" : "cn";
    var stats = dict.stats || {};
    var types = dict.types || {};
    var names = dict.names || {};

    if (item.name && names[item.name]) {
      item.name = names[item.name];
    }

    var origBase = item.baseType || "";
    var zhBase = origBase && types[origBase] ? types[origBase] : "";
    if (zhBase) {
      var origTypeLine = item.typeLine || "";
      item.baseType = zhBase;
      if (origTypeLine) {
        if (origTypeLine === origBase || item.rarity === "Unique") {
          item.typeLine = zhBase;
        } else {
          item.typeLine = origTypeLine.replace(origBase, zhBase);
        }
      }
    }

    for (var m = 0; m < MOD_ARRAY_KEYS.length; m++) {
      var list = item[MOD_ARRAY_KEYS[m]];
      if (!Array.isArray(list)) continue;
      for (var i = 0; i < list.length; i++) {
        var entry = list[i];
        if (typeof entry === "string") {
          list[i] = translateSingleModString(entry, dict, lang);
          continue;
        }
        if (entry && typeof entry === "object") {
          var hash = entry.hash ? String(entry.hash) : "";
          var statId = hash.replace(/^stat\./, "");
          var desc = entry.description ? String(entry.description) : "";
          var tpl = stats[statId];
          if (tpl && CJK_RE.test(tpl)) {
            tpl = alignPolarity(tpl, desc, lang);
            var out = desc ? backfillNumbers(tpl, desc) : tpl;
            if (out) {
              entry.description = out;
              continue;
            }
          }
          if (desc) {
            entry.description = translateSingleModString(desc, dict, lang);
          }
        }
      }
    }

    if (Array.isArray(item.properties)) {
      for (var p = 0; p < item.properties.length; p++) {
        var prop = item.properties[p];
        if (prop && prop.name) prop.name = translateText(prop.name, dict);
      }
    }
    if (Array.isArray(item.requirements)) {
      for (var r = 0; r < item.requirements.length; r++) {
        var req = item.requirements[r];
        if (req && req.name) req.name = translateText(req.name, dict);
      }
    }
    var skillKeys = ["skills", "grantedSkills"];
    for (var s = 0; s < skillKeys.length; s++) {
      var skills = item[skillKeys[s]];
      if (!Array.isArray(skills)) continue;
      for (var si = 0; si < skills.length; si++) {
        var sk = skills[si];
        if (!sk) continue;
        if (sk.name) sk.name = translateText(sk.name, dict);
      }
    }
    if (Array.isArray(item.socketedItems)) {
      for (var so = 0; so < item.socketedItems.length; so++) {
        translateItemObject(item.socketedItems[so], dict);
      }
    }
    return item;
  }

  function translateFetchPayload(payload, dict) {
    if (!payload || !Array.isArray(payload.result) || !dict) return payload;
    for (var i = 0; i < payload.result.length; i++) {
      var row = payload.result[i];
      if (row && row.item) translateItemObject(row.item, dict);
    }
    return payload;
  }

  var api = {
    translateText: translateText,
    translateStatsPayload: translateStatsPayload,
    translateItemsPayload: translateItemsPayload,
    translateStaticPayload: translateStaticPayload,
    translateFiltersPayload: translateFiltersPayload,
    translateFetchPayload: translateFetchPayload,
  };

  root.Poe2TkTradeEngine = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
