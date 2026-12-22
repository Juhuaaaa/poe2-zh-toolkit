/* Reversible rolled-value highlighter for PoE2 Trade search results.
 * Highlights rolled numbers/ranges/percentages in champagne gold while leaving
 * currency price rows and user inputs completely untouched. */
(function (root) {
  "use strict";

  var STORE_KEY = "poe2tk_highlight";
  var CLASS_NAME = "poe2tk-roll";
  var STYLE_ID = "poe2tk-hl-style";
  var MARK_ATTR = "data-poe2tk-hl";
  var SKIP_TAGS = /^(SCRIPT|STYLE|NOSCRIPT|TEXTAREA|INPUT|SELECT|OPTION|CODE|PRE)$/;
  var ROLL_RE = /[+-]?(?:\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?|\.\d+)(?:\s*(?:-|\u2013|~|\u81f3)\s*[+-]?(?:\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?|\.\d+))?%?/g;

  function splitSegments(text) {
    var src = String(text || "");
    var out = [];
    var cursor = 0;
    var m;
    ROLL_RE.lastIndex = 0;
    while ((m = ROLL_RE.exec(src))) {
      var start = m.index;
      var val = m[0];
      var end = start + val.length;
      if (start > cursor) out.push({ text: src.slice(cursor, start), roll: false });
      var attached = /[A-Za-z]/.test(src.charAt(start - 1)) || /[A-Za-z]/.test(src.charAt(end));
      out.push({ text: val, roll: !attached && /\d/.test(val) });
      cursor = end;
    }
    if (cursor < src.length) out.push({ text: src.slice(cursor), roll: false });
    return out.length ? out : [{ text: src, roll: false }];
  }

  function isModLine(text) {
    if (!text || text.length > 160) return false;
    var trimmed = text.trim();
    if (trimmed.indexOf("%") === -1 && !/^[+\-\u00b1]\s*\d/.test(trimmed)) return false;
    if (!/[A-Za-z\u3400-\u9fff]/.test(trimmed)) return false;
    var segs = splitSegments(trimmed);
    for (var i = 0; i < segs.length; i++) {
      if (segs[i].roll) return true;
    }
    return false;
  }

  var api = {
    splitSegments: splitSegments,
    isModLine: isModLine,
    CLASS_NAME: CLASS_NAME,
  };
  root.Poe2TkHighlighter = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (typeof document === "undefined" || typeof MutationObserver === "undefined") return;

  var enabled = true;
  var styleInjected = false;
  var timer = 0;

  function ensureStyle() {
    if (styleInjected || !document.head) return;
    var st = document.createElement("style");
    st.id = STYLE_ID;
    st.textContent = "." + CLASS_NAME + "{color:#f0d28b;font-weight:700}";
    document.head.appendChild(st);
    styleInjected = true;
  }

  function canWrap(node) {
    var parent = node.parentNode;
    if (!parent || parent.nodeType !== 1) return false;
    if (SKIP_TAGS.test(parent.tagName)) return false;
    if (parent.classList && parent.classList.contains(CLASS_NAME)) return false;
    if (parent.getAttribute && parent.getAttribute(MARK_ATTR) === "1") return false;
    if (parent.closest && parent.closest("#poe2tk-drawer-host")) return false;
    return isModLine(node.nodeValue);
  }

  function highlightRoot(target) {
    if (!enabled || !target || !document.createTreeWalker) return;
    ensureStyle();
    var walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT, null);
    var hits = [];
    var node;
    while ((node = walker.nextNode())) {
      if (canWrap(node)) hits.push(node);
    }
    for (var i = 0; i < hits.length; i++) {
      var n = hits[i];
      var parent = n.parentNode;
      if (!parent) continue;
      var segs = splitSegments(n.nodeValue);
      var frag = document.createDocumentFragment();
      for (var j = 0; j < segs.length; j++) {
        if (!segs[j].roll) {
          frag.appendChild(document.createTextNode(segs[j].text));
        } else {
          var sp = document.createElement("span");
          sp.className = CLASS_NAME;
          sp.textContent = segs[j].text;
          frag.appendChild(sp);
        }
      }
      parent.replaceChild(frag, n);
      if (parent.setAttribute) parent.setAttribute(MARK_ATTR, "1");
    }
  }

  function clearAll() {
    var spans = document.querySelectorAll("." + CLASS_NAME);
    for (var i = 0; i < spans.length; i++) {
      var sp = spans[i];
      if (sp.parentNode) sp.parentNode.replaceChild(document.createTextNode(sp.textContent), sp);
    }
    var marked = document.querySelectorAll("[" + MARK_ATTR + "]");
    for (var j = 0; j < marked.length; j++) {
      marked[j].removeAttribute(MARK_ATTR);
    }
  }

  function schedule() {
    if (timer) return;
    timer = setTimeout(function () {
      timer = 0;
      if (enabled) highlightRoot(document.body);
    }, 220);
  }

  function setEnabled(flag) {
    enabled = flag !== false;
    if (enabled) schedule();
    else clearAll();
  }

  try {
    chrome.storage.local.get({ poe2tk_highlight: true }, function (res) {
      setEnabled(res && res[STORE_KEY]);
    });
    if (chrome.storage.onChanged) {
      chrome.storage.onChanged.addListener(function (changes, area) {
        if (area === "local" && changes[STORE_KEY]) {
          setEnabled(changes[STORE_KEY].newValue);
        }
      });
    }
  } catch (_err) {
    setEnabled(true);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", schedule);
  } else {
    schedule();
  }
  new MutationObserver(schedule).observe(document.documentElement, {
    childList: true,
    subtree: true,
    characterData: true,
  });
})(typeof globalThis !== "undefined" ? globalThis : window);
