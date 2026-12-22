/* Floating Obsidian Glass Drawer launcher for PoE2 Official International Trade.
 * Uses pure DOM APIs and communicates with drawer iframe via postMessage. */
(function () {
  "use strict";

  var HOST_ID = "poe2tk-drawer-host";
  var OPEN_KEY = "poe2tk_drawer_open";
  var DRAWER_WIDTH = 336;
  var POLL_MS = 250;
  var MAX_POLLS = 60;

  if (document.getElementById(HOST_ID)) return;

  function detectLeague() {
    var m = location.pathname.match(/^\/trade2?\/(?:search|exchange)\/(?:poe2\/)?([^/?#]+)/);
    if (!m) return "";
    var raw = "";
    try {
      raw = decodeURIComponent(m[1]).trim();
    } catch (_err) {
      raw = m[1];
    }
    return raw.toLowerCase() === "poe2" ? "" : raw;
  }

  function mountWidget() {
    if (document.getElementById(HOST_ID) || !document.querySelector("#trade")) return;

    var host = document.createElement("div");
    host.id = HOST_ID;
    host.style.cssText = [
      "position:fixed",
      "inset:0",
      "pointer-events:none",
      "z-index:2147483000",
      'font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",system-ui,sans-serif',
    ].join(";");

    // Floating rounded pill launcher (shown when drawer is collapsed)
    var pill = document.createElement("button");
    pill.type = "button";
    pill.id = "poe2tk-pill-btn";
    pill.title = "打开 PoE2 汉化工具箱";
    pill.style.cssText = [
      "position:fixed",
      "right:18px",
      "bottom:22px",
      "pointer-events:auto",
      "display:inline-flex",
      "align-items:center",
      "gap:8px",
      "padding:9px 15px",
      "border-radius:999px",
      "border:1px solid #96773f",
      "background:rgba(16,19,27,0.92)",
      "backdrop-filter:blur(12px)",
      "color:#f3e6c8",
      "font-size:13px",
      "font-weight:600",
      "letter-spacing:0.3px",
      "cursor:pointer",
      "box-shadow:0 10px 28px rgba(0,0,0,0.55),0 0 0 1px rgba(240,210,139,0.12) inset",
      "transition:transform 0.16s ease,border-color 0.16s ease,box-shadow 0.16s ease",
    ].join(";");

    var dot = document.createElement("span");
    dot.textContent = "译";
    dot.style.cssText = [
      "width:22px",
      "height:22px",
      "border-radius:7px",
      "display:inline-grid",
      "place-items:center",
      "background:radial-gradient(circle at 30% 26%,#fae4a8,#c8a86b 58%,#5a4116)",
      "color:#141009",
      "font-size:12px",
      "font-weight:800",
    ].join(";");

    var pillText = document.createElement("span");
    pillText.textContent = "PoE2 工具箱";
    pill.appendChild(dot);
    pill.appendChild(pillText);

    pill.addEventListener("mouseenter", function () {
      pill.style.borderColor = "#f0d28b";
      pill.style.transform = "translateY(-1px)";
      pill.style.boxShadow = "0 14px 32px rgba(0,0,0,0.62),0 0 14px rgba(200,168,107,0.28)";
    });
    pill.addEventListener("mouseleave", function () {
      pill.style.borderColor = "#96773f";
      pill.style.transform = "translateY(0)";
      pill.style.boxShadow = "0 10px 28px rgba(0,0,0,0.55),0 0 0 1px rgba(240,210,139,0.12) inset";
    });

    // Detached floating glass drawer card
    var shell = document.createElement("div");
    shell.id = "poe2tk-drawer-shell";
    shell.style.cssText = [
      "position:fixed",
      "top:12px",
      "right:12px",
      "bottom:12px",
      "width:" + DRAWER_WIDTH + "px",
      "pointer-events:auto",
      "border-radius:14px",
      "overflow:hidden",
      "border:1px solid rgba(200,168,107,0.34)",
      "background:rgba(14,17,24,0.92)",
      "backdrop-filter:blur(16px)",
      "box-shadow:0 22px 54px rgba(0,0,0,0.68),0 0 0 1px rgba(255,255,255,0.04) inset",
    ].join(";");

    var frame = document.createElement("iframe");
    frame.id = "poe2tk-drawer-frame";
    frame.setAttribute("allowtransparency", "true");
    frame.style.cssText = "width:100%;height:100%;border:0;background:transparent;display:block;";
    frame.src =
      chrome.runtime.getURL("trade/widget/drawer.html") +
      "?league=" +
      encodeURIComponent(detectLeague());

    shell.appendChild(frame);
    host.appendChild(shell);
    host.appendChild(pill);
    (document.body || document.documentElement).appendChild(host);

    var isOpen = true;
    function setOpen(next) {
      isOpen = Boolean(next);
      shell.style.display = isOpen ? "block" : "none";
      pill.style.display = isOpen ? "none" : "inline-flex";
      try {
        var o = {};
        o[OPEN_KEY] = isOpen;
        chrome.storage.local.set(o);
      } catch (_err) {
        /* ignore */
      }
    }

    pill.addEventListener("click", function () {
      setOpen(true);
    });

    window.addEventListener("message", function (ev) {
      if (ev.source !== frame.contentWindow) return;
      var msg = ev.data;
      if (!msg || typeof msg !== "object") return;
      if (msg.type === "poe2tk:close") {
        setOpen(false);
      } else if (msg.type === "poe2tk:req-url") {
        try {
          frame.contentWindow.postMessage(
            { type: "poe2tk:res-url", reqId: msg.reqId, url: location.href },
            "*"
          );
        } catch (_err) {
          /* ignore */
        }
      }
    });

    try {
      chrome.storage.local.get({ poe2tk_drawer_open: true }, function (res) {
        setOpen(!(res && res[OPEN_KEY] === false));
      });
    } catch (_err) {
      setOpen(true);
    }
  }

  var attempts = 0;
  (function waitForTrade() {
    if (document.querySelector("#trade")) {
      mountWidget();
      return;
    }
    if (++attempts > MAX_POLLS) return;
    setTimeout(waitForTrade, POLL_MS);
  })();
})();
