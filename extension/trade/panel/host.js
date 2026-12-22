(function () {
  'use strict';
  var HOST_ID = 'poe-cn-panel-host';
  var OPEN_KEY = 'poe-cn-panel-open';
  var PANEL_WIDTH = 348;
  var POLL_MS = 250;
  var POLL_MAX = 60;

  if (document.getElementById(HOST_ID)) return;

  function game() {
    if (location.hostname === 'pathofexile2.com' || location.hostname === 'www.pathofexile2.com') return 'poe2';
    return location.pathname.indexOf('/trade2/') === 0 ? 'poe2' : 'poe1';
  }

  function league() {
    var m = location.pathname.match(/^\/trade2?\/search\/([^/?#]+)/);
    return m ? decodeURIComponent(m[1]) : '';
  }

  function mount() {
    if (document.getElementById(HOST_ID)) return;
    if (!document.querySelector('#trade')) return;

    var el = document.createElement('div');
    el.id = HOST_ID;
    el.setAttribute('data-game', game());
    el.style.cssText = [
      'position:fixed', 'top:0', 'right:0', 'height:100vh',
      'display:flex', 'align-items:stretch', 'z-index:2147483000',
      'font:13px/1.5 "Microsoft YaHei","Noto Sans SC",system-ui,sans-serif',
      'pointer-events:auto'
    ].join(';');

    var toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.id = 'poe-cn-panel-toggle';
    toggle.title = '展开 / 收起市集助手';
    var arrowEl = document.createElement('span');
    arrowEl.className = 'poe-cn-arrow';
    arrowEl.textContent = '‹';
    var labelEl = document.createElement('span');
    labelEl.className = 'poe-cn-label';
    labelEl.textContent = '市集';
    toggle.appendChild(arrowEl);
    toggle.appendChild(labelEl);
    toggle.style.cssText = [
      'width:32px', 'padding:0', 'border:1px solid #7a6338', 'border-right:0',
      'border-radius:8px 0 0 8px', 'background:#141720', 'color:#e5c88b',
      'cursor:pointer', 'display:flex', 'flex-direction:column', 'align-items:center',
      'justify-content:center', 'gap:8px',
      'font-size:13px', 'font-weight:600', 'align-self:center', 'height:112px',
      'font-family:inherit', 'box-shadow:-4px 0 14px rgba(0,0,0,.35)',
      'transition:background .15s,border-color .15s,color .15s'
    ].join(';');
    toggle.querySelector('.poe-cn-arrow').style.cssText =
      'font-size:18px; line-height:1; color:#e5c88b; font-weight:400;';
    toggle.querySelector('.poe-cn-label').style.cssText =
      'writing-mode:vertical-rl; letter-spacing:.35em; font-size:13px; line-height:1;';
    toggle.addEventListener('mouseenter', function () {
      toggle.style.background = '#1d212d';
      toggle.style.borderColor = '#c8a86b';
      toggle.style.color = '#f0d28b';
    });
    toggle.addEventListener('mouseleave', function () {
      toggle.style.background = isOpen ? '#141720' : '#171a23';
      toggle.style.borderColor = '#7a6338';
      toggle.style.color = '#e5c88b';
    });

    var frame = document.createElement('iframe');
    frame.id = 'poe-cn-panel-frame';
    frame.setAttribute('allowtransparency', 'true');
    frame.style.cssText = [
      'width:' + PANEL_WIDTH + 'px', 'height:100%', 'border:0',
      'border-left:1px solid #272c3a', 'background:#0f1117',
      'box-shadow:-10px 0 28px rgba(0,0,0,.55)'
    ].join(';');
    frame.src = chrome.runtime.getURL('trade/panel/panel.html') +
      '?game=' + game() + '&league=' + encodeURIComponent(league());

    el.appendChild(toggle);
    el.appendChild(frame);
    (document.body || document.documentElement).appendChild(el);

  window.addEventListener('message', function (e) {
    var d = e.data;
    if (d && d.type === 'poe-cn-req-url' && e.source === frame.contentWindow) {
      try {
        frame.contentWindow.postMessage({ type: 'poe-cn-res-url', req: d.req, url: location.href }, '*');
      } catch (err) {}
    }
  });

  var isOpen = true;
  function apply(open) {
      isOpen = open;
      frame.style.display = open ? 'block' : 'none';
      toggle.style.borderRight = open ? '0' : '1px solid #7a6338';
      toggle.style.borderRadius = open ? '8px 0 0 8px' : '8px 0 0 8px';
      toggle.style.background = open ? '#141720' : '#171a23';
      var arrow = toggle.querySelector('.poe-cn-arrow');
      if (arrow) arrow.textContent = open ? '‹' : '›';
      toggle.title = open ? '收起市集助手' : '展开市集助手';
      chrome.storage.local.set({ [OPEN_KEY]: open });
    }
    toggle.addEventListener('click', function () { apply(!isOpen); });
    chrome.storage.local.get({ [OPEN_KEY]: true }, function (got) {
      apply(got[OPEN_KEY] !== false);
    });
  }

  var tries = 0;
  (function poll() {
    if (document.querySelector('#trade')) { mount(); return; }
    if (++tries > POLL_MAX) return;
    setTimeout(poll, POLL_MS);
  })();
})();
