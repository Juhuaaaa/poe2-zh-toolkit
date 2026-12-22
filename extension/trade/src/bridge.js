/* ISOLATED-world language bridge for official PoE2 Trade pages.
 * Maps canonical extension setting (`zh-CN` | `zh-TW` | `off`) to page
 * `localStorage.poe2tk_lang` (`cn` | `tw` | `off`) before MAIN-world hooks run. */
(function () {
  "use strict";

  var LS_KEY = "poe2tk_lang";
  var GUARD_KEY = "poe2tk_lang_guard";

  function toTradeLang(raw) {
    if (raw === "off") return "off";
    if (raw === "zh-TW" || raw === "tw") return "tw";
    return "cn";
  }

  function saveLocal(val) {
    try {
      localStorage.setItem(LS_KEY, val);
    } catch (_err) {
      /* storage unavailable */
    }
  }

  function sync(raw, triggeredByChange) {
    var next = toTradeLang(raw);
    saveLocal(next);
    var docEl = document.documentElement;
    var active = docEl && docEl.getAttribute("data-poe2tk-lang");
    if (!active || active === next) return;

    if (triggeredByChange) {
      try {
        sessionStorage.removeItem(GUARD_KEY);
      } catch (_err) {
        /* ignore */
      }
      location.reload();
      return;
    }

    try {
      if (sessionStorage.getItem(GUARD_KEY) === next) return;
      sessionStorage.setItem(GUARD_KEY, next);
    } catch (_err) {
      return;
    }
    location.reload();
  }

  try {
    chrome.storage.local.get({ lang: "zh-CN" }, function (res) {
      sync(res && res.lang, false);
    });
    if (chrome.storage.onChanged) {
      chrome.storage.onChanged.addListener(function (changes, area) {
        if (area === "local" && changes.lang) {
          sync(changes.lang.newValue, true);
        }
      });
    }
  } catch (_err) {
    /* extension context invalidated */
  }
})();
