/* Virtual Photography: home feed, game pages, collections and the shot view.
   Everything is loaded from Supabase and managed from the admin panel. */
(function () {
  'use strict';

  var esc = window.esc, safeUrl = window.safeUrl;
  var view = document.getElementById('view');
  var D = { games: [], shots: [], colls: [], S: {}, byGame: {}, byShot: {}, byColl: {}, demo: false };
  var state = { filter: 'all', ctx: null, homeShown: 0, homeFilter: 'all' };
  var DEFAULT_HERO = 'Shots captured inside PS5 and PS4 games. View only: scroll, open a shot, and look closely.';
  var PALETTES = [['#1a1036', '#e0245e'], ['#2a1038', '#ff8a3d'], ['#0d1b3a', '#3f7bff'], ['#0a2a3a', '#ff4f9a']];

  /* ---------- Theme (dark by default, remembered) ---------- */
  function themeUi() {
    var t = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
    var btn = document.getElementById('theme');
    document.getElementById('theme-lbl').textContent = t === 'dark' ? 'Light' : 'Dark';
    btn.setAttribute('aria-label', t === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', t === 'dark' ? '#0b0c10' : '#f7f6f2');
  }
  document.getElementById('theme').addEventListener('click', function () {
    var next = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', next);
    try { localStorage.setItem('vp-theme', next); } catch (e) { /* storage can be blocked */ }
    themeUi();
  });
  themeUi();

  /* ---------- Sample content, shown only until Supabase is connected ---------- */
  function demo() {
    D.demo = true;
    D.games = [
      { id: 'g1', name: 'Spider-Man: Miles Morales', platforms: 'PS5, PS4', cover_url: '', banner_url: '' },
      { id: 'g2', name: 'GTA 6', platforms: 'PS5', cover_url: '', banner_url: '' }
    ];
    var AR = [[16, 9], [9, 16], [16, 9], [4, 5], [16, 9], [3, 2], [9, 16], [16, 9], [1, 1], [16, 9], [4, 5], [16, 9], [16, 9], [9, 16], [3, 2], [16, 9]];
    D.shots = AR.map(function (a, i) {
      return { id: 's' + (i + 1), game_id: i % 3 === 1 ? 'g2' : 'g1', image_url: '', width: a[0] * 100, height: a[1] * 100, featured: i === 0 };
    });
    D.colls = [
      { id: 'c1', title: 'Night swings', shot_ids: ['s1', 's3', 's4', 's6'] },
      { id: 'c2', title: 'Neon and rain', shot_ids: ['s2', 's5', 's8'] }
    ];
    D.S = {};
  }

  /* ---------- Loading ---------- */
  async function load() {
    if (!window.sb) { demo(); return; }
    var q = function (t) {
      return window.sb.from(t).select('*').eq('published', true)
        .order('sort_order', { ascending: true }).order('created_at', { ascending: false });
    };
    var res = await Promise.all([q('vp_games'), q('vp_shots'), q('vp_collections'), window.sb.from('site_settings').select('key,value')]);
    for (var i = 0; i < 3; i++) if (res[i].error) throw res[i].error;
    D.games = res[0].data || [];
    D.shots = res[1].data || [];
    D.colls = res[2].data || [];
    D.S = {};
    (res[3].data || []).forEach(function (r) { D.S[r.key] = r.value; });
  }

  function index() {
    D.byGame = {}; D.byShot = {}; D.byColl = {};
    D.games.forEach(function (g) { D.byGame[g.id] = g; });
    D.shots = D.shots.filter(function (s) { return D.byGame[s.game_id]; });   // hide shots of hidden games
    D.shots.forEach(function (s) { D.byShot[s.id] = s; });
    D.colls.forEach(function (c) { D.byColl[c.id] = c; });
    D.colls = D.colls.filter(function (c) { return collShots(c).length > 0; });
  }

  /* ---------- Helpers ---------- */
  function collShots(c) {
    return (c.shot_ids || []).map(function (id) { return D.byShot[id]; }).filter(Boolean);
  }
  function gameShots(gid) { return D.shots.filter(function (s) { return s.game_id === gid; }); }
  function platformsOf(g) {
    return String((g && g.platforms) || '').split(/[,/+·|]+/).map(function (p) { return p.trim(); }).filter(Boolean);
  }
  function firstImage(g) {
    var s = gameShots(g.id)[0];
    return s ? safeUrl(s.image_url) : '';
  }
  function coverOf(g) { return safeUrl(g.cover_url) || safeUrl(g.banner_url) || firstImage(g); }
  function bannerOf(g) { return safeUrl(g.banner_url) || safeUrl(g.cover_url) || firstImage(g); }
  function hue(i) { return (i * 47 + 250) % 360; }
  function ratio(s) {
    var r = s.width > 0 && s.height > 0 ? s.width / s.height : 16 / 9;
    return Math.min(2.4, Math.max(0.5, r));
  }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
  function gameTitleHtml(name) {
    var i = String(name).indexOf(': ');
    return i > 0 ? esc(name.slice(0, i)) + ': <em>' + esc(name.slice(i + 2)) + '</em>' : esc(name);
  }
  function setTitle(t) { document.title = (t ? t + ' — ' : '') + 'Virtual Photography — Mohammad Furqan'; }
  function frameHtml() {
    return '<div class="thirds" aria-hidden="true"><i></i><i></i><i></i><i></i></div>' +
      '<span class="corner tl" aria-hidden="true"></span><span class="corner tr" aria-hidden="true"></span>' +
      '<span class="corner bl" aria-hidden="true"></span><span class="corner br" aria-hidden="true"></span>';
  }
  var ARROW_R = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  var ARROW_L = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>';
  var ARROW_R20 = ARROW_R.replace(/18/g, '20');

  /* ---------- Masonry feed with endless scrolling ---------- */
  function tileHtml(s, i) {
    var g = D.byGame[s.game_id], name = g ? g.name : '';
    var u = safeUrl(s.image_url);
    var inner = u
      ? '<img src="' + esc(u) + '" alt="' + esc('Shot from ' + name) + '" loading="lazy" decoding="async">'
      : '<span class="ph" style="--h:' + hue(i) + '"></span>';
    return '<a class="tile" href="#/shot/' + esc(s.id) + '" aria-label="' + esc('Open shot from ' + name) + '" style="aspect-ratio:' + ratio(s).toFixed(4) + '">' +
      inner + '<span class="pill">' + esc(name) + '</span></a>';
  }

  function mountFeed(root, list, opts) {
    opts = opts || {};
    var STEP = 24, shown = 0, count = 0, heights = [], cols = [], io = null, rt = 0;
    if (opts.setCtx !== false) state.ctx = list.map(function (s) { return s.id; });

    if (!list.length) {
      root.innerHTML = '<p class="empty">Nothing here yet.</p>';
      return { destroy: function () {}, shown: function () { return 0; } };
    }
    root.innerHTML = '<div class="mason"></div><div class="more mono" hidden><i></i><i></i><i></i><span>Loading more</span></div>';
    var mason = root.querySelector('.mason'), more = root.querySelector('.more');

    function colCount() {
      var w = mason.clientWidth || root.clientWidth || window.innerWidth;
      if (w < 560) return 2;
      return Math.max(2, Math.min(5, Math.floor((w + 16) / 280)));
    }
    function place(s, i) {
      var k = 0;
      for (var m = 1; m < count; m++) if (heights[m] < heights[k] - 0.001) k = m;
      heights[k] += 1 / ratio(s) + 0.05;
      cols[k].insertAdjacentHTML('beforeend', tileHtml(s, i));
    }
    function build() {
      count = colCount();
      mason.innerHTML = '';
      cols = []; heights = [];
      for (var i = 0; i < count; i++) {
        var c = document.createElement('div');
        c.className = 'mcol';
        mason.appendChild(c); cols.push(c); heights.push(0);
      }
      for (var j = 0; j < shown; j++) place(list[j], j);
    }
    function loadMore(n) {
      var end = Math.min(shown + (n || STEP), list.length);
      for (; shown < end; shown++) place(list[shown], shown);
      more.hidden = shown >= list.length;
    }

    build();
    loadMore(Math.max(STEP, Math.min(opts.initial || 0, list.length)));

    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver(function (entries) {
        if (entries[0].isIntersecting && shown < list.length) {
          loadMore();
          io.unobserve(more);                       // re-check, in case the sentinel is still on screen
          if (shown < list.length) io.observe(more);
        }
      }, { rootMargin: '700px 0px' });
      io.observe(more);
    } else {
      loadMore(list.length);
    }

    function onResize() {
      clearTimeout(rt);
      rt = setTimeout(function () { if (colCount() !== count) build(); }, 150);
    }
    window.addEventListener('resize', onResize);

    return {
      destroy: function () { window.removeEventListener('resize', onResize); clearTimeout(rt); if (io) io.disconnect(); },
      shown: function () { return shown; }
    };
  }

  /* ---------- Views ---------- */
  var cleanups = [];
  var feedHandle = null;

  function gameTile(g, i) {
    var u = coverOf(g), pl = platformsOf(g), n = gameShots(g.id).length, p = PALETTES[i % PALETTES.length];
    return '<a class="game" href="#/game/' + esc(g.id) + '"><div class="cover" style="--c1:' + p[0] + ';--c2:' + p[1] + '">' +
      (u ? '<img src="' + esc(u) + '" alt="" loading="lazy" decoding="async">' : '') +
      (pl.length ? '<span class="pill">' + esc(pl.join(' · ')) + '</span>' : '') + '</div>' +
      '<div class="name">' + esc(g.name) + '</div><div class="count">' + plural(n, 'shot', 'shots') + '</div></a>';
  }

  function collCard(c) {
    var ss = collShots(c), cells = '';
    for (var i = 0; i < 4; i++) {
      var s = ss[i];
      if (!s) { cells += '<div></div>'; continue; }
      var u = safeUrl(s.image_url);
      cells += '<div>' + (u ? '<img src="' + esc(u) + '" alt="" loading="lazy" decoding="async">' : '<span class="ph" style="--h:' + hue(i) + '"></span>') + '</div>';
    }
    return '<a class="card" href="#/collection/' + esc(c.id) + '"><div class="mosaic">' + cells + '</div>' +
      '<div class="ttl">' + esc(c.title) + '</div><div class="sub">' + plural(ss.length, 'shot', 'shots') + '</div></a>';
  }

  function chipItems() {
    var items = [{ id: 'all', label: 'All' }], seen = {};
    D.games.forEach(function (g) {
      platformsOf(g).forEach(function (p) {
        var k = p.toLowerCase();
        if (!seen[k] && gameShots(g.id).length) { seen[k] = 1; items.push({ id: 'p:' + k, label: p }); }
      });
    });
    D.colls.forEach(function (c) { items.push({ id: 'c:' + c.id, label: c.title }); });
    return items;
  }

  function homeList() {
    var f = state.filter;
    if (f.indexOf('p:') === 0) {
      var p = f.slice(2);
      return D.shots.filter(function (s) {
        return platformsOf(D.byGame[s.game_id]).some(function (x) { return x.toLowerCase() === p; });
      });
    }
    if (f.indexOf('c:') === 0) { var c = D.byColl[f.slice(2)]; return c ? collShots(c) : []; }
    return D.shots;
  }

  function renderHome(restore) {
    setTitle('');
    var items = chipItems();
    if (!items.some(function (c) { return c.id === state.filter; })) state.filter = 'all';

    var featured = D.shots.filter(function (s) { return s.featured; })[0] || D.shots[0];
    var heroUrl = safeUrl(D.S.vp_hero_image_url) || (featured ? safeUrl(featured.image_url) : '');
    var heroText = D.S.vp_hero_text || DEFAULT_HERO;
    var feat = D.shots.length
      ? '<a class="whitebtn" href="#/shot/' + esc((featured || D.shots[0]).id) + '" data-ctx="all">View this shot ' + ARROW_R + '</a>' : '';

    var games = D.games.filter(function (g) { return true; });
    var gamesHtml = games.length
      ? '<section class="sec" aria-labelledby="h-games"><div class="sec-head"><h2 id="h-games">Games</h2><span class="mono">Pick a game</span></div>' +
        '<div class="games">' + games.map(gameTile).join('') + '</div></section>' : '';

    var list = homeList();
    view.innerHTML = '<div class="view">' +
      '<section class="hero" aria-label="Introduction">' +
        (heroUrl ? '<img src="' + esc(heroUrl) + '" alt="" decoding="async">' : '') +
        '<div class="scrim"></div>' + frameHtml() +
        '<span class="hud t">Photo mode · Featured</span>' +
        '<div class="hero-copy"><div><h1>Virtual <em>Photography</em></h1><p>' + esc(heroText) + '</p></div>' + feat + '</div>' +
      '</section>' + gamesHtml +
      '<section class="filters" aria-label="Filters"><div class="chips">' +
        items.map(function (c) {
          return '<button type="button" class="chip" data-f="' + esc(c.id) + '" aria-pressed="' + (c.id === state.filter) + '">' + esc(c.label) + '</button>';
        }).join('') +
      '</div><span class="mono" id="count">' + plural(list.length, 'shot', 'shots') + '</span></section>' +
      '<section class="feed" id="feed" aria-label="Shots"></section></div>';

    var initial = restore && state.homeFilter === state.filter ? state.homeShown : 0;
    feedHandle = mountFeed(document.getElementById('feed'), list, { initial: initial });

    view.querySelector('.chips').addEventListener('click', function (e) {
      var b = e.target.closest('.chip');
      if (!b) return;
      state.filter = b.getAttribute('data-f');
      Array.prototype.forEach.call(view.querySelectorAll('.chip'), function (c) {
        c.setAttribute('aria-pressed', c === b ? 'true' : 'false');
      });
      var l = homeList();
      document.getElementById('count').textContent = plural(l.length, 'shot', 'shots');
      if (feedHandle) feedHandle.destroy();
      feedHandle = mountFeed(document.getElementById('feed'), l);
    });
    cleanups.push(function () {
      if (feedHandle) { state.homeShown = feedHandle.shown(); state.homeFilter = state.filter; feedHandle.destroy(); feedHandle = null; }
    });
  }

  function bannerHtml(img, pillsHtml, titleHtml, stats) {
    return '<section class="hero short">' + (img ? '<img src="' + esc(img) + '" alt="" decoding="async">' : '') +
      '<div class="scrim"></div>' + frameHtml() +
      '<div class="hero-copy"><div>' + pillsHtml + '<h1>' + titleHtml + '</h1></div>' +
      '<div class="stats">' + stats.map(function (s) { return '<div><b>' + s[0] + '</b><span>' + s[1] + '</span></div>'; }).join('') + '</div></div></section>';
  }

  function renderGame(id) {
    var g = D.byGame[id];
    if (!g) return renderMissing();
    setTitle(g.name);
    var shots = gameShots(id);
    var colls = D.colls.filter(function (c) { return collShots(c).some(function (s) { return s.game_id === id; }); });
    var pills = '<div class="hero-pills">' + platformsOf(g).map(function (p) { return '<span class="pill">' + esc(p) + '</span>'; }).join('') + '</div>';
    var collHtml = colls.length
      ? '<section class="sec"><div class="sec-head"><h2>Collections</h2><span class="mono">Groups of shots</span></div><div class="collections">' + colls.map(collCard).join('') + '</div></section>' : '';
    view.innerHTML = '<div class="view">' +
      bannerHtml(bannerOf(g), pills, gameTitleHtml(g.name), [[shots.length, 'SHOTS'], [colls.length, 'COLLECTIONS']]) + collHtml +
      '<section class="sec"><div class="sec-head"><h2>All shots</h2><span class="mono">' + plural(shots.length, 'shot', 'shots') + '</span></div><div class="feed" id="feed"></div></section></div>';
    var h = mountFeed(document.getElementById('feed'), shots);
    cleanups.push(h.destroy);
  }

  function renderCollection(id) {
    var c = D.byColl[id];
    if (!c) return renderMissing();
    setTitle(c.title);
    var shots = collShots(c);
    var first = shots[0] ? safeUrl(shots[0].image_url) : '';
    view.innerHTML = '<div class="view">' +
      bannerHtml(first, '<div class="hero-pills"><span class="pill">COLLECTION</span></div>', esc(c.title), [[shots.length, 'SHOTS']]) +
      '<section class="sec"><div class="sec-head"><h2>Shots</h2><a class="link-accent" href="#/">Back to the feed</a></div><div class="feed" id="feed"></div></section></div>';
    var h = mountFeed(document.getElementById('feed'), shots);
    cleanups.push(h.destroy);
  }

  function renderShot(id) {
    var s = D.byShot[id];
    if (!s) return renderMissing();
    var g = D.byGame[s.game_id];
    setTitle(g ? g.name : 'Shot');

    var ctx = state.ctx && state.ctx.indexOf(id) >= 0 ? state.ctx : gameShots(s.game_id).map(function (x) { return x.id; });
    state.ctx = ctx;
    var idx = ctx.indexOf(id), n = ctx.length;
    var prev = ctx[(idx - 1 + n) % n], next = ctx[(idx + 1) % n];
    var u = safeUrl(s.image_url);
    var inColls = D.colls.filter(function (c) { return (c.shot_ids || []).indexOf(id) >= 0; });
    var related = gameShots(s.game_id).filter(function (x) { return x.id !== id; }).slice(0, 8);

    var stageImg = u
      ? '<img class="bg" src="' + esc(u) + '" alt="" aria-hidden="true"><img class="main" src="' + esc(u) + '" alt="' + esc('Shot from ' + (g ? g.name : '')) + '">'
      : '<span class="ph" style="--h:' + hue(idx) + '"></span>';

    view.innerHTML = '<div class="view"><div class="shot-layout">' +
      '<section class="stage" aria-label="Shot ' + (idx + 1) + ' of ' + n + '">' + stageImg + frameHtml() +
        '<span class="hud t">Photo mode</span><span class="hud r">' + String(idx + 1).padStart(2, '0') + ' / ' + String(n).padStart(2, '0') + '</span>' +
        '<a class="arrow prev" href="#/shot/' + esc(prev) + '" aria-label="Previous shot"' + (n < 2 ? ' hidden' : '') + '>' + ARROW_L + '</a>' +
        '<a class="arrow next" href="#/shot/' + esc(next) + '" aria-label="Next shot"' + (n < 2 ? ' hidden' : '') + '>' + ARROW_R20 + '</a>' +
      '</section>' +
      '<aside class="panel"><span class="mono">Shot ' + (idx + 1) + ' of ' + n + '</span>' +
        '<h1>' + esc(g ? g.name : 'Shot') + '</h1>' +
        (inColls.length ? '<div class="tags">' + inColls.map(function (c) { return '<a class="tag" href="#/collection/' + esc(c.id) + '">' + esc(c.title) + '</a>'; }).join('') + '</div>' : '') +
        '<div class="stack"><a class="btn solid" href="#/game/' + esc(s.game_id) + '">More from this game</a>' +
        '<a class="btn line" href="#/">Back to the feed</a></div></aside></div>' +
      (related.length
        ? '<section class="sec"><div class="sec-head"><h2>More from ' + esc(g ? g.name : 'this game') + '</h2>' +
          '<a class="link-accent" href="#/game/' + esc(s.game_id) + '">See all ' + gameShots(s.game_id).length + ' shots →</a></div><div class="feed" id="feed"></div></section>' : '') +
      '</div>';

    if (related.length) {
      var h = mountFeed(document.getElementById('feed'), related, { setCtx: false });
      cleanups.push(h.destroy);
    }

    function onKey(e) {
      if (e.target && /input|textarea|select/i.test(e.target.tagName)) return;
      if (e.key === 'ArrowLeft' && n > 1) location.hash = '#/shot/' + prev;
      else if (e.key === 'ArrowRight' && n > 1) location.hash = '#/shot/' + next;
      else if (e.key === 'Escape') location.hash = '#/';
    }
    document.addEventListener('keydown', onKey);
    cleanups.push(function () { document.removeEventListener('keydown', onKey); });
  }

  function renderMissing() {
    setTitle('');
    view.innerHTML = '<div class="view"><div class="error"><b>That page isn\'t here.</b><br>It may have been hidden or removed.<br><br><a class="link-accent" href="#/">Back to Virtual Photography</a></div></div>';
  }

  /* ---------- Router ---------- */
  var current = '';
  function parse() {
    var p = location.hash.replace(/^#\/?/, '').split('/');
    return { view: p[0] || 'home', id: decodeURIComponent(p[1] || '') };
  }
  function route() {
    var wasHome = current === 'home';
    while (cleanups.length) { try { cleanups.pop()(); } catch (e) { /* ignore */ } }
    var y = window.scrollY;
    var r = parse();
    var restore = r.view === 'home' && current !== '' && current !== 'home';
    if (r.view === 'game') renderGame(r.id);
    else if (r.view === 'collection') renderCollection(r.id);
    else if (r.view === 'shot') renderShot(r.id);
    else renderHome(restore);
    if (restore && state.homeY != null) window.scrollTo(0, state.homeY);
    else window.scrollTo(0, 0);
    if (wasHome) state.homeY = y;
    current = r.view;
  }

  /* hero button: open the shot with the whole gallery as its prev / next list */
  view.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[data-ctx="all"]');
    if (a) state.ctx = D.shots.map(function (s) { return s.id; });
  });

  /* ---------- Boot ---------- */
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  view.innerHTML = '<p class="note">Loading…</p>';
  load().then(function () {
    index();
    route();
    window.addEventListener('hashchange', route);
  }).catch(function (err) {
    console.error(err);
    view.innerHTML = '<div class="error"><b>The gallery could not be loaded.</b><br>If you are the site owner, check that you ran <code>supabase/virtual_photography.sql</code> in Supabase. Otherwise please try again in a moment.</div>';
  });
})();
