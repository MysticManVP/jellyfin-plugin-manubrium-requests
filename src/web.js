// The request screen inside Jellyfin's own web page. Added by the Manubrium Requests plugin (WebPage.cs).
// Text from the server is only ever set as text, never as HTML.
(function () {
  'use strict';
  if (window.manubriumRequests) return;
  window.manubriumRequests = true;

  var BASE = 'Manubrium/Requests';
  var LABELS = { requested: 'Requested', processing: 'On its way', partial: 'Partly here', available: 'In your library', blocked: 'Not available' };
  var can = null; // what the signed-in person may ask for
  var who = '';
  var button = null;
  var screen = null; // the open screen

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (tag === 'button') e.type = 'button';
    return e;
  }
  function call(path, query, body) {
    var api = window.ApiClient;
    return api
      .ajax({
        type: body ? 'POST' : 'GET',
        url: api.getUrl(BASE + path, query),
        dataType: 'json',
        contentType: body ? 'application/json' : undefined,
        data: body ? JSON.stringify(body) : undefined,
      })
      .catch(function (r) {
        var text = r && r.text && r.status ? r.text() : Promise.resolve('');
        return text.then(function (t) {
          var e = new Error(t && t.length < 200 && t[0] !== '<' ? t : 'Could not reach the server.');
          e.status = r && r.status;
          throw e;
        });
      });
  }
  function what() {
    return can && can.Movies && !can.Shows ? 'movies' : can && can.Shows && !can.Movies ? 'shows' : 'movies or shows';
  }
  function poster(t) {
    var box = el('div', 'mrq-poster');
    var name = el('span', '', t.Name);
    box.append(name);
    if (/^\/[\w-]+\.(jpg|png|webp)$/.test(t.Poster || '')) {
      var img = el('img');
      img.alt = '';
      img.loading = 'lazy';
      img.src = 'https://image.tmdb.org/t/p/w342' + t.Poster;
      img.onerror = function () { img.remove(); };
      box.append(img);
    }
    return box;
  }
  function toast(text) {
    var t = el('div', 'mrq-toast', text);
    t.setAttribute('role', 'status');
    document.body.append(t);
    setTimeout(function () { t.remove(); }, 5000);
  }

  // ---------- the screen ----------
  function openScreen() {
    if (screen) return;
    var before = document.activeElement;
    var root = el('div', 'mrq-screen');
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', 'Add ' + what());
    var head = el('div', 'mrq-head');
    var shut = el('button', 'mrq-close', '×');
    shut.setAttribute('aria-label', 'Close');
    head.append(el('h1', '', 'Add ' + what()), shut);
    var input = el('input', 'mrq-search');
    input.type = 'search';
    input.maxLength = 100;
    input.placeholder = 'Search for ' + what() + ' to add…';
    input.setAttribute('aria-label', input.placeholder);
    var title = el('h2', '', '');
    var grid = el('div', 'mrq-grid');
    var note = el('div', 'mrq-note');
    var more = el('button', 'mrq-btn', 'Show more');
    more.hidden = true;
    var foot = el('div', 'mrq-foot');
    foot.append(more);
    root.append(head, input, title, grid, note, foot);

    var run = 0; // answers to an older search are ignored
    var page = 1;
    var seen = {};
    var timer;
    var dialog = null;

    function load(first) {
      var q = input.value.trim();
      if (q.length < 2) q = '';
      var mine = first ? ++run : run;
      if (first) {
        page = 1;
        seen = {};
        note.textContent = 'Loading…';
      }
      more.disabled = true;
      call(q ? '/Search' : '/Trending', q ? { query: q, page: page } : { page: page }).then(
        function (r) {
          if (mine !== run || !screen) return;
          if (first) grid.replaceChildren();
          title.textContent = q ? 'Results' : 'Popular right now';
          r.Results.forEach(function (t) {
            if (seen[t.Type + t.Id]) return;
            seen[t.Type + t.Id] = true;
            grid.append(card(t));
          });
          note.textContent = grid.children.length ? '' : q ? 'No results for “' + q + '”.' : 'Nothing to show right now. Try searching.';
          more.hidden = page >= r.TotalPages;
          more.disabled = false;
        },
        function (e) {
          if (mine !== run || !screen) return;
          if (first) {
            grid.replaceChildren();
            title.textContent = '';
          } else page--;
          note.textContent = e.message + ' ';
          var again = el('button', 'mrq-btn', 'Try again');
          again.onclick = function () {
            if (!first) page++;
            note.textContent = '';
            load(first);
          };
          note.append(again);
          more.hidden = true;
        },
      );
    }
    function card(t) {
      var c = el('button', 'mrq-card');
      var p = poster(t);
      var state = el('span', 'mrq-state');
      function mark() {
        state.textContent = LABELS[t.State] || '';
        state.hidden = !LABELS[t.State];
      }
      mark();
      p.append(state);
      c.append(p, el('div', 'mrq-name', t.Name), el('div', 'mrq-sub', [t.Type === 'tv' ? 'Show' : 'Movie', t.Year].filter(Boolean).join(' · ')));
      c.onclick = function () { ask(t, mark, c); };
      return c;
    }

    // ---------- one title ----------
    function ask(t, mark, from) {
      var tv = t.Type === 'tv';
      var busy = false;
      var picked = [];
      var free = [];
      var back = el('div', 'mrq-back');
      var box = el('div', 'mrq-box');
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-modal', 'true');
      box.setAttribute('aria-label', t.Name);
      box.tabIndex = -1;
      var body = el('div', 'mrq-body');
      var sub = [tv ? 'Show' : 'Movie', t.Year, LABELS[t.State]].filter(Boolean).join(' · ');
      var list = el('div', 'mrq-seasons');
      var error = el('div', 'mrq-error');
      error.setAttribute('role', 'alert');
      var cancel = el('button', 'mrq-btn', 'Cancel');
      var go = el('button', 'mrq-btn mrq-go', 'Request');
      var bar = el('div', 'mrq-bar');
      bar.append(cancel, go);
      body.append(el('h2', '', t.Name), el('div', 'mrq-sub', sub), el('p', '', t.Overview || 'No description.'), list, error, bar);
      box.append(poster(t), body);
      back.append(box);

      function close() {
        if (busy) return;
        back.remove();
        dialog = null;
        from.focus({ preventScroll: true });
      }
      function draw() {
        go.disabled = busy || (tv && !picked.length);
        cancel.disabled = busy;
        go.textContent = busy ? 'Requesting…' : tv && picked.length > 1 ? 'Request ' + picked.length + ' seasons' : 'Request';
      }
      function finish(text, state) {
        busy = false;
        if (!(t.State === 'partial' || t.State === 'available')) t.State = state;
        mark();
        toast(text);
        close();
      }
      function seasons() {
        list.replaceChildren(el('div', 'mrq-sub', 'Loading seasons…'));
        error.textContent = '';
        call('/Shows/' + t.Id + '/Seasons').then(
          function (all) {
            free = all.filter(function (s) { return s.State === 'none'; }).map(function (s) { return s.Number; });
            if (free.length === 1) picked = free.slice();
            list.replaceChildren();
            if (!all.length) list.append(el('div', 'mrq-sub', 'No seasons are out yet.'));
            var boxes = [];
            if (free.length > 1) {
              var every = el('button', 'mrq-link', 'Select all seasons');
              every.onclick = function () {
                var on = picked.length !== free.length;
                picked = on ? free.slice() : [];
                boxes.forEach(function (b) { b.checked = on; });
                every.textContent = on ? 'Clear all' : 'Select all seasons';
                draw();
              };
              list.append(every);
            }
            all.forEach(function (s) {
              var row = el('label', 'mrq-season');
              var tick = el('input');
              tick.type = 'checkbox';
              tick.disabled = s.State !== 'none';
              tick.checked = picked.indexOf(s.Number) >= 0;
              if (!tick.disabled) boxes.push(tick);
              tick.onchange = function () {
                picked = picked.filter(function (n) { return n !== s.Number; });
                if (tick.checked) picked.push(s.Number);
                if (every) every.textContent = picked.length === free.length ? 'Clear all' : 'Select all seasons';
                draw();
              };
              row.append(tick, el('span', '', s.Name), el('span', 'mrq-sub', LABELS[s.State] || s.Episodes + (s.Episodes === 1 ? ' episode' : ' episodes')));
              list.append(row);
            });
            go.hidden = !free.length;
            draw();
          },
          function (e) {
            list.replaceChildren();
            error.textContent = e.message + ' ';
            var again = el('button', 'mrq-link', 'Try again');
            again.onclick = seasons;
            error.append(again);
          },
        );
      }
      go.onclick = function () {
        if (busy) return;
        busy = true;
        error.textContent = '';
        draw();
        call('', null, { Type: t.Type, Id: t.Id, Seasons: tv ? picked.slice().sort(function (a, b) { return a - b; }) : undefined }).then(
          function (r) {
            finish(r.Approved ? t.Name + ' is on its way.' : t.Name + " was requested. It's waiting for approval.", r.Approved ? 'processing' : 'requested');
          },
          function (e) {
            if (e.status === 409) return finish(e.message, t.State === 'none' ? 'requested' : t.State);
            busy = false;
            error.textContent = e.message;
            draw();
          },
        );
      };
      cancel.onclick = close;
      back.onclick = function (e) { if (e.target === back) close(); };
      go.hidden = t.State === 'blocked' || (!tv && t.State !== 'none');
      if (go.hidden) cancel.textContent = 'Close';
      dialog = close;
      root.append(back);
      box.focus();
      draw();
      if (tv && t.State !== 'blocked') seasons();
    }

    function close() {
      clearTimeout(timer);
      root.remove();
      screen = null;
      if (before && before.isConnected) before.focus({ preventScroll: true });
    }
    // Jellyfin has its own keys (arrows, space, letters); they must not act while typing here.
    ['keydown', 'keyup', 'keypress'].forEach(function (n) {
      root.addEventListener(n, function (e) {
        e.stopPropagation();
        if (n !== 'keydown') return;
        if (e.key === 'Escape') return dialog ? dialog() : close();
        if (e.key !== 'Tab') return;
        var inside = [].filter.call((dialog ? root.querySelector('.mrq-box') : root).querySelectorAll('button,input'), function (x) { return !x.disabled && x.offsetParent; });
        var end = e.shiftKey ? inside[0] : inside[inside.length - 1];
        if (!inside.length || (document.activeElement !== end && root.contains(document.activeElement))) return;
        e.preventDefault();
        inside[e.shiftKey ? inside.length - 1 : 0].focus();
      });
    });
    shut.onclick = close;
    input.oninput = function () {
      clearTimeout(timer);
      timer = setTimeout(function () { load(true); }, 350);
    };
    more.onclick = function () {
      page++;
      load(false);
    };
    screen = close;
    document.body.append(root);
    input.focus();
    load(true);
  }

  // ---------- the button ----------
  function place() {
    var bar = document.querySelector('header.MuiAppBar-root');
    var at = null;
    if (bar) {
      var near = bar.querySelector('a[href*="#/search"], [aria-controls="app-sync-play-menu"], [aria-controls="app-remote-play-menu"]');
      at = near && near.parentElement;
    } else {
      at = document.querySelector('.skinHeader .headerRight');
    }
    if (document.documentElement.classList.contains('layout-tv')) at = null;
    if (!can || (!can.Movies && !can.Shows) || !at) {
      if (button) button.remove();
      return;
    }
    if (!button) {
      button = el('button', 'mrq-add');
      var plus = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      plus.setAttribute('viewBox', '0 0 16 16');
      plus.setAttribute('aria-hidden', 'true');
      var line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      line.setAttribute('d', 'M8 2.5v11M2.5 8h11');
      plus.append(line);
      button.append(plus, el('span', '', 'Add movies or shows'));
      button.title = 'Add movies or shows';
      button.setAttribute('aria-label', button.title);
      button.onclick = openScreen;
    }
    if (button.parentElement !== at) at.prepend(button);
  }
  function check() {
    var mine = who;
    call('/Status').then(
      function (r) {
        if (mine === who) can = r;
        place();
      },
      function () {
        if (mine === who) can = null;
        place();
      },
    );
  }
  var last = 0;
  function tick() {
    try {
      var api = window.ApiClient;
      var id = api && api.getCurrentUserId && api.accessToken && api.accessToken() ? api.serverAddress() + '|' + api.getCurrentUserId() : '';
      if (id !== who) {
        who = id;
        can = null;
        if (screen) screen();
        last = Date.now();
        if (id) check();
      } else if (id && !document.hidden && Date.now() - last > 300000) {
        last = Date.now();
        check(); // access may have been given or taken away
      }
      place();
    } catch (e) {
      // never get in the way of the page itself
    }
  }

  var css = el('style');
  css.textContent =
    '.mrq-add{display:inline-flex;align-items:center;justify-content:center;gap:7px;height:34px;padding:0 14px 0 11px;margin:0 8px;box-sizing:border-box;border:1px solid rgba(255,255,255,.45);border-color:color-mix(in srgb,currentColor 45%,transparent);border-radius:99px;background:none;color:inherit;font-family:inherit;font-size:14px;font-weight:500;line-height:1;white-space:nowrap;cursor:pointer;flex:none;align-self:center;vertical-align:middle;transition:background .2s,border-color .2s}' +
    '.mrq-add:hover,.mrq-add:focus-visible{background:rgba(127,127,127,.25);border-color:currentColor}.mrq-add svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round}' +
    '@media(max-width:900px){.mrq-add{width:34px;padding:0;margin:0 4px}.mrq-add span{display:none}}' +
    '.mrq-screen{position:fixed;inset:0;z-index:1250;overflow-y:auto;padding:24px clamp(16px,4vw,64px) 60px;background:#101010;color:#eee;font-family:inherit;font-size:15px;box-sizing:border-box;user-select:none}' +
    '.mrq-screen *{box-sizing:border-box}.mrq-screen [hidden]{display:none!important}.mrq-screen button,.mrq-screen input{font:inherit;color:inherit}.mrq-screen button{cursor:pointer}.mrq-screen button:disabled{opacity:.45;cursor:default}' +
    '.mrq-screen :focus-visible{outline:2px solid #8ea2ff;outline-offset:2px}.mrq-box:focus{outline:0!important}' +
    '.mrq-head{display:flex;align-items:center;justify-content:space-between}.mrq-head h1{margin:0;font-size:28px}.mrq-screen h2{margin:22px 0 12px;font-size:19px}' +
    '.mrq-close{width:44px;height:44px;border:0;border-radius:50%;background:none;font-size:30px!important;line-height:1}.mrq-close:hover{background:rgba(255,255,255,.1)}' +
    '.mrq-search{width:100%;height:52px;margin-top:16px;padding:0 18px;border:1px solid rgba(255,255,255,.14);border-radius:14px;background:rgba(255,255,255,.07);font-size:17px!important;user-select:text}' +
    '.mrq-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(clamp(110px,12vw,170px),1fr));gap:22px 16px}' +
    '.mrq-card{display:block;min-width:0;padding:0;border:0;background:none;text-align:left}.mrq-card:hover .mrq-poster{box-shadow:0 0 0 2px #fff}' +
    '.mrq-poster{position:relative;aspect-ratio:2/3;display:grid;place-items:center;overflow:hidden;border-radius:12px;background:#22242e;text-align:center}.mrq-poster>span:first-child{padding:8px;opacity:.7}.mrq-poster img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}' +
    '.mrq-state{position:absolute;left:8px;top:8px;padding:3px 9px;border-radius:99px;background:rgba(8,9,14,.85);color:#fff;font-size:12px;font-weight:600}' +
    '.mrq-name{margin-top:8px;font-weight:600;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.mrq-sub{font-size:13px;opacity:.7}' +
    '.mrq-note,.mrq-foot{padding:24px 0;text-align:center}.mrq-note:empty{display:none}' +
    '.mrq-btn{height:38px;padding:0 18px;border:0;border-radius:99px;background:rgba(255,255,255,.14);font-weight:600!important}.mrq-go{background:#fff;color:#0a0b10!important}' +
    '.mrq-link{padding:4px 0;border:0;background:none;color:#a9b8ff!important;font-weight:600!important;text-align:left}' +
    '.mrq-back{position:fixed;inset:0;display:grid;place-items:center;padding:16px;background:rgba(0,0,0,.65)}' +
    '.mrq-box{display:flex;gap:22px;width:min(720px,100%);max-height:88vh;padding:24px;border-radius:18px;background:#1c1e27}.mrq-box>.mrq-poster{flex:none;width:180px;align-self:flex-start}' +
    '.mrq-body{flex:1;min-width:0;display:flex;flex-direction:column}.mrq-body h2{margin:0 0 4px;font-size:22px}.mrq-body p{flex:none;margin:12px 0;line-height:1.5;opacity:.8;display:-webkit-box;-webkit-line-clamp:6;-webkit-box-orient:vertical;overflow:hidden}' +
    '.mrq-seasons{display:flex;flex-direction:column;gap:4px;min-height:0;overflow-y:auto}.mrq-seasons:not(:empty){min-height:90px}.mrq-season{flex:none;display:flex;align-items:center;gap:12px;padding:9px 12px;border-radius:9px;background:rgba(255,255,255,.06);cursor:pointer}.mrq-season input{width:18px;height:18px;margin:0;accent-color:#8ea2ff}.mrq-season>:last-child{margin-left:auto}' +
    '.mrq-error{color:#ff9a9a}.mrq-error:not(:empty){margin-top:10px}.mrq-bar{display:flex;justify-content:flex-end;gap:10px;margin-top:16px}' +
    '.mrq-toast{position:fixed;left:50%;bottom:28px;z-index:1400;transform:translateX(-50%);max-width:90vw;padding:12px 20px;border-radius:12px;background:#2a2d3b;color:#fff;box-shadow:0 8px 30px rgba(0,0,0,.5)}' +
    '@media(max-width:600px){.mrq-box>.mrq-poster{display:none}}';
  document.head.append(css);
  window.addEventListener('hashchange', function () {
    if (screen) screen();
    tick();
  });
  setInterval(tick, 1000);
  tick();
})();
