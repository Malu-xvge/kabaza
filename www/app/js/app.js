// KABAZA app bootstrap + shell.
(function () {
  'use strict';

  var KBZ = window.KBZ || (window.KBZ = {});
  var ui = KBZ.ui;
  var db = KBZ.db;
  var router = KBZ.router;
  var session = null;
  var booted = false;

  var ICONS = {
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9.8V21h13V9.8"/></svg>',
    services: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
    activity: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3h7l5 5v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h4"/></svg>',
    profile: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21a8 8 0 0 0-16 0"/><circle cx="12" cy="8" r="4"/></svg>',
    earnings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7h18v10H3z"/><path d="M7 12h.01M17 12h.01"/><path d="M12 10v4"/></svg>',
    manage: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16M4 12h16M4 18h16"/><circle cx="8" cy="6" r="1.5" fill="currentColor" stroke="none"/><circle cx="16" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="10" cy="18" r="1.5" fill="currentColor" stroke="none"/></svg>'
  };

  var NAV = {
    customer: [
      { key: 'home', path: 'home', label: 'Home', icon: ICONS.home, match: ['home'] },
      { key: 'services', path: 'services', label: 'Services', icon: ICONS.services, match: ['services', 'ride', 'delivery', 'shop', 'product', 'cart', 'checkout', 'prices', 'price-check'] },
      { key: 'activity', path: 'activity', label: 'Activity', icon: ICONS.activity, match: ['activity', 'orders'] },
      { key: 'profile', path: 'profile', label: 'Profile', icon: ICONS.profile, match: ['profile'] }
    ],
    rider: [
      { key: 'home', path: 'rider', label: 'Home', icon: ICONS.home, match: ['rider'] },
      { key: 'services', path: 'rider/earnings', label: 'Services', icon: ICONS.services, match: ['rider/earnings'] },
      { key: 'activity', path: 'activity', label: 'Activity', icon: ICONS.activity, match: ['activity', 'orders'] },
      { key: 'profile', path: 'profile', label: 'Profile', icon: ICONS.profile, match: ['profile'] }
    ],
    admin: [
      { key: 'home', path: 'admin', label: 'Home', icon: ICONS.home, match: ['admin'] },
      { key: 'services', path: 'admin/manage', label: 'Services', icon: ICONS.manage, match: ['admin/manage', 'admin/products', 'admin/vendors', 'admin/riders', 'admin/users', 'admin/zones', 'admin/stopwatch'] },
      { key: 'activity', path: 'admin/orders', label: 'Activity', icon: ICONS.activity, match: ['admin/orders', 'activity', 'orders'] },
      { key: 'profile', path: 'profile', label: 'Profile', icon: ICONS.profile, match: ['profile', 'admin/ledger', 'admin/settings'] }
    ]
  };

  var ADMIN_MANAGE = [
    { path: 'admin/products', label: 'Products' },
    { path: 'admin/vendors', label: 'Vendors' },
    { path: 'admin/riders', label: 'Bikers' },
    { path: 'admin/users', label: 'Users' },
    { path: 'admin/zones', label: 'Zones & pricing' },
    { path: 'admin/stopwatch', label: 'Stopwatch' }
  ];

  function role() {
    return (session && session.profile && session.profile.role) || 'customer';
  }

  function roleLabel() {
    var r = role();
    return r === 'rider' ? 'Biker' : r.charAt(0).toUpperCase() + r.slice(1);
  }

  var THEMES = [
    { id: 'light', name: 'Light Mode' },
    { id: 'dark', name: 'Dark Mode' },
    { id: 'lakefront', name: 'Lakefront' },
    { id: 'blantyre', name: 'Blantyre City' },
    { id: 'lilongwe', name: 'Lilongwe City' }
  ];

  // Old City Night preference now maps to Blantyre City so saved choices keep working.
  function normalizeTheme(id) {
    if (id === 'citynight') return 'blantyre';
    for (var i = 0; i < THEMES.length; i++) if (THEMES[i].id === id) return id;
    return 'dark';
  }

  function getTheme() {
    try { return normalizeTheme(localStorage.getItem('kbz_theme') || 'dark'); } catch (e) { return 'dark'; }
  }

  function getThemeBgOverride(id) {
    var theme = normalizeTheme(id);
    try { return localStorage.getItem('kbz_theme_bg_' + theme) || ''; } catch (e) { return ''; }
  }
  function setThemeBgOverride(id, url) {
    var theme = normalizeTheme(id);
    try {
      if (url) localStorage.setItem('kbz_theme_bg_' + theme, String(url));
      else localStorage.removeItem('kbz_theme_bg_' + theme);
    } catch (e) {}
  }
  function applyThemeBgOverride(id) {
    var theme = normalizeTheme(id);
    var url = getThemeBgOverride(theme);
    var root = document.documentElement;
    if (url) root.style.setProperty('--bg-image', 'url("' + String(url).replace(/"/g, '\\"') + '")');
    else root.style.removeProperty('--bg-image');
  }
  function applyTheme(id, persist) {
    var theme = normalizeTheme(id);
    document.documentElement.setAttribute('data-theme', theme);
    applyThemeBgOverride(theme);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'light' ? '#F7F7F7' : (theme === 'lakefront' ? '#18324A' : (theme === 'blantyre' ? '#17120B' : (theme === 'lilongwe' ? '#101A24' : '#121212'))));
    if (persist) {
      try { localStorage.setItem('kbz_theme', theme); } catch (e) {}
    }
    return theme;
  }

  function themeName(id) {
    var theme = normalizeTheme(id);
    for (var i = 0; i < THEMES.length; i++) if (THEMES[i].id === theme) return THEMES[i].name;
    return 'Dark';
  }

  function openThemePicker() {
    var current = getTheme();
    var body = '<div class="theme-picker">' + THEMES.map(function (t) {
      return '<button type="button" class="theme-option' + (t.id === current ? ' is-active' : '') + '" data-theme-id="' + t.id + '">' +
        '<span class="theme-option__swatch theme-option__swatch--' + t.id + '"><span class="theme-option__swatch-ui"></span></span>' +
        '<span class="theme-option__name">' + t.name + '</span>' +
        '<span class="theme-option__check">' + (t.id === current ? '✓' : '') + '</span>' +
      '</button>';
    }).join('') + '</div>';
    return ui.modal('Appearance', body, '<button class="btn btn--ghost" data-close>Close</button>').then(function (action) {
      return action;
    });
  }

  function wireThemePicker(root) {
    (root || document).addEventListener('click', function (e) {
      var btn = e.target.closest('[data-open-theme-picker]');
      if (!btn) return;
      e.preventDefault();
      var current = getTheme();
      var body = '<div class="theme-picker">' + THEMES.map(function (t) {
        return '<button type="button" class="theme-option' + (t.id === current ? ' is-active' : '') + '" data-theme-id="' + t.id + '">' +
          '<span class="theme-option__swatch theme-option__swatch--' + t.id + '"><span class="theme-option__swatch-ui"></span></span>' +
          '<span class="theme-option__name">' + t.name + '</span>' +
          '<span class="theme-option__check" aria-hidden="true"></span>' +
        '</button>';
      }).join('') + '</div>';
      var overlay = ui.el('<div class="modal-overlay"><div class="modal" role="dialog" aria-modal="true"><div class="modal__head"><h3>Appearance</h3><button class="icon-btn" data-close aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" width="20" height="20"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div><div class="modal__body">' + body + '</div></div></div>');
      function close(){ if (overlay.parentNode) overlay.parentNode.removeChild(overlay); }
      overlay.addEventListener('click', function (ev) {
        if (ev.target === overlay || ev.target.closest('[data-close]')) { close(); return; }
        var opt = ev.target.closest('[data-theme-id]');
        if (!opt) return;
        var selected = applyTheme(opt.getAttribute('data-theme-id'), true);
        overlay.querySelectorAll('[data-theme-id]').forEach(function (el) {
          var on = el.getAttribute('data-theme-id') === selected;
          el.classList.toggle('is-active', on);
        });
        document.querySelectorAll('[data-theme-name]').forEach(function (el) { el.textContent = themeName(selected); });
        try { ui.toast('Theme: ' + themeName(selected), 'success'); } catch (err) {}
      });
      document.body.appendChild(overlay);
    });
  }

  // Hide the floating tab bar while the soft keyboard is open.
  function watchKeyboard() {
    var editable = 'input, textarea, select, [contenteditable="true"]';
    function sync(e) {
      var target = (e && e.target) || document.activeElement;
      var open = Boolean(target && target.matches && target.matches(editable));
      document.body.classList.toggle('keyboard-open', open);
    }
    document.addEventListener('focusin', sync);
    document.addEventListener('focus', sync, true);
    document.addEventListener('focusout', function () { setTimeout(function () { sync(); }, 50); });
    if (window.visualViewport && window.visualViewport.addEventListener) {
      window.visualViewport.addEventListener('resize', function () {
        var open = document.activeElement && document.activeElement.matches && document.activeElement.matches(editable);
        document.body.classList.toggle('keyboard-open', Boolean(open) && window.visualViewport.height < window.innerHeight * 0.72);
      });
    }
  }

  // A feature script can occasionally fail to load on a mobile network. Fail
  // with a clear, retryable message instead of "undefined.home". One automatic
  // retry handles a transient CDN hiccup; after that the user gets a Retry button.
  function view(name) {
    if (KBZ[name]) return KBZ[name];
    var key = 'kbz:view-retry:' + name;
    var retries = Number(sessionStorage.getItem(key) || 0);
    if (retries < 1) {
      sessionStorage.setItem(key, String(retries + 1));
      ui.toast('A part of KABAZA did not load. Reloading…', 'error');
      setTimeout(function () { location.reload(); }, 900);
      return null;
    }
    throw new Error('The ' + name + ' section did not load. Check your connection and tap Retry.');
  }

  async function callView(name, method, ctx) {
    var mod = view(name);
    if (!mod) return;
    if (typeof mod[method] !== 'function') {
      throw new Error('The ' + name + ' section is out of date. Please reload KABAZA.');
    }
    await mod[method](ctx, session);
  }

  async function postApi(path, payload) {
    var base = String((window.KBZ_CONFIG || {}).paymentApiBase || '').replace(/\/+$/, '');
    if (!/^https?:\/\//i.test(base)) throw new Error('Account service unavailable');
    var response = await fetch(base + path, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify(payload || {})
    });
    var body = await response.json().catch(function () { return {}; });
    if (!response.ok) throw new Error(body.message || 'Request failed');
    return body;
  }

  // One sign-out path for every control (topbar, sidebar, APK). db.signOut()
  // clears local auth state even when the network call is slow or fails.
  function maybePromptLocation() {
    if (KBZ.permissions && session) {
      KBZ.permissions.ensureLocation().then(function (res) {
        if (res && res.granted && typeof res.lat === 'number') {
          try { localStorage.setItem('kbz_last_location', JSON.stringify({ lat: res.lat, lng: res.lng, ts: Date.now() })); } catch (e) {}
          // If rider, persist location to profile record when online.
          if (session.profile && session.profile.role === 'rider' && db.getRiderForProfile) {
            db.getRiderForProfile(session.profile.id).then(function (r) {
              if (r && r.id) return db.updateRider(r.id, { lat: res.lat, lng: res.lng });
            }).catch(function () {});
          }
        }
      }).catch(function (e) {
        console.warn('[KABAZA] location permission prompt skipped', e);
      });
    }
  }

  async function doSignOut() {
    try { await db.signOut(); } catch (e) { console.warn('signOut error', e); }
    try { if (KBZ.auth && KBZ.auth.clearTestSession) KBZ.auth.clearTestSession(); } catch (e) {}
    session = null;
    try { localStorage.removeItem('kbz_demo_session'); } catch (e) {}
    location.hash = '#/login';
    renderLogin();
    ui.toast('Signed out');
  }



  function renderShell(activeKey, options) {
    options = options || {};
    var flow = Boolean(options.flow);
    var r = role();
    var nav = NAV[r] || NAV.customer;
    var profile = (session && session.profile) || {};
    var path = String(location.hash || '').replace(/^#\/?/, '');
    var app = document.getElementById('app');
    var sidebar = '';
    if (r === 'admin' && !flow) {
      sidebar =
        '<aside class="sidebar sidebar--rail">' +
          '<div class="sidebar__label">KABAZA operations</div>' +
          nav.map(function (item) {
            var on = path === item.path || path.indexOf(item.path + '/') === 0;
            return '<a class="nav-item ' + (on ? 'is-active' : '') + '" href="#/' + item.path + '">' +
              '<span class="nav-item__icon">' + item.icon + '</span><span>' + ui.esc(item.label) + '</span></a>';
          }).join('') +
          '<div class="sidebar__section">Manage</div>' +
          ADMIN_MANAGE.map(function (item) {
            var on = path === item.path || path.indexOf(item.path + '/') === 0;
            return '<a class="nav-item nav-item--sub ' + (on ? 'is-active' : '') + '" href="#/' + item.path + '">' + ui.esc(item.label) + '</a>';
          }).join('') +
          '<div class="sidebar__foot"><button class="nav-item nav-item--danger" id="sidebar-signout">Sign out</button></div>' +
        '</aside>';
    }
    app.innerHTML =
      '<div class="app-shell app-shell--' + ui.esc(r) + '">' +
        (flow ? '' :
          '<header class="topbar">' +
            '<a class="brand topbar__brand" href="#/' + (r === 'admin' ? 'admin' : r === 'rider' ? 'rider' : 'home') + '"><span class="brand__mark">K</span><span class="brand__word">KABAZA</span></a>' +
            '<div class="topbar__right">' +
              '<span class="role-pill">' + ui.esc(roleLabel()) + '</span>' +
              '<button class="avatar-btn" id="topbar-avatar" aria-label="Open profile">' + ui.avatar(profile.full_name || profile.email || 'K', profile.avatar_url, 36) + '</button>' +
            '</div>' +
          '</header>') +
        '<div class="app-body">' + sidebar +
          '<main id="main" class="main main--uber ' + (flow ? 'main--flow' : '') + '"></main>' +
        '</div>' +
        (flow ? '' :
          '<nav class="bottom-nav bottom-nav--uber" aria-label="Main navigation">' +
            nav.map(function (item) {
              var isActive = item.key === activeKey;
              return '<a class="bottom-nav__item ' + (isActive ? 'is-active' : '') + '" href="#/' + item.path + '">' +
                '<span class="bottom-nav__icon">' + item.icon + '</span>' +
                '<span class="bottom-nav__label">' + ui.esc(item.label) + '</span>' +
              '</a>';
            }).join('') +
          '</nav>') +
      '</div>';
    var avatar = document.getElementById('topbar-avatar');
    if (avatar) avatar.addEventListener('click', function () { location.hash = '#/profile'; });
    var signout = document.getElementById('sidebar-signout');
    if (signout) signout.addEventListener('click', doSignOut);
  }
  function renderLogin() {
    var app = document.getElementById('app');
    app.innerHTML =
      '<div class="login-page">' +
        '<div class="login-panel">' +
          '<div class="login-card">' +
            '<a href="../index.html" class="brand brand--dark"><span class="brand__mark">K</span><span class="brand__word">KABAZA</span></a>' +
            '<div class="login-card__head">' +
              '<h2>Sign in</h2>' +
              '<p class="muted">Rides, deliveries and shopping in .</p>' +
            '</div>' +
            '<form id="login-form" class="form-grid form-grid--single">' +
              ui.field({ label: 'Email', name: 'email', type: 'text', placeholder: 'admin@kabaza.mw', required: true }) +
              ui.field({ label: 'Password', name: 'password', type: 'password', placeholder: 'Password', required: true }) +
              '<div class="form-actions"><button class="btn btn--primary btn--block" type="submit" id="login-submit">Sign in</button></div>' +
            '</form>' +
            '<p class="fineprint">Need an account? <a href="#/register" class="link-arrow">Create account</a></p>' +
            '<p class="fineprint"><a href="#/recover" class="link-arrow">Forgot password?</a></p>' +
            '<p class="fineprint"><button type="button" id="reset-cache-btn" class="link-button">Reset app data / clear cache</button></p>' +
          '</div>' +
        '</div>' +
      '</div>';

    var form = document.getElementById('login-form');
    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      var btn = document.getElementById('login-submit');
      var v = ui.formValues(form);
      btn.disabled = true; btn.textContent = 'Signing in...';
      try {
        var sess = await db.signIn(String(v.email || '').trim(), v.password);
        if (!sess || !sess.profile) throw new Error('Could not sign in. Check your details and try again.');
        session = sess;
        if (db.cacheSession) db.cacheSession(sess);
        var dest = sess.profile.role === 'admin' ? 'admin' : sess.profile.role === 'rider' ? 'rider' : 'home';
        location.hash = '#/' + dest;
        renderShell(dest);
        ui.toast('Signed in', 'success');
        maybePromptLocation();
        router.resolve();
      } catch (err) {
        ui.toast(err.message || 'Could not sign in', 'error');
        btn.disabled = false; btn.textContent = 'Sign in';
      }
    });

    var resetBtn = document.getElementById('reset-cache-btn');
    if (resetBtn) resetBtn.addEventListener('click', async function () {
      try {
        localStorage.clear();
        sessionStorage.clear();
        if (window.caches && caches.keys) {
          var keys = await caches.keys();
          await Promise.all(keys.map(function(k){ return caches.delete(k); }));
        }
        if (navigator.serviceWorker && navigator.serviceWorker.getRegistrations) {
          var regs = await navigator.serviceWorker.getRegistrations();
          await Promise.all(regs.map(function(r){ return r.unregister(); }));
        }
      } catch (e) {}
      location.href = location.pathname + '?fresh=' + Date.now() + '#/login';
      location.reload();
    });
  }
  function guard(allowed) {
    if (!session) {
      location.hash = '#/login';
      renderLogin();
      return false;
    }
    if (allowed && allowed.indexOf(role()) === -1) {
      ui.toast('That page is not available for your role', 'error');
      router.go(role() === 'admin' ? 'admin' : role() === 'rider' ? 'rider' : 'home');
      return false;
    }
    return true;
  }

  function registerRoutes() {
    router.add('login', function () {
      renderLogin();
    });
    router.add('register', function () {
      KBZ.auth.register();
    });
    router.add('recover', function () {
      KBZ.auth.recover();
    });

    router.add('home', async function (ctx) {
      if (!guard(['customer'])) return;
      renderShell('home');
      await callView('customer', 'home', ctx);
    });
    router.add('services', async function (ctx) {
      if (!guard(['customer'])) return;
      renderShell('services');
      await callView('customer', 'services', ctx);
    });
    router.add('activity', async function (ctx) {
      if (!guard()) return;
      renderShell(role() === 'admin' ? 'admin/orders' : 'activity');
      if (role() === 'admin') { await callView('admin', 'orders', ctx); return; }
      if (role() === 'rider') { await callView('rider', 'activity', ctx); return; }
      await callView('customer', 'activity', ctx);
    });
    router.add('ride', async function (ctx) {
      if (!guard(['customer'])) return;
      renderShell('services', { flow: true });
      await callView('customer', 'ride', ctx);
    });
    router.add('delivery', async function (ctx) {
      if (!guard(['customer'])) return;
      renderShell('services', { flow: true });
      await callView('customer', 'delivery', ctx);
    });
    router.add('shop', async function (ctx) {
      if (!guard(['customer'])) return;
      renderShell('services');
      await callView('customer', 'shop', ctx);
    });
    router.add('shop/:category', async function (ctx) {
      if (!guard(['customer'])) return;
      renderShell('services');
      await callView('customer', 'shop', ctx);
    });
    router.add('product/:id', async function (ctx) {
      if (!guard(['customer'])) return;
      renderShell('services', { flow: true });
      await callView('customer', 'productDetail', ctx);
    });
    router.add('price-check', async function (ctx) {
      if (!guard(['customer'])) return;
      renderShell('services', { flow: true });
      await callView('customer', 'priceCheck', ctx);
    });
    router.add('cart', async function (ctx) {
      if (!guard(['customer'])) return;
      renderShell('services', { flow: true });
      await callView('customer', 'cart', ctx);
    });
    router.add('checkout', async function (ctx) {
      if (!guard(['customer'])) return;
      renderShell('services', { flow: true });
      await callView('customer', 'checkout', ctx);
    });
    router.add('prices', async function (ctx) {
      if (!guard(['customer', 'rider', 'admin'])) return;
      renderShell(role() === 'admin' ? 'admin/manage' : role() === 'rider' ? 'rider' : 'services');
      await callView('customer', 'prices', ctx);
    });
    router.add('orders', async function (ctx) {
      if (!guard(['customer'])) return;
      renderShell('activity');
      await callView('customer', 'orders', ctx);
    });
    router.add('orders/:id', async function (ctx) {
      if (!guard(['customer', 'rider', 'admin'])) return;
      renderShell('activity', { flow: true });
      if (role() === 'admin') await callView('admin', 'orderDetail', ctx);
      else await callView('customer', 'orderDetail', ctx);
    });
    router.add('profile', async function (ctx) {
      if (!guard()) return;
      renderShell('profile');
      if (role() === 'admin') await callView('admin', 'profile', ctx);
      else if (role() === 'rider') await callView('rider', 'profile', ctx);
      else await callView('customer', 'profile', ctx);
    });

    router.add('rider', async function (ctx) {
      if (!guard(['rider'])) return;
      renderShell('rider');
      await callView('rider', 'jobs', ctx);
    });
    router.add('rider/earnings', async function (ctx) {
      if (!guard(['rider'])) return;
      renderShell('rider/earnings');
      await callView('rider', 'earnings', ctx);
    });

    router.add('admin', async function (ctx) {
      if (!guard(['admin'])) return;
      renderShell('home');
      await callView('admin', 'dashboard', ctx);
    });
    router.add('admin/manage', async function (ctx) {
      if (!guard(['admin'])) return;
      renderShell('services');
      await callView('admin', 'manage', ctx);
    });
    router.add('admin/products', async function (ctx) {
      if (!guard(['admin'])) return;
      renderShell('services');
      await callView('admin', 'products', ctx);
    });
    router.add('admin/vendors', async function (ctx) {
      if (!guard(['admin'])) return;
      renderShell('services');
      await callView('admin', 'vendors', ctx);
    });
    router.add('admin/orders', async function (ctx) {
      if (!guard(['admin'])) return;
      renderShell('activity');
      await callView('admin', 'orders', ctx);
    });
    router.add('admin/riders', async function (ctx) {
      if (!guard(['admin'])) return;
      renderShell('services');
      await callView('admin', 'riders', ctx);
    });
    router.add('admin/users', async function (ctx) {
      if (!guard(['admin'])) return;
      renderShell('services');
      await callView('admin', 'users', ctx);
    });
    router.add('admin/zones', async function (ctx) {
      if (!guard(['admin'])) return;
      renderShell('services');
      await callView('admin', 'zones', ctx);
    });
    router.add('admin/stopwatch', async function (ctx) {
      if (!guard(['admin'])) return;
      renderShell('services');
      await callView('admin', 'stopwatch', ctx);
    });
    router.add('admin/ledger', async function (ctx) {
      if (!guard(['admin'])) return;
      renderShell('profile');
      await callView('admin', 'ledger', ctx);
    });
    router.add('admin/settings', async function (ctx) {
      if (!guard(['admin'])) return;
      renderShell('profile');
      await callView('admin', 'settings', ctx);
    });

    router.setNotFound(function () {
      router.go(session ? (role() === 'admin' ? 'admin' : role() === 'rider' ? 'rider' : 'home') : 'login');
    });
  }

  function hideBoot() {
    var boot = document.getElementById('boot');
    if (!boot) return;
    boot.style.opacity = '0';
    boot.style.pointerEvents = 'none';
    setTimeout(function () { if (boot && boot.parentNode) boot.style.display = 'none'; }, 180);
  }

  function showBootError(err) {
    var boot = document.getElementById('boot');
    var msg = (err && err.message) ? err.message : 'Could not start KABAZA.';
    if (boot) {
      boot.style.display = 'flex';
      boot.style.opacity = '1';
      boot.style.pointerEvents = 'auto';
      boot.innerHTML = '<div class="brand"><span class="brand__mark">K</span><span class="brand__word">KABAZA</span></div>' +
        '<p class="boot-error__msg">' + ui.esc(msg) + '</p>' +
        '<button class="btn btn--primary" id="boot-retry">Retry</button>';
      var btn = document.getElementById('boot-retry');
      if (btn) btn.addEventListener('click', function () { location.reload(); });
    } else {
      var app = document.getElementById('app');
      if (app) app.innerHTML = '<div class="boot-fatal"><h2>KABAZA could not start</h2><p>' + ui.esc(msg) + '</p><button class="btn btn--primary" onclick="location.reload()">Retry</button></div>';
    }
  }

  async function boot() {
    if (booted) return;
    booted = true;
    applyTheme(getTheme(), false);
    // Load admin-managed theme background images (best effort).
    try {
      var _themeSettings = await db.getSettings();
      (THEMES || []).forEach(function (t) {
        var v = _themeSettings && _themeSettings['theme_bg_' + t.id];
        if (v) { try { localStorage.setItem('kbz_theme_bg_' + t.id, String(v)); } catch (e) {} }
      });
      applyThemeBgOverride(getTheme());
    } catch (e) {}
    watchKeyboard();
    wireThemePicker(document);
    try {
      var qp = new URLSearchParams(location.search || '');
      if (qp.get('fresh') === '1') {
        try { localStorage.clear(); sessionStorage.clear(); } catch (e) {}
        qp.delete('fresh');
        var clean = location.pathname + (qp.toString() ? '?' + qp.toString() : '') + (location.hash || '#/login');
        history.replaceState(null, '', clean);
      }
    } catch (e) {}
    try {
      // Render cached session immediately so the app never sits on the boot screen.
      var cached = (db.getCachedSession && db.getCachedSession()) || null;
      registerRoutes();
      if (cached && cached.profile) {
        session = cached;
        var dest = (session.profile.role === 'admin' ? 'admin' : session.profile.role === 'rider' ? 'rider' : 'home');
        if (!location.hash || location.hash === '#/' || location.hash === '#/login') location.hash = '#/' + dest;
        router.resolve();
        hideBoot();
      } else {
        location.hash = '#/login';
        renderLogin();
        hideBoot();
      }

      // Finish auth/network in background with timeout protection.
      var initP = Promise.race([
        db.init(),
        new Promise(function(resolve){ setTimeout(function(){ resolve({ timeout: true }); }, 6000); })
      ]).catch(function(e){ console.warn('[KABAZA] init issue', e); return { error: e }; });

      initP.then(function(){
        return Promise.race([
          db.getSession(),
          new Promise(function(resolve){ setTimeout(function(){ resolve(session); }, 6000); })
        ]);
      }).then(function (fresh) {
        if (fresh && fresh.profile) {
          session = fresh;
          if (db.cacheSession) db.cacheSession(fresh);
          var p = String(location.hash || '');
          if (!p || p === '#/' || p === '#/login') {
            location.hash = '#/' + (session.profile.role === 'admin' ? 'admin' : session.profile.role === 'rider' ? 'rider' : 'home');
          }
          router.resolve();
        } else if (!cached) {
          location.hash = '#/login';
          renderLogin();
        }
      }).catch(function (e) {
        console.warn('[KABAZA] background session refresh failed', e);
        if (!session) { location.hash = '#/login'; renderLogin(); }
      });

      db.subscribe('orders', function () {
        var p = String(location.hash || '');
        if (p.indexOf('orders') > -1 || p.indexOf('activity') > -1 || p.indexOf('rider') > -1 || p.indexOf('admin') > -1) {
          router.resolve();
        }
      });
      db.subscribe('order_events', function () {
        var p = String(location.hash || '');
        if (p.indexOf('orders') > -1 || p.indexOf('activity') > -1 || p.indexOf('rider') > -1 || p.indexOf('admin') > -1) {
          router.resolve();
        }
      });

      // Non-critical work after first paint.
      setTimeout(function () {
        KBZ.payments.resumePending().catch(function (e) {
          console.warn('Pending payment check skipped', e);
        });
        maybePromptLocation();
      }, 250);
    } catch (err) {
      console.error('[KABAZA] boot failed', err);
      showBootError(err);
    }
  }

  KBZ.app = {
    boot: boot,
    session: function () { return session; },
    setSession: function (s) { session = s; },
    role: role,
    renderShell: renderShell,
    signOut: doSignOut,
    isDemo: function () { return db.isDemo(); },
    getTheme: getTheme,
    applyTheme: applyTheme,
    themeName: themeName,
    getThemeBgOverride: getThemeBgOverride,
    setThemeBgOverride: setThemeBgOverride,
    applyThemeBgOverride: applyThemeBgOverride,
    THEMES: THEMES
  };

  window.addEventListener('DOMContentLoaded', boot);
})();
