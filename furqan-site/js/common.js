/* Shared helpers: Supabase client, safe escaping, video link parsing. */
(function () {
  'use strict';

  var cfg = window.SITE_CONFIG || {};
  var filled = function (v) {
    return typeof v === 'string' && v.length > 0 && v.indexOf('YOUR_') === -1;
  };

  window.SITE_CONFIGURED = filled(cfg.SUPABASE_URL) && filled(cfg.SUPABASE_ANON_KEY);

  window.sb = null;
  if (window.SITE_CONFIGURED && window.supabase && window.supabase.createClient) {
    window.sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
  }

  /* Escape text before putting it into HTML. */
  window.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };

  /* Only allow http(s) links and images. */
  window.safeUrl = function (u) {
    if (!u) return '';
    try {
      var x = new URL(String(u).trim(), location.href);
      return x.protocol === 'http:' || x.protocol === 'https:' ? x.href : '';
    } catch (e) {
      return '';
    }
  };

  /* Turn a normal YouTube / Vimeo link into a safe embed URL ('' if not recognised). */
  window.videoEmbed = function (url) {
    if (!url) return '';
    var u;
    try { u = new URL(String(url).trim()); } catch (e) { return ''; }
    var host = u.hostname.replace(/^www\./, '');
    var id = '';

    if (host === 'youtu.be') {
      id = u.pathname.slice(1).split('/')[0];
    } else if (host === 'youtube.com' || host === 'm.youtube.com') {
      if (u.pathname === '/watch') {
        id = u.searchParams.get('v') || '';
      } else {
        var m = u.pathname.match(/^\/(embed|shorts|live)\/([\w-]{6,})/);
        if (m) id = m[2];
      }
    }
    if (id && /^[\w-]{6,20}$/.test(id)) {
      return 'https://www.youtube-nocookie.com/embed/' + id + '?rel=0';
    }

    if (host === 'vimeo.com' || host === 'player.vimeo.com') {
      var vm = u.pathname.match(/(\d{5,})/);
      if (vm) {
        var hash = u.searchParams.get('h') || ((u.pathname.match(/\/\d+\/([a-f0-9]{8,})/i) || [])[1] || '');
        if (!/^[a-f0-9]+$/i.test(hash)) hash = '';
        return 'https://player.vimeo.com/video/' + vm[1] + (hash ? '?h=' + hash : '');
      }
    }
    return '';
  };
})();
