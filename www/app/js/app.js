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
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9.8V21h13V9.8"/></svg>',
    services: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
    activity: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3h7l5 5v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h4"/></svg>',
    profile: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21a8 8 0 0 0-16 0"/><circle cx="12" cy="8" r="4"/></svg>',
    earnings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7h18v10H3z"/><path d="M7 12h.01M17 12h.01"/><path d="M12 10v4"/></svg>',
    manage: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16M4 12h16M4 18h16"/><circle cx="8" cy="6" r="1.5" fill="currentColor"/><circle cx="16" cy="12" r="1.5" fill="currentColor"/><circle cx="10" cy="18" r="1.5" fill="currentColor"/></svg>'
  };

  var NAV = {
    customer: [
      { key: 'home', path: 'home', label: 'Home', icon: ICONS.home, match: ['home'] },
      { key: 'services', path: 'services', label: 'Services', icon: ICONS.services, match: ['services', 'ride', 'delivery', 'shop', 'cart', 'checkout', 'prices'] },
      { key: 'activity', path: 'activity', label: 'Activity', icon: ICONS.activity, match: ['activity', 'orders'] },
      { key: 'profile', path: 'profile', label: 'My Profile', icon: ICONS.profile, match: ['profile'] }
    ],
    rider: [
      { key: 'home', path: 'rider', label: 'Home', icon: ICONS.home, match: ['rider'] },
      { key: 'earnings', path: 'rider/earnings', label: 'Earnings', icon: ICONS.earnings, match: ['rider/earnings'] },
      { key: 'activity', path: 'activity', label: 'Activity', icon: ICONS.activity, match: ['activity', 'orders'] },
      { key: 'profile', path: 'profile', label: 'My Profile', icon: ICONS.profile, match: ['profile'] }
    ],
    admin: [
      { key: 'home', path: 'admin', label: 'Home', icon: ICONS.home, match: ['admin'] },
      { key: 'manage', path: 'admin/manage', label: 'Manage', icon: ICONS.manage, match: ['admin/manage', 'admin/products', 'admin/vendors', 'admin/riders', 'admin/users', 'admin/zones', 'admin/ledger', 'admin/settings'] },
      { key: 'activity', path: 'admin/orders', label: 'Activity', icon: ICONS.activity, match: ['admin/orders', 'activity', 'orders'] },
      { key: 'profile', path: 'profile', label: 'My Profile', icon: ICONS.profile, match: ['profile'] }
    ]
  };

  var ADMIN_MANAGE = [
    { path: 'admin/products', label: 'Products' },
    { path: 'admin/vendors', label: 'Vendors' },
    { path: 'admin/riders', label: 'Riders' },
    { path: 'admin/users', label: 'Users' },
    { path: 'admin/zones', label: 'Zones & pricing' },
    { path: 'admin/ledger', label: 'Provenance' },
    { path: 'admin/settings', label: 'Settings' }
  ];

  function role() {
    return (session && session.profile && session.profile.role) || 'customer';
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
          if (session.profile && session.profile.role === 'rider' && db.getRiderByProfile) {
            db.getRiderByProfile(session.profile.id).then(function (r) {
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
    try {
      await db.signOut();
    } catch (err) {
      console.warn('[KABAZA] sign-out fallback:', err && err.message);
    }
    session = null;
    location.hash = '#/login';
    renderLogin();
    ui.toast('Signed out', 'success');
  }

  function tabActive(item, activePath) {
    var p = String(activePath || '');
    if (item.key === 'home' && item.path === 'admin') return p === 'admin';
    if (item.key === 'home' && item.path === 'rider') return p === 'rider';
    var matches = item.match || [item.path];
    for (var i = 0; i < matches.length; i++) {
      var m = matches[i];
      if (p === m || p.indexOf(m + '/') === 0 || (m !== 'home' && p.indexOf(m) === 0)) return true;
    }
    return false;
  }

  function renderShell(activePath) {
    var app = document.getElementById('app');
    var r = role();
    var items = NAV[r] || NAV.customer;
    var p = session && session.profile;
    var demo = db.isDemo();
    var isAdmin = r === 'admin';
    var brandHref = '#/' + (r === 'admin' ? 'admin' : r === 'rider' ? 'rider' : 'home');

    app.innerHTML =
      '<div class="app-shell app-shell--' + ui.esc(r) + (isAdmin ? ' app-shell--admin' : '') + '">' +
        '<header class="topbar topbar--uber">' +
          '<a href="' + brandHref + '" class="brand brand--dark">' +
            '<span class="brand__mark">K</span><span class="brand__word">KABAZA</span>' +
          '</a>' +
          '<div class="topbar__spacer"></div>' +
          (demo ? '<span class="demo-chip">DEMO</span>' : '') +
          '<button class="avatar-btn" id="avatar-btn" aria-label="Profile">' + ui.avatar(p && p.full_name, p && p.avatar_url, 34) + '</button>' +
        '</header>' +
        '<div class="app-body">' +
          (isAdmin ?
            '<aside class="sidebar sidebar--rail" id="sidebar">' +
              '<div class="sidebar__label">KABAZA</div>' +
              items.map(function (item) {
                var active = tabActive(item, activePath);
                return '<a href="#/' + item.path + '" class="nav-item' + (active ? ' is-active' : '') + '">' +
                  '<span class="nav-item__icon">' + item.icon + '</span><span>' + ui.esc(item.label) + '</span></a>';
              }).join('') +
              '<div class="sidebar__section">Manage</div>' +
              ADMIN_MANAGE.map(function (item) {
                var active = activePath === item.path || activePath.indexOf(item.path + '/') === 0;
                return '<a href="#/' + item.path + '" class="nav-item nav-item--sub' + (active ? ' is-active' : '') + '"><span>' + ui.esc(item.label) + '</span></a>';
              }).join('') +
              '<div class="sidebar__foot">' +
                '<a class="nav-item" href="#/profile"><span class="nav-item__icon">' + ICONS.profile + '</span><span>Profile & sign out</span></a>' +
              '</div>' +
            '</aside>' : '') +
          '<main class="main main--uber" id="main"></main>' +
        '</div>' +
        '<nav class="bottom-nav bottom-nav--uber" aria-label="Main navigation">' +
          items.map(function (item) {
            var active = tabActive(item, activePath);
            return '<a href="#/' + item.path + '" class="bottom-nav__item' + (active ? ' is-active' : '') + '">' +
              '<span class="bottom-nav__icon">' + item.icon + '</span>' +
              '<span class="bottom-nav__label">' + ui.esc(item.label) + '</span></a>';
          }).join('') +
        '</nav>' +
      '</div>';

    var avatarBtn = document.getElementById('avatar-btn');
    if (avatarBtn) avatarBtn.addEventListener('click', function () { router.go('profile'); });
  }

  function renderLogin() {
    var app = document.getElementById('app');
    app.innerHTML =
      '<div class="login-page">' +
        '<div class="login-art">' +
          '<a href="../index.html" class="brand brand--light"><span class="brand__mark">K</span>' +
          '<span class="brand__word">KABAZA</span></a>' +
          '<div class="login-art__copy">' +
            '<h1>Move Salima.<br><span>One ride at a time.</span></h1>' +
            '<p>Rides, deliveries, food, groceries and your favourite drinks — ordered from one place.</p>' +
          '</div>' +
          '<div class="login-art__stats">' +
            '<div><strong>Salima</strong><span>our first town</span></div>' +
            '<div><strong>18+</strong><span>verified alcohol</span></div>' +
            '<div><strong>24/7</strong><span>riders online</span></div>' +
          '</div>' +
          '<a class="login-art__back" href="../index.html">← Back to website</a>' +
        '</div>' +
        '<div class="login-panel">' +
          '<div class="login-card">' +
            '<div class="login-card__head">' +
              '<h2>Welcome back</h2>' +
              '<p class="muted">Sign in to order a ride, track a delivery or manage KABAZA.</p>' +
            '</div>' +
            (function () {
              var testAccounts = ((window.KBZ_CONFIG || {}).testAccounts || []).filter(function (a) { return a && a.email && a.password; });
              var testModeOn = (window.KBZ_CONFIG || {}).testMode !== false;
              if (testModeOn && testAccounts.length) {
                return '<div class="notice notice--info"><strong>Quick test access</strong>' +
                  '<div class="test-account-grid" style="margin-top:10px">' + testAccounts.map(function (a) {
                    return '<button type="button" class="btn btn--ghost btn--small test-account-btn" data-test-role="' + ui.esc(a.role) + '">' +
                      ui.esc(a.label || a.role) + '</button>';
                  }).join('') + '</div></div>';
              }
              return db.isDemo() ? '<div class="notice notice--info">Demo mode is on. Enter any email and password, then choose a role below to explore the customer app, rider app and admin console.</div>' : '';
            })() +
            '<form id="login-form">' +
              ui.field('Email address', 'email', { type: 'email', placeholder: 'you@example.com', required: true, value: db.isDemo() ? 'customer@kabaza.mw' : '' }) +
              ui.field('Password', 'password', { type: 'password', placeholder: '••••••••', required: true, value: db.isDemo() ? '1234' : '' }) +
              '<div class="role-choice">' +
                '<label><input type="radio" name="role" value="customer" checked><span>Customer</span></label>' +
                '<label><input type="radio" name="role" value="rider"><span>Rider</span></label>' +
                '<label><input type="radio" name="role" value="admin"><span>Admin</span></label>' +
              '</div>' +
              '<button class="btn btn--primary btn--block" type="submit">Sign in</button>' +
            '</form>' +
            '<button class="link-button login-forgot" id="forgot-password">Forgot your password?</button>' +
            '<div class="login-divider"><span>or</span></div>' +
            '<button class="btn btn--ghost btn--block" id="phone-signin">📱 Sign in with phone number</button>' +
            '<button class="btn btn--primary btn--block" id="create-account">Create an account</button>' +
            '<p class="fineprint">Phone-first sign-up — no Gmail needed. By continuing you agree to the ' +
            '<a href="../terms.html" target="_blank" rel="noopener">Terms</a> and ' +
            '<a href="../privacy.html" target="_blank" rel="noopener">Privacy Policy</a>. ' +
            'Alcohol orders require age verification.</p>' +
          '</div>' +
        '</div>' +
      '</div>';

    ui.on(app, 'click', '[data-test-role]', function (e, btn) {
      var role = btn.getAttribute('data-test-role');
      var accounts = ((window.KBZ_CONFIG || {}).testAccounts || []);
      var account = accounts.filter(function (a) { return a.role === role; })[0];
      if (!account) return;
      var form = document.getElementById('login-form');
      if (!form) return;
      form.querySelector('[name="email"]').value = account.email;
      form.querySelector('[name="password"]').value = account.password;
      var radio = form.querySelector('input[name="role"][value="' + role + '"]');
      if (radio) radio.checked = true;
      ui.toast('Test ' + (account.label || role) + ' account filled — tap Sign in', 'success');
    });

    document.getElementById('login-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      var values = ui.formValues(e.target);
      var btn = e.target.querySelector('button[type="submit"]');
      btn.disabled = true;
      btn.textContent = 'Signing in…';
      try {
        session = await db.signIn(values.email, values.password, values.role);
        location.hash = '#/' + (session.profile.role === 'admin' ? 'admin' : session.profile.role === 'rider' ? 'rider' : 'home');
        router.resolve();
        maybePromptLocation();
        ui.toast('Welcome to KABAZA', 'success');
      } catch (err) {
        ui.toast(err.message || 'Could not sign in', 'error');
        btn.disabled = false;
        btn.textContent = 'Sign in';
      }
    });

    document.getElementById('forgot-password').addEventListener('click', function () {
      location.hash = '#/recover';
      router.resolve();
    });

    document.getElementById('create-account').addEventListener('click', function () {
      location.hash = '#/register';
      router.resolve();
    });

    document.getElementById('phone-signin').addEventListener('click', function () {
      ui.formModal('Sign in with your phone',
        ui.field('Mobile number', 'phone', { type: 'tel', required: true, placeholder: '0999 123 456' }) +
        ui.field('Password', 'password', { type: 'password', required: true }),
        '<button class="btn btn--ghost" data-close>Cancel</button>' +
        '<button class="btn btn--primary" data-action="signin">Sign in</button>'
      ).then(async function (result) {
        if (!result || result.action !== 'signin') return;
        var phone = KBZ.auth.normalizePhone(result.values.phone);
        if (!phone) { ui.toast('Enter a valid Malawian number', 'error'); return; }
        try {
          var auth = await postApi('/api/auth/login', { phone: phone, password: result.values.password });
          session = await db.setSessionFromTokens(auth.session.accessToken, auth.session.refreshToken);
          location.hash = '#/' + (session.profile.role === 'admin' ? 'admin' : session.profile.role === 'rider' ? 'rider' : 'home');
          router.resolve();
          maybePromptLocation();
          ui.toast('Welcome to KABAZA', 'success');
        } catch (err) {
          ui.toast(err.message || 'Could not sign in', 'error');
        }
      });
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
      renderShell('services');
      await callView('customer', 'ride', ctx);
    });
    router.add('delivery', async function (ctx) {
      if (!guard(['customer'])) return;
      renderShell('services');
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
    router.add('cart', async function (ctx) {
      if (!guard(['customer'])) return;
      renderShell('services');
      await callView('customer', 'cart', ctx);
    });
    router.add('checkout', async function (ctx) {
      if (!guard(['customer'])) return;
      renderShell('services');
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
      renderShell(role() === 'admin' ? 'admin/orders' : role() === 'rider' ? 'activity' : 'activity');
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
      renderShell('admin');
      await callView('admin', 'dashboard', ctx);
    });
    router.add('admin/manage', async function (ctx) {
      if (!guard(['admin'])) return;
      renderShell('admin/manage');
      await callView('admin', 'manage', ctx);
    });
    router.add('admin/products', async function (ctx) {
      if (!guard(['admin'])) return;
      renderShell('admin/products');
      await callView('admin', 'products', ctx);
    });
    router.add('admin/vendors', async function (ctx) {
      if (!guard(['admin'])) return;
      renderShell('admin/vendors');
      await callView('admin', 'vendors', ctx);
    });
    router.add('admin/orders', async function (ctx) {
      if (!guard(['admin'])) return;
      renderShell('admin/orders');
      await callView('admin', 'orders', ctx);
    });
    router.add('admin/riders', async function (ctx) {
      if (!guard(['admin'])) return;
      renderShell('admin/riders');
      await callView('admin', 'riders', ctx);
    });
    router.add('admin/users', async function (ctx) {
      if (!guard(['admin'])) return;
      renderShell('admin/users');
      await callView('admin', 'users', ctx);
    });
    router.add('admin/zones', async function (ctx) {
      if (!guard(['admin'])) return;
      renderShell('admin/zones');
      await callView('admin', 'zones', ctx);
    });
    router.add('admin/ledger', async function (ctx) {
      if (!guard(['admin'])) return;
      renderShell('admin/ledger');
      await callView('admin', 'ledger', ctx);
    });
    router.add('admin/settings', async function (ctx) {
      if (!guard(['admin'])) return;
      renderShell('admin/settings');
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
      boot.innerHTML = '<div class="brand"><span class="brand__mark">K</span><span class="brand__word" style="color:#fff">KABAZA</span></div>' +
        '<p style="max-width:320px;text-align:center;line-height:1.5;opacity:.9">' + ui.esc(msg) + '</p>' +
        '<button class="btn btn--primary" id="boot-retry" style="margin-top:8px">Retry</button>';
      var btn = document.getElementById('boot-retry');
      if (btn) btn.addEventListener('click', function () { location.reload(); });
    } else {
      var app = document.getElementById('app');
      if (app) app.innerHTML = '<div style="padding:24px;font-family:system-ui"><h2>KABAZA could not start</h2><p>' + ui.esc(msg) + '</p><button onclick="location.reload()">Retry</button></div>';
    }
  }

  async function boot() {
    if (booted) return;
    booted = true;
    try {
      await db.init();
      session = await db.getSession();
      registerRoutes();

      db.subscribe('orders', function () {
        var p = String(location.hash || '');
        if (p.indexOf('orders') > -1 || p.indexOf('rider') > -1 || p.indexOf('admin') > -1) {
          router.resolve();
        }
      });

      if (!session) {
        location.hash = '#/login';
        renderLogin();
      } else {
        if (!location.hash || location.hash === '#/') {
          location.hash = '#/' + (session.profile.role === 'admin' ? 'admin' : session.profile.role === 'rider' ? 'rider' : 'home');
        }
        router.resolve();
      }

      hideBoot();

      // Non-critical work after first paint.
      setTimeout(function () {
        KBZ.payments.resumePending().catch(function (e) {
          console.warn('Pending payment check skipped', e);
        });
        maybePromptLocation();
      }, 150);
    } catch (err) {
      console.error('[KABAZA] boot failed', err);
      showBootError(err);
    }
  }

  function switchRole() {
    ui.modal('Switch role',
      '<p class="muted">Choose which side of KABAZA you want to explore.</p>',
      '<button class="btn btn--ghost" data-action="customer">Customer</button>' +
      '<button class="btn btn--ghost" data-action="rider">Rider</button>' +
      '<button class="btn btn--primary" data-action="admin">Admin</button>'
    ).then(async function (choice) {
      if (!choice) return;
      if (db.isDemo()) {
        session.profile.role = choice;
        await db.updateProfile(session.profile.id, { role: choice });
      } else {
        ui.toast('Ask an admin to change your role', 'error');
        return;
      }
      location.hash = '#/' + (choice === 'admin' ? 'admin' : choice === 'rider' ? 'rider' : 'home');
      router.resolve();
      ui.toast('Switched role', 'success');
    });
  }

  KBZ.app = {
    boot: boot,
    session: function () { return session; },
    setSession: function (s) { session = s; },
    role: role,
    renderShell: renderShell,
    signOut: doSignOut,
    switchRole: switchRole,
    isDemo: function () { return db.isDemo(); }
  };

  window.addEventListener('DOMContentLoaded', boot);
})();
