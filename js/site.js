/* Public site: loads content from Supabase and renders it. */
(function () {
  'use strict';

  var cfg = window.SITE_CONFIG || {};
  var esc = window.esc, safeUrl = window.safeUrl, videoEmbed = window.videoEmbed;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia('(pointer: fine)').matches;

  document.documentElement.classList.add('js');

  /* ---------- Default text (replace anything from the admin panel) ---------- */
  var DEFAULTS = {
    hero_eyebrow: 'Director · Filmmaker',
    hero_tagline: 'Quiet, human stories told with a restless camera.',
    about_statement:
      'I make films about the spaces between people: the things left unsaid, and the places that remember us.\n\n' +
      'This site is my open notebook. Finished films, scripts in development, and frames I find along the way.',
    about_influences: '',
    about_portrait_url: '',
    contact_email: cfg.CONTACT_EMAIL || '',
    contact_available: 'Short films, music videos and collaborations'
  };

  /* ---------- Sample content, shown only until Supabase is connected ---------- */
  var DEMO = {
    films: [
      { title: 'Sample film one', year: '2026', role: 'Director, Writer', logline: 'Replace this sample from the admin panel once you connect Supabase.', description: 'Your films appear here with a trailer, a logline, your role, stills and festival details.', video_url: '', poster_url: '', stills: [], festivals: '' },
      { title: 'Sample film two', year: '2026', role: 'Director', logline: 'A second placeholder card to show the grid.', description: '', video_url: '', poster_url: '', stills: [], festivals: '' },
      { title: 'Sample film three', year: '2025', role: 'Director, Editor', logline: 'A third placeholder card.', description: '', video_url: '', poster_url: '', stills: [], festivals: '' }
    ],
    scripts: [
      { title: 'Sample script', genre: 'Drama', status: 'Draft', logline: 'A one-line pitch goes here.', excerpt: 'INT. KITCHEN - NIGHT\n\nA short excerpt from the script appears here, so visitors get a feel for the voice without reading the whole thing.' },
      { title: 'Another idea', genre: 'Thriller', status: 'Idea', logline: 'Scripts can be marked as an idea, outline, draft or in development.', excerpt: '' }
    ],
    frames: [
      { image_url: '', caption: 'Sample frame', location: 'Somewhere' },
      { image_url: '', caption: 'Light through a window', location: '' },
      { image_url: '', caption: 'Location find', location: '' },
      { image_url: '', caption: 'Reference', location: '' }
    ],
    settings: {}
  };

  var state = { films: [], scripts: [], frames: [], S: {}, demo: false, email: '' };

  function setting(k) {
    var v = state.S[k];
    return v != null && v !== '' ? v : (DEFAULTS[k] || '');
  }
  function phStyle(i) { return 'style="--h:' + ((i * 53 + 14) % 360) + '"'; }

  /* ---------- Icons (simple line glyphs, no external files) ---------- */
  var ICONS = {
    mail: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M4 7.5l8 6 8-6"/></svg>',
    instagram: '<svg viewBox="0 0 24 24"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r=".7" fill="currentColor"/></svg>',
    youtube: '<svg viewBox="0 0 24 24"><rect x="2.5" y="5.5" width="19" height="13" rx="4"/><path d="M10 9.5v5l4.5-2.5z" fill="currentColor"/></svg>',
    vimeo: '<svg viewBox="0 0 24 24"><path d="M5 8.5l1.4 1M6.5 9l3 7.5L18.5 6.5"/></svg>',
    x: '<svg viewBox="0 0 24 24"><path d="M5 4.5l14 15M19 4.5L5 19.5"/></svg>',
    linkedin: '<svg viewBox="0 0 24 24"><rect x="3.5" y="3.5" width="17" height="17" rx="4"/><circle cx="8.3" cy="8.6" r=".7" fill="currentColor"/><path d="M8.3 11.5v5M12 16.5v-5M12 13.5c0-1.2.9-2 2-2s2 .8 2 2v3"/></svg>'
  };

  /* ---------- Email chooser (works whether or not a mail app is set up) ---------- */
  function validEmail(e) { return /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(e || ''); }

  function openMail(subject, body) {
    var to = state.email;
    if (!validEmail(to)) { location.hash = '#contact'; return; }
    var t = encodeURIComponent(to), s = encodeURIComponent(subject), b = encodeURIComponent(body);
    $('#mail-to').textContent = to;
    $('#mail-subject').textContent = subject;
    $('#mail-gmail').href = 'https://mail.google.com/mail/?view=cm&fs=1&to=' + t + '&su=' + s + '&body=' + b;
    $('#mail-outlook').href = 'https://outlook.live.com/mail/0/deeplink/compose?to=' + t + '&subject=' + s + '&body=' + b;
    $('#mail-default').href = 'mailto:' + to + '?subject=' + s + '&body=' + b;
    $('#mail-copy .mo-label').textContent = 'Copy email address';
    openDialog($('#mail-dialog'));
  }

  function copyEmail() {
    var label = $('#mail-copy .mo-label'), txt = state.email;
    function done() {
      label.textContent = 'Copied ✓';
      setTimeout(function () { label.textContent = 'Copy email address'; }, 1800);
    }
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = txt; ta.style.cssText = 'position:fixed;opacity:0;left:0;top:0';
      $('#mail-dialog').appendChild(ta);   // inside the dialog so it can take focus
      ta.select();
      try { if (document.execCommand('copy')) done(); } catch (e) { /* ignore */ }
      ta.remove();
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, fallback);
    else fallback();
  }

  /* ---------- Load ---------- */
  async function loadData() {
    if (!window.sb) { state.demo = true; return DEMO; }
    var q = function (t) {
      return window.sb.from(t).select('*').eq('published', true)
        .order('sort_order', { ascending: true }).order('created_at', { ascending: false });
    };
    var res = await Promise.all([
      q('films'), q('scripts'), q('frames'),
      window.sb.from('site_settings').select('key,value')
    ]);
    if (res[0].error || res[1].error || res[2].error) throw (res[0].error || res[1].error || res[2].error);
    var S = {};
    (res[3].data || []).forEach(function (r) { S[r.key] = r.value; });
    return { films: res[0].data || [], scripts: res[1].data || [], frames: res[2].data || [], settings: S };
  }

  /* ---------- Settings ---------- */
  function applySettings() {
    $('#hero-eyebrow').textContent = setting('hero_eyebrow');
    $('#hero-tagline').textContent = setting('hero_tagline');
    $('#contact-available').textContent = setting('contact_available');

    var paras = String(setting('about_statement')).split(/\n{2,}/).filter(function (p) { return p.trim(); });
    $('#about-text').innerHTML = paras.map(function (p) { return '<p>' + esc(p.trim()).replace(/\n/g, '<br>') + '</p>'; }).join('');

    var inf = String(setting('about_influences')).split(/[,\n]/).map(function (s) { return s.trim(); }).filter(Boolean);
    $('#about-influences').innerHTML = inf.map(function (s) { return '<span class="chip">' + esc(s) + '</span>'; }).join('');

    var portrait = safeUrl(setting('about_portrait_url'));
    var fig = $('#about-portrait');
    fig.innerHTML = portrait ? '<img src="' + esc(portrait) + '" alt="Portrait of Mohammad Furqan" loading="lazy">' : '';
    $('#about-grid').classList.toggle('no-portrait', !portrait);

    state.email = String(setting('contact_email')).trim();
    var hasEmail = validEmail(state.email);
    var box = $('#contact-email');
    box.innerHTML = hasEmail
      ? '<a href="mailto:' + esc(state.email) + '" data-mail-general>' + esc(state.email) + '</a>'
      : '<span>Email coming soon</span>';

    var socials = [['Instagram', 'social_instagram', 'instagram'], ['YouTube', 'social_youtube', 'youtube'], ['Vimeo', 'social_vimeo', 'vimeo'], ['X', 'social_x', 'x'], ['LinkedIn', 'social_linkedin', 'linkedin']];
    var items = [];
    if (hasEmail) {
      items.push('<li><button type="button" class="soc soc-mail" data-mail-general><span class="ico">' + ICONS.mail + '</span>Email me</button></li>');
    }
    socials.forEach(function (s) {
      var u = safeUrl(state.S[s[1]]);
      if (u) items.push('<li><a class="soc soc-' + s[2] + '" href="' + esc(u) + '" target="_blank" rel="noopener noreferrer"><span class="ico">' + ICONS[s[2]] + '</span>' + s[0] + '</a></li>');
    });
    $('#socials').innerHTML = items.join('');
  }

  /* ---------- Films ---------- */
  function renderFilms() {
    var grid = $('#films-grid');
    if (!state.films.length) { grid.innerHTML = '<p class="empty-note">New films are on their way.</p>'; return; }
    grid.innerHTML = state.films.map(function (f, i) {
      var poster = safeUrl(f.poster_url);
      var media = poster
        ? '<img src="' + esc(poster) + '" alt="Poster for ' + esc(f.title) + '" loading="lazy">'
        : '<div class="ph" ' + phStyle(i) + '></div>';
      var meta = [f.year, f.role].filter(Boolean).join(' · ');
      return '<button class="film-card reveal" style="--d:' + ((i % 3) * 0.08) + 's" data-i="' + i + '" aria-label="Open ' + esc(f.title) + '">' +
        '<div class="film-tilt"><div class="film-media">' + media + '<span class="play" aria-hidden="true">▶</span></div>' +
        '<div class="film-meta"><h3>' + esc(f.title) + '</h3><span>' + esc(meta) + '</span></div></div></button>';
    }).join('');

    $$('.film-card', grid).forEach(function (card) {
      card.addEventListener('click', function () { openFilm(state.films[+card.dataset.i]); });
      if (fine && !reduce) {
        var tilt = $('.film-tilt', card);
        card.addEventListener('pointermove', function (e) {
          var r = card.getBoundingClientRect();
          var x = (e.clientX - r.left) / r.width - 0.5;
          var y = (e.clientY - r.top) / r.height - 0.5;
          tilt.style.setProperty('--ry', (x * 10).toFixed(2) + 'deg');
          tilt.style.setProperty('--rx', (-y * 10).toFixed(2) + 'deg');
        });
        card.addEventListener('pointerleave', function () {
          tilt.style.setProperty('--rx', '0deg'); tilt.style.setProperty('--ry', '0deg');
        });
      }
    });
  }

  function openFilm(f) {
    if (!f) return;
    var emb = videoEmbed(f.video_url);
    var poster = safeUrl(f.poster_url);
    var media = '';
    if (emb) {
      media = '<div class="embed"><iframe src="' + esc(emb) + '" title="' + esc(f.title) + ' video" allow="accelerometer; encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe></div>';
    } else if (poster) {
      media = '<div class="modal-poster"><img src="' + esc(poster) + '" alt="Poster for ' + esc(f.title) + '"></div>';
    }
    var facts = '';
    if (f.year) facts += '<div><dt>Year</dt><dd>' + esc(f.year) + '</dd></div>';
    if (f.role) facts += '<div><dt>Role</dt><dd>' + esc(f.role) + '</dd></div>';
    if (f.festivals) facts += '<div><dt>Festivals &amp; awards</dt><dd>' + esc(f.festivals) + '</dd></div>';

    var stills = (Array.isArray(f.stills) ? f.stills : []).map(safeUrl).filter(Boolean);
    var stillsHtml = stills.length
      ? '<div class="stills">' + stills.map(function (u, i) {
          return '<button type="button" data-s="' + i + '" aria-label="Open still ' + (i + 1) + '"><img src="' + esc(u) + '" alt="Still from ' + esc(f.title) + '" loading="lazy"></button>';
        }).join('') + '</div>'
      : '';

    $('#film-body').innerHTML = media +
      '<div class="modal-head"><div><h3>' + esc(f.title) + '</h3>' +
      (f.logline ? '<p class="logline">' + esc(f.logline) + '</p>' : '') + '</div>' +
      (facts ? '<dl class="facts">' + facts + '</dl>' : '') + '</div>' +
      (f.description ? '<p class="modal-desc">' + esc(f.description) + '</p>' : '') + stillsHtml;

    $$('.stills button', $('#film-body')).forEach(function (b) {
      b.addEventListener('click', function () {
        openLightbox(stills.map(function (u) { return { src: u, caption: f.title }; }), +b.dataset.s);
      });
    });
    openDialog($('#film-dialog'));
  }

  /* ---------- Scripts ---------- */
  function renderScripts() {
    var list = $('#scripts-list');
    if (!state.scripts.length) { list.innerHTML = '<p class="empty-note">Scripts in development will appear here.</p>'; return; }
    list.innerHTML = state.scripts.map(function (s, i) {
      var n = String(i + 1).padStart(2, '0');
      var tags = (s.genre ? '<span class="tag">' + esc(s.genre) + '</span>' : '') + (s.status ? '<span class="tag status">' + esc(s.status) + '</span>' : '');
      var excerpt = s.excerpt
        ? '<p class="excerpt-note">A short preview, not the full script.</p><blockquote class="excerpt">' + esc(s.excerpt) + '</blockquote>'
        : '<p class="excerpt-note">No preview yet. Ask me about this one.</p>';
      return '<article class="script reveal">' +
        '<button class="script-row" aria-expanded="false" aria-controls="sp' + i + '">' +
        '<span class="idx">' + n + '</span>' +
        '<span><h3>' + esc(s.title) + '</h3>' + (s.logline ? '<p class="logline">' + esc(s.logline) + '</p>' : '') + '</span>' +
        '<span class="tags">' + tags + '</span><span class="chev" aria-hidden="true">+</span></button>' +
        '<div class="script-panel" id="sp' + i + '"><div><div class="excerpt-wrap">' + excerpt +
        '<button type="button" class="btn primary small" data-mail-script="' + i + '">Request the full script</button></div></div></div></article>';
    }).join('');

    $$('.script-row', list).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var open = btn.getAttribute('aria-expanded') !== 'true';
        btn.setAttribute('aria-expanded', open);
        $('#' + btn.getAttribute('aria-controls')).classList.toggle('open', open);
      });
    });
  }

  /* ---------- Frames ---------- */
  function renderFrames() {
    var strip = $('#frames-strip');
    if (!state.frames.length) { strip.innerHTML = '<p class="empty-note" style="flex:1">Frames will appear here.</p>'; return; }
    var items = [];
    strip.innerHTML = state.frames.map(function (f, i) {
      var url = safeUrl(f.image_url);
      var cap = [f.caption, f.location].filter(Boolean);
      var capHtml = cap.length ? '<figcaption>' + (f.caption ? '<b>' + esc(f.caption) + '</b>' : '') + (f.caption && f.location ? ' · ' : '') + esc(f.location || '') + '</figcaption>' : '';
      var inner = url
        ? '<img src="' + esc(url) + '" alt="' + esc(f.caption || 'Frame ' + (i + 1)) + '" loading="lazy" draggable="false">'
        : '<div class="ph" ' + phStyle(i) + '></div>';
      if (url) items.push({ src: url, caption: cap.join(' · ') });
      return '<figure class="frame reveal" style="--d:' + (Math.min(i, 5) * 0.06) + 's"><button type="button" data-u="' + esc(url) + '" aria-label="Open frame ' + (i + 1) + '">' + inner + '</button>' + capHtml + '</figure>';
    }).join('');

    $$('.frame button', strip).forEach(function (b) {
      b.addEventListener('click', function () {
        if (strip.dataset.moved === '1') return;
        var url = b.dataset.u;
        if (!url) return;
        var idx = items.findIndex(function (it) { return it.src === url; });
        openLightbox(items, Math.max(idx, 0));
      });
    });

    $('#frames-prev').onclick = function () { strip.scrollBy({ left: -strip.clientWidth * 0.8, behavior: 'smooth' }); };
    $('#frames-next').onclick = function () { strip.scrollBy({ left: strip.clientWidth * 0.8, behavior: 'smooth' }); };

    // drag to scroll with a mouse
    var down = false, sx = 0, sl = 0;
    strip.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse') return;
      down = true; sx = e.clientX; sl = strip.scrollLeft; strip.dataset.moved = '0';
    });
    window.addEventListener('pointermove', function (e) {
      if (!down) return;
      var dx = e.clientX - sx;
      if (Math.abs(dx) > 4) { strip.classList.add('dragging'); strip.dataset.moved = '1'; }
      strip.scrollLeft = sl - dx;
    });
    window.addEventListener('pointerup', function () {
      if (!down) return;
      down = false; strip.classList.remove('dragging');
      setTimeout(function () { strip.dataset.moved = '0'; }, 0);
    });
  }

  /* ---------- Dialogs & lightbox ---------- */
  function openDialog(d) {
    if (typeof d.showModal === 'function') d.showModal(); else d.setAttribute('open', '');
    document.body.classList.add('lock');
  }
  function bindDialog(d, onClose) {
    d.addEventListener('click', function (e) { if (e.target === d) d.close(); });
    $('.dlg-close', d).addEventListener('click', function () { d.close(); });
    d.addEventListener('close', function () {
      if (!$$('dialog[open]').length) document.body.classList.remove('lock');
      if (onClose) onClose();
    });
  }

  var lb = { items: [], i: 0 };
  function showLb() {
    var it = lb.items[lb.i];
    $('#lb-img').src = it.src;
    $('#lb-img').alt = it.caption || '';
    $('#lb-cap').textContent = it.caption || '';
    $('#lb-prev').hidden = $('#lb-next').hidden = lb.items.length < 2;
  }
  function openLightbox(items, i) {
    lb.items = items; lb.i = i; showLb();
    openDialog($('#lightbox'));
  }
  function stepLb(d) { lb.i = (lb.i + d + lb.items.length) % lb.items.length; showLb(); }

  /* ---------- Reveal on scroll ---------- */
  var io = null;
  function observeReveals() {
    if (!('IntersectionObserver' in window) || reduce) { $$('.reveal').forEach(function (el) { el.classList.add('in'); }); return; }
    if (!io) {
      io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
      }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    }
    $$('.reveal:not(.in)').forEach(function (el) { io.observe(el); });
  }

  /* ---------- Nav, cursor, hero intro ---------- */
  function initChrome() {
    var nav = $('#nav'), btn = $('#menu-btn'), menu = $('#menu');
    var onScroll = function () { nav.classList.toggle('scrolled', window.scrollY > 24); };
    window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

    btn.addEventListener('click', function () {
      var open = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', open);
      btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      menu.classList.toggle('open', open);
      document.body.classList.toggle('lock', open);
    });
    $$('a', menu).forEach(function (a) {
      a.addEventListener('click', function () {
        btn.setAttribute('aria-expanded', 'false'); menu.classList.remove('open'); document.body.classList.remove('lock');
      });
    });

    // highlight current section
    if ('IntersectionObserver' in window) {
      var links = {};
      $$('a[href^="#"]', menu).forEach(function (a) { links[a.getAttribute('href').slice(1)] = a; });
      var so = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting && links[e.target.id]) {
            Object.keys(links).forEach(function (k) { links[k].classList.remove('active'); });
            links[e.target.id].classList.add('active');
          }
        });
      }, { rootMargin: '-45% 0px -50% 0px' });
      Object.keys(links).forEach(function (id) { var s = document.getElementById(id); if (s) so.observe(s); });
    }

    $('#year').textContent = new Date().getFullYear();

    if (fine && !reduce) {
      var c = $('#cursor'), x = 0, y = 0, cx = 0, cy = 0;
      window.addEventListener('pointermove', function (e) { x = e.clientX; y = e.clientY; c.classList.add('on'); }, { passive: true });
      document.addEventListener('pointerover', function (e) {
        c.classList.toggle('hover', !!(e.target.closest && e.target.closest('a, button, input, textarea')));
      });
      (function loop() {
        cx += (x - cx) * 0.18; cy += (y - cy) * 0.18;
        c.style.transform = 'translate(' + cx + 'px,' + cy + 'px) translate(-50%,-50%)';
        requestAnimationFrame(loop);
      })();
    }
  }

  function heroIntro() {
    if (reduce || !window.gsap) return;
    var g = window.gsap;
    var tl = g.timeline({ defaults: { ease: 'power4.out' } });
    tl.from('.hero-title .line > span', { yPercent: 115, duration: 1.2, stagger: 0.12 }, 0.1)
      .from('.eyebrow', { y: 16, opacity: 0, duration: 0.8 }, 0.1)
      .from('.hero-tagline', { y: 18, opacity: 0, duration: 0.9 }, 0.55)
      .from('.hero-actions .btn', { y: 18, opacity: 0, duration: 0.8, stagger: 0.1 }, 0.7)
      .from('.nav', { y: -30, opacity: 0, duration: 0.8 }, 0.3);
    if (window.ScrollTrigger) {
      g.registerPlugin(window.ScrollTrigger);
      g.to('.hero-copy', { yPercent: -14, opacity: 0.2, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    }
  }

  /* ---------- Virtual Photography teaser ---------- */
  async function loadTeaser() {
    var sec = $('#virtual-photography'), link = $('#vp-nav-link');
    if (!sec) return;
    var title = state.S.vp_teaser_title, text = state.S.vp_teaser_text;
    if (title) $('#vp-title').textContent = title;
    if (text) $('#vp-text').textContent = text;
    if (!window.sb) return;                       // sample mode: keep the gradient cards
    try {
      var r = await window.sb.from('vp_shots').select('image_url').eq('published', true)
        .order('sort_order', { ascending: true }).order('created_at', { ascending: false }).limit(3);
      if (r.error) throw r.error;
      var tiles = $$('#vp-stack i');
      (r.data || []).forEach(function (row, i) {
        var u = safeUrl(row.image_url);
        if (u && tiles[i]) tiles[i].style.backgroundImage = 'url("' + u.replace(/"/g, '%22') + '")';
      });
    } catch (e) {
      // The Virtual Photography tables are not set up yet: hide the entry instead of showing a dead link.
      sec.hidden = true;
      if (link) link.hidden = true;
    }
  }

  /* ---------- Boot ---------- */
  async function boot() {
    initChrome();
    bindDialog($('#film-dialog'), function () { $('#film-body').innerHTML = ''; });   // clearing stops any playing video
    bindDialog($('#lightbox'));
    bindDialog($('#mail-dialog'));
    $('#mail-copy').addEventListener('click', copyEmail);
    $$('#mail-gmail, #mail-outlook, #mail-default').forEach(function (a) {
      a.addEventListener('click', function () { setTimeout(function () { $('#mail-dialog').close(); }, 150); });
    });
    // one handler for every "email" button or link on the page
    document.addEventListener('click', function (e) {
      var sc = e.target.closest && e.target.closest('[data-mail-script]');
      if (sc) {
        var s = state.scripts[+sc.dataset.mailScript];
        if (!s) return;
        e.preventDefault();
        openMail('Script request: ' + s.title,
          'Hi Furqan,\n\nI would love to read "' + s.title + '". A little about me and why I am interested:\n\n');
        return;
      }
      var gen = e.target.closest && e.target.closest('[data-mail-general]');
      if (gen) {
        e.preventDefault();
        openMail('Hello from your website', 'Hi Furqan,\n\n');
      }
    });
    $('#lb-prev').addEventListener('click', function () { stepLb(-1); });
    $('#lb-next').addEventListener('click', function () { stepLb(1); });
    document.addEventListener('keydown', function (e) {
      if (!$('#lightbox').open) return;
      if (e.key === 'ArrowLeft') stepLb(-1);
      if (e.key === 'ArrowRight') stepLb(1);
    });

    heroIntro();

    try {
      var data = await loadData();
      state.films = data.films; state.scripts = data.scripts; state.frames = data.frames; state.S = data.settings || {};
    } catch (err) {
      console.error(err);
      state.S = {};
      $('#films-grid').innerHTML = '<p class="empty-note">Could not load content right now. Please refresh in a moment.</p>';
    }

    applySettings();
    if (!$('#films-grid .empty-note')) renderFilms();
    renderScripts();
    renderFrames();
    loadTeaser();
    observeReveals();
    if (window.ScrollTrigger) window.ScrollTrigger.refresh();
  }

  boot();
})();
