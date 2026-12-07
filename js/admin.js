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
    }
  };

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

  var state = { tab: 'films', rows: [], form: null, editing: null };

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

  function setTab(tab) {
    state.tab = tab;
    $$('#tabs button').forEach(function (b) { b.classList.toggle('active', b.dataset.tab === tab); });
    if (tab === 'settings') renderSettings(); else loadRows();
  }

  /* ---------- List tabs ---------- */
  async function loadRows() {
    var tab = state.tab, sc = SCHEMA[tab];
    $('#panel').innerHTML = '<p class="empty">Loading…</p>';
    var res = await sb.from(tab).select('*')
      .order('sort_order', { ascending: true }).order('created_at', { ascending: false });
    if (state.tab !== tab) return;
    if (res.error) {
      $('#panel').innerHTML = '<p class="empty">Could not load ' + esc(sc.label.toLowerCase()) + '. ' + esc(res.error.message) +
        '<br>Check that you ran supabase/setup.sql and that you are signed in with the owner email.</p>';
      return;
    }
    state.rows = res.data || [];
    renderList();
  }

  function renderList() {
    var sc = SCHEMA[state.tab];
    var head = '<div class="p-head"><div><h1>' + esc(sc.label) + '</h1><p>' + esc(sc.blurb) + '</p></div>' +
      '<button class="btn primary" data-act="new" type="button">+ New ' + esc(sc.single) + '</button></div>';
    var n = state.rows.length;
    var list = n
      ? '<ul class="rows">' + state.rows.map(function (r, i) {
          var th = safeUrl(sc.thumb(r));
          return '<li class="row" data-id="' + esc(r.id) + '">' +
            '<div class="th">' + (th ? '<img src="' + esc(th) + '" alt="">' : esc(sc.label.slice(0, 1).toUpperCase())) + '</div>' +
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
      : '<p class="empty">Nothing here yet. Add your first ' + esc(sc.single) + '.</p>';
    $('#panel').innerHTML = head + list;
  }

  $('#panel').addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]');
    if (!b || b.tagName === 'INPUT') return;
    var act = b.dataset.act;
    if (act === 'new') return openEditor(null);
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
    var cb = e.target.closest('input[data-act="pub"]');
    if (!cb) return;
    var id = cb.closest('.row').dataset.id;
    var res = await sb.from(state.tab).update({ published: cb.checked }).eq('id', id);
    if (res.error) { cb.checked = !cb.checked; toast('Could not update: ' + res.error.message, true); return; }
    toast(cb.checked ? 'Now live on the site' : 'Hidden from the site');
    loadRows();
  });

  async function removeRow(row) {
    var sc = SCHEMA[state.tab];
    if (!confirm('Delete "' + sc.title(row) + '"? This cannot be undone.')) return;
    var res = await sb.from(state.tab).delete().eq('id', row.id);
    if (res.error) return toast('Could not delete: ' + res.error.message, true);
    toast('Deleted');
    loadRows();
  }

  async function moveRow(id, dir) {
    var rows = state.rows.slice();
    var i = rows.findIndex(function (r) { return String(r.id) === id; });
    var j = i + dir;
    if (i < 0 || j < 0 || j >= rows.length) return;
    var tmp = rows[i]; rows[i] = rows[j]; rows[j] = tmp;
    var changed = [];
    rows.forEach(function (r, idx) { if (r.sort_order !== idx) changed.push({ id: r.id, idx: idx }); });
    var results = await Promise.all(changed.map(function (c) {
      return sb.from(state.tab).update({ sort_order: c.idx }).eq('id', c.id);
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
    if (f.t === 'image' || f.t === 'images') {
      var multi = f.t === 'images';
      return '<div class="field" data-field="' + f.k + '"><span class="lbl">' + esc(f.l) + (f.req ? ' <span class="req">*</span>' : '') + '</span>' +
        '<div class="media-box"></div>' +
        '<div class="media-actions"><label class="btn ghost small">' + (multi ? 'Add images' : 'Choose image') +
        '<input type="file" accept="image/*"' + (multi ? ' multiple' : '') + ' hidden></label><span class="hint"></span></div>' + help + '</div>';
    }
    return '<div class="field">' + label + '<input id="' + id + '" name="' + f.k + '" type="text" value="' + esc(v) + '"' + ph + '></div>';
  }

  function mountFields(root, fields, values) {
    var draft = {};
    fields.forEach(function (f) {
      var v = values[f.k];
      draft[f.k] = f.t === 'images' ? (Array.isArray(v) ? v.slice() : []) : (v == null ? '' : v);
    });
    var pending = 0;
    root.innerHTML = fields.map(function (f) { return fieldHtml(f, draft[f.k]); }).join('');

    fields.filter(function (f) { return f.t === 'image' || f.t === 'images'; }).forEach(function (f) {
      var wrap = root.querySelector('[data-field="' + f.k + '"]');
      var box = $('.media-box', wrap), hint = $('.hint', wrap), input = $('input[type=file]', wrap);
      var folder = (SCHEMA[state.tab] && SCHEMA[state.tab].folder) || 'site';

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
            var url = await uploadImage(files[n], folder);
            if (f.t === 'images') draft[f.k].push(url); else draft[f.k] = url;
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

    return {
      busy: function () { return pending > 0; },
      collect: function () {
        var out = {};
        fields.forEach(function (f) {
          if (f.t === 'image' || f.t === 'images') out[f.k] = draft[f.k];
          else { var el = root.querySelector('[name="' + f.k + '"]'); out[f.k] = el ? el.value.trim() : ''; }
        });
        return out;
      }
    };
  }

  /* ---------- Image upload (resizes big phone photos first) ---------- */
  async function prepareImage(file) {
    var ext = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'bin';
    if (/^image\/(jpeg|png|webp)$/.test(file.type) && window.createImageBitmap) {
      try {
        var bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
        var scale = Math.min(1, 2400 / Math.max(bmp.width, bmp.height));
        var w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
        var cv = document.createElement('canvas');
        cv.width = w; cv.height = h;
        var ctx = cv.getContext('2d');
        ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
        ctx.drawImage(bmp, 0, 0, w, h);
        var blob = await new Promise(function (res) { cv.toBlob(res, 'image/jpeg', 0.86); });
        if (blob) return { body: blob, type: 'image/jpeg', ext: 'jpg' };
      } catch (e) { /* fall through to the original file */ }
    }
    return { body: file, type: file.type || 'application/octet-stream', ext: ext };
  }

  async function uploadImage(file, folder) {
    var p = await prepareImage(file);
    var path = folder + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.' + p.ext;
    var res = await sb.storage.from('media').upload(path, p.body, { contentType: p.type, cacheControl: '31536000', upsert: false });
    if (res.error) throw res.error;
    return sb.storage.from('media').getPublicUrl(path).data.publicUrl;
  }

  /* ---------- Editor dialog ---------- */
  function openEditor(row) {
    var sc = SCHEMA[state.tab];
    state.editing = row;
    $('#editor-title').textContent = (row ? 'Edit ' : 'New ') + sc.single;
    state.form = mountFields($('#editor-fields'), sc.fields, row || {});
    $('#editor').showModal();
  }
  function closeEditor() { $('#editor').close(); }
  $('#editor-close').addEventListener('click', closeEditor);
  $('#editor-cancel').addEventListener('click', closeEditor);

  $('#editor-form').addEventListener('submit', async function (e) {
    e.preventDefault();
    var sc = SCHEMA[state.tab];
    if (state.form.busy()) return toast('Wait for the upload to finish.', true);
    var vals = state.form.collect();
    for (var i = 0; i < sc.fields.length; i++) {
      var f = sc.fields[i];
      if (f.req && !vals[f.k]) return toast(f.l + ' is required.', true);
    }
    var publish = !!(e.submitter && e.submitter.value === 'publish');
    var payload = Object.assign({}, vals, { published: publish });

    var btns = $$('#editor-form button');
    btns.forEach(function (b) { b.disabled = true; });
    var res;
    if (state.editing) {
      res = await sb.from(state.tab).update(payload).eq('id', state.editing.id);
    } else {
      var min = state.rows.length ? Math.min.apply(null, state.rows.map(function (r) { return r.sort_order; })) : 0;
      payload.sort_order = min - 1;          // new items go to the top
      res = await sb.from(state.tab).insert(payload);
    }
    btns.forEach(function (b) { b.disabled = false; });
    if (res.error) return toast('Could not save: ' + res.error.message, true);
    closeEditor();
    toast(publish ? 'Published' : 'Saved as draft');
    loadRows();
  });

  /* ---------- Site text tab ---------- */
  async function renderSettings() {
    $('#panel').innerHTML = '<p class="empty">Loading…</p>';
    var res = await sb.from('site_settings').select('key,value');
    if (state.tab !== 'settings') return;
    if (res.error) {
      $('#panel').innerHTML = '<p class="empty">Could not load settings. ' + esc(res.error.message) + '</p>';
      return;
    }
    var vals = {};
    (res.data || []).forEach(function (r) { vals[r.key] = r.value; });
    $('#panel').innerHTML =
      '<div class="p-head"><div><h1>Site text</h1><p>Home tagline, about, contact details and social links. Changes go live as soon as you save.</p></div></div>' +
      '<div class="panel-card"><div id="settings-fields"></div>' +
      '<div class="save-bar"><button class="btn primary" data-act="save-settings" type="button">Save changes</button></div></div>';
    state.form = mountFields($('#settings-fields'), SETTINGS, vals);
  }

  async function saveSettings(btn) {
    if (state.form.busy()) return toast('Wait for the upload to finish.', true);
    var vals = state.form.collect();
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
