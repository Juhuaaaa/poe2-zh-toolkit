(function () {
  "use strict";

  const DEFAULT_LANG = "zh-CN";
  const TRADE_URL_RE = /^https:\/\/(www\.pathofexile\.com\/trade2|pathofexile2\.com\/trade|www\.pathofexile2\.com\/trade)\//;

  const statusCard = document.getElementById("statusCard");
  const statusText = document.getElementById("statusText");
  const metaCounts = document.getElementById("metaCounts");
  const metaDate = document.getElementById("metaDate");
  const tradeExtra = document.getElementById("tradeExtra");
  const reloadTradeBtn = document.getElementById("reloadTradeBtn");
  const buttons = Array.from(document.querySelectorAll(".lang-btn"));

  let activeTabId = null;
  let activeSite = "other"; // "ninja" | "trade" | "other"

  function normalizeLang(raw) {
    if (raw === "tw") return "zh-TW";
    if (raw === "cn") return "zh-CN";
    if (raw === "zh-CN" || raw === "zh-TW" || raw === "off") return raw;
    return DEFAULT_LANG;
  }

  function langLabel(lang) {
    if (lang === "zh-TW") return "繁體中文";
    if (lang === "off") return "英文原文";
    return "简体中文";
  }

  function renderSelected(lang) {
    for (const btn of buttons) {
      btn.classList.toggle("selected", btn.dataset.lang === lang);
    }
  }

  function formatDate(iso) {
    if (!iso) return "—";
    return iso.slice(0, 10);
  }

  function renderMeta(meta, counts) {
    const c = (meta && meta.counts) || counts;
    if (c) {
      const total = (c.ui || 0) + (c.exact || 0) + (c.mods || 0);
      metaCounts.textContent = `${total.toLocaleString()}（词缀 ${(c.mods || 0).toLocaleString()}）`;
    } else {
      metaCounts.textContent = "—";
    }
    metaDate.textContent = meta && meta.generatedAt ? formatDate(meta.generatedAt) : "—";
  }

  async function loadLocalMeta(lang) {
    if (lang === "off") return null;
    try {
      const file = lang === "zh-TW" ? "data/dict_zh_tw.json" : "data/dict_zh_cn.json";
      const resp = await fetch(chrome.runtime.getURL(file));
      if (!resp.ok) return null;
      const data = await resp.json();
      return data.meta || null;
    } catch {
      return null;
    }
  }

  function setStatus(state, text) {
    statusCard.classList.remove("active", "off");
    if (state) statusCard.classList.add(state);
    statusText.textContent = text;
  }

  function queryActiveTab(lang) {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tab = tabs && tabs[0];
      if (!tab || !tab.id) {
        activeSite = "other";
        tradeExtra.hidden = true;
        setStatus("", "未检测到活动标签页");
        return;
      }
      activeTabId = tab.id;
      const url = tab.url || "";

      if (TRADE_URL_RE.test(url)) {
        activeSite = "trade";
        tradeExtra.hidden = false;
        if (lang === "off") {
          setStatus("off", "已连接 PoE2 国际服市集：英文原文");
        } else {
          setStatus("active", `已连接 PoE2 国际服市集：${langLabel(lang)}`);
        }
        return;
      }

      tradeExtra.hidden = true;
      if (!url.startsWith("https://poe.ninja/poe2")) {
        activeSite = "other";
        setStatus("", "当前不在 Ninja / PoE2 市集页面");
        return;
      }

      activeSite = "ninja";
      chrome.tabs.sendMessage(tab.id, { type: "GET_STATUS" }, (resp) => {
        if (chrome.runtime.lastError || !resp) {
          setStatus("off", "请刷新 poe.ninja/poe2 页面以生效");
          return;
        }
        if (lang === "off") {
          setStatus("off", "已暂停翻译，当前显示英文原文");
        } else if (resp.isPoe2) {
          setStatus("active", `正在翻译：${langLabel(lang)}`);
        } else {
          setStatus("", "等待进入 /poe2 板块");
        }
        if (resp.meta || resp.counts) {
          renderMeta(resp.meta, resp.counts);
        }
      });
    });
  }

  async function selectLang(rawLang) {
    const lang = normalizeLang(rawLang);
    renderSelected(lang);
    chrome.storage.local.set({ lang });

    const meta = await loadLocalMeta(lang);
    if (meta) renderMeta(meta, null);

    if (activeSite === "trade") {
      if (lang === "off") {
        setStatus("off", "已连接 PoE2 国际服市集：英文原文（自动刷新中）");
      } else {
        setStatus("active", `已连接 PoE2 国际服市集：${langLabel(lang)}（自动刷新中）`);
      }
      return;
    }

    if (activeSite === "ninja" && activeTabId !== null) {
      chrome.tabs.sendMessage(activeTabId, { type: "SET_LANG", lang }, (resp) => {
        if (chrome.runtime.lastError || !resp) return;
        if (lang === "off") {
          setStatus("off", "已暂停翻译，当前显示英文原文");
        } else if (resp.isPoe2) {
          setStatus("active", `正在翻译：${langLabel(lang)}`);
        }
        if (resp.meta || resp.counts) {
          renderMeta(resp.meta, resp.counts);
        }
      });
      return;
    }

    if (lang === "off") {
      setStatus("off", "已设为关闭（访问双站时不翻译）");
    } else {
      setStatus("", `已设为${langLabel(lang)}（双站同步生效）`);
    }
  }

  for (const btn of buttons) {
    btn.addEventListener("click", () => selectLang(btn.dataset.lang));
  }

  if (reloadTradeBtn) {
    reloadTradeBtn.addEventListener("click", () => {
      if (activeTabId !== null) {
        chrome.tabs.reload(activeTabId);
        window.close();
      }
    });
  }

  chrome.storage.local.get({ lang: DEFAULT_LANG }, async (res) => {
    const lang = normalizeLang(res.lang || DEFAULT_LANG);
    renderSelected(lang);
    const meta = await loadLocalMeta(lang);
    renderMeta(meta, null);
    queryActiveTab(lang);
  });
})();
