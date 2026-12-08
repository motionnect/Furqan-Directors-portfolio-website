/* Admin panel: sign in, then add / edit / reorder / publish / delete content. */
(function () {
  'use strict';

  var sb = window.sb;
  var esc = window.esc, safeUrl = window.safeUrl;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var STATUS = ['Idea', 'Outline', 'Draft', 'In development', 'Pre-production'];

  /* ---------- What can be edited ---------- */
  var SCHEMA = {
    films: {
      label: 'Films', single: 'film', folder: 'films',
      blurb: 'Finished films and projects. Each gets its own page with trailer, stills and details.',
      fields: [
        { k: 'title', l: 'Title', t: 'text', req: true },
        { k: 'year', l: 'Year', t: 'text', ph: '2026' },
        { k: 'role', l: 'Your role', t: 'text', ph: 'Director, Writer' },
        { k: 'logline', l: 'Logline', t: 'textarea', rows: 2 },
        { k: 'description', l: 'Description', t: 'textarea', rows: 5 },
        { k: 'video_url', l: 'Video link', t: 'text', ph: 'https://youtu.be/… or https://vimeo.com/…', help: 'Paste a YouTube or Vimeo link. Unlisted videos work too.' },
        { k: 'poster_url', l: 'Poster / cover image', t: 'image' },
        { k: 'stills', l: 'Stills', t: 'images' },
        { k: 'festivals', l: 'Festivals & awards', t: 'textarea', rows: 3, help: 'One per line.' }
      ],
      title: function (r) { return r.title; },
      sub: function (r) { return [r.year, r.role].filter(Boolean).join(' · '); },
      thumb: function (r) { return r.poster_url; }
    },
    scripts: {
      label: 'Scripts', single: 'script', folder: 'scripts',
      blurb: 'Previews only. Visitors can email you to request the full script.',
      fields: [
        { k: 'title', l: 'Title', t: 'text', req: true },
        { k: 'genre', l: 'Genre', t: 'text', ph: 'Drama' },
        { k: 'status', l: 'Status', t: 'select', options: STATUS },
        { k: 'logline', l: 'Logline', t: 'textarea', rows: 2 },
        { k: 'excerpt', l: 'Preview excerpt', t: 'textarea', rows: 10, help: 'A page or less. Line breaks are kept, so you can paste screenplay formatting.' }
      ],
      title: function (r) { return r.title; },
      sub: function (r) { return [r.genre, r.status].filter(Boolean).join(' · '); },
      thumb: function () { return ''; }
    },
    frames: {
      label: 'Frames', single: 'frame', folder: 'frames',
      blurb: 'Shots, location finds and references.',
      fields: [
        { k: 'image_url', l: 'Image', t: 'image', req: true },
        { k: 'caption', l: 'Caption', t: 'text' },
        { k: 'location', l: 'Location / source', t: 'text' }
      ],
      title: function (r) { return r.caption || 'Untitled frame'; },
      sub: function (r) { return r.location || ''; },
      thumb: function (r) { return r.image_url; }
    },

    /* ----- Virtual Photography ----- */
    vp_games: {
      label: 'Games', single: 'game', folder: 'vp',
      blurb: 'The games you shoot in. Each one gets a tile on the home screen and its own page with a banner.',
      warn: 'All of this game\'s shots will be deleted too.',
      fields: [
        { k: 'name', l: 'Game name', t: 'text', req: true, ph: 'Spider-Man: Miles Morales' },
        { k: 'platforms', l: 'Platforms', t: 'text', ph: 'PS5, PS4', help: 'Separate with commas. These become the PS5 / PS4 filters on the home screen.' },
        { k: 'cover_url', l: 'Tile image', t: 'image', help: 'Shown on the home screen game row. A wide image works best. If empty, the banner or a shot is used.' },
        { k: 'banner_url', l: 'Banner image', t: 'image', help: 'The wide image at the top of the game page.' }
      ],
      title: function (r) { return r.name; },
      sub: function (r) { return r.platforms || ''; },
      thumb: function (r) { return r.cover_url || r.banner_url; }
    },
    vp_shots: {
      label: 'Shots', single: 'shot', folder: 'vp',
      blurb: 'Your in-game screenshots. Upload many at once, then hide, reorder or feature any of them.',
      fields: [
        { k: 'image_url', l: 'Image', t: 'image', req: true },
        { k: 'game_id', l: 'Game', t: 'gameselect', req: true },
        { k: 'featured', l: 'Feature this shot on the home screen', t: 'checkbox', help: 'Used as the big banner when you have not set a banner image in Home & text.' }
      ],
      title: function (r) { return gameName(r.game_id) || 'Shot'; },
      sub: function (r) { return r.featured ? 'Featured on the home screen' : ''; },
      thumb: function (r) { return r.image_url; }
    },
    vp_collections: {
      label: 'Collections', single: 'collection', folder: 'vp',
      blurb: 'Groups of shots, like boards. They show on the home filters and on game pages.',
      fields: [
        { k: 'title', l: 'Collection name', t: 'text', req: true, ph: 'Night swings' },
        { k: 'shot_ids', l: 'Shots', t: 'shotpicker', help: 'Click shots to add them. The numbers show the order they will appear in.' }
      ],
      title: function (r) { return r.title; },
      sub: function (r) { var n = (r.shot_ids || []).length; return n + (n === 1 ? ' shot' : ' shots'); },
      thumb: function (r) {
        var s = state.shotsAll.find(function (x) { return x.id === (r.shot_ids || [])[0]; });
        return s ? s.image_url : '';
      }
    }
  };

  var VP_SETTINGS = [
    { k: 'vp_hero_text', l: 'Home screen intro text', t: 'textarea', rows: 3 },
    { k: 'vp_hero_image_url', l: 'Home banner image', t: 'image', help: 'Optional. Leave empty to use the shot you marked as featured.' },
    { k: 'vp_teaser_title', l: 'Main site card: headline', t: 'text', help: 'The card that links to Virtual Photography from your main page.' },
    { k: 'vp_teaser_text', l: 'Main site card: text', t: 'textarea', rows: 2 }
  ];

  var SETTINGS = [
    { k: 'hero_eyebrow', l: 'Small label above your name', t: 'text', ph: 'Director · Filmmaker' },
    { k: 'hero_tagline', l: 'Home page tagline', t: 'textarea', rows: 2 },
    { k: 'about_statement', l: "Director's statement", t: 'textarea', rows: 9, help: 'Leave a blank line between paragraphs.' },
    { k: 'about_influences', l: 'Influences', t: 'text', help: 'Separate with commas.' },
    { k: 'about_portrait_url', l: 'Portrait', t: 'image' },
    { k: 'contact_email', l: 'Contact email', t: 'text', help: 'Visitors use this to request scripts.' },
    { k: 'contact_available', l: 'Currently available for', t: 'text' },
    { k: 'social_instagram', l: 'Instagram link', t: 'text', ph: 'https://instagram.com/…' },
    { k: 'social_youtube', l: 'YouTube link', t: 'text' },
    { k: 'social_vimeo', l: 'Vimeo link', t: 'text' },
    { k: 'social_x', l: 'X link', t: 'text' },
    { k: 'social_linkedin', l: 'LinkedIn link', t: 'text' }
  ];

  var state = {
    tab: 'films', sub: 'games', rows: [], form: null, editing: null, bulk: false,
    games: [], shotsAll: [], fGame: '', limit: 50
  };

  /* ---------- Tiny helpers ---------- */
  var toastTimer;
  function toast(msg, isErr) {
    var t = $('#toast');
    t.textContent = msg;
    t.className = 'toast show' + (isErr ? ' err' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.className = 'toast'; }, isErr ? 5000 : 2400);
  }
  function show(id, on) { $(id).hidden = !on; }

  /* ---------- Auth ---------- */
  var fails = 0, lockUntil = 0, idleTimer;

  function resetIdle() {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(function () { sb.auth.signOut(); }, 30 * 60 * 1000);   // 30 min of inactivity
  }
  ['pointerdown', 'keydown', 'touchstart'].forEach(function (ev) {
    window.addEventListener(ev, function () { if (!$('#app').hidden) resetIdle(); }, { passive: true });
  });

  function showLogin(note) {
    clearTimeout(idleTimer);
    show('#app', false); show('#auth', true);
    $('#password').value = '';
    $('#login-msg').textContent = note || '';
  }
  function showApp() {
    show('#auth', false); show('#app', true);
    resetIdle();
    setTab(state.tab);
  }

  $('#login-form').addEventListener('submit', async function (e) {
    e.preventDefault();
    var msg = $('#login-msg');
    if (Date.now() < lockUntil) {
      msg.textContent = 'Too many attempts. Try again in ' + Math.ceil((lockUntil - Date.now()) / 1000) + 's.';
      return;
    }
    var btn = $('#login-btn');
    btn.disabled = true; msg.textContent = '';
    var res = await sb.auth.signInWithPassword({ email: $('#email').value.trim(), password: $('#password').value });
    btn.disabled = false;
    if (res.error) {
      fails++;
      if (fails >= 5) { lockUntil = Date.now() + 60000; fails = 0; }
      msg.textContent = 'Email or password is incorrect.';
      return;
    }
    fails = 0;
    showApp();
  });

  $('#logout').addEventListener('click', function () { sb.auth.signOut(); });

  /* ---------- Tabs ---------- */
  $('#tabs').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-tab]');
    if (b) setTab(b.dataset.tab);
  });

  var VP_SUBS = [['games', 'Games'], ['shots', 'Shots'], ['collections', 'Collections'], ['hero', 'Home & text']];

  function curKey() { return state.tab === 'vp' ? 'vp_' + state.sub : state.tab; }
  function curSchema() { return SCHEMA[curKey()]; }

  function setTab(tab) {
    state.tab = tab;
    state.limit = 50;
    $$('#tabs button').forEach(function (b) { b.classList.toggle('active', b.dataset.tab === tab); });
    renderCurrent();
  }

  function renderCurrent() {
    if (state.tab === 'settings') {
      renderSettings(SETTINGS, 'Site text', 'Home tagline, about, contact details and social links. Changes go live as soon as you save.', 'site');
    } else if (state.tab === 'vp' && state.sub === 'hero') {
      renderSettings(VP_SETTINGS, 'Home & text', 'The intro text and banner on the Virtual Photography home screen, and the card on your main site.', 'vp');
    } else {
      loadRows();
    }
  }

  function subnavHtml() {
    if (state.tab !== 'vp') return '';
    return '<div class="subtabs" role="tablist" aria-label="Virtual Photography sections">' + VP_SUBS.map(function (s) {
      var on = state.sub === s[0];
      return '<button type="button" role="tab" data-sub="' + s[0] + '" aria-selected="' + on + '" class="' + (on ? 'active' : '') + '">' + s[1] + '</button>';
    }).join('') + '</div>';
  }

  /* ---------- Lookups used by the Virtual Photography screens ---------- */
  async function ensureGames() {
    var r = await sb.from('vp_games').select('id,name').order('sort_order', { ascending: true }).order('created_at', { ascending: false });
    if (r.error) throw r.error;
    state.games = r.data || [];
  }
  async function ensureShots() {
    var r = await sb.from('vp_shots').select('id,game_id,image_url').order('sort_order', { ascending: true }).order('created_at', { ascending: false });
    if (r.error) throw r.error;
    state.shotsAll = r.data || [];
  }
  function gameName(id) {
    var g = state.games.find(function (x) { return x.id === id; });
    return g ? g.name : '';
  }

  /* ---------- List tabs ---------- */
  async function loadRows() {
    var key = curKey(), sc = SCHEMA[key];
    $('#panel').innerHTML = subnavHtml() + '<p class="empty">Loading…</p>';
    try {
      if (key === 'vp_shots' || key === 'vp_collections') await ensureGames();
      if (key === 'vp_collections') await ensureShots();
      var res = await sb.from(key).select('*')
        .order('sort_order', { ascending: true }).order('created_at', { ascending: false });
      if (res.error) throw res.error;
      if (curKey() !== key) return;
      state.rows = res.data || [];
    } catch (err) {
      if (curKey() !== key) return;
      $('#panel').innerHTML = subnavHtml() + '<p class="empty">Could not load ' + esc(sc.label.toLowerCase()) + '. ' + esc(err.message || err) +
        '<br>' + esc(state.tab === 'vp'
          ? 'Check that you ran supabase/virtual_photography.sql and that you are signed in with the owner email.'
          : 'Check that you ran supabase/setup.sql and that you are signed in with the owner email.') + '</p>';
      return;
    }
    renderList();
  }

  function visibleRows() {
    if (curKey() === 'vp_shots' && state.fGame) {
      return state.rows.filter(function (r) { return r.game_id === state.fGame; });
    }
    return state.rows;
  }

  function renderList() {
    var key = curKey(), sc = SCHEMA[key];
    var all = visibleRows(), total = all.length;
    var rows = key === 'vp_shots' ? all.slice(0, state.limit) : all;
    var n = rows.length;

    var action = key === 'vp_shots'
      ? '<button class="btn primary" data-act="bulk" type="button">+ Upload screenshots</button>'
      : '<button class="btn primary" data-act="new" type="button">+ New ' + esc(sc.single) + '</button>';
    var head = subnavHtml() + '<div class="p-head"><div><h1>' + esc(sc.label) + '</h1><p>' + esc(sc.blurb) + '</p></div>' + action + '</div>';

    var filter = '';
    if (key === 'vp_shots' && state.games.length) {
      filter = '<div class="filterbar"><label for="fgame">Game</label><select id="fgame" data-act="fgame"><option value="">All games</option>' +
        state.games.map(function (g) {
          return '<option value="' + esc(g.id) + '"' + (g.id === state.fGame ? ' selected' : '') + '>' + esc(g.name) + '</option>';
        }).join('') + '</select><span class="hint">' + total + (total === 1 ? ' shot' : ' shots') + '</span></div>';
    }

    var empty = key === 'vp_shots' && !state.games.length
      ? 'Add a game first (Games tab), then upload your screenshots here.'
      : 'Nothing here yet. ' + (key === 'vp_shots' ? 'Upload your first screenshots.' : 'Add your first ' + sc.single + '.');

    var list = n
      ? '<ul class="rows">' + rows.map(function (r, i) {
          var th = safeUrl(sc.thumb(r));
          return '<li class="row" data-id="' + esc(r.id) + '">' +
            '<div class="th">' + (th ? '<img src="' + esc(th) + '" alt="" loading="lazy">' : esc(sc.label.slice(0, 1).toUpperCase())) + '</div>' +
            '<div><h3>' + esc(sc.title(r)) + '</h3><p class="meta">' + esc(sc.sub(r)) + '</p>' +
            '<span class="badge ' + (r.published ? 'live' : 'draft') + '">' + (r.published ? 'Live' : 'Draft') + '</span></div>' +
            '<div class="acts">' +
            '<label class="switch" title="Show on website"><input type="checkbox" data-act="pub" ' + (r.published ? 'checked' : '') + ' aria-label="Visible on website"><span></span></label>' +
            '<button class="ico" data-act="up" type="button" aria-label="Move up" ' + (i === 0 ? 'disabled' : '') + '>↑</button>' +
            '<button class="ico" data-act="down" type="button" aria-label="Move down" ' + (i === n - 1 ? 'disabled' : '') + '>↓</button>' +
            '<button class="btn ghost small" data-act="edit" type="button">Edit</button>' +
            '<button class="btn danger small" data-act="del" type="button">Delete</button>' +
            '</div></li>';
        }).join('') + '</ul>'
      : '<p class="empty">' + esc(empty) + '</p>';

    var more = total > n
      ? '<p class="more-wrap"><button class="btn ghost" data-act="more" type="button">Show more (' + (total - n) + ' left)</button></p>' : '';
    $('#panel').innerHTML = head + filter + list + more;
  }

  $('#panel').addEventListener('click', function (e) {
    var sub = e.target.closest('[data-sub]');
    if (sub) { state.sub = sub.dataset.sub; state.limit = 50; renderCurrent(); return; }
    var b = e.target.closest('[data-act]');
    if (!b || b.tagName === 'INPUT' || b.tagName === 'SELECT') return;
    var act = b.dataset.act;
    if (act === 'new') return openEditor(null);
    if (act === 'bulk') return openBulk();
    if (act === 'more') { state.limit += 50; return renderList(); }
    if (act === 'save-settings') return saveSettings(b);
    var li = b.closest('.row');
    if (!li) return;
    var id = li.dataset.id;
    var row = state.rows.find(function (r) { return String(r.id) === id; });
    if (act === 'edit') openEditor(row);
    if (act === 'del') removeRow(row);
    if (act === 'up') moveRow(id, -1);
    if (act === 'down') moveRow(id, 1);
  });

  $('#panel').addEventListener('change', async function (e) {
    var sel = e.target.closest('select[data-act="fgame"]');
    if (sel) { state.fGame = sel.value; state.limit = 50; renderList(); return; }
    var cb = e.target.closest('input[data-act="pub"]');
    if (!cb) return;
    var id = cb.closest('.row').dataset.id;
    var res = await sb.from(curKey()).update({ published: cb.checked }).eq('id', id);
    if (res.error) { cb.checked = !cb.checked; toast('Could not update: ' + res.error.message, true); return; }
    toast(cb.checked ? 'Now live on the site' : 'Hidden from the site');
    loadRows();
  });

  async function removeRow(row) {
    var sc = curSchema();
    var msg = 'Delete "' + sc.title(row) + '"? ' + (sc.warn ? sc.warn + ' ' : '') + 'This cannot be undone.';
    if (!confirm(msg)) return;
    var res = await sb.from(curKey()).delete().eq('id', row.id);
    if (res.error) return toast('Could not delete: ' + res.error.message, true);
    toast('Deleted');
    loadRows();
  }

  async function moveRow(id, dir) {
    var vis = visibleRows();
    var i = vis.findIndex(function (r) { return String(r.id) === id; });
    var j = i + dir;
    if (i < 0 || j < 0 || j >= vis.length) return;
    var all = state.rows.slice();
    var a = all.indexOf(vis[i]), b = all.indexOf(vis[j]);
    var tmp = all[a]; all[a] = all[b]; all[b] = tmp;     // swap the two, even when the list is filtered
    var changed = [];
    all.forEach(function (r, idx) { if (r.sort_order !== idx) changed.push({ id: r.id, idx: idx }); });
    var key = curKey();
    var results = await Promise.all(changed.map(function (c) {
      return sb.from(key).update({ sort_order: c.idx }).eq('id', c.id);
    }));
    var bad = results.find(function (r) { return r.error; });
    if (bad) toast('Could not reorder: ' + bad.error.message, true);
    loadRows();
  }

  /* ---------- Field builders ---------- */
  function fieldHtml(f, v) {
    var id = 'f_' + f.k;
    var label = '<label for="' + id + '">' + esc(f.l) + (f.req ? ' <span class="req">*</span>' : '') + '</label>';
    var help = f.help ? '<p class="help">' + esc(f.help) + '</p>' : '';
    var ph = f.ph ? ' placeholder="' + esc(f.ph) + '"' : '';
    if (f.t === 'textarea') {
      return '<div class="field">' + label + '<textarea id="' + id + '" name="' + f.k + '" rows="' + (f.rows || 3) + '"' + ph + '>' + esc(v) + '</textarea>' + help + '</div>';
    }
    if (f.t === 'select') {
      var opts = ['<option value="">—</option>'].concat(f.options.map(function (o) {
        return '<option' + (o === v ? ' selected' : '') + '>' + esc(o) + '</option>';
      })).join('');
      return '<div class="field">' + label + '<select id="' + id + '" name="' + f.k + '">' + opts + '</select>' + help + '</div>';
    }
    if (f.t === 'gameselect') {
      var gopts = ['<option value="">Choose a game…</option>'].concat(state.games.map(function (g) {
        return '<option value="' + esc(g.id) + '"' + (g.id === v ? ' selected' : '') + '>' + esc(g.name) + '</option>';
      })).join('');
      return '<div class="field">' + label + '<select id="' + id + '" name="' + f.k + '">' + gopts + '</select>' +
        (state.games.length ? '' : '<p class="help">No games yet. Add one in the Games tab first.</p>') + help + '</div>';
    }
    if (f.t === 'checkbox') {
      return '<div class="field"><label class="chk" for="' + id + '"><input type="checkbox" id="' + id + '" name="' + f.k + '"' + (v === true ? ' checked' : '') + '><span>' + esc(f.l) + '</span></label>' + help + '</div>';
    }
    if (f.t === 'image' || f.t === 'images') {
      var multi = f.t === 'images';
      return '<div class="field" data-field="' + f.k + '"><span class="lbl">' + esc(f.l) + (f.req ? ' <span class="req">*</span>' : '') + '</span>' +
        '<div class="media-box"></div>' +
        '<div class="media-actions"><label class="btn ghost small">' + (multi ? 'Add images' : 'Choose image') +
        '<input type="file" accept="image/*"' + (multi ? ' multiple' : '') + ' hidden></label><span class="hint"></span></div>' + help + '</div>';
    }
    if (f.t === 'shotpicker') {
      return '<div class="field" data-field="' + f.k + '"><span class="lbl">' + esc(f.l) + (f.req ? ' <span class="req">*</span>' : '') + '</span>' +
        '<div class="picker-top"><select class="pk-game" aria-label="Show shots from"><option value="">All games</option>' +
        state.games.map(function (g) { return '<option value="' + esc(g.id) + '">' + esc(g.name) + '</option>'; }).join('') +
        '</select><span class="hint pk-count"></span></div><div class="picker"></div>' + help + '</div>';
    }
    return '<div class="field">' + label + '<input id="' + id + '" name="' + f.k + '" type="text" value="' + esc(v) + '"' + ph + '></div>';
  }

  function mountFields(root, fields, values, folder) {
    var draft = {}, dims = {};
    fields.forEach(function (f) {
      var v = values[f.k];
      if (f.t === 'images' || f.t === 'shotpicker') draft[f.k] = Array.isArray(v) ? v.slice() : [];
      else draft[f.k] = v == null ? '' : v;
    });
    var pending = 0;
    root.innerHTML = fields.map(function (f) { return fieldHtml(f, draft[f.k]); }).join('');

    fields.filter(function (f) { return f.t === 'image' || f.t === 'images'; }).forEach(function (f) {
      var wrap = root.querySelector('[data-field="' + f.k + '"]');
      var box = $('.media-box', wrap), hint = $('.hint', wrap), input = $('input[type=file]', wrap);

      function paint() {
        var v = draft[f.k];
        var list = f.t === 'images' ? v : (v ? [v] : []);
        box.innerHTML = list.length
          ? list.map(function (u, i) {
              return '<div class="thumb"><img src="' + esc(safeUrl(u)) + '" alt=""><button type="button" class="x" data-rm="' + i + '" aria-label="Remove image">×</button></div>';
            }).join('')
          : '<p class="none">' + (f.t === 'images' ? 'No images yet' : 'No image yet') + '</p>';
      }
      box.addEventListener('click', function (e) {
        var x = e.target.closest('[data-rm]');
        if (!x) return;
        if (f.t === 'images') draft[f.k].splice(+x.dataset.rm, 1); else draft[f.k] = '';
        paint();
      });
      input.addEventListener('change', async function () {
        var files = Array.prototype.slice.call(input.files || []);
        input.value = '';
        if (!files.length) return;
        pending++;
        hint.className = 'hint';
        var done = 0;
        for (var n = 0; n < files.length; n++) {
          hint.textContent = 'Uploading ' + (n + 1) + ' of ' + files.length + '…';
          try {
            var up = await uploadImage(files[n], folder || 'site');
            dims[up.url] = { w: up.w, h: up.h };
            if (f.t === 'images') draft[f.k].push(up.url); else draft[f.k] = up.url;
            done++;
            paint();
          } catch (err) {
            hint.className = 'hint err';
            hint.textContent = 'Upload failed: ' + (err.message || err);
            break;
          }
        }
        if (done === files.length) hint.textContent = done + (done === 1 ? ' image added' : ' images added');
        pending--;
      });
      paint();
    });

    fields.filter(function (f) { return f.t === 'shotpicker'; }).forEach(function (f) {
      var wrap = root.querySelector('[data-field="' + f.k + '"]');
      var grid = $('.picker', wrap), count = $('.pk-count', wrap), sel = $('.pk-game', wrap);
      function paint() {
        var g = sel.value;
        var list = state.shotsAll.filter(function (s) { return !g || s.game_id === g; });
        grid.innerHTML = list.length
          ? list.map(function (s) {
              var pos = draft[f.k].indexOf(s.id);
              return '<button type="button" class="pick" data-id="' + esc(s.id) + '" aria-pressed="' + (pos >= 0) + '" aria-label="' + esc(gameName(s.game_id) || 'Shot') + '">' +
                '<img src="' + esc(safeUrl(s.image_url)) + '" alt="" loading="lazy">' + (pos >= 0 ? '<span class="n">' + (pos + 1) + '</span>' : '') + '</button>';
            }).join('')
          : '<p class="none">No shots to choose from yet. Upload some in the Shots tab.</p>';
        count.textContent = draft[f.k].length + ' selected';
      }
      grid.addEventListener('click', function (e) {
        var b = e.target.closest('.pick');
        if (!b) return;
        var i = draft[f.k].indexOf(b.dataset.id);
        if (i >= 0) draft[f.k].splice(i, 1); else draft[f.k].push(b.dataset.id);
        paint();
      });
      sel.addEventListener('change', paint);
      paint();
    });

    return {
      busy: function () { return pending > 0; },
      collect: function () {
        var out = {};
        fields.forEach(function (f) {
          if (f.t === 'image' || f.t === 'images' || f.t === 'shotpicker') out[f.k] = draft[f.k];
          else {
            var el = root.querySelector('[name="' + f.k + '"]');
            if (f.t === 'checkbox') out[f.k] = !!(el && el.checked);
            else out[f.k] = el ? el.value.trim() : '';
          }
        });
        out.__dims = dims;
        return out;
      }
    };
  }

  /* ---------- Image upload (resizes big screenshots and phone photos first) ---------- */
  async function prepareImage(file) {
    var ext = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'bin';
    if (/^image\/(jpeg|png|webp)$/.test(file.type) && window.createImageBitmap) {
      try {
        var bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
        var scale = Math.min(1, 2560 / Math.max(bmp.width, bmp.height));
        var w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
        var cv = document.createElement('canvas');
        cv.width = w; cv.height = h;
        var ctx = cv.getContext('2d');
        ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
        ctx.drawImage(bmp, 0, 0, w, h);
        var blob = await new Promise(function (res) { cv.toBlob(res, 'image/jpeg', 0.88); });
        if (blob) return { body: blob, type: 'image/jpeg', ext: 'jpg', w: w, h: h };
      } catch (e) { /* fall through to the original file */ }
    }
    return { body: file, type: file.type || 'application/octet-stream', ext: ext, w: null, h: null };
  }

  async function uploadImage(file, folder) {
    var p = await prepareImage(file);
    var path = folder + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.' + p.ext;
    var res = await sb.storage.from('media').upload(path, p.body, { contentType: p.type, cacheControl: '31536000', upsert: false });
    if (res.error) throw res.error;
    return { url: sb.storage.from('media').getPublicUrl(path).data.publicUrl, w: p.w, h: p.h };
  }

  /* ---------- Editor dialog ---------- */
  var BULK = {
    single: 'screenshots', folder: 'vp',
    fields: [
      { k: 'game_id', l: 'Game', t: 'gameselect', req: true },
      { k: 'images', l: 'Screenshots', t: 'images', req: true, help: 'Choose as many as you like at once. Large PS5 screenshots are resized automatically.' }
    ]
  };

  async function openEditor(row) {
    var sc = curSchema();
    try {
      if (sc.fields.some(function (f) { return f.t === 'gameselect'; })) await ensureGames();
      if (sc.fields.some(function (f) { return f.t === 'shotpicker'; })) await ensureShots();
    } catch (err) { return toast('Could not load: ' + (err.message || err), true); }
    state.editing = row; state.bulk = false;
    $('#editor-title').textContent = (row ? 'Edit ' : 'New ') + sc.single;
    state.form = mountFields($('#editor-fields'), sc.fields, row || {}, sc.folder);
    $('#editor').showModal();
  }

  async function openBulk() {
    try { await ensureGames(); } catch (err) { return toast('Could not load games: ' + (err.message || err), true); }
    if (!state.games.length) return toast('Add a game first in the Games tab.', true);
    state.editing = null; state.bulk = true;
    $('#editor-title').textContent = 'Upload screenshots';
    state.form = mountFields($('#editor-fields'), BULK.fields, { game_id: state.fGame || '' }, BULK.folder);
    $('#editor').showModal();
  }

  function closeEditor() { $('#editor').close(); }
  $('#editor-close').addEventListener('click', closeEditor);
  $('#editor-cancel').addEventListener('click', closeEditor);
  $('#editor').addEventListener('close', function () { state.bulk = false; });

  $('#editor-form').addEventListener('submit', async function (e) {
    e.preventDefault();
    var sc = state.bulk ? BULK : curSchema();
    var key = state.bulk ? 'vp_shots' : curKey();
    if (state.form.busy()) return toast('Wait for the upload to finish.', true);
    var vals = state.form.collect();
    var dims = vals.__dims || {};
    for (var i = 0; i < sc.fields.length; i++) {
      var f = sc.fields[i], v = vals[f.k];
      if (f.req && (!v || (Array.isArray(v) && !v.length))) return toast(f.l + ' is required.', true);
    }
    var publish = !!(e.submitter && e.submitter.value === 'publish');

    var btns = $$('#editor-form button');
    btns.forEach(function (b) { b.disabled = true; });
    var res, doneMsg = publish ? 'Published' : 'Saved as draft';

    if (state.bulk) {
      var min = state.rows.length ? Math.min.apply(null, state.rows.map(function (r) { return r.sort_order; })) : 0;
      var n = vals.images.length;
      var rows = vals.images.map(function (u, idx) {
        var d = dims[u] || {};
        return { game_id: vals.game_id, image_url: u, width: d.w || null, height: d.h || null, published: publish, sort_order: min - n + idx };
      });
      res = await sb.from('vp_shots').insert(rows);
      doneMsg = n + (n === 1 ? ' screenshot' : ' screenshots') + (publish ? ' published' : ' saved as drafts');
    } else {
      var payload = Object.assign({}, vals, { published: publish });
      delete payload.__dims;
      if (key === 'vp_shots') {
        var d = dims[vals.image_url];
        if (d && d.w) { payload.width = d.w; payload.height = d.h; }
      }
      if (state.editing) {
        res = await sb.from(key).update(payload).eq('id', state.editing.id);
        // only one shot can be featured at a time
        if (!res.error && key === 'vp_shots' && payload.featured) {
          await sb.from('vp_shots').update({ featured: false }).neq('id', state.editing.id).eq('featured', true);
        }
      } else {
        var lo = state.rows.length ? Math.min.apply(null, state.rows.map(function (r) { return r.sort_order; })) : 0;
        payload.sort_order = lo - 1;          // new items go to the top
        res = await sb.from(key).insert(payload);
      }
    }
    btns.forEach(function (b) { b.disabled = false; });
    if (res.error) return toast('Could not save: ' + res.error.message, true);
    closeEditor();
    toast(doneMsg);
    loadRows();
  });

  /* ---------- Settings-style tabs (Site text, Virtual Photography home & text) ---------- */
  async function renderSettings(fields, title, blurb, folder) {
    var key = curKey();
    $('#panel').innerHTML = subnavHtml() + '<p class="empty">Loading…</p>';
    var res = await sb.from('site_settings').select('key,value');
    if (curKey() !== key) return;
    if (res.error) {
      $('#panel').innerHTML = subnavHtml() + '<p class="empty">Could not load settings. ' + esc(res.error.message) + '</p>';
      return;
    }
    var vals = {};
    (res.data || []).forEach(function (r) { vals[r.key] = r.value; });
    $('#panel').innerHTML = subnavHtml() +
      '<div class="p-head"><div><h1>' + esc(title) + '</h1><p>' + esc(blurb) + '</p></div></div>' +
      '<div class="panel-card"><div id="settings-fields"></div>' +
      '<div class="save-bar"><button class="btn primary" data-act="save-settings" type="button">Save changes</button></div></div>';
    state.form = mountFields($('#settings-fields'), fields, vals, folder);
  }

  async function saveSettings(btn) {
    if (state.form.busy()) return toast('Wait for the upload to finish.', true);
    var vals = state.form.collect();
    delete vals.__dims;
    var rows = Object.keys(vals).map(function (k) { return { key: k, value: String(vals[k] == null ? '' : vals[k]) }; });
    btn.disabled = true;
    var res = await sb.from('site_settings').upsert(rows, { onConflict: 'key' });
    btn.disabled = false;
    if (res.error) return toast('Could not save: ' + res.error.message, true);
    toast('Saved. The site is updated.');
  }

  /* ---------- Boot ---------- */
  async function init() {
    if (!window.SITE_CONFIGURED || !sb) { show('#not-configured', true); return; }
    sb.auth.onAuthStateChange(function (ev) { if (ev === 'SIGNED_OUT') showLogin(); });
    var s = await sb.auth.getSession();
    if (s.data && s.data.session) showApp(); else showLogin();
  }
  init();
})();
