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
    return normText(
      String(s || "")
        .replace(/\[([^\]|]+)\|([^\]]+)\]/g, "$2")
        .replace(/\[([^\]]+)\]/g, "$1")
    );
  }

  function extractUnsignedNumbers(s) {
    var matches = String(s || "").match(/\d+(?:\.\d+)?/g);
    return matches ? matches.slice() : [];
  }

  function toTemplateKey(s) {
    return stripMarkup(s).replace(NUM_RE, "#");
  }

  function getUiLower(dict) {
    if (!dict || !dict.ui) return null;
    if (dict._uiLower) return dict._uiLower;
    var map = Object.create(null);
    var keys = Object.keys(dict.ui);
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      var lk = k.toLowerCase();
      if (!(lk in map)) map[lk] = dict.ui[k];
    }
    dict._uiLower = map;
    return map;
  }

  function lookupUi(text, dict) {
    if (!text || !dict || !dict.ui) return "";
    if (dict.ui[text]) return dict.ui[text];
    var low = getUiLower(dict);
    if (low) {
      var lk = text.toLowerCase();
      if (low[lk]) return low[lk];
    }
    return "";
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

    // Handle official templates that bake a fixed literal (e.g. "每占生命上限 1%，获得 # 点充能")
    // while the English description still exposes both numbers ("3" and "1").
    if (slots < enNums.length) {
      var zhLiterals = extractUnsignedNumbers(zhTemplate);
      if (zhLiterals.length > 0) {
        var remaining = enNums.slice();
        for (var l = 0; l < zhLiterals.length; l++) {
          var pos = remaining.indexOf(zhLiterals[l]);
          if (pos !== -1) remaining.splice(pos, 1);
        }
        if (remaining.length === slots) {
          enNums = remaining;
        }
      }
    }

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

  function translateTimeUnit(unit, isTw) {
    var u = String(unit || "").toLowerCase();
    if (u === "second") return "秒";
    if (u === "minute") return isTw ? "分鐘" : "分钟";
    if (u === "hour") return isTw ? "小時" : "小时";
    if (u === "day") return "天";
    if (u === "week") return isTw ? "週" : "周";
    if (u === "month") return isTw ? "個月" : "个月";
    return unit;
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

  function translateBracketedLabel(raw, dict) {
    if (!raw || typeof raw !== "string") return raw;
    // Exact PoE2 keyword bracket syntax: "[Key|Label]" or "[Label]"
    var mPipe = raw.match(/^\[([^\]|]+)\|([^\]]+)\]$/);
    if (mPipe) {
      var labelZh = translateText(mPipe[2], dict);
      if (labelZh === mPipe[2]) {
        var keyZh = translateText(mPipe[1], dict);
        if (keyZh !== mPipe[1]) labelZh = keyZh;
      }
      if (labelZh && labelZh !== mPipe[2]) {
        return "[" + mPipe[1] + "|" + labelZh + "]";
      }
      return raw;
    }
    var mSimple = raw.match(/^\[([^\]]+)\]$/);
    if (mSimple) {
      var innerZh = translateText(mSimple[1], dict);
      if (innerZh && innerZh !== mSimple[1]) {
        return "[" + mSimple[1] + "|" + innerZh + "]";
      }
      return raw;
    }
    return translateText(raw, dict);
  }

  function translateText(raw, dict) {
    if (!raw || !dict) return raw;
    var text = normText(raw);
    if (!text || CJK_RE.test(text)) return raw;

    var uiHit = lookupUi(text, dict);
    if (uiHit) return uiHit;
    if (dict.types && dict.types[text]) return dict.types[text];
    if (dict.names && dict.names[text]) return dict.names[text];

    var isTw = dict.meta && dict.meta.lang === "zh-TW";
    var lang = isTw ? "tw" : "cn";

    // Level / Tier suffix: "Uncut Skill Gem (Level 12)"
    var lvM = text.match(/^(.+?)\s*\((Level|Tier)\s+(\d+)\)$/i);
    if (lvM) {
      var baseZh = translateText(lvM[1], dict);
      if (baseZh && baseZh !== lvM[1]) {
        var unit = lvM[2].toLowerCase() === "level" ? (isTw ? "等級" : "等级") : isTw ? "階級" : "阶级";
        return baseZh + "（" + unit + " " + lvM[3] + "）";
      }
    }

    // "SHOWING 50 RESULTS (2893 MATCHED)"
    var showM = text.match(/^Showing\s+(\d+)\s+results?\s*\(([\d,]+)\s+matched\)$/i);
    if (showM) {
      return isTw
        ? "顯示 " + showM[1] + " 筆結果（共符合 " + showM[2] + " 筆）"
        : "显示 " + showM[1] + " 条结果（共匹配 " + showM[2] + " 条）";
    }

    // "listed 1 minute ago" / "listed 2 hours ago"
    var listedAgoM = text.match(/^listed\s+(\d+)\s+(second|minute|hour|day|week|month)s?\s+ago$/i);
    if (listedAgoM) {
      return listedAgoM[1] + " " + translateTimeUnit(listedAgoM[2], isTw) + "前上架";
    }

    // Relative listed time: "3 hours ago", "5 minutes ago", "2 days ago"
    var agoM = text.match(/^(\d+)\s+(second|minute|hour|day|week|month)s?\s+ago$/i);
    if (agoM) {
      return agoM[1] + " " + translateTimeUnit(agoM[2], isTw) + "前";
    }

    // Flask DOM fallback lines (when rendered as plain text)
    var consM = text.match(/^Consumes\s+(\d+)\s+of\s+(\d+)\s+Charges?\s+on\s+use$/i);
    if (consM) {
      return isTw
        ? "使用時消耗 " + consM[1] + " / " + consM[2] + " 充能"
        : "使用时消耗 " + consM[1] + " / " + consM[2] + " 点充能";
    }
    var curChM = text.match(/^Currently\s+has\s+(\d+)\s+Charges?$/i);
    if (curChM) {
      return isTw ? "目前擁有 " + curChM[1] + " 充能" : "当前拥有 " + curChM[1] + " 点充能";
    }
    var recM = text.match(/^Recovers\s+([\d,]+)\s+(Life|Mana)\s+over\s+(\d+(?:\.\d+)?)\s+Seconds?$/i);
    if (recM) {
      var resName = recM[2].toLowerCase() === "life" ? "生命" : "魔力";
      return isTw
        ? "在 " + recM[3] + " 秒內回復 " + recM[1] + " 點" + resName
        : "在 " + recM[3] + " 秒内恢复 " + recM[1] + " 点" + resName;
    }

    // Item level / stack / quality shorthand
    var colonM = text.match(
      /^(Item Level|Level|Quality|Stack Size|Requires|Exact Price|Asking Price|Negotiable Price|Fee):\s*(.+)$/i
    );
    if (colonM) {
      var key = colonM[1] + ":";
      var labelZh = lookupUi(key, dict) || lookupUi(colonM[1], dict);
      if (labelZh) {
        var val = colonM[2].trim();
        var valZh = translateText(val, dict);
        return labelZh + " " + valZh;
      }
    }

    // Fallback for DOM-rendered dynamic mod lines containing digits
    if (/\d/.test(text) && dict.modText) {
      var modOut = translateSingleModString(text, dict, lang);
      if (modOut && modOut !== text) return modOut;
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

  function translateModEntry(desc, tpl, lang, dict) {
    var aligned = alignPolarity(tpl, desc, lang);
    var out = desc ? backfillNumbers(aligned, desc) : aligned;
    if (!out) return "";

    // If official stat template is single-line while EN description has multiple lines
    // (e.g. "Requires no charge to use\nCannot be used more than once per second"),
    // append translations for any extra lines present in ui dict.
    if (desc && desc.indexOf("\n") !== -1 && out.indexOf("\n") === -1) {
      var enLines = desc.split(/\r?\n/);
      var extras = [];
      for (var i = 1; i < enLines.length; i++) {
        var ln = enLines[i].trim();
        if (!ln) continue;
        var trLn = lookupUi(stripMarkup(ln), dict) || translateSingleModString(ln, dict, lang);
        if (trLn && trLn !== ln && CJK_RE.test(trLn)) {
          extras.push(trLn);
        }
      }
      if (extras.length > 0) {
        out = out + "\n" + extras.join("\n");
      }
    }
    return out;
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
            var rendered = translateModEntry(desc, tpl, lang, dict);
            if (rendered) {
              entry.description = rendered;
              continue;
            }
          }
          if (desc) {
            var fallback = translateSingleModString(desc, dict, lang);
            if (fallback === desc && desc.indexOf("\n") !== -1) {
              var parts = desc.split(/\r?\n/);
              var changed = false;
              for (var lp = 0; lp < parts.length; lp++) {
                var pTr = lookupUi(stripMarkup(parts[lp]), dict) || translateSingleModString(parts[lp], dict, lang);
                if (pTr !== parts[lp]) {
                  parts[lp] = pTr;
                  changed = true;
                }
              }
              if (changed) fallback = parts.join("\n");
            }
            entry.description = fallback;
          }
        }
      }
    }

    if (Array.isArray(item.properties)) {
      for (var p = 0; p < item.properties.length; p++) {
        var prop = item.properties[p];
        if (prop && prop.name) prop.name = translateBracketedLabel(prop.name, dict);
      }
    }
    if (Array.isArray(item.requirements)) {
      for (var r = 0; r < item.requirements.length; r++) {
        var req = item.requirements[r];
        if (req && req.name) req.name = translateBracketedLabel(req.name, dict);
      }
    }
    var skillKeys = ["skills", "grantedSkills"];
    for (var s = 0; s < skillKeys.length; s++) {
      var skills = item[skillKeys[s]];
      if (!Array.isArray(skills)) continue;
      for (var si = 0; si < skills.length; si++) {
        var sk = skills[si];
        if (!sk) continue;
        if (sk.name) sk.name = translateBracketedLabel(sk.name, dict);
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
    translateBracketedLabel: translateBracketedLabel,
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
