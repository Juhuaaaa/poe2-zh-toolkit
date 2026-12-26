/* MAIN-world API & DOM hook for PoE2 Official International Trade.
 * Intercepts /api/trade2/data/* and /api/trade2/fetch/* locally before rendering
 * while keeping all official query IDs, types, and names intact. */
(function () {
  "use strict";

  var LS_LANG_KEY = "poe2tk_lang";
  var LS_CACHE_KEY = "poe2tk_cache_ver";
  var selected = "";
  try {
    selected = localStorage.getItem(LS_LANG_KEY) || "";
  } catch (_err) {
    selected = "";
  }

  function clearTradeCache(token) {
    try {
      if (localStorage.getItem(LS_CACHE_KEY) === token) return;
      Object.keys(localStorage).forEach(function (k) {
        if (k.indexOf("lscache-trade") === 0) localStorage.removeItem(k);
      });
      localStorage.setItem(LS_CACHE_KEY, token);
    } catch (_err) {
      /* private mode / blocked storage */
    }
  }

  if (selected === "off") {
    clearTradeCache("off");
    if (document.documentElement) {
      document.documentElement.setAttribute("data-poe2tk-lang", "off");
    }
    return;
  }

  if (globalThis.__POE2_TK_TRADE_ACTIVE__) return;
  var lang = selected === "tw" ? "tw" : "cn";
  var dict = lang === "tw" ? globalThis.__POE2_TK_TRADE_TW__ : globalThis.__POE2_TK_TRADE_CN__;
  var engine = globalThis.Poe2TkTradeEngine;
  if (!dict || !engine) return;

  globalThis.__POE2_TK_TRADE_ACTIVE__ = true;
  if (document.documentElement) {
    document.documentElement.setAttribute("data-poe2tk-lang", lang);
  }

  var cacheVersion = String((dict.meta && dict.meta.version) || "1.2.0") + ":" + lang;
  clearTradeCache(cacheVersion);

  function classifyEndpoint(rawUrl) {
    try {
      var u = new URL(String(rawUrl || ""), location.href);
      var m = u.pathname.match(/\/api\/trade2?\/data\/(stats|items|static|filters)(?:\/|$)/);
      if (m) return m[1];
      if (/\/api\/trade2?\/fetch(?:\/|$)/.test(u.pathname)) return "fetch";
    } catch (_err) {
      /* ignore invalid URL */
    }
    return "";
  }

  function transformPayload(kind, data) {
    if (kind === "stats") return engine.translateStatsPayload(data, dict);
    if (kind === "items") return engine.translateItemsPayload(data, dict);
    if (kind === "static") return engine.translateStaticPayload(data, dict);
    if (kind === "filters") return engine.translateFiltersPayload(data, dict);
    if (kind === "fetch") return engine.translateFetchPayload(data, dict);
    return data;
  }

  // Intercept window.fetch
  if (typeof globalThis.fetch === "function") {
    var origFetch = globalThis.fetch;
    globalThis.fetch = function (input) {
      var url = typeof input === "string" ? input : (input && input.url) || "";
      var kind = classifyEndpoint(url);
      var pending = origFetch.apply(this, arguments);
      if (!kind) return pending;
      return pending.then(function (resp) {
        if (!resp || !resp.ok) return resp;
        var ct = resp.headers.get("content-type") || "";
        if (ct.indexOf("json") === -1) return resp;
        return resp
          .clone()
          .json()
          .then(function (json) {
            transformPayload(kind, json);
            var h = new Headers();
            h.set("content-type", "application/json; charset=utf-8");
            return new Response(JSON.stringify(json), {
              status: resp.status,
              statusText: resp.statusText,
              headers: h,
            });
          })
          .catch(function () {
            return resp;
          });
      });
    };
  }

  // Intercept XMLHttpRequest
  try {
    var origOpen = XMLHttpRequest.prototype.open;
    var origSend = XMLHttpRequest.prototype.send;
    var origAddEventListener = XMLHttpRequest.prototype.addEventListener;

    function rewriteXhr(xhr) {
      if (!xhr || xhr.__poe2TkDone) return;
      var kind = classifyEndpoint(xhr.__poe2TkUrl);
      if (!kind) return;
      try {
        var isJson = xhr.responseType === "json";
        var json = isJson ? xhr.response : JSON.parse(xhr.responseText);
        if (!json) return;
        transformPayload(kind, json);
        var serialized = JSON.stringify(json);
        Object.defineProperty(xhr, "responseText", {
          configurable: true,
          get: function () {
            return serialized;
          },
        });
        if (isJson) {
          Object.defineProperty(xhr, "response", {
            configurable: true,
            get: function () {
              return json;
            },
          });
        }
        xhr.__poe2TkDone = true;
      } catch (_err) {
        /* leave original payload untouched */
      }
    }

    XMLHttpRequest.prototype.open = function (_method, url) {
      this.__poe2TkUrl = url;
      this.__poe2TkDone = false;
      return origOpen.apply(this, arguments);
    };

    XMLHttpRequest.prototype.addEventListener = function (type, listener, options) {
      var xhr = this;
      if (
        (type === "load" || type === "loadend" || type === "readystatechange") &&
        typeof listener === "function"
      ) {
        var wrapped = function () {
          if (type !== "readystatechange" || xhr.readyState === 4) {
            rewriteXhr(xhr);
          }
          return listener.apply(this, arguments);
        };
        return origAddEventListener.call(this, type, wrapped, options);
      }
      return origAddEventListener.apply(this, arguments);
    };

    XMLHttpRequest.prototype.send = function () {
      var xhr = this;
      var origReady = xhr.onreadystatechange;
      if (typeof origReady === "function") {
        xhr.onreadystatechange = function () {
          if (xhr.readyState === 4) rewriteXhr(xhr);
          return origReady.apply(this, arguments);
        };
      }
      var origLoad = xhr.onload;
      if (typeof origLoad === "function") {
        xhr.onload = function () {
          rewriteXhr(xhr);
          return origLoad.apply(this, arguments);
        };
      }
      var origLoadEnd = xhr.onloadend;
      if (typeof origLoadEnd === "function") {
        xhr.onloadend = function () {
          rewriteXhr(xhr);
          return origLoadEnd.apply(this, arguments);
        };
      }
      origAddEventListener.call(xhr, "load", function () {
        rewriteXhr(xhr);
      });
      return origSend.apply(this, arguments);
    };
  } catch (_err) {
    /* ignore */
  }

  // Lightweight DOM pass for remaining static UI chrome
  var SKIP_SELECTOR =
    'script,style,noscript,textarea,input,code,pre,[contenteditable="true"],[data-poe2tk-skip],#poe2tk-drawer-host';
  var scanTimer = 0;

  function shouldSkip(node) {
    var parent = node.parentElement;
    if (!parent) return true;
    try {
      return !!parent.closest(SKIP_SELECTOR);
    } catch (_err) {
      return true;
    }
  }

  function processDom(rootNode) {
    if (!rootNode) return;
    if (rootNode.nodeType === 1 && !shouldSkip(rootNode)) {
      var attrs = ["placeholder", "title", "aria-label"];
      for (var a = 0; a < attrs.length; a++) {
        var val = rootNode.getAttribute(attrs[a]);
        if (!val || val.length > 140 || !/[A-Za-z]/.test(val)) continue;
        var mapped = engine.translateText(val, dict);
        if (mapped && mapped !== val) rootNode.setAttribute(attrs[a], mapped);
      }
    }
    var walker = document.createTreeWalker(rootNode, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        return shouldSkip(n) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
      },
    });
    var node;
    while ((node = walker.nextNode())) {
      var raw = node.nodeValue;
      if (!raw || raw.length > 160 || !/[A-Za-z]/.test(raw)) continue;
      var trimmed = raw.trim();
      if (!trimmed) continue;
      var out = engine.translateText(trimmed, dict);
      if (out && out !== trimmed) {
        node.nodeValue = raw.replace(trimmed, out);
      }
    }
    if (rootNode.querySelectorAll) {
      var els = rootNode.querySelectorAll("[placeholder],[title],[aria-label]");
      for (var i = 0; i < els.length; i++) {
        if (shouldSkip(els[i])) continue;
        var el = els[i];
        var atList = ["placeholder", "title", "aria-label"];
        for (var j = 0; j < atList.length; j++) {
          var v = el.getAttribute(atList[j]);
          if (!v || v.length > 140 || !/[A-Za-z]/.test(v)) continue;
          var tr = engine.translateText(v, dict);
          if (tr && tr !== v) el.setAttribute(atList[j], tr);
        }
      }
    }
  }

  function queueScan() {
    if (scanTimer) return;
    scanTimer = setTimeout(function () {
      scanTimer = 0;
      processDom(document.body || document.documentElement);
    }, 60);
  }

  if (document.documentElement) {
    new MutationObserver(queueScan).observe(document.documentElement, {
      childList: true,
      subtree: true,
      characterData: true,
    });
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", queueScan);
  } else {
    queueScan();
  }
})();
