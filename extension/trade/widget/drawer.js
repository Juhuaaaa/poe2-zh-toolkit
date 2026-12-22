/* Floating Obsidian Glass Drawer logic (2-tab UI, pure DOM APIs). */
(function () {
  "use strict";

  var DEFAULT_LEAGUE = "Conquerors of Wraeclast";
  var RATE_TTL_MS = 15 * 60 * 1000;
  var BM_KEY = "poe2tk_bookmarks";
  var HL_KEY = "poe2tk_highlight";

  var params = new URLSearchParams(location.search);
  var urlLeague = (params.get("league") || "").trim();

  var dwVersion = document.getElementById("dwVersion");
  if (dwVersion && chrome.runtime && chrome.runtime.getManifest) {
    dwVersion.textContent = "v" + chrome.runtime.getManifest().version;
  }

  // Close button -> ask host launcher to collapse into floating pill
  var closeBtn = document.getElementById("closeBtn");
  if (closeBtn) {
    closeBtn.addEventListener("click", function () {
      window.parent.postMessage({ type: "poe2tk:close" }, "*");
    });
  }

  // Tabs switching
  var tabs = Array.from(document.querySelectorAll(".dw-tab"));
  var panes = Array.from(document.querySelectorAll(".dw-pane"));
  tabs.forEach(function (tab) {
    tab.addEventListener("click", function () {
      var target = tab.getAttribute("data-tab");
      tabs.forEach(function (t) {
        var on = t === tab;
        t.classList.toggle("active", on);
        t.setAttribute("aria-selected", on ? "true" : "false");
      });
      panes.forEach(function (p) {
        var on = p.getAttribute("data-pane") === target;
        p.classList.toggle("active", on);
        p.hidden = !on;
      });
    });
  });

  // 3-way canonical language switcher (zh-CN | zh-TW | off)
  var langBtns = Array.from(document.querySelectorAll(".seg-item"));
  function normLang(raw) {
    if (raw === "off") return "off";
    if (raw === "zh-TW" || raw === "tw") return "zh-TW";
    return "zh-CN";
  }
  function paintLang(lang) {
    langBtns.forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-lang") === lang);
    });
  }
  chrome.storage.local.get({ lang: "zh-CN" }, function (res) {
    paintLang(normLang(res && res.lang));
  });
  if (chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener(function (changes, area) {
      if (area === "local" && changes.lang) {
        paintLang(normLang(changes.lang.newValue));
      }
    });
  }
  langBtns.forEach(function (btn) {
    btn.addEventListener("click", function () {
      var next = normLang(btn.getAttribute("data-lang"));
      paintLang(next);
      chrome.storage.local.set({ lang: next });
    });
  });

  // Rolled-value highlight toggle
  var hlSwitch = document.getElementById("highlightSwitch");
  chrome.storage.local.get({ poe2tk_highlight: true }, function (res) {
    hlSwitch.checked = !(res && res[HL_KEY] === false);
  });
  hlSwitch.addEventListener("change", function () {
    var obj = {};
    obj[HL_KEY] = hlSwitch.checked;
    chrome.storage.local.set(obj);
  });

  // Currency exchange rates
  var leagueInput = document.getElementById("leagueInput");
  var refreshBtn = document.getElementById("refreshRatesBtn");
  var rateUpdated = document.getElementById("rateUpdated");
  var rateMsg = document.getElementById("rateMsg");
  var kpiD2C = document.getElementById("kpiD2C");
  var kpiE2C = document.getElementById("kpiE2C");
  var kpiD2E = document.getElementById("kpiD2E");

  leagueInput.value = urlLeague || DEFAULT_LEAGUE;

  function rateCacheKey() {
    return "poe2tk_rates:" + (leagueInput.value.trim() || DEFAULT_LEAGUE);
  }

  function showRates(rates, ts) {
    var R = window.Poe2TkRates;
    kpiD2C.textContent = R.formatRate(rates.divineToChaos);
    kpiE2C.textContent = R.formatRate(rates.exaltedToChaos);
    kpiD2E.textContent = R.formatRate(rates.divineToExalted);
    var d = new Date(ts);
    var hh = String(d.getHours()).padStart(2, "0");
    var mm = String(d.getMinutes()).padStart(2, "0");
    rateUpdated.textContent = "更新于 " + hh + ":" + mm;
    rateMsg.hidden = true;
  }

  function fetchRates() {
    var lg = leagueInput.value.trim() || DEFAULT_LEAGUE;
    leagueInput.value = lg;
    refreshBtn.disabled = true;
    rateMsg.hidden = true;
    fetch(
      "https://poe.ninja/poe2/api/economy/exchange/current/overview?league=" +
        encodeURIComponent(lg) +
        "&type=Currency"
    )
      .then(function (resp) {
        if (!resp.ok) throw new Error("HTTP " + resp.status);
        return resp.json();
      })
      .then(function (json) {
        var rates = window.Poe2TkRates.computeExchangeRates(json);
        if (!rates) throw new Error("该赛季暂无混沌石基准报价，请确认赛季英文名。");
        var now = Date.now();
        var o = {};
        o[rateCacheKey()] = { rates: rates, at: now };
        chrome.storage.local.set(o);
        showRates(rates, now);
      })
      .catch(function (err) {
        rateMsg.textContent = "获取失败：" + err.message;
        rateMsg.hidden = false;
      })
      .then(function () {
        refreshBtn.disabled = false;
      });
  }

  refreshBtn.addEventListener("click", fetchRates);
  chrome.storage.local.get([rateCacheKey()], function (got) {
    var hit = got && got[rateCacheKey()];
    if (hit && hit.rates) {
      showRates(hit.rates, hit.at);
      if (Date.now() - hit.at >= RATE_TTL_MS) {
        rateUpdated.textContent = "缓存已过期";
      }
    }
  });

  // Saved Search Bookmarks (pure DOM APIs)
  var bmTreeEl = document.getElementById("bmTree");
  var bmEmptyEl = document.getElementById("bmEmpty");
  var bmFilterEl = document.getElementById("bmFilterInput");
  var addBmBtn = document.getElementById("addBookmarkBtn");
  var addFolderBtn = document.getElementById("addFolderBtn");
  var bmData = [];
  var urlWaiters = {};
  var reqSeq = 0;

  function makeId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  function saveBm(cb) {
    var o = {};
    o[BM_KEY] = bmData;
    chrome.storage.local.set(o, cb || function () {});
  }

  function askCurrentUrl(cb) {
    var id = "u" + ++reqSeq;
    urlWaiters[id] = cb;
    window.parent.postMessage({ type: "poe2tk:req-url", reqId: id }, "*");
    setTimeout(function () {
      if (urlWaiters[id]) {
        delete urlWaiters[id];
        cb("");
      }
    }, 1200);
  }

  window.addEventListener("message", function (ev) {
    var msg = ev.data;
    if (msg && msg.type === "poe2tk:res-url" && urlWaiters[msg.reqId]) {
      var fn = urlWaiters[msg.reqId];
      delete urlWaiters[msg.reqId];
      fn(msg.url || "");
    }
  });

  function startRename(span, node) {
    var inp = document.createElement("input");
    inp.type = "text";
    inp.className = "bm-rename-input";
    inp.value = node.name;
    span.replaceWith(inp);
    inp.focus();
    inp.select();
    var finished = false;
    function commit(apply) {
      if (finished) return;
      finished = true;
      if (apply && inp.value.trim()) node.name = inp.value.trim();
      saveBm(renderBm);
    }
    inp.addEventListener("keydown", function (e) {
      if (e.key === "Enter") commit(true);
      if (e.key === "Escape") commit(false);
    });
    inp.addEventListener("blur", function () {
      commit(true);
    });
  }

  function moveNode(list, idx, delta) {
    var target = idx + delta;
    if (target < 0 || target >= list.length) return;
    var tmp = list[idx];
    list[idx] = list[target];
    list[target] = tmp;
    saveBm(renderBm);
  }

  function makeRow(node, list, idx, isChild) {
    var row = document.createElement("div");
    row.className = "bm-row" + (node.type === "folder" ? " is-folder" : "") + (isChild ? " is-child" : "");

    if (node.type === "folder") {
      var toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "bm-icon-btn";
      toggle.textContent = node.collapsed ? "▸" : "▾";
      toggle.addEventListener("click", function () {
        node.collapsed = !node.collapsed;
        saveBm(renderBm);
      });
      row.appendChild(toggle);
    }

    var nameSpan = document.createElement("span");
    nameSpan.className = "bm-name";
    nameSpan.textContent = node.name;
    nameSpan.title = node.url || node.name;
    if (node.type === "item" && node.url) {
      nameSpan.addEventListener("click", function () {
        window.open(node.url, "_blank", "noopener,noreferrer");
      });
    } else if (node.type === "folder") {
      nameSpan.addEventListener("click", function () {
        node.collapsed = !node.collapsed;
        saveBm(renderBm);
      });
    }
    nameSpan.addEventListener("dblclick", function () {
      startRename(nameSpan, node);
    });
    row.appendChild(nameSpan);

    var upBtn = document.createElement("button");
    upBtn.type = "button";
    upBtn.className = "bm-icon-btn";
    upBtn.textContent = "↑";
    upBtn.title = "上移";
    upBtn.addEventListener("click", function () {
      moveNode(list, idx, -1);
    });
    row.appendChild(upBtn);

    var renBtn = document.createElement("button");
    renBtn.type = "button";
    renBtn.className = "bm-icon-btn";
    renBtn.textContent = "✎";
    renBtn.title = "重命名";
    renBtn.addEventListener("click", function () {
      startRename(nameSpan, node);
    });
    row.appendChild(renBtn);

    var delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "bm-icon-btn del";
    delBtn.textContent = "×";
    delBtn.title = "删除";
    delBtn.addEventListener("click", function () {
      list.splice(idx, 1);
      saveBm(renderBm);
    });
    row.appendChild(delBtn);

    return row;
  }

  function renderBm() {
    bmTreeEl.textContent = "";
    var kw = (bmFilterEl.value || "").trim().toLowerCase();
    var rendered = 0;

    bmData.forEach(function (node, idx) {
      if (node.type === "folder") {
        var children = Array.isArray(node.children) ? node.children : [];
        var visibleChildren = kw
          ? children.filter(function (c) {
              return (c.name || "").toLowerCase().indexOf(kw) !== -1;
            })
          : children;
        var folderMatch = !kw || (node.name || "").toLowerCase().indexOf(kw) !== -1 || visibleChildren.length > 0;
        if (!folderMatch) return;
        bmTreeEl.appendChild(makeRow(node, bmData, idx, false));
        rendered++;
        if (!node.collapsed || kw) {
          visibleChildren.forEach(function (child) {
            var realIdx = children.indexOf(child);
            bmTreeEl.appendChild(makeRow(child, children, realIdx, true));
            rendered++;
          });
        }
      } else {
        if (kw && (node.name || "").toLowerCase().indexOf(kw) === -1) return;
        bmTreeEl.appendChild(makeRow(node, bmData, idx, false));
        rendered++;
      }
    });

    bmEmptyEl.hidden = rendered > 0;
  }

  bmFilterEl.addEventListener("input", renderBm);

  addFolderBtn.addEventListener("click", function () {
    bmData.push({ id: makeId(), type: "folder", name: "新分组", collapsed: false, children: [] });
    saveBm(renderBm);
  });

  addBmBtn.addEventListener("click", function () {
    askCurrentUrl(function (url) {
      if (!url) return;
      var stamp = new Date().toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" });
      var item = { id: makeId(), type: "item", name: "市集查询 " + stamp, url: url };
      // If there is an expanded folder, insert inside the first expanded one for quick grouping
      var openFolder = bmData.find(function (n) {
        return n.type === "folder" && !n.collapsed;
      });
      if (openFolder) {
        openFolder.children = openFolder.children || [];
        openFolder.children.push(item);
      } else {
        bmData.push(item);
      }
      saveBm(renderBm);
    });
  });

  chrome.storage.local.get({ poe2tk_bookmarks: [] }, function (res) {
    bmData = Array.isArray(res && res[BM_KEY]) ? res[BM_KEY] : [];
    renderBm();
  });
})();
