/* ISOLATED-world bridge: chrome.storage (popup / sidebar) -> page localStorage,
 * so the MAIN-world hook can pick 简体 / 繁體 / off before the trade site renders.
 * Shares the canonical language key (`zh-CN` / `zh-TW` / `off`) with poe.ninja/poe2. */
(function () {
  'use strict';
  var KEY = 'poe-cn-lang';
  var GUARD = 'poe-cn-lang-applied';

  function normalizeTradeLang(raw) {
    if (raw === 'off') return 'off';
    if (raw === 'zh-TW' || raw === 'tw') return 'tw';
    return 'cn';
  }

  function writeLocalLang(lang) {
    try { localStorage.setItem(KEY, lang); } catch (e) { /* storage disabled */ }
  }

  function apply(stored, fromChange) {
    var lang = normalizeTradeLang(stored);
    writeLocalLang(lang);
    var el = document.documentElement;
    var applied = el && el.getAttribute('data-poe-cn-lang');
    if (!applied || applied === lang) return;
    if (fromChange) {
      try { sessionStorage.removeItem(GUARD); } catch (e) { /* ignore */ }
      location.reload();
      return;
    }
    try {
      if (sessionStorage.getItem(GUARD) === lang) return;
      sessionStorage.setItem(GUARD, lang);
    } catch (e) { return; }
    location.reload();
  }

  try {
    chrome.storage.local.get({ lang: 'zh-CN' }, function (values) {
      apply(values && values.lang, false);
    });
    if (chrome.storage.onChanged) {
      chrome.storage.onChanged.addListener(function (changes, area) {
        if (area === 'local' && changes.lang) {
          apply(changes.lang.newValue, true);
        }
      });
    }
  } catch (e) { /* extension context lost (reload) */ }
})();
