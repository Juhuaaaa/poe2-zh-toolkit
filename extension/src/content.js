(function () {
  "use strict";

  const DEFAULT_LANG = "zh-CN";
  const VALID_LANGS = new Set(["zh-CN", "zh-TW", "off"]);
  const SKIP_TAGS = new Set([
    "SCRIPT",
    "STYLE",
    "NOSCRIPT",
    "TEXTAREA",
    "INPUT",
    "CODE",
    "PRE",
    "SVG",
    "PATH",
    "CANVAS",
  ]);
  const INLINE_TAGS = new Set([
    "SPAN",
    "B",
    "STRONG",
    "I",
    "EM",
    "SMALL",
    "MARK",
    "U",
    "SUB",
    "SUP",
    "BUTTON",
  ]);
  const SENTENCE_CONTAINER_TAGS = new Set(["P", "DIV", "LI", "DD", "SPAN"]);
  const ASCII_WORD_RE = /[A-Za-z]{2,}/g;

  let currentLang = DEFAULT_LANG;
  let activeTranslator = null;
  let isApplying = false;
  let observer = null;
  let rafId = 0;
  let timerId = 0;

  const dictCache = new Map();
  const translatorCache = new Map();
  const pendingRoots = new Set();

  // Original state preservation for zero-refresh switching
  const textState = new WeakMap(); // TextNode -> { original, translated }
  const translatedTextNodes = new Set();
  const inlineState = new WeakMap(); // Element -> { originalHTML, translated }
  const translatedInlineEls = new Set();
  const placeholderState = new WeakMap(); // InputEl -> { original, translated }
  const translatedPlaceholders = new Set();
  const injectedCnTradeLinks = new Set();
  let cnNameLookup = null;
  let cnLookupPromise = null;

  function ensureCnNameLookup() {
    if (cnNameLookup) return Promise.resolve(cnNameLookup);
    if (cnLookupPromise) return cnLookupPromise;
    cnLookupPromise = (async () => {
      try {
        let dict = dictCache.get("zh-CN");
        if (!dict) {
          const resp = await fetch(dictUrlFor("zh-CN"));
          if (!resp.ok) return null;
          dict = await resp.json();
          dictCache.set("zh-CN", dict);
        }
        const map = new Map();
        const sources = [dict.exact || {}, dict.ui || {}];
        for (const src of sources) {
          for (const [k, v] of Object.entries(src)) {
            if (k && v) map.set(k.toLowerCase(), v);
          }
        }
        cnNameLookup = (en) => (en ? map.get(String(en).trim().toLowerCase()) || null : null);
        return cnNameLookup;
      } catch {
        return null;
      }
    })();
    return cnLookupPromise;
  }

  function injectCnTradeLinkForAnchor(anchor) {
    const conv = globalThis.Poe2TkCnTradeLink;
    if (!conv || !anchor || !anchor.getAttribute) return;
    if (anchor.getAttribute("data-poe2tk-cn-trade") === "1") return;
    const href = anchor.href || anchor.getAttribute("href") || "";
    if (!href) return;
    if (!cnNameLookup) {
      ensureCnNameLookup().then((fn) => {
        if (fn && activeTranslator && anchor.isConnected) {
          injectCnTradeLinkForAnchor(anchor);
        }
      });
      return;
    }
    const cnUrl = conv.convertIntlToCnTradeUrl(href, cnNameLookup);
    if (!cnUrl) return;

    const existing = anchor.nextElementSibling;
    if (existing && existing.getAttribute && existing.getAttribute("data-poe2tk-cn-trade") === "1") {
      if (existing.getAttribute("href") !== cnUrl) {
        existing.setAttribute("href", cnUrl);
      }
      return;
    }

    const cnLink = document.createElement("a");
    cnLink.href = cnUrl;
    cnLink.target = "_blank";
    cnLink.rel = "noopener noreferrer";
    cnLink.textContent = "国服市集";
    cnLink.title = "在国服官方市集 (poe.game.qq.com) 搜索同款词缀装备";
    cnLink.setAttribute("data-poe2tk-cn-trade", "1");
    cnLink.setAttribute("data-poe2zh-skip", "1");
    cnLink.style.cssText = [
      "display:inline-flex",
      "align-items:center",
      "justify-content:center",
      "margin-left:6px",
      "padding:3px 9px",
      "border-radius:6px",
      "border:1px solid #8c6f3b",
      "background:linear-gradient(180deg,rgba(200,168,107,.24),rgba(148,116,58,.18))",
      "color:#f3d896",
      "font-size:12px",
      "font-weight:600",
      "line-height:1.4",
      "text-decoration:none",
      "white-space:nowrap",
      "vertical-align:middle",
      "cursor:pointer",
    ].join(";");
    cnLink.addEventListener("mouseenter", () => {
      cnLink.style.borderColor = "#f0d28b";
      cnLink.style.background = "linear-gradient(180deg,rgba(200,168,107,.36),rgba(148,116,58,.26))";
    });
    cnLink.addEventListener("mouseleave", () => {
      cnLink.style.borderColor = "#8c6f3b";
      cnLink.style.background = "linear-gradient(180deg,rgba(200,168,107,.24),rgba(148,116,58,.18))";
    });
    anchor.insertAdjacentElement("afterend", cnLink);
    injectedCnTradeLinks.add(cnLink);
  }

  function scanCnTradeLinks(root) {
    if (!root || !globalThis.Poe2TkCnTradeLink) return;
    const selector = 'a[href*="pathofexile.com/trade2/"],a[href*="pathofexile2.com/trade/"]';
    if (root.nodeType === Node.ELEMENT_NODE && root.matches && root.matches(selector)) {
      injectCnTradeLinkForAnchor(root);
    }
    if (root.querySelectorAll) {
      const links = root.querySelectorAll(selector);
      for (let i = 0; i < links.length; i++) {
        injectCnTradeLinkForAnchor(links[i]);
      }
    }
  }

  function isPoe2Page() {
    return location.pathname === "/poe2" || location.pathname.startsWith("/poe2/");
  }

  function dictUrlFor(lang) {
    const file = lang === "zh-TW" ? "data/dict_zh_tw.json" : "data/dict_zh_cn.json";
    return chrome.runtime.getURL(file);
  }

  async function loadTranslator(lang) {
    if (translatorCache.has(lang)) return translatorCache.get(lang);
    let dict = dictCache.get(lang);
    if (!dict) {
      const resp = await fetch(dictUrlFor(lang));
      if (!resp.ok) {
        throw new Error(`Failed to load ${lang} dictionary: HTTP ${resp.status}`);
      }
      dict = await resp.json();
      dictCache.set(lang, dict);
    }
    const tr = globalThis.Poe2ZhTranslator.createTranslator(dict);
    translatorCache.set(lang, tr);
    return tr;
  }

  function shouldSkipElement(el) {
    if (!el || el.nodeType !== Node.ELEMENT_NODE) return true;
    if (SKIP_TAGS.has(el.tagName)) return true;
    if (el.isContentEditable) return true;
    if (el.getAttribute && el.getAttribute("data-poe2zh-skip") === "1") return true;
    // Skip player / account names inside character links unless text is strictly ASCII known UI
    if (el.tagName === "A") {
      const href = el.getAttribute("href") || "";
      if (href.includes("/character/") || href.includes("/account/")) {
        // Allow links that contain nested badges/icons to still translate children,
        // but we guard the direct character name text in translateTextNode.
        return false;
      }
    }
    return false;
  }

  function isInsideCharacterNameLink(node) {
    let cur = node.parentElement;
    for (let i = 0; i < 2 && cur; i++) {
      if (cur.tagName === "A") {
        const href = cur.getAttribute("href") || "";
        if (href.includes("/account/") || /\/poe2\/builds\/[^/]+\/character\//.test(href)) {
          return true;
        }
      }
      cur = cur.parentElement;
    }
    return false;
  }

  function isTooltipLike(el) {
    if (!el || el.nodeType !== Node.ELEMENT_NODE) return false;
    const role = (el.getAttribute("role") || "").toLowerCase();
    if (role === "tooltip" || role === "dialog" || role === "listbox" || role === "menu") {
      return true;
    }
    const cls = typeof el.className === "string" ? el.className : "";
    if (/tooltip|popover|tippy|floating|portal|modal|dialog|dropdown/i.test(cls)) {
      return true;
    }
    if (el.hasAttribute("data-tippy-root") || el.hasAttribute("data-floating-ui-portal")) {
      return true;
    }
    return false;
  }

  function hasDirectTextSibling(el) {
    for (let i = 0; i < el.childNodes.length; i++) {
      const n = el.childNodes[i];
      if (n.nodeType === Node.TEXT_NODE && n.nodeValue && n.nodeValue.trim().length > 0) {
        return true;
      }
    }
    return false;
  }

  function isInlineContainerCandidate(el) {
    if (!el || el.nodeType !== Node.ELEMENT_NODE) return false;
    if (SKIP_TAGS.has(el.tagName)) return false;
    if (el.tagName === "BUTTON") return false;
    if (el.hasAttribute("data-poe2zh-inline")) return false;
    if (el.children.length === 0) return false;
    const text = el.textContent || "";
    const maxLen = el.tagName === "P" || el.tagName === "DIV" || el.tagName === "LI" ? 1500 : 400;
    if (text.length < 4 || text.length > maxLen) return false;
    if (globalThis.Poe2ZhNormalizer.hasCJK(text)) return false;

    const hasTextSib = hasDirectTextSibling(el);
    const descendants = el.getElementsByTagName("*");
    if (descendants.length === 0 || descendants.length > 40) return false;
    for (let i = 0; i < descendants.length; i++) {
      const child = descendants[i];
      if (!INLINE_TAGS.has(child.tagName)) return false;
      if (child.tagName === "BUTTON") {
        const btnText = (child.textContent || "").trim();
        if (btnText.length === 0 || btnText.length > 50) return false;
        if (!hasTextSib && el.children.length < 2) return false;
      }
    }
    return true;
  }

  function isInsideUntranslatedSentence(node) {
    const parent = node.parentElement;
    if (!parent) return false;
    // Check parent and grandparent if parent is an inline keyword span/button
    const candidates = [parent];
    if (INLINE_TAGS.has(parent.tagName) && parent.parentElement) {
      candidates.push(parent.parentElement);
    }
    for (let c = 0; c < candidates.length; c++) {
      const container = candidates[c];
      if (!container || !SENTENCE_CONTAINER_TAGS.has(container.tagName)) continue;
      if (container.hasAttribute("data-poe2zh-inline")) return false;
      if (container.children.length === 0) continue;

      const combined = (container.textContent || "").trim();
      if (!combined || combined.length > 1200) continue;
      // Metric bars separated by bullets/pipes/slashes are safe to translate piecewise
      if (/[·|]/.test(combined) && !/[.!?]$/.test(combined)) continue;

      // Only treat as a mixed sentence when it has sibling text + inline children,
      // OR multiple inline-tag siblings (poe.ninja wraps every sentence chunk in <span>)
      const allChildrenInline = Array.from(container.children).every((ch) =>
        INLINE_TAGS.has(ch.tagName)
      );
      if (!hasDirectTextSibling(container) && !(allChildrenInline && container.children.length >= 2)) {
        continue;
      }

      const asciiWords = combined.match(ASCII_WORD_RE) || [];
      const selfText = (node.nodeValue || "").trim();
      const selfWords = selfText.match(ASCII_WORD_RE) || [];
      // If the container has >= 3 ASCII words and more than this leaf node,
      // avoid producing half-English half-Chinese broken prose ("Impales on 命中", "Converts 全部 闪避值 to 护甲").
      if (asciiWords.length >= 3 && asciiWords.length > selfWords.length) {
        return true;
      }
    }
    return false;
  }

  function tryTranslateInlineContainer(el) {
    if (!activeTranslator || !isInlineContainerCandidate(el)) return false;
    if (isInsideCharacterNameLink(el)) return false;

    const fullText = el.textContent;
    const translated = activeTranslator.translateModOnly(fullText);
    if (!translated || translated === fullText) return false;

    // For short non-sentence containers (e.g. two adjacent badges without punctuation/digits),
    // skip collapsing unless it's a prose paragraph/div/li, a comma-separated tag list (", "), or has >= 3 words or digits/colon/punctuation.
    const isBlockProse = el.tagName === "P" || el.tagName === "DIV" || el.tagName === "LI";
    if (!isBlockProse && !fullText.includes(", ") && !/[\d:%+\-.]/.test(fullText) && fullText.trim().split(/\s+/).length < 3) {
      return false;
    }

    const originalFragment = document.createDocumentFragment();
    while (el.firstChild) {
      originalFragment.appendChild(el.firstChild);
    }
    inlineState.set(el, {
      originalFragment,
      translated,
    });
    el.setAttribute("data-poe2zh-inline", "1");
    el.textContent = translated;
    translatedInlineEls.add(el);
    return true;
  }

  function translateTextNode(node) {
    if (!activeTranslator) return;
    const parent = node.parentElement;
    if (!parent || shouldSkipElement(parent)) return;
    if (parent.hasAttribute("data-poe2zh-inline")) return;
    if (isInsideCharacterNameLink(node)) return;

    const cur = node.nodeValue;
    if (!cur || !cur.trim()) return;

    const prev = textState.get(node);
    if (prev && cur === prev.translated) return;

    // Anti-Chinglish guard: do not partially translate words inside an unmatched English sentence
    if (isInsideUntranslatedSentence(node)) return;

    // If the SPA updated the text node content underneath us, treat the new text as original
    const sourceText = prev && cur !== prev.translated ? cur : cur;
    const translated = activeTranslator.translateText(sourceText);
    if (!translated || translated === sourceText) {
      if (prev && cur !== prev.translated) {
        textState.delete(node);
        translatedTextNodes.delete(node);
      }
      return;
    }

    textState.set(node, { original: sourceText, translated });
    translatedTextNodes.add(node);
    node.nodeValue = translated;
  }

  function processSubtree(root) {
    if (!activeTranslator || !root || !isPoe2Page()) return;

    if (root.nodeType === Node.TEXT_NODE) {
      translateTextNode(root);
      return;
    }
    if (root.nodeType !== Node.ELEMENT_NODE && root.nodeType !== Node.DOCUMENT_NODE) {
      return;
    }
    function translateInputPlaceholder(el) {
      if (!activeTranslator || el.tagName !== "INPUT") return;
      const ph = el.getAttribute("placeholder");
      if (!ph || !ph.trim()) return;
      const prev = placeholderState.get(el);
      if (prev && ph === prev.translated) return;
      const tr = activeTranslator.translateText(ph);
      if (!tr || tr === ph) return;
      placeholderState.set(el, { original: ph, translated: tr });
      translatedPlaceholders.add(el);
      el.setAttribute("placeholder", tr);
    }

    if (root.nodeType === Node.ELEMENT_NODE) {
      if (root.tagName === "INPUT") translateInputPlaceholder(root);
      if (shouldSkipElement(root)) return;
      scanCnTradeLinks(root);
      if (tryTranslateInlineContainer(root)) return;
    } else if (root.nodeType === Node.DOCUMENT_NODE) {
      scanCnTradeLinks(root);
    }

    const walker = document.createTreeWalker(
      root,
      NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
      {
        acceptNode(node) {
          if (node.nodeType === Node.ELEMENT_NODE) {
            if (node.tagName === "INPUT") translateInputPlaceholder(node);
            if (shouldSkipElement(node)) return NodeFilter.FILTER_REJECT;
            if (node.hasAttribute("data-poe2zh-inline")) return NodeFilter.FILTER_REJECT;
            return NodeFilter.FILTER_ACCEPT;
          }
          return NodeFilter.FILTER_ACCEPT;
        },
      }
    );

    const skippedInlineParents = new Set();
    let cur;
    while ((cur = walker.nextNode())) {
      if (cur.nodeType === Node.ELEMENT_NODE) {
        if (cur !== root && isInlineContainerCandidate(cur)) {
          if (tryTranslateInlineContainer(cur)) {
            skippedInlineParents.add(cur);
          }
        }
      } else if (cur.nodeType === Node.TEXT_NODE) {
        let insideSkipped = false;
        let p = cur.parentElement;
        while (p && p !== root) {
          if (skippedInlineParents.has(p) || p.hasAttribute("data-poe2zh-inline")) {
            insideSkipped = true;
            break;
          }
          p = p.parentElement;
        }
        if (!insideSkipped) {
          translateTextNode(cur);
        }
      }
    }
  }

  function restoreAllOriginal() {
    isApplying = true;
    try {
      for (const el of translatedInlineEls) {
        const st = inlineState.get(el);
        if (st && el.isConnected && st.originalFragment) {
          el.replaceChildren(st.originalFragment);
        }
        el.removeAttribute("data-poe2zh-inline");
        inlineState.delete(el);
      }
      translatedInlineEls.clear();

      for (const el of translatedPlaceholders) {
        const st = placeholderState.get(el);
        if (st && el.isConnected && el.getAttribute("placeholder") === st.translated) {
          el.setAttribute("placeholder", st.original);
        }
        placeholderState.delete(el);
      }
      translatedPlaceholders.clear();

      for (const el of injectedCnTradeLinks) {
        if (el && el.isConnected) {
          el.remove();
        }
      }
      injectedCnTradeLinks.clear();

      for (const node of translatedTextNodes) {
        const st = textState.get(node);
        if (st && node.isConnected && node.nodeValue === st.translated) {
          node.nodeValue = st.original;
        }
        textState.delete(node);
      }
      translatedTextNodes.clear();
    } finally {
      isApplying = false;
    }
  }

  function cancelScheduledFlush() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (timerId) {
      clearTimeout(timerId);
      timerId = 0;
    }
  }

  function flushPending() {
    cancelScheduledFlush();
    if (!activeTranslator || !isPoe2Page() || pendingRoots.size === 0) {
      pendingRoots.clear();
      return;
    }
    const batch = Array.from(pendingRoots);
    pendingRoots.clear();
    isApplying = true;
    try {
      for (let i = 0; i < batch.length; i++) {
        const node = batch[i];
        if (node && node.isConnected) {
          try {
            processSubtree(node);
          } catch (err) {
            console.warn("[PoE2 Ninja 中文化] node skip:", err);
          }
        }
      }
    } finally {
      isApplying = false;
    }
  }

  function scheduleFlush(urgent) {
    if (urgent) {
      flushPending();
      return;
    }
    if (document.hidden) {
      if (!timerId) {
        timerId = setTimeout(flushPending, 60);
      }
      return;
    }
    if (!rafId) {
      rafId = requestAnimationFrame(flushPending);
    }
    if (!timerId) {
      // Safety fallback in case rAF is throttled in occluded/background windows
      timerId = setTimeout(flushPending, 150);
    }
  }

  function scheduleProcess(node, urgent) {
    if (!node || !activeTranslator || !isPoe2Page()) return;
    pendingRoots.add(node);
    scheduleFlush(urgent);
  }

  function startObserver() {
    if (observer || !document.body) return;
    observer = new MutationObserver((mutations) => {
      if (isApplying || !activeTranslator || !isPoe2Page()) return;
      let hasUrgent = false;
      for (let i = 0; i < mutations.length; i++) {
        const m = mutations[i];
        if (m.type === "characterData") {
          pendingRoots.add(m.target);
        } else if (m.type === "childList" && m.addedNodes.length > 0) {
          for (let j = 0; j < m.addedNodes.length; j++) {
            const added = m.addedNodes[j];
            if (added.nodeType === Node.ELEMENT_NODE) {
              if (isTooltipLike(added)) hasUrgent = true;
              pendingRoots.add(added);
            } else if (added.nodeType === Node.TEXT_NODE) {
              pendingRoots.add(added);
            }
          }
        }
      }
      if (pendingRoots.size > 0) {
        scheduleFlush(hasUrgent);
      }
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
    });
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && activeTranslator && isPoe2Page()) {
        pendingRoots.add(document.body);
        scheduleFlush(true);
      }
    });
  }

  function normalizeLang(raw) {
    if (raw === "tw") return "zh-TW";
    if (raw === "cn") return "zh-CN";
    return VALID_LANGS.has(raw) ? raw : DEFAULT_LANG;
  }

  async function applyLanguage(lang) {
    const nextLang = normalizeLang(lang);
    const prevLang = currentLang;
    currentLang = nextLang;

    if (!isPoe2Page()) {
      restoreAllOriginal();
      activeTranslator = null;
      return;
    }

    if (nextLang === "off") {
      restoreAllOriginal();
      activeTranslator = null;
      return;
    }

    try {
      const tr = await loadTranslator(nextLang);
      // Guard against race conditions if language changed during fetch
      if (currentLang !== nextLang) return;

      if (prevLang !== nextLang) {
        restoreAllOriginal();
      }
      activeTranslator = tr;
      startObserver();
      isApplying = true;
      try {
        processSubtree(document.body);
      } finally {
        isApplying = false;
      }
    } catch (err) {
      console.error("[PoE2 Ninja 中文化]", err);
    }
  }

  function handleRouteChange() {
    if (isPoe2Page()) {
      if (currentLang !== "off") {
        applyLanguage(currentLang);
      }
    } else {
      restoreAllOriginal();
      activeTranslator = null;
    }
  }

  function hookHistoryNavigation() {
    const origPush = history.pushState;
    const origReplace = history.replaceState;
    history.pushState = function (...args) {
      const res = origPush.apply(this, args);
      setTimeout(handleRouteChange, 50);
      return res;
    };
    history.replaceState = function (...args) {
      const res = origReplace.apply(this, args);
      setTimeout(handleRouteChange, 50);
      return res;
    };
    window.addEventListener("popstate", () => setTimeout(handleRouteChange, 50));
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.lang) {
      applyLanguage(normalizeLang(changes.lang.newValue || DEFAULT_LANG));
    }
  });

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg || !msg.type) return;
    if (msg.type === "SET_LANG") {
      applyLanguage(msg.lang).then(() => {
        sendResponse({
          ok: true,
          lang: currentLang,
          isPoe2: isPoe2Page(),
          meta: activeTranslator ? activeTranslator.meta : null,
          counts: activeTranslator ? activeTranslator.counts : null,
        });
      });
      return true;
    }
    if (msg.type === "GET_STATUS") {
      sendResponse({
        ok: true,
        lang: currentLang,
        isPoe2: isPoe2Page(),
        meta: activeTranslator ? activeTranslator.meta : null,
        counts: activeTranslator ? activeTranslator.counts : null,
      });
      return false;
    }
  });

  function init() {
    hookHistoryNavigation();
    chrome.storage.local.get({ lang: DEFAULT_LANG }, (res) => {
      applyLanguage(normalizeLang(res.lang || DEFAULT_LANG));
    });
  }

  if (document.body) {
    init();
  } else {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  }
})();
