/* Pure exchange-rate computation helpers shared by drawer.js and Node tests. */
(function (root) {
  "use strict";

  function validNum(val) {
    return typeof val === "number" && isFinite(val) ? val : null;
  }

  function computeExchangeRates(payload) {
    var lines = (payload && payload.lines) || [];
    var index = {};
    for (var i = 0; i < lines.length; i++) {
      var row = lines[i];
      if (row && row.id) index[row.id] = row;
    }
    var chaosVal = validNum(index.chaos && index.chaos.primaryValue);
    if (!chaosVal) return null;
    var divineVal = validNum(index.divine && index.divine.primaryValue);
    var exaltedVal = validNum(index.exalted && index.exalted.primaryValue);

    var divineToChaos = divineVal ? divineVal / chaosVal : null;
    var exaltedToChaos = exaltedVal ? exaltedVal / chaosVal : null;
    var divineToExalted = divineToChaos && exaltedToChaos ? divineToChaos / exaltedToChaos : null;

    return {
      divineToChaos: divineToChaos,
      exaltedToChaos: exaltedToChaos,
      divineToExalted: divineToExalted,
      benchmark: chaosVal === 1 ? "chaos" : divineVal === 1 ? "divine" : "",
    };
  }

  function formatRate(val) {
    if (val === null || val === undefined || !isFinite(val)) return "—";
    if (val >= 1000) return Math.round(val).toLocaleString("en-US");
    if (val >= 100) return val.toFixed(1).replace(/\.0$/, "");
    if (val >= 1) return val.toFixed(2).replace(/0$/, "").replace(/\.$/, "");
    return val.toPrecision(3).replace(/0+$/, "");
  }

  var api = {
    computeExchangeRates: computeExchangeRates,
    formatRate: formatRate,
  };

  root.Poe2TkRates = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
