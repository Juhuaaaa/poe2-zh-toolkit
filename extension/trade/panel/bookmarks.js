(function () {
  'use strict';
  var KEY = 'poe-cn-bookmarks';
  var listEl = document.getElementById('bmList');
  var addFolderBtn = document.getElementById('bmAddFolder');
  var addCurrentBtn = document.getElementById('bmAddCurrent');
  var emptyEl = document.getElementById('bmEmpty');
  var tree = [];
  var dragId = null;
  var reqSeq = 0;
  var pendingUrl = {};

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function load(cb) {
    chrome.storage.local.get({ [KEY]: [] }, function (got) {
      tree = Array.isArray(got[KEY]) ? got[KEY] : [];
      cb && cb();
    });
  }

  function save(cb) {
    var o = {};
    o[KEY] = tree;
    chrome.storage.local.set(o, cb || function () {});
  }

  function locate(id) {
    for (var i = 0; i < tree.length; i++) {
      if (tree[i].id === id) return { arr: tree, i: i, node: tree[i], folder: null };
      if (tree[i].type === 'folder') {
        var ch = tree[i].children || [];
        for (var j = 0; j < ch.length; j++) {
          if (ch[j].id === id) return { arr: ch, i: j, node: ch[j], folder: tree[i] };
        }
      }
    }
    return null;
  }

  function icon(d) {
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('width', '12');
    s.setAttribute('height', '12');
    s.setAttribute('viewBox', '0 0 12 12');
    s.style.flex = 'none';
    var p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', d);
    p.setAttribute('fill', 'none');
    p.setAttribute('stroke', 'currentColor');
    p.setAttribute('stroke-width', '1.1');
    s.appendChild(p);
    return s;
  }

  function beginRename(span, node) {
    var old = node.name;
    var input = document.createElement('input');
    input.type = 'text';
    input.value = old;
    input.className = 'bm-rename';
    span.replaceWith(input);
    input.focus();
    input.select();
    var done = false;
    function commit(saveIt) {
      if (done) return;
      done = true;
      if (saveIt) {
        var v = input.value.trim();
        if (v) node.name = v;
      }
      save(render);
    }
    input.addEventListener('blur', function () { commit(true); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); commit(true); }
      else if (e.key === 'Escape') { e.preventDefault(); commit(false); }
    });
  }

  function makeRow(item, depth, folder) {
    var row = document.createElement('div');
    row.className = 'bm-row' + (item.type === 'folder' ? ' bm-folder' : ' bm-item');
    row.style.paddingLeft = (8 + depth * 18) + 'px';
    row.draggable = true;
    row.dataset.id = item.id;

    var grip = icon('M2 2 H3 V3 H2 Z M5 2 H6 V3 H5 Z M8 2 H9 V3 H8 Z M2 5 H3 V6 H2 Z M5 5 H6 V6 H5 Z M8 5 H9 V6 H8 Z M2 8 H3 V9 H2 Z M5 8 H6 V9 H5 Z M8 8 H9 V9 H8 Z');
    grip.classList.add('bm-grip');
    row.appendChild(grip);

    if (item.type === 'folder') {
      var chev = icon(item.collapsed ? 'M3 4 L6 7 L9 4' : 'M3 7 L6 4 L9 7');
      chev.classList.add('bm-chevron');
      chev.addEventListener('click', function (e) {
        e.stopPropagation();
        item.collapsed = !item.collapsed;
        save(render);
      });
      row.appendChild(chev);
      var ficon = icon('M1 2 H5 L6 3.5 H11 V10 H1 Z');
      ficon.classList.add('bm-ficon');
      row.appendChild(ficon);
    } else {
      var spacer = document.createElement('span');
      spacer.className = 'bm-spacer';
      row.appendChild(spacer);
      var iicon = icon('M2 1 H8 L10 3 V11 H2 Z M8 1 V3 H10');
      iicon.classList.add('bm-iicon');
      row.appendChild(iicon);
    }

    var name = document.createElement('span');
    name.className = 'bm-name';
    name.textContent = item.name;
    if (item.type === 'item') {
      var clickTimer = null;
      name.addEventListener('click', function () {
        if (clickTimer) return;
        clickTimer = setTimeout(function () {
          clickTimer = null;
          if (item.url) chrome.tabs.create({ url: item.url });
        }, 220);
      });
      name.addEventListener('dblclick', function (e) {
        e.stopPropagation();
        if (clickTimer) { clearTimeout(clickTimer); clickTimer = null; }
        beginRename(name, item);
      });
    } else {
      name.addEventListener('dblclick', function (e) {
        e.stopPropagation();
        beginRename(name, item);
      });
    }
    row.appendChild(name);

    var ren = icon('M2 9 L8.5 2.5 L9.5 3.5 L3 10 H2 Z');
    ren.classList.add('bm-ren');
    ren.title = '改名';
    ren.addEventListener('click', function (e) {
      e.stopPropagation();
      beginRename(name, item);
    });
    row.appendChild(ren);

    var del = icon('M3 3 H9 M2.5 3 L3 10 H9 L9.5 3 M5 1.5 H7');
    del.classList.add('bm-del');
    del.title = '删除';
    del.addEventListener('click', function (e) {
      e.stopPropagation();
      var loc = locate(item.id);
      if (loc) loc.arr.splice(loc.i, 1);
      save(render);
    });
    row.appendChild(del);

    row.addEventListener('dragstart', function (e) {
      dragId = item.id;
      e.dataTransfer.effectAllowed = 'move';
      try { e.dataTransfer.setData('text/plain', item.id); } catch (err) {}
    });
    row.addEventListener('dragend', function () { dragId = null; });
    row.addEventListener('dragover', function (e) {
      if (!dragId || dragId === item.id) return;
      var src = locate(dragId);
      if (!src) return;
      if (src.node.type === 'folder' && item.type === 'folder') return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      row.classList.add('bm-over');
    });
    row.addEventListener('dragleave', function () { row.classList.remove('bm-over'); });
    row.addEventListener('drop', function (e) {
      e.preventDefault();
      e.stopPropagation();
      row.classList.remove('bm-over');
      if (!dragId || dragId === item.id) return;
      dropOn(item.id, item.type === 'folder');
    });

    return row;
  }

  function dropOn(targetId, targetIsFolder) {
    var src = locate(dragId);
    var dst = locate(targetId);
    if (!src || !dst || src.node.id === dst.node.id) return;
    var node = src.node;
    if (node.type === 'folder') {
      if (targetIsFolder || dst.folder) return;
      var idx = dst.i;
      src.arr.splice(src.i, 1);
      if (src.arr === dst.arr && src.i < idx) idx--;
      tree.splice(idx, 0, node);
    } else {
      src.arr.splice(src.i, 1);
      if (targetIsFolder) {
        dst.node.children = dst.node.children || [];
        dst.node.children.push(node);
        dst.node.collapsed = false;
      } else {
        var i2 = dst.i;
        if (src.arr === dst.arr && src.i < i2) i2--;
        dst.arr.splice(i2, 0, node);
      }
    }
    dragId = null;
    save(render);
  }

  function render() {
    listEl.textContent = '';
    emptyEl.hidden = tree.length > 0;
    tree.forEach(function (node) {
      listEl.appendChild(makeRow(node, 0, null));
      if (node.type === 'folder' && !node.collapsed) {
        (node.children || []).forEach(function (child) {
          listEl.appendChild(makeRow(child, 1, node));
        });
      }
    });
  }

  function requestUrl(cb) {
    var id = 'r' + (++reqSeq);
    pendingUrl[id] = cb;
    window.parent.postMessage({ type: 'poe-cn-req-url', req: id }, '*');
    setTimeout(function () {
      if (pendingUrl[id]) { delete pendingUrl[id]; cb(''); }
    }, 1500);
  }

  window.addEventListener('message', function (e) {
    var d = e.data;
    if (d && d.type === 'poe-cn-res-url' && pendingUrl[d.req]) {
      var cb = pendingUrl[d.req];
      delete pendingUrl[d.req];
      cb(d.url || '');
    }
  });

  addFolderBtn.addEventListener('click', function () {
    var node = { id: uid(), type: 'folder', name: '新建文件夹', children: [], collapsed: false };
    tree.push(node);
    save(render);
  });

  addCurrentBtn.addEventListener('click', function () {
    requestUrl(function (url) {
      var node = { id: uid(), type: 'item', name: '查询 ' + new Date().toLocaleTimeString(), url: url };
      tree.push(node);
      save(render);
    });
  });

  load(render);
})();
