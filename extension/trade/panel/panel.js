(function () {
  'use strict';
  var params = new URLSearchParams(location.search);
  var game = 'poe2';
  var leagueInput = document.getElementById('league');
  var status = document.getElementById('rateStatus');
  var button = document.getElementById('refresh');
  var CACHE_TTL = 15 * 60 * 1000;

  /* The PoE2 trade URL carries the realm slug "poe2" where PoE1 puts the real
   * league name (/trade2/search/poe2/<id>).  That slug is not a league and
   * poe.ninja returns an empty payload for it, so substitute a per-game
   * default.  Update DEFAULT_LEAGUE at league launches. */
  var REALM_SLUGS = { poe1: 1, poe2: 1 };
  var DEFAULT_LEAGUE = { poe1: 'Standard', poe2: 'Conquerors of Wraeclast' };
  var urlLeague = params.get('league') || '';
  leagueInput.value = REALM_SLUGS[urlLeague.trim().toLowerCase()] || !urlLeague
    ? DEFAULT_LEAGUE[game]
    : urlLeague;
  document.getElementById('realm').textContent = 'PoE 2 · 国际服';
  document.getElementById('version').textContent =
    (chrome.runtime.getManifest ? chrome.runtime.getManifest().version : '—');

  var langButtons = Array.prototype.slice.call(document.querySelectorAll('.segbtn'));
  function normalizePanelLang(raw) {
    if (raw === 'off') return '';
    if (raw === 'zh-TW' || raw === 'tw') return 'tw';
    return 'cn';
  }
  function markLang(lang) {
    langButtons.forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-lang') === lang);
    });
  }
  chrome.storage.local.get({ lang: 'zh-CN' }, function (values) {
    markLang(normalizePanelLang(values && values.lang));
  });
  if (chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener(function (changes, area) {
      if (area === 'local' && changes.lang) {
        markLang(normalizePanelLang(changes.lang.newValue));
      }
    });
  }
  langButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var lang = btn.getAttribute('data-lang') === 'tw' ? 'tw' : 'cn';
      var canonical = lang === 'tw' ? 'zh-TW' : 'zh-CN';
      markLang(lang);
      chrome.storage.local.set({ lang: canonical });
    });
  });

  var hlToggle = document.getElementById('hlToggle');
  chrome.storage.local.get({ 'poe-cn-highlight': true }, function (stored) {
    hlToggle.checked = stored['poe-cn-highlight'] !== false;
  });
  hlToggle.addEventListener('change', function () {
    chrome.storage.local.set({ 'poe-cn-highlight': hlToggle.checked });
  });

  function cacheKey() { return 'poe-cn-rates:' + game + ':' + leagueInput.value.trim(); }

  function render(rates, when) {
    var R = window.PoeCnRates;
    document.getElementById('d2c').textContent = R.fmt(rates.chaosPerDivine);
    document.getElementById('e2c').textContent = R.fmt(rates.chaosPerExalted);
    document.getElementById('d2e').textContent = R.fmt(rates.divinePerExalted);
    status.textContent = '更新于 ' + new Date(when).toLocaleString();
  }

  function fail(text) {
    status.textContent = text;
  }

  function load(cached) {
    var league = leagueInput.value.trim();
    if (REALM_SLUGS[league.toLowerCase()]) {
      league = DEFAULT_LEAGUE[game];
      leagueInput.value = league;
    }
    if (!league) { fail('请填写赛季名'); return; }
    button.disabled = true;
    fetch('https://poe.ninja/' + game + '/api/economy/exchange/current/overview?league=' +
      encodeURIComponent(league) + '&type=Currency')
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (payload) {
        var rates = window.PoeCnRates.computeRates(payload);
        if (!rates) throw new Error('该赛季没有混沌石报价，请确认赛季名（PoE2 当前联赛：' + DEFAULT_LEAGUE.poe2 + '）');
        var now = Date.now();
        var store = {};
        store[cacheKey()] = { rates: rates, at: now };
        chrome.storage.local.set(store);
        render(rates, now);
      })
      .catch(function (err) {
        fail('获取失败：' + err.message + (err.message.indexOf('赛季') >= 0 ? '' : '（国际服限定，可检查网络或稍后重试）'));
      })
      .then(function () { button.disabled = false; });
  }

  button.addEventListener('click', function () { load(false); });

  chrome.storage.local.get([cacheKey()], function (got) {
    var hit = got[cacheKey()];
    if (hit && hit.rates && Date.now() - hit.at < CACHE_TTL) {
      render(hit.rates, hit.at);
      return;
    }
    if (hit && hit.rates) render(hit.rates, hit.at);
  });
})();
