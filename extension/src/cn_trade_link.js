(function (root) {
  "use strict";

  const LEAGUE_EN_TO_CN = new Map([
    ["conquerors of wraeclast", "瓦尔克拉斯征服者"],
    ["hc conquerors of wraeclast", "瓦尔克拉斯征服者（专家）"],
    ["standard", "永久"],
    ["hardcore", "永久（专家）"],
    ["solo self-found", "永久（独狼）"],
    ["hardcore ssf", "永久（专家独狼）"],
    ["dawn of the hunt", "狩猎黎明"],
    ["hc dawn of the hunt", "狩猎黎明（专家）"],
    ["rise of the abyssal", "深渊崛起"],
    ["hc rise of the abyssal", "深渊崛起（专家）"],
    ["fate of the vaal", "瓦尔之命"],
    ["hc fate of the vaal", "瓦尔之命（专家）"],
  ]);

  const INTL_TRADE_RE =
    /^https:\/\/(?:www\.)?(?:pathofexile\.com\/trade2|pathofexile2\.com\/trade)\/(search|exchange)\/(?:poe2\/)?([^/?#]+)(?:\/([^/?#]+))?(?:\?([^#]*))?(?:#.*)?$/i;

  const STATUS_TO_CN = {
    available: "securable",
    onlineleague: "securable",
    online: "securable",
    securable: "securable",
    any: "any",
  };

  function mapLeagueToCn(rawLeague) {
    let decoded = "";
    try {
      decoded = decodeURIComponent(String(rawLeague || "")).trim();
    } catch {
      decoded = String(rawLeague || "").trim();
    }
    if (!decoded) return "瓦尔克拉斯征服者";
    const key = decoded.toLowerCase().replace(/\s+/g, " ");
    return LEAGUE_EN_TO_CN.get(key) || decoded;
  }

  function translateQueryField(field, lookupCnName) {
    if (!lookupCnName) return field;
    if (typeof field === "string") {
      const zh = lookupCnName(field);
      return zh || field;
    }
    if (field && typeof field === "object" && typeof field.option === "string") {
      const zh = lookupCnName(field.option);
      if (zh) {
        return Object.assign({}, field, { option: zh });
      }
    }
    return field;
  }

  function convertIntlToCnTradeUrl(intlUrl, lookupCnName) {
    if (!intlUrl || typeof intlUrl !== "string") return null;
    const match = intlUrl.trim().match(INTL_TRADE_RE);
    if (!match) return null;

    const mode = match[1].toLowerCase();
    const rawLeague = match[2];
    const searchId = match[3] || "";
    const rawQuery = match[4] || "";

    const cnLeague = mapLeagueToCn(rawLeague);
    const base = `https://poe.game.qq.com/trade2/${mode}/poe2/${encodeURIComponent(cnLeague)}`;

    // Saved search IDs are server-specific and cannot be ported without ?q=
    if (searchId && !rawQuery) return null;
    if (!rawQuery && /^[A-Za-z0-9]{6,14}$/.test(rawLeague) && !LEAGUE_EN_TO_CN.has(rawLeague.toLowerCase())) {
      return null;
    }

    if (!rawQuery) return base;

    const params = new URLSearchParams(rawQuery);
    const qRaw = params.get("q");
    if (!qRaw) {
      return base;
    }

    try {
      const payload = JSON.parse(qRaw);
      if (payload && typeof payload === "object") {
        const q = payload.query && typeof payload.query === "object" ? payload.query : null;
        if (q) {
          if (q.type !== undefined) {
            q.type = translateQueryField(q.type, lookupCnName);
          }
          if (q.name !== undefined) {
            q.name = translateQueryField(q.name, lookupCnName);
          }
          if (q.status && typeof q.status.option === "string") {
            const nextStatus = STATUS_TO_CN[q.status.option.toLowerCase()];
            if (nextStatus) {
              q.status = Object.assign({}, q.status, { option: nextStatus });
            }
          }
        }
        return `${base}?q=${encodeURIComponent(JSON.stringify(payload))}`;
      }
    } catch {
      return base;
    }

    return base;
  }

  const api = {
    LEAGUE_EN_TO_CN,
    mapLeagueToCn,
    convertIntlToCnTradeUrl,
  };

  root.Poe2TkCnTradeLink = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
