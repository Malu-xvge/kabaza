// Customer side: home, rides, deliveries, shop, cart, checkout, tracking.
(function () {
  'use strict';

  var KBZ = window.KBZ || (window.KBZ = {});
  var ui = KBZ.ui;
  var db = KBZ.db;
  var router = KBZ.router;
  var pricing = KBZ.pricing;
  var CART_KEY = 'kbz_cart';
  var AGE_KEY = 'kbz_age_verified';
  var LOCATION_KEY = 'kbz_last_location';

  var ICONS = {
    ride: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="5.5" cy="17" r="2.5"/><circle cx="18.5" cy="17" r="2.5"/><path d="M5.5 17l2-6h4l2 3h3l-1 3"/><path d="M7.5 11l1.5-3h3"/><path d="M11.5 14h3"/><path d="M9 8h2"/></svg>',
    delivery: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7h11v8H3z"/><path d="M14 10h4l3 3v2h-7v-5z"/><circle cx="8" cy="18" r="1.5"/><circle cx="18" cy="18" r="1.5"/></svg>',
    food: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3v7M10 3v7M4 3v4a3 3 0 0 0 6 0V3M17 3v18"/><path d="M17 3a3 3 0 0 1 3 3v4h-3"/></svg>',
    groceries: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8V6a6 6 0 1 1 12 0v2"/><path d="M3 8h18l-1 13H4L3 8z"/></svg>',
    drinks: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M6 4h12l-2 16H8L6 4z"/><path d="M8 9h8"/></svg>',
    cart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="19" r="1.5"/><circle cx="18" cy="19" r="1.5"/><path d="M3 4h2l2.5 11h10L20 7H6"/></svg>',
    activity: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3h7l5 5v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h4"/></svg>',
    product: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16v13H4z"/><path d="M8 7V4h8v3"/><path d="M9 12h6"/></svg>',
    prices: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><path d="M15 9.5a3 3 0 0 0-3-1.5c-1.7 0-3 1-3 2.2 0 3 6 1.3 6 4.2 0 1.2-1.3 2.1-3 2.1a3 3 0 0 1-3-1.6M12 6v12"/></svg>',
    location: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s7-6.3 7-11a7 7 0 1 0-14 0c0 4.7 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>',
    chevron: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
    star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5-5.8-3-5.8 3 1.1-6.5L2.6 9.8l6.5-.9L12 3z"/></svg>',
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s7-6.3 7-11a7 7 0 1 0-14 0c0 4.7 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>',
    locate: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 14h10l1-14"/><path d="M10 11v6M14 11v6"/></svg>'
  };

  function main() { return document.getElementById('main'); }

  function cart() {
    try {
      var v = JSON.parse(localStorage.getItem(CART_KEY) || '[]');
      return Array.isArray(v) ? v : [];
    } catch (e) { return []; }
  }

  function saveCart(items) {
    localStorage.setItem(CART_KEY, JSON.stringify(items));
    updateCartBadge();
  }

  function cartCount() {
    return cart().reduce(function (n, i) { return n + Number(i.qty || 0); }, 0);
  }

  function updateCartBadge() {
    var badge = document.getElementById('cart-badge');
    if (!badge) return;
    var n = cartCount();
    badge.textContent = n;
    badge.style.display = n ? 'inline-flex' : 'none';
  }

  function cartTotals() {
    var items = cart();
    var subtotal = items.reduce(function (n, i) { return n + Number(i.price) * Number(i.qty); }, 0);
    var settings = null;
    return db.getSettings().then(function (s) {
      settings = s || {};
      var fee = subtotal >= Number(settings.free_delivery_over || 25000) ? 0 : Number(settings.delivery_fee || 700);
      return { items: items, subtotal: subtotal, fee: fee, total: subtotal + fee, settings: settings };
    });
  }

  function ageVerified() {
    return sessionStorage.getItem(AGE_KEY) === '1';
  }

  function verifyAge() {
    if (ageVerified()) return Promise.resolve(true);
    return ui.modal('Age verification',
      '<div class="notice notice--warn">Alcohol and tobacco products are only sold to people aged 18 and over. A Biker may ask for ID on delivery.</div>' +
      '<label class="check-row"><input type="checkbox" id="age-confirm"> I confirm that I am 18 years or older.</label>',
      '<button class="btn btn--ghost" data-close>Cancel</button>' +
      '<button class="btn btn--primary" data-action="confirm">I am 18+</button>'
    ).then(function (action) {
      if (action !== 'confirm') return false;
      var checked = document.getElementById('age-confirm');
      // checkbox is removed with modal on resolve, so read before close via closure hack below
      return Boolean(window.__kbzAgeChecked);
    });
  }

  // Patch verifyAge to read the checkbox before the modal closes.
  verifyAge = function () {
    if (ageVerified()) return Promise.resolve(true);
    return new Promise(function (resolve) {
      var overlay = ui.el('<div class="modal-overlay"><div class="modal" role="dialog">' +
        '<div class="modal__head"><h3>Age verification</h3><button class="icon-btn" data-no>&times;</button></div>' +
        '<div class="modal__body"><div class="notice notice--warn">Alcohol is only sold to people aged 18 and over. Your Biker may ask for ID on delivery.</div>' +
        '<label class="check-row"><input type="checkbox" id="age-confirm"> I confirm that I am 18 years or older.</label></div>' +
        '<div class="modal__foot"><button class="btn btn--ghost" data-no>Cancel</button>' +
        '<button class="btn btn--primary" data-yes>I am 18+</button></div></div></div>');
      function close(result) {
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
        resolve(result);
      }
      overlay.addEventListener('click', function (e) {
        if (e.target === overlay || e.target.closest('[data-no]')) close(false);
        if (e.target.closest('[data-yes]')) {
          var checked = ui.qs('#age-confirm', overlay).checked;
          if (!checked) { ui.toast('Please confirm your age', 'error'); return; }
          sessionStorage.setItem(AGE_KEY, '1');
          close(true);
        }
      });
      document.body.appendChild(overlay);
    });
  };

  async function addToCart(product) {
    if (product.age_restricted && !(await verifyAge())) return;
    var items = cart();
    var existing = items.filter(function (i) { return i.product_id === product.id; })[0];
    if (existing) existing.qty += 1;
    else items.push({
      product_id: product.id, name: product.name, price: Number(product.price),
      qty: 1, image_url: product.image_url, source: product.source,
      source_label: product.source_label, age_restricted: product.age_restricted
    });
    saveCart(items);
    ui.toast(product.name + ' added to cart', 'success');
  }

  function quickAction(label, icon, action) {
    return '<button class="quick-action" type="button" onclick="' + action + '">' +
      '<span class="quick-action__icon">' + icon + '</span>' +
      '<span>' + ui.esc(label) + '</span>' +
    '</button>';
  }

  function profileIcon(kind) {
    var icons = {
      profile: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21a8 8 0 0 0-16 0"/><circle cx="12" cy="8" r="4"/></svg>',
      shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 3v5c0 5-3 7.5-7 9-4-1.5-7-4-7-9V6l7-3z"/></svg>',
      privacy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><path d="M12 8v4l2.5 2.5"/></svg>',
      food: ICONS.food,
      groceries: ICONS.groceries,
      ride: ICONS.ride,
      logout: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/></svg>'
    };
    return icons[kind] || ICONS.activity;
  }

  function settingsRow(label, sub, href, icon, external) {
    var attrs = external ? ' target="_blank" rel="noopener"' : '';
    return '<a class="settings-row" href="' + href + '"' + attrs + '>' +
      '<span class="settings-row__icon">' + profileIcon(icon) + '</span>' +
      '<span class="settings-row__body"><strong>' + ui.esc(label) + '</strong><small>' + ui.esc(sub) + '</small></span>' +
      '<span class="settings-row__chev">' + ICONS.chevron + '</span>' +
    '</a>';
  }

  function productIcon(p) {
    var name = String(p.name || '').toLowerCase();
    if (name.indexOf('water') > -1 || name.indexOf('coke') > -1 || name.indexOf('fanta') > -1 || name.indexOf('milo') > -1 || name.indexOf('chibuku') > -1) return ICONS.drinks;
    if (name.indexOf('bread') > -1 || name.indexOf('maize') > -1 || name.indexOf('rice') > -1 || name.indexOf('egg') > -1) return ICONS.groceries;
    return ICONS.product;
  }

  function productCard(p, opts) {
    opts = opts || {};
    var showPrice = opts.showPrice !== false;
    var badges = '';
    if (p.age_restricted) badges += '<span class="age-badge">18+</span>';
    if (p.is_featured) badges += '<span class="tag">Best seller</span>';
    return '<article class="product-card">' +
      '<a class="product-card__link" href="#/product/' + ui.esc(p.id) + '" aria-label="' + ui.esc(p.name) + ' details">' +
        '<div class="product-card__img">' +
          (p.image_url ? '<img src="' + ui.esc(p.image_url) + '" alt="">' :
            '<span class="product-card__icon">' + productIcon(p) + '</span>') +
          (badges ? '<div class="product-card__badges">' + badges + '</div>' : '') +
          (Number(p.stock_qty) === 0 && p.source === 'kabaza' ? '<span class="out-badge">Out of stock</span>' : '') +
        '</div>' +
      '</a>' +
      '<div class="product-card__body">' +
        '<a class="product-card__link" href="#/product/' + ui.esc(p.id) + '"><h4>' + ui.esc(p.name) + '</h4></a>' +
        '<span class="product-card__source">' + ui.esc(p.source_label || (p.source === 'partner' ? 'Partner shop' : 'KABAZA')) + '</span>' +
        '<div class="product-card__foot">' +
          '<strong class="product-card__price">' + (showPrice ? ui.money(p.price) : 'Call / negotiate') + '</strong>' +
          '<button class="product-add" data-add="' + ui.esc(p.id) + '" aria-label="Add ' + ui.esc(p.name) + ' to cart">+</button>' +
        '</div>' +
      '</div>' +
    '</article>';
  }

  function activeOrderCard(order) {
    return '<a class="active-order active-order--uber" href="#/orders/' + ui.esc(order.id) + '">' +
      '<div class="active-order__top"><span class="live-dot"></span><strong>' +
        (order.kind === 'ride' ? 'Ride in progress' : order.kind === 'delivery' ? 'Delivery in progress' : 'Order in progress') +
      '</strong>' + ui.statusPill(order.status) + '</div>' +
      '<div class="active-order__route">' +
        '<div><span class="dot"></span>' + ui.esc(order.pickup_address || 'Pickup') + '</div>' +
        '<div><span class="dot"></span>' + ui.esc(order.dropoff_address || 'Destination') + '</div>' +
      '</div>' +
      '<div class="active-order__foot"><span>Tap to track live</span><span class="bottom-nav__icon">' + ICONS.chevron + '</span></div>' +
    '</a>';
  }

  function readSavedLocation() {
    try { var v = JSON.parse(localStorage.getItem(LOCATION_KEY) || 'null'); return v && typeof v.lat === 'number' ? v : null; } catch (e) { return null; }
  }
  function saveLocation(pos) { try { localStorage.setItem(LOCATION_KEY, JSON.stringify(pos)); } catch (e) {} }
  async function captureLocation(statusId) {
    var el = statusId ? document.getElementById(statusId) : null;
    if (el) el.textContent = 'Reading your location?';
    var res = (KBZ.permissions && KBZ.permissions.requestLocation)
      ? await KBZ.permissions.requestLocation({ highAccuracy: true })
      : null;
    if (!res || !res.granted || typeof res.lat !== 'number') {
      if (el) el.textContent = 'Location permission needed. Turn on location and try again.';
      return null;
    }
    var out = { lat: res.lat, lng: res.lng, accuracy: res.accuracy || null };
    saveLocation(out);
    try { localStorage.setItem('kbz_last_location', JSON.stringify(out)); } catch (e) {}
    if (el) el.textContent = 'Location ready (' + out.lat.toFixed(4) + ', ' + out.lng.toFixed(4) + ').';
    return out;
  }

  function locationGranted() {
    if (readSavedLocation()) return true;
    return Boolean(KBZ.permissions && KBZ.permissions.alreadyPrompted && KBZ.permissions.alreadyPrompted());
  }

  function featuredSection(products, showPrice) {
    if (!products || !products.length) return '';
    return '<h2 class="section-title">Best sellers</h2>' +
      '<div class="carousel">' + products.slice(0, 10).map(function (p) {
        return productCard(p, { showPrice: showPrice });
      }).join('') + '</div>';
  }

  // ------------------------------------------------------------------- home
  async function home(ctx, session) {
    // Render instantly with cached/default data, then refresh in background.
    var cachedProducts = [];
    try { cachedProducts = JSON.parse(localStorage.getItem('kbz_cache_products') || '[]') || []; } catch (e) {}
    var settings = {};
    try { settings = JSON.parse(localStorage.getItem('kbz_cache_settings') || '{}') || {}; } catch (e) {}
    var fixedPrices = [];
    try { fixedPrices = JSON.parse(localStorage.getItem('kbz_cache_fixed_prices') || '[]') || []; } catch (e) {}
    if (!fixedPrices.length && pricing.DEFAULT_ROUTES) fixedPrices = pricing.DEFAULT_ROUTES;

    function renderHome(state) {
      var showRidePrices = pricing.ridePricesVisible(state.settings);
      var showProductPrices = pricing.productPricesVisible(state.settings);
      var loc = readSavedLocation();
      var granted = locationGranted();
      var active = (state.orders || []).filter(function (o) {
        return ['pending', 'accepted', 'arriving', 'picked_up', 'in_transit'].indexOf(o.status) > -1;
      })[0];

      main().innerHTML =
        '<div class="page uber-page">' +
          '<div class="home-top">' +
            '<button class="location-row" id="home-location" type="button">' +
              '<span class="location-row__dot"></span>' +
              '<span>' + (loc ? 'Current location' : 'Choose location') + '</span>' +
              '<span class="bottom-nav__icon">' + ICONS.chevron + '</span>' +
            '</button>' +
            '<a class="home-cart" href="#/cart" aria-label="Open cart">' + ICONS.cart +
              '<span class="cart-badge" id="cart-badge">0</span>' +
            '</a>' +
          '</div>' +
          '<button class="search-hero" id="home-search" type="button">' +
            '<span class="search-hero__icon">' + ICONS.search + '</span>' +
            '<span class="search-hero__text">Where to?</span>' +
            '<span class="search-hero__pill"><span class="location-row__dot"></span> Now</span>' +
          '</button>' +
          (!showRidePrices ? pricing.hiddenFareHtml(state.settings, 'ride') : '') +
          (!granted ?
            '<div class="location-permission">' +
              '<span class="bottom-nav__icon">' + ICONS.location + '</span>' +
              '<p>Allow location for accurate pickup and fares.</p>' +
              '<button class="btn btn--small btn--ghost" id="home-allow-location" type="button">Allow</button>' +
            '</div>' : '') +
          (active ? activeOrderCard(active) : '') +
          '<h2 class="section-title">For you</h2>' +
          '<div class="home-tiles">' +
            homeTile('ride', 'Ride', ICONS.ride) +
            homeTile('delivery', 'Delivery', ICONS.delivery) +
            homeTile('shop/grocery', 'Groceries', ICONS.groceries) +
          '</div>' +
          featuredSection(state.featured, showProductPrices) +
        '</div>';

      var searchBtn = document.getElementById('home-search');
      if (searchBtn) searchBtn.addEventListener('click', function () { router.go('ride'); });
      var locationBtn = document.getElementById('home-location');
      if (locationBtn) locationBtn.addEventListener('click', function () { router.go('ride'); });
      var allowBtn = document.getElementById('home-allow-location');
      if (allowBtn) allowBtn.addEventListener('click', async function () {
        var got = await captureLocation();
        if (got) { ui.toast('Location saved', 'success'); renderHome(state); }
      });
      wireProducts();
      updateCartBadge();
      renderFloatingCart();
    }

    var state = {
      orders: [], settings: settings, fixedPrices: fixedPrices,
      featured: cachedProducts.filter(function (p) { return p.is_featured; })
    };
    renderHome(state);

    Promise.all([
      db.listOrders({ customerId: session.user.id }).catch(function () { return []; }),
      db.getSettings().catch(function () { return settings || {}; }),
      db.listFixedPrices().catch(function () { return fixedPrices || []; }),
      db.listFeaturedProducts(10).catch(function () { return []; })
    ]).then(function (res) {
      state.orders = res[0] || [];
      state.settings = res[1] || settings || {};
      state.fixedPrices = (res[2] && res[2].length ? res[2] : (pricing.DEFAULT_ROUTES || fixedPrices || []));
      state.featured = res[3] || [];
      try { localStorage.setItem('kbz_cache_settings', JSON.stringify(state.settings)); } catch (e) {}
      try { localStorage.setItem('kbz_cache_fixed_prices', JSON.stringify(state.fixedPrices)); } catch (e) {}
      renderHome(state);
    }).catch(function (e) { console.warn('home refresh failed', e); });
  }

  function renderFloatingCart() {
    var existing = document.getElementById('floating-cart');
    var n = cartCount();
    if (!n) { if (existing) existing.remove(); return; }
    var total = cart().reduce(function(sum,i){ return sum + Number(i.price||0)*Number(i.qty||0); }, 0);
    var html = '<a class="floating-cart" id="floating-cart" href="#/cart">' +
      '<span>View cart · ' + n + ' item' + (n === 1 ? '' : 's') + ' · ' + ui.money(total) + '</span>' +
      '<span class="bottom-nav__icon">' + ICONS.chevron + '</span>' +
    '</a>';
    if (existing) { existing.outerHTML = html; return; }
    var host = document.querySelector('.page') || main();
    if (host) host.insertAdjacentHTML('beforeend', html);
  }
  function homeTile(path, label, icon) {
    return '<a class="home-tile" href="#/' + path + '">' +
      '<span class="home-tile__icon">' + icon + '</span>' +
      '<span class="home-tile__label">' + ui.esc(label) + '</span>' +
    '</a>';
  }

  function wireProducts() {
    ui.on(main(), 'click', '[data-add]', async function (e, btn) {
      var p = await db.getProduct(btn.getAttribute('data-add'));
      if (p) await addToCart(p);
    });
  }

  // ----------------------------------------------- ride & delivery ordering
  function mapEmbedHTML(originLabel, destLabel, originLatLng, destLatLng) {
    var src = '';
    if (originLatLng && destLatLng && typeof originLatLng.lat === 'number' && typeof destLatLng.lat === 'number') {
      src = 'https://www.google.com/maps?saddr=' + encodeURIComponent(originLatLng.lat + ',' + originLatLng.lng) + '&daddr=' + encodeURIComponent(destLatLng.lat + ',' + destLatLng.lng) + '&output=embed';
    } else if (destLatLng && typeof destLatLng.lat === 'number') {
      src = 'https://www.google.com/maps?q=' + encodeURIComponent(destLatLng.lat + ',' + destLatLng.lng) + '&z=14&output=embed';
    } else {
      var q = destLabel || originLabel || 'Your destination';
      src = 'https://www.google.com/maps?q=' + encodeURIComponent(q) + '&z=13&output=embed';
    }
    return '<div class="map-card map-card--google"><iframe class="google-map" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="' + src + '"></iframe></div>';
  }

  function allDestinations(fixedPrices, zones) {
    var list = [];
    (fixedPrices || []).forEach(function (r) {
      list.push({ id: 'route:' + r.id, label: r.to, sub: r.from, lat: r.lat, lng: r.lng, price: Number(r.price||0), kind:'route', raw:r });
    });
    (zones || []).forEach(function (z) {
      if (typeof z.center_lat === 'number' && typeof z.center_lng === 'number') {
        list.push({ id: 'zone:' + z.id, label: z.name, sub: 'Zone', lat: z.center_lat, lng: z.center_lng, price: 0, kind:'zone', raw:z });
      }
    });
    // de-dupe by label
    var seen = {};
    return list.filter(function (x) {
      var k = String(x.label||'').toLowerCase().trim();
      if (!k || seen[k]) return false;
      seen[k] = true;
      return true;
    });
  }

  function orderForm(kind, zones, settings, fixedPrices) {
    var isRide = kind === 'ride';
    var sset = pricing.normalizeSettings(settings);
    var showPrice = pricing.ridePricesVisible(settings);
    var saved = readSavedLocation();
    var dests = allDestinations(fixedPrices, zones);
    var destOptions = '<option value="">Select destination</option>' + dests.map(function (d) {
      return '<option value="' + ui.esc(d.id) + '">' + ui.esc(d.label) + '</option>';
    }).join('');

    return '<div class="page uber-page booking-page">' +
      '<div class="booking-topbar">' +
        '<a href="#/home" class="booking-back" aria-label="Back">' + ICONS.back + '</a>' +
        '<h1 class="booking-topbar__title">' + (isRide ? 'Plan your ride' : 'Plan your delivery') + '</h1>' +
        '<span class="booking-topbar__spacer"></span>' +
      '</div>' +
      '<form id="book-form" class="book-form">' +
        '<div class="booking-card booking-card--inputs">' +
          '<div class="location-input-card">' +
            '<div class="location-input-card__rail">' +
              '<span class="location-input-card__dot"></span>' +
              '<span class="location-input-card__line"></span>' +
              '<span class="location-input-card__square"></span>' +
            '</div>' +
            '<div class="location-input-card__fields">' +
              '<label class="location-input-row">' +
                '<span class="location-input-row__label">Pickup</span>' +
                '<input class="location-input-row__input" name="pickup_address" placeholder="Your pickup location" required value="' + ui.esc(saved ? 'My current location' : '') + '">' +
              '</label>' +
              '<div class="location-input-card__divider"></div>' +
              '<label class="location-input-row">' +
                '<span class="location-input-row__label">Destination</span>' +
                '<input class="location-input-row__input" id="dropoff-input" name="dropoff_address" placeholder="Where are you going?" required>' +
                '<button type="button" class="location-input-row__clear" id="clear-destination" aria-label="Clear destination">&times;</button>' +
              '</label>' +
            '</div>' +
          '</div>' +
          '<div class="booking-quick-actions">' +
            '<button type="button" class="booking-quick-action" id="use-location">' +
              '<span class="booking-quick-action__icon">' + ICONS.locate + '</span>' +
              '<span class="booking-quick-action__text">Use my location</span>' +
            '</button>' +
            '<button type="button" class="booking-quick-action" id="pick-on-map">' +
              '<span class="booking-quick-action__icon">' + ICONS.pin + '</span>' +
              '<span class="booking-quick-action__text">Set location on map</span>' +
            '</button>' +
            '<label class="booking-quick-action booking-quick-action--select">' +
              '<span class="booking-quick-action__icon">' + ICONS.search + '</span>' +
              '<span class="booking-quick-action__text">Popular destinations</span>' +
              '<select class="booking-quick-action__select" name="destination_id" id="destination-id">' + destOptions + '</select>' +
              '<span class="booking-quick-action__chev">' + ICONS.chevron + '</span>' +
            '</label>' +
          '</div>' +
          '<small id="location-status" class="muted booking-location-status">' + (saved ? 'Location ready. You can refresh it.' : 'Allow location so we can calculate your trip.') + '</small>' +
        '</div>' +

        '<div class="booking-card">' +
          '<div class="profile-card__head"><h3>Trip details</h3></div>' +
          ui.field({ label: 'Phone number', name: 'phone', placeholder: '+265...', required: true, value: (KBZ.app.session() && KBZ.app.session().profile && KBZ.app.session().profile.phone) || '' }) +
          (!isRide ? '<div class="form-grid">' + ui.field({ label: 'What are you sending?', name: 'notes', type: 'textarea', placeholder: 'e.g. documents, parcel' }) + ui.field({ label: 'Parcel size', name: 'parcel_size', type: 'select', options: ['Small', 'Medium', 'Large'] }) + '</div>' : '') +
        '</div>' +

        '<div class="booking-card">' +
          '<div class="profile-card__head"><h3>Map & estimate</h3><span class="pill">Fixed prices</span></div>' +
          (!showPrice ? pricing.hiddenFareHtml(settings, 'ride') : '') +
          '<div id="map-card">' + mapEmbedHTML('Pickup', 'Your destination', saved, null) + '</div>' +
          '<p class="fineprint" id="fare-note">' + (showPrice ? 'Estimate updates based on your pickup and destination.' : 'Prices are hidden right now. You can still request and confirm by call.') + '</p>' +
          '<div class="booking-fare-inline" id="fare-notice"><span class="booking-fare-inline__label">Estimated fare</span><strong class="booking-fare-inline__value" id="fare-output">' + (showPrice ? 'Select destination' : 'Call / negotiate') + '</strong><small class="muted" id="fare-sub">Based on pickup and destination.</small></div>' +
        '</div>' +

        '<div class="booking-bottom" id="booking-bottom">' +
          '<button class="cta-black" type="submit">' + (isRide ? 'Request ride' : 'Request delivery') + '</button>' +
          '<p class="fineprint booking-footnote">Cash or mobile money after confirmation.</p>' +
        '</div>' +
      '</form></div>';
  }

  async function wireBooking(kind, zones, session, settings, fixedPrices) {
    var form = document.getElementById('book-form');
    var dests = allDestinations(fixedPrices, zones);
    var showPrice = pricing.ridePricesVisible(settings);
    var currentLocation = readSavedLocation();
    var selectedDest = null;

    function getDest() {
      var id = (form.querySelector('[name="destination_id"]') || {}).value || '';
      return dests.filter(function (d) { return d.id === id; })[0] || null;
    }

    function updateFare() {
      var dest = getDest();
      selectedDest = dest;
      var pickupLabel = (form.querySelector('[name="pickup_address"]') || {}).value || 'Pickup';
      var dropoffInput = form.querySelector('[name="dropoff_address"]');
      if (dest && dropoffInput && !dropoffInput.value.trim()) dropoffInput.value = dest.label;
      if (dest && dropoffInput && dropoffInput.value.trim() === dest.label) {
        // keep synced
      }
      var map = document.getElementById('map-card');
      if (map) map.innerHTML = mapEmbedHTML(pickupLabel, (dropoffInput && dropoffInput.value) || (dest && dest.label) || 'Your destination', currentLocation, dest && typeof dest.lat === 'number' ? {lat:dest.lat,lng:dest.lng} : null);

      var fare = 0;
      var note = 'Select a destination to see an estimate.';
      if (dest && dest.kind === 'route' && dest.price > 0 && !currentLocation) {
        // fallback to known fixed route price if location unavailable
        fare = dest.price;
        note = 'Estimate based on selected route.';
      } else if (currentLocation && dest && typeof dest.lat === 'number') {
        var km = pricing.haversineKm(currentLocation.lat, currentLocation.lng, dest.lat, dest.lng);
        fare = pricing.estimateFare(settings, km);
        note = 'Estimate based on your pickup and destination.';
      } else if (currentLocation && !dest) {
        note = 'Choose a destination to calculate your trip.';
      } else if (!currentLocation && dest) {
        fare = dest.price || 0;
        note = 'Allow location for a pickup-based estimate.';
      }

      var out = document.getElementById('fare-output');
      var sub = document.getElementById('fare-sub');
      var fareNote = document.getElementById('fare-note');
      if (out) out.textContent = showPrice ? (fare > 0 ? ui.money(fare) : 'Select destination') : 'Call / negotiate';
      if (sub) sub.textContent = note;
      if (fareNote) fareNote.textContent = showPrice ? note : 'Prices are hidden right now. You can still request and confirm by call.';
      return { fare: fare, dest: dest };
    }

    var useLocationBtn = document.getElementById('use-location');
    if (useLocationBtn) useLocationBtn.addEventListener('click', async function () {
      currentLocation = await captureLocation('location-status');
      if (currentLocation) {
        var pickup = form.querySelector('[name="pickup_address"]');
        if (pickup && !pickup.value) pickup.value = 'My current location';
      }
      updateFare();
    });

    form.addEventListener('change', function (e) {
      if (e.target && e.target.name === 'destination_id') {
        var dest = getDest();
        var dropoff = form.querySelector('[name="dropoff_address"]');
        if (dest && dropoff) dropoff.value = dest.label;
      }
      updateFare();
    });
    form.addEventListener('input', function (e) {
      if (e.target && (e.target.name === 'dropoff_address' || e.target.name === 'pickup_address')) {
        // when typing custom dropoff, keep selectedDest only if name matches
        var dest = getDest();
        var dropoff = form.querySelector('[name="dropoff_address"]');
        if (dest && dropoff && dropoff.value.trim().toLowerCase() !== String(dest.label).toLowerCase().trim()) {
          // keep dest selection but don't force; price will still use selected dest coords
        }
        updateFare();
      }
    });

    var clearDestBtn = document.getElementById('clear-destination');
    if (clearDestBtn) clearDestBtn.addEventListener('click', function () {
      var dropoff = form.querySelector('[name="dropoff_address"]');
      var destSel = form.querySelector('[name="destination_id"]');
      if (dropoff) { dropoff.value = ''; dropoff.focus(); }
      if (destSel) destSel.value = '';
      updateFare();
    });

    var mapBtn = document.getElementById('pick-on-map');
    if (mapBtn) mapBtn.addEventListener('click', openMapPicker);

    function openMapPicker() {
      var existing = document.querySelector('.map-picker');
      if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
      var pickupField = form.querySelector('[name="pickup_address"]');
      var overlay = ui.el('<div class="map-picker" role="dialog" aria-modal="true" aria-label="Set pickup on map">' +
        '<div class="map-picker__canvas">' + mapEmbedHTML('Pickup', 'Your destination', currentLocation, null) + '</div>' +
        '<button type="button" class="map-picker__back" data-picker-close aria-label="Back">' + ICONS.back + '</button>' +
        '<span class="map-picker__pin">' + ICONS.pin + '</span>' +
        '<button type="button" class="map-picker__locate" id="picker-locate" aria-label="Use my location">' + ICONS.locate + '</button>' +
        '<div class="map-picker__loading" id="picker-loading" hidden></div>' +
        '<div class="map-picker__sheet">' +
          '<div class="sheet-handle"></div>' +
          '<p class="eyebrow">Set pickup</p>' +
          '<h2>Where are you?</h2>' +
          '<p class="muted" id="picker-status">Centre the pin on your pickup point.</p>' +
          '<label class="field"><span>Pickup address</span><input class="input" id="picker-address" value="' + ui.esc((pickupField && pickupField.value) || 'My current location') + '"></label>' +
          '<button type="button" class="cta-black" id="picker-confirm">Confirm pickup</button>' +
        '</div>' +
      '</div>');
      document.body.appendChild(overlay);
      var loading = overlay.querySelector('#picker-loading');
      var status = overlay.querySelector('#picker-status');
      var address = overlay.querySelector('#picker-address');
      var canvas = overlay.querySelector('.map-picker__canvas');

      overlay.addEventListener('click', function (e) {
        if (e.target.closest('[data-picker-close]')) closePicker();
      });
      overlay.querySelector('#picker-locate').addEventListener('click', async function () {
        loading.hidden = false;
        status.textContent = 'Finding your location...';
        var loc = await captureLocation('picker-status');
        loading.hidden = true;
        if (loc) {
          currentLocation = loc;
          canvas.innerHTML = mapEmbedHTML('Pickup', 'Your destination', loc, null);
          if (!address.value) address.value = 'My current location';
        }
      });
      overlay.querySelector('#picker-confirm').addEventListener('click', function () {
        if (pickupField) pickupField.value = (address.value || '').trim() || 'My current location';
        if (currentLocation) saveLocation(currentLocation);
        closePicker();
        updateFare();
        openOptionSheet();
      });
      function closePicker() { if (overlay.parentNode) overlay.parentNode.removeChild(overlay); }
      address.focus();
    }

    function openOptionSheet() {
      var existing = document.querySelector('.option-sheet');
      if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
      var fareText = (document.getElementById('fare-output') || {}).textContent || '';
      var label = kind === 'ride' ? 'Request ride' : 'Request delivery';
      var overlay = ui.el('<div class="option-sheet" role="dialog" aria-modal="true" aria-label="Confirm ride">' +
        '<div class="option-sheet__backdrop" data-option-close></div>' +
        '<div class="option-sheet__panel">' +
          '<div class="sheet-handle"></div>' +
          '<p class="eyebrow">Choose option</p>' +
          '<h2>' + (kind === 'ride' ? 'Ready to ride' : 'Ready to send') + '</h2>' +
          '<div class="option-row">' +
            '<span class="option-row__icon">' + (kind === 'ride' ? ICONS.ride : ICONS.delivery) + '</span>' +
            '<span class="option-row__body"><strong>' + (kind === 'ride' ? 'Standard boda' : 'Parcel delivery') + '</strong><small>Confirm details with your Biker after pickup</small></span>' +
            '<strong class="option-row__fare">' + ui.esc(fareText) + '</strong>' +
          '</div>' +
          '<button type="button" class="cta-black" id="option-request">' + label + '</button>' +
          '<button type="button" class="btn btn--ghost btn--block" data-option-close>Back to details</button>' +
        '</div>' +
      '</div>');
      document.body.appendChild(overlay);
      overlay.addEventListener('click', function (e) {
        if (e.target.closest('[data-option-close]')) {
          if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
        }
      });
      overlay.querySelector('#option-request').addEventListener('click', function () {
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
        if (form.requestSubmit) form.requestSubmit();
        else form.dispatchEvent(new Event('submit', { cancelable: true }));
      });
    }

    // Auto-capture location when permission was previously granted.
    if (!currentLocation && navigator.permissions && navigator.permissions.query) {
      try {
        navigator.permissions.query({ name: 'geolocation' }).then(function (p) {
          if (p && p.state === 'granted') return captureLocation('location-status').then(function (loc) { if (loc) { currentLocation = loc; updateFare(); } });
        }).catch(function(){});
      } catch (e) {}
    }
    updateFare();

    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      var v = ui.formValues(form);
      var btn = form.querySelector('button[type="submit"]');
      btn.disabled = true; btn.textContent = 'Finding a Biker...';
      try {
        var calc = updateFare();
        var dest = calc.dest;
        var fare = calc.fare || 0;
        // if fixed route selected but no location, allow fixed route price
        if (!fare && dest && dest.price) fare = dest.price;
        if (showPrice && fare <= 0) {
          throw new Error('Select a destination or allow location so we can calculate the estimate.');
        }
        var pickupLat = (currentLocation && currentLocation.lat) || null;
        var pickupLng = (currentLocation && currentLocation.lng) || null;
        var dropLat = (dest && typeof dest.lat === 'number') ? dest.lat : null;
        var dropLng = (dest && typeof dest.lng === 'number') ? dest.lng : null;
        var km = (pickupLat != null && dropLat != null) ? pricing.haversineKm(pickupLat, pickupLng, dropLat, dropLng) : 1;

        var order = await db.createOrder({
          customer_id: session.user.id, kind: kind, status: 'pending',
          pickup_address: v.pickup_address, dropoff_address: v.dropoff_address,
          pickup_lat: pickupLat, pickup_lng: pickupLng,
          dropoff_lat: dropLat, dropoff_lng: dropLng,
          distance_km: Number(km || 1), subtotal: fare, delivery_fee: 0, total: fare,
          payment_method: 'cash', payment_status: 'unpaid',
          notes: [v.phone && ('Phone: ' + v.phone), v.parcel_size && ('Size: ' + v.parcel_size), v.notes, dest ? ('Destination: ' + dest.label) : '', !showPrice ? 'PRICE HIDDEN: negotiate/call before trip' : ''].filter(Boolean).join(' · ')
        });
        await db.appendLedger({ entity_type: 'order', entity_id: order.id, event_type: 'order_placed', payload: { kind: kind, total: fare, pickup: v.pickup_address, dropoff: v.dropoff_address }, actor_id: session.user.id });
        ui.toast(kind === 'ride' ? 'Ride requested' : 'Delivery requested', 'success');
        router.go('orders/' + order.id);
      } catch (err) {
        ui.toast(err.message || 'Could not place request', 'error');
        btn.disabled = false; btn.textContent = kind === 'ride' ? 'Request ride' : 'Request delivery';
      }
    });
  }

  async function ride(ctx, session) {
    var zones = await db.listZones();
    var settings = await db.getSettings();
    var fixedPrices = await db.listFixedPrices();
    if (!fixedPrices.length && pricing.DEFAULT_ROUTES) fixedPrices = pricing.DEFAULT_ROUTES;
    main().innerHTML = orderForm('ride', zones, settings, fixedPrices);
    await wireBooking('ride', zones, session, settings, fixedPrices);
  }

  async function delivery(ctx, session) {
    var zones = await db.listZones();
    var settings = await db.getSettings();
    var fixedPrices = await db.listFixedPrices();
    if (!fixedPrices.length && pricing.DEFAULT_ROUTES) fixedPrices = pricing.DEFAULT_ROUTES;
    main().innerHTML = orderForm('delivery', zones, settings, fixedPrices);
    await wireBooking('delivery', zones, session, settings, fixedPrices);
  }

  async function priceCheck(ctx, session) {
    var zones = await db.listZones();
    var settings = await db.getSettings();
    var fixedPrices = await db.listFixedPrices();
    if (!fixedPrices.length && pricing.DEFAULT_ROUTES) fixedPrices = pricing.DEFAULT_ROUTES;
    var showPrice = pricing.ridePricesVisible(settings);
    var dests = allDestinations(fixedPrices, zones);
    var saved = readSavedLocation();
    main().innerHTML =
      '<div class="page uber-page booking-page">' +
        '<div class="page-head"><a href="#/services" class="back-link">' + ICONS.back + ' Services</a><h1 class="booking-title">Calculate price</h1><p class="muted">Use your location and destination to get an estimate.</p></div>' +
        '<div class="card booking-card">' +
          '<div class="location-tools"><button type="button" class="btn btn--primary btn--small" id="pc-use-location">Use my location</button><small id="pc-location-status" class="muted">' + (saved ? 'Location ready.' : 'Location needed for estimate.') + '</small></div>' +
          '<label class="field"><span>Destination</span><select class="input" id="pc-destination"><option value="">Select destination</option>' + dests.map(function(d){ return '<option value="'+ui.esc(d.id)+'">'+ui.esc(d.label)+'</option>'; }).join('') + '</select></label>' +
          ui.field({ label: 'Or type destination name', name: 'pc_dest_text', placeholder: 'e.g. Lakeside Hotel', value: '' }) +
        '</div>' +
        '<div class="card booking-card"><div class="profile-card__head"><h3>Map</h3></div><div id="pc-map">' + mapEmbedHTML('My location', 'Your destination', saved, null) + '</div></div>' +
        '<div class="card booking-card"><div class="profile-card__head"><h3>Estimate</h3></div>' +
          (!showPrice ? pricing.hiddenFareHtml(settings, 'ride') : '<div class="booking-fare-box"><small>Estimated fare</small><strong id="pc-fare">Select destination</strong><small class="muted" id="pc-note">Based on your pickup location and destination.</small></div>') +
          '<div class="bottom-cta-bar"><a class="cta-black" href="#/ride" id="pc-request">Request ride</a></div>' +
        '</div>' +
      '</div>';

    var currentLocation = saved;
    function getDest(){ var id = (document.getElementById('pc-destination')||{}).value || ''; return dests.filter(function(d){ return d.id===id; })[0] || null; }
    function refresh(){
      var dest = getDest();
      var text = (document.querySelector('[name=pc_dest_text]')||{}).value || '';
      var label = (dest && dest.label) || text || 'Your destination';
      var map = document.getElementById('pc-map');
      if (map) map.innerHTML = mapEmbedHTML('My location', label, currentLocation, dest && typeof dest.lat==='number' ? {lat:dest.lat,lng:dest.lng} : null);
      var fareEl = document.getElementById('pc-fare');
      var noteEl = document.getElementById('pc-note');
      var fare = 0;
      if (currentLocation && dest && typeof dest.lat==='number') fare = pricing.estimateFare(settings, pricing.haversineKm(currentLocation.lat,currentLocation.lng,dest.lat,dest.lng));
      else if (!currentLocation && dest && dest.price) fare = dest.price;
      if (fareEl) fareEl.textContent = fare > 0 ? ui.money(fare) : 'Select destination';
      if (noteEl) noteEl.textContent = !currentLocation ? 'Allow location for a pickup-based estimate.' : (dest ? 'Estimate based on your pickup and destination.' : 'Choose a destination to calculate your trip.');
      try { localStorage.setItem('kbz_price_check_dest', JSON.stringify({destId: dest && dest.id, text:text})); } catch(e) {}
    }
    document.getElementById('pc-use-location').addEventListener('click', async function(){
      currentLocation = await captureLocation('pc-location-status');
      refresh();
    });
    document.getElementById('pc-destination').addEventListener('change', function(e){
      var dest = getDest();
      var t = document.querySelector('[name=pc_dest_text]');
      if (dest && t) t.value = dest.label;
      refresh();
    });
    var txt = document.querySelector('[name=pc_dest_text]');
    if (txt) txt.addEventListener('input', refresh);
    refresh();
  }


  // ------------------------------------------------------------------- shop
  async function shop(ctx, session) {
    var categories = await db.listCategories();
    var slug = ctx.params.category || '';
    var activeCat = categories.filter(function (c) { return c.slug === slug; })[0];
    if (slug === 'grocery') activeCat = { name: 'Groceries', slug: 'grocery' };
    var settings = await db.getSettings().catch(function(){ return {}; });
    var showProductPrices = pricing.productPricesVisible(settings);
    var query = String((ctx.query && ctx.query.q) || '');
    var products;
    if (slug === 'grocery') {
      var all = await db.listProducts({ q: query || undefined, activeOnly: true });
      var groceryCat = categories.filter(function (c) { return c.slug === 'grocery'; })[0];
      var foodCat = categories.filter(function (c) { return c.slug === 'food'; })[0];
      products = all.filter(function (p) {
        var cid = p.category_id || p.category;
        return (groceryCat && cid === groceryCat.id) || (foodCat && cid === foodCat.id) || String(p.category_slug || p.category || '').toLowerCase() === 'grocery' || String(p.category_slug || p.category || '').toLowerCase() === 'food';
      });
    } else {
      products = await db.listProducts({ categorySlug: slug || undefined, q: query || undefined, activeOnly: true });
    }
    var featured = await db.listFeaturedProducts(10).catch(function () { return []; });

    main().innerHTML =
      '<div class="page page--shop uber-page">' +
        '<div class="shop-head">' +
          '<div><a href="#/services" class="back-link">' + ICONS.back + ' Services</a><p class="eyebrow">KABAZA store</p><h1>' + (activeCat ? ui.esc(activeCat.name) : 'Shopping') + '</h1>' +
          '<p class="muted">Choose a category or search for what you need.</p></div>' +
          '<a href="#/cart" class="cart-link">Cart <span class="cart-badge" id="cart-badge">' + cartCount() + '</span></a>' +
        '</div>' +
        '<div class="search-bar search-bar--shop"><input class="input" id="product-search" placeholder="Search groceries, food, drinks..." value="' + ui.esc(query) + '">' +
          '<button class="btn btn--primary" id="search-btn">Search</button></div>' +
        '<div class="category-chips">' +
          chip('#/shop', 'All', !slug) +
          categories.map(function (c) {
            return chip('#/shop/' + ui.esc(c.slug), ui.esc(c.name), slug === c.slug);
          }).join('') +
        '</div>' +
        featuredSection(featured, showProductPrices) +
        (!showProductPrices ? '<div class="notice notice--warn"><strong>Product prices hidden.</strong> You can still browse and order. <a href="#/prices">View fixed price list</a></div>' : '') +
        '<div class="product-grid" id="product-grid">' +
          (products.length ? products.map(function(p){ return productCard(p, { showPrice: showProductPrices }); }).join('') : ui.empty('Nothing found', 'Try another category or search.')) +
        '</div>' +
      '</div>';

    wireProducts();
    renderFloatingCart();
    updateCartBadge();

    function runSearch() {
      var q = (ui.qs('#product-search').value || '').trim();
      var base = '#/shop' + (slug ? '/' + slug : '');
      location.hash = q ? (base + '?q=' + encodeURIComponent(q)) : base;
    }
    var searchBtn = document.getElementById('search-btn');
    if (searchBtn) searchBtn.addEventListener('click', runSearch);
    var searchInput = document.getElementById('product-search');
    if (searchInput) searchInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') runSearch();
    });
  }

  function chip(href, label, active) {
    return '<a href="' + href + '" class="chip ' + (active ? 'is-active' : '') + '">' + label + '</a>';
  }

  // -------------------------------------------------------- product detail
  async function productDetail(ctx, session) {
    var p = await db.getProduct(ctx.params.id);
    if (!p) {
      main().innerHTML = '<div class="page"><a href="#/shop" class="back-link">' + ICONS.back + ' Shop</a>' +
        ui.empty('Product not found', 'It may have been removed.', '<a class="btn btn--primary" href="#/shop">Back to shop</a>') + '</div>';
      return;
    }
    var settings = await db.getSettings().catch(function () { return {}; });
    var showPrice = pricing.productPricesVisible(settings);
    var badges = '';
    if (p.age_restricted) badges += '<span class="age-badge">18+</span>';
    if (p.is_featured) badges += '<span class="tag">Best seller</span>';

    main().innerHTML =
      '<div class="page product-detail-page">' +
        '<a href="#/shop" class="back-link">' + ICONS.back + ' Shop</a>' +
        '<div class="product-detail__media">' +
          (p.image_url ? '<img src="' + ui.esc(p.image_url) + '" alt="">' :
            '<span class="product-card__icon">' + productIcon(p) + '</span>') +
          (badges ? '<div class="product-card__badges">' + badges + '</div>' : '') +
        '</div>' +
        '<h1>' + ui.esc(p.name) + '</h1>' +
        '<p class="product-card__source">' + ui.esc(p.source_label || (p.source === 'partner' ? 'Partner shop' : 'KABAZA')) + '</p>' +
        '<p class="product-detail__price">' + (showPrice ? ui.money(p.price) : 'Call / negotiate') + '</p>' +
        (p.description ? '<p class="muted">' + ui.esc(p.description) + '</p>' : '') +
        (!showPrice ? '<div class="notice notice--warn">Prices are hidden right now. Confirm the total before delivery.</div>' : '') +
        '<button class="btn btn--primary btn--block btn--large" data-add="' + ui.esc(p.id) + '">Add to cart</button>' +
      '</div>';
    wireProducts();
  }

  // ------------------------------------------------------------------- cart
  async function cartPage(ctx, session) {
    var totals = await cartTotals();
    var showProductPrices = pricing.productPricesVisible(totals.settings);
    main().innerHTML =
      '<div class="page page--cart">' +
        '<div class="page-head"><a href="#/shop" class="back-link">' + ICONS.back + ' Continue shopping</a>' +
          '<h1>Your cart</h1><p class="muted">' + cartCount() + ' items</p></div>' +
        (!showProductPrices && totals.items.length ? '<div class="notice notice--warn"><strong>Product prices are hidden right now.</strong> Confirm totals by call before delivery. <a href="#/prices">View fixed price list</a></div>' : '') +
        (totals.items.length ?
          '<div class="cart-layout">' +
            '<div class="cart-items">' + totals.items.map(function (item, idx) {
              return '<div class="cart-item">' +
                '<div class="cart-item__img">' + (item.image_url ? '<img src="' + ui.esc(item.image_url) + '">' : '<span class="product-card__icon">' + ICONS.product + '</span>') + '</div>' +
                '<div class="cart-item__info"><strong>' + ui.esc(item.name) + '</strong>' +
                  ui.sourceBadge(item) + (item.age_restricted ? ui.ageBadge() : '') +
                  '<span class="muted">' + (showProductPrices ? ui.money(item.price) + ' each' : 'Price on confirmation') + '</span></div>' +
                '<div class="cart-item__controls">' +
                  '<button class="qty-btn" data-dec="' + idx + '">−</button>' +
                  '<span>' + item.qty + '</span>' +
                  '<button class="qty-btn" data-inc="' + idx + '">+</button>' +
                '</div>' +
                '<strong class="cart-item__price">' + (showProductPrices ? ui.money(item.price * item.qty) : 'Call / negotiate') + '</strong>' +
                '<button class="icon-btn cart-item__remove" data-remove="' + idx + '" aria-label="Remove item">' + ICONS.trash + '</button>' +
              '</div>';
            }).join('') + '</div>' +
            '<div class="summary-card">' +
              '<h3>Order summary</h3>' +
              '<div class="summary-row"><span>Subtotal</span><strong>' + (showProductPrices ? ui.money(totals.subtotal) : 'Call / negotiate') + '</strong></div>' +
              '<div class="summary-row"><span>Delivery</span><strong>' + (showProductPrices ? (totals.fee ? ui.money(totals.fee) : 'Free') : 'Call / negotiate') + '</strong></div>' +
              '<div class="summary-row summary-row--total"><span>Total</span><strong>' + (showProductPrices ? ui.money(totals.total) : 'Call / negotiate') + '</strong></div>' +
              (showProductPrices && totals.subtotal < Number(totals.settings.free_delivery_over || 25000) ?
                '<p class="fineprint">Add ' + ui.money(Number(totals.settings.free_delivery_over || 25000) - totals.subtotal) + ' more for free delivery.</p>' : '<p class="fineprint"><a href="#/prices">View fixed price list</a></p>') +
              '<a href="#/checkout" class="btn btn--primary btn--block btn--large">Checkout</a>' +
              '<button class="btn btn--ghost btn--block" id="clear-cart">Clear cart</button>' +
            '</div>' +
          '</div>' :
          ui.empty('Your cart is empty', 'Add something from the shop to get started.', '<a class="btn btn--primary" href="#/shop">Browse shop</a>')) +
      '</div>';

    ui.on(main(), 'click', '[data-inc]', function (e, btn) {
      var items = cart(); var i = Number(btn.getAttribute('data-inc'));
      items[i].qty += 1; saveCart(items); cartPage(ctx, session);
    });
    ui.on(main(), 'click', '[data-dec]', function (e, btn) {
      var items = cart(); var i = Number(btn.getAttribute('data-dec'));
      items[i].qty -= 1;
      if (items[i].qty <= 0) items.splice(i, 1);
      saveCart(items); cartPage(ctx, session);
    });
    ui.on(main(), 'click', '[data-remove]', function (e, btn) {
      var items = cart(); items.splice(Number(btn.getAttribute('data-remove')), 1);
      saveCart(items); cartPage(ctx, session);
    });
    var clear = document.getElementById('clear-cart');
    if (clear) clear.addEventListener('click', async function () {
      if (await ui.confirm('Clear cart?', 'Remove everything from your cart?', 'Clear')) {
        saveCart([]); cartPage(ctx, session);
      }
    });
  }

  // --------------------------------------------------------------- checkout
  async function checkout(ctx, session) {
    var totals = await cartTotals();
    if (!totals.items.length) { router.go('cart'); return; }
    var hasAlcohol = totals.items.some(function (i) { return i.age_restricted; });

    main().innerHTML =
      '<div class="page page--checkout">' +
        '<div class="page-head"><a href="#/cart" class="back-link">' + ICONS.back + ' Back to cart</a>' +
          '<h1>Checkout</h1><p class="muted">Almost there.</p></div>' +
        '<form id="checkout-form" class="checkout-layout">' +
          '<div>' +
            ui.card(
              '<h3>Delivery details</h3>' +
              ui.field('Delivery address', 'address', { placeholder: 'e.g. Chipoka, ', required: true, value: session.profile.city || '' }) +
              ui.field('Phone number', 'phone', { placeholder: '+265 999 000 000', required: true, value: session.profile.phone || '' }) +
              ui.field('Delivery note', 'note', { type: 'textarea', placeholder: 'Landmark, instructions…' })
            ) +
            (hasAlcohol ? '<div class="notice notice--warn">This order contains alcohol. You must be 18 or older. ' +
              (ageVerified() ? 'Age confirmed.' : '<button type="button" class="link-button" id="verify-age">Verify my age</button>') + '</div>' : '') +
            ui.card(
              '<h3>Payment</h3>' +
              '<label class="radio-row"><input type="radio" name="payment_method" value="paychangu" checked>' +
                '<span><strong>Mobile money</strong><small>Pay securely with PayChangu (TNM Mpamba, Airtel Money)</small></span></label>' +
              '<label class="radio-row"><input type="radio" name="payment_method" value="cash">' +
                '<span><strong>Pay on delivery</strong><small>Pay the Biker in cash when your order arrives</small></span></label>'
            ) +
          '</div>' +
          '<div class="summary-card">' +
            '<h3>Your order</h3>' +
            totals.items.map(function (i) {
              return '<div class="summary-row"><span>' + ui.esc(i.qty) + '× ' + ui.esc(i.name) + '</span><strong>' + (pricing.productPricesVisible(totals.settings) ? ui.money(i.price * i.qty) : 'Call / negotiate') + '</strong></div>';
            }).join('') +
            '<div class="summary-row"><span>Delivery</span><strong>' + (pricing.productPricesVisible(totals.settings) ? (totals.fee ? ui.money(totals.fee) : 'Free') : 'Call / negotiate') + '</strong></div>' +
            '<div class="summary-row summary-row--total"><span>Total</span><strong>' + (pricing.productPricesVisible(totals.settings) ? ui.money(totals.total) : 'Call / negotiate') + '</strong></div>' +
            (!pricing.productPricesVisible(totals.settings) ? '<p class="fineprint"><a href="#/prices">View fixed price list</a> · confirm total by phone.</p>' : '') +
            '<button class="btn btn--primary btn--block btn--large" type="submit">Place order</button>' +
            '<p class="fineprint">By placing this order you agree to the KABAZA terms.' +
              (hasAlcohol ? ' Alcohol orders require age verification.' : '') + '</p>' +
          '</div>' +
        '</form>' +
      '</div>';

    var verifyBtn = document.getElementById('verify-age');
    if (verifyBtn) verifyBtn.addEventListener('click', async function () {
      var ok = await verifyAge();
      if (ok) checkout(ctx, session);
    });

    document.getElementById('checkout-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      if (hasAlcohol && !ageVerified()) {
        var ok = await verifyAge();
        if (!ok) return;
      }
      var v = ui.formValues(e.target);
      var btn = e.target.querySelector('button[type="submit"]');
      btn.disabled = true;
      btn.textContent = 'Placing order…';
      try {
        var items = totals.items;
        var order = await db.createOrder({
          customer_id: session.user.id,
          kind: 'shop',
          status: 'pending',
          pickup_address: 'KabaZa store',
          dropoff_address: v.address,
          notes: [v.phone && ('Phone: ' + v.phone), v.note].filter(Boolean).join(' · '),
          subtotal: totals.subtotal,
          delivery_fee: totals.fee,
          total: totals.total,
          payment_method: v.payment_method,
          payment_status: 'unpaid',
          age_verified: hasAlcohol,
          items: items.map(function (i) {
            return {
              product_id: i.product_id, name_snapshot: i.name, price: i.price,
              qty: i.qty, source: i.source, source_label: i.source_label
            };
          })
        });
        await db.appendLedger({
          entity_type: 'order', entity_id: order.id, event_type: 'order_placed',
          payload: { kind: 'shop', total: totals.total, items: items.length, age_verified: hasAlcohol },
          actor_id: session.user.id
        });
        saveCart([]);

        if (v.payment_method === 'paychangu') {
          router.go('orders/' + order.id);
          ui.toast('Order placed — complete payment', 'success');
          setTimeout(function () { payNow(order, session); }, 350);
        } else {
          ui.toast('Order placed. Pay on delivery.', 'success');
          router.go('orders/' + order.id);
        }
      } catch (err) {
        ui.toast(err.message || 'Could not place order', 'error');
        btn.disabled = false;
        btn.textContent = 'Place order';
      }
    });
  }

  async function payNow(order, session) {
    var btn = document.getElementById('pay-now');
    if (btn) btn.disabled = true;
    try {
      var result = await KBZ.payments.payForOrder(order, function (stage) {
        var el = document.getElementById('pay-stage');
        if (el) el.textContent = KBZ.payments.stageText(stage);
      });
      if (result && result.status === 'success') {
        ui.toast('Payment confirmed', 'success');
        router.resolve();
      }
    } catch (err) {
      ui.toast(KBZ.payments.errorText(err), 'error');
      if (btn) btn.disabled = false;
      var stage = document.getElementById('pay-stage');
      if (stage) stage.textContent = '';
    }
  }

  // ----------------------------------------------------------------- orders

  async function prices(ctx, session) {
    var settings = await db.getSettings();
    var fixedPrices = await db.listFixedPrices();
    if (!fixedPrices.length && pricing.DEFAULT_ROUTES) fixedPrices = pricing.DEFAULT_ROUTES;
    var sset = pricing.normalizeSettings(settings);
    var showRide = pricing.ridePricesVisible(settings);
    var phone = String(sset.support_phone || (window.KBZ_CONFIG||{}).supportPhone || '+265 123 456 789');
    var tel = phone.replace(/[^\d+]/g,'');
    main().innerHTML =
      '<div class="page page--prices">' +
        '<div class="page-head"><a href="#/home" class="back-link">' + ICONS.back + ' Back</a><h1>Fixed price list</h1>' +
        '<p class="muted">Current  route prices. During fuel crises prices may be hidden in booking and negotiated by call.</p></div>' +
        (!showRide ? '<div class="notice notice--warn"><strong>Ride prices are currently hidden in the app.</strong> Use this list as reference, then confirm by phone/call before travel. <a class="btn btn--ghost btn--small" href="tel:'+tel+'">Call '+ui.esc(phone)+'</a></div>' : '') +
        ui.card('<div class="summary-row"><span>Estimate</span><strong>' + (showRide ? 'Based on pickup and destination' : 'Call / negotiate') + '</strong></div>' +
          '<div class="summary-row"><span>Pricing mode</span><strong>' + ui.esc(sset.pricing_mode === 'fixed' ? 'Fixed route prices' : 'Map / distance') + '</strong></div>') +
        ui.section(' fixed routes', 'Admin-managed reference prices') +
        '<div class="table-wrap"><table class="table"><thead><tr><th>From</th><th>To</th><th>Price</th></tr></thead><tbody>' +
          fixedPrices.map(function (r) {
            return '<tr><td>' + ui.esc(r.from) + '</td><td>' + ui.esc(r.to) + '</td><td><strong>' + (showRide ? ui.money(r.price) : 'Call / negotiate') + '</strong></td></tr>';
          }).join('') +
        '</tbody></table></div>' +
        '<p class="fineprint">Need a custom trip? Use <a href="#/price-check">Calculate price</a> or <a href="#/ride">request a ride</a>. Call <a href="tel:'+tel+'">'+ui.esc(phone)+'</a>.</p>' +
      '</div>';
  }

  async function services(ctx, session) {
    var count = cartCount();

    main().innerHTML =
      '<div class="page uber-page">' +
        '<h1 class="uber-title">Services</h1>' +
        '<div class="services-grid">' +
          serviceTile('ride', 'Ride', 'Request a boda ride', ICONS.ride) +
          serviceTile('delivery', 'Delivery', 'Send a parcel or errand', ICONS.delivery) +
          serviceTile('shop/grocery', 'Groceries', 'Everyday essentials', ICONS.groceries) +
        '</div>' +
        '<a class="service-row" href="#/cart">' +
          '<span class="service-row__icon">' + ICONS.cart + '</span>' +
          '<span class="service-row__body"><strong>View cart</strong><small>' +
            (count ? count + ' item' + (count === 1 ? '' : 's') + ' ready' : 'Your cart is empty') + '</small></span>' +
          '<span class="bottom-nav__icon">' + ICONS.chevron + '</span>' +
        '</a>' +
      '</div>';
    renderFloatingCart();
  }

  function serviceTile(path, name, sub, icon, badge) {
    return '<a class="service-tile" href="#/' + path + '">' +
      '<div class="service-tile__top"><div class="service-tile__name">' + ui.esc(name) + '</div>' +
      (badge ? '<span class="age-badge">' + ui.esc(badge) + '</span>' : '<div class="service-tile__icon">' + icon + '</div>') + '</div>' +
      '<div class="service-tile__sub">' + ui.esc(sub) + '</div>' +
    '</a>';
  }

  async function activity(ctx, session) {
    return orders(ctx, session, { title: 'Activity', emptyTitle: 'No activity yet', emptyBody: 'Your trips and orders will show up here.' });
  }

  function isActiveOrder(o) {
    return ['pending', 'accepted', 'arriving', 'picked_up', 'in_transit'].indexOf(o.status) > -1;
  }

  function orderSections(list, settings) {
    var active = list.filter(isActiveOrder);
    var past = list.filter(function (o) { return !isActiveOrder(o); });
    var html = '';
    if (active.length) html += '<h2 class="section-title">Active</h2>' + active.map(function (o) { return orderRow(o, settings); }).join('');
    if (past.length) html += '<h2 class="section-title">Past</h2>' + past.map(function (o) { return orderRow(o, settings); }).join('');
    return html;
  }

  async function orders(ctx, session, opts) {
    opts = opts || {};
    var list = [];
    try { list = await db.listOrders({ customerId: session.user.id }); } catch (e) { list = []; }
    var settings = {};
    try { settings = await db.getSettings(); } catch (e) { settings = {}; }
    list.sort(function (a, b) { return String(b.created_at || '').localeCompare(String(a.created_at || '')); });

    main().innerHTML =
      '<div class="page page--orders uber-page">' +
        '<h1 class="uber-title">' + ui.esc(opts.title || 'Activity') + '</h1>' +
        '<div class="filter-chips">' +
          '<button class="chip is-active" data-filter="all">All</button>' +
          '<button class="chip" data-filter="ride">Rides</button>' +
          '<button class="chip" data-filter="delivery">Deliveries</button>' +
          '<button class="chip" data-filter="shop">Shop</button>' +
        '</div>' +
        '<div id="orders-list">' + (list.length ? orderSections(list, settings) :
          ui.empty(opts.emptyTitle || 'No activity yet', opts.emptyBody || 'Book a ride or shop to see your orders here.', '<a class="btn btn--primary" href="#/home">Get started</a>')) + '</div>' +
      '</div>';

    ui.on(main(), 'click', '[data-filter]', function (e, btn) {
      ui.qsa('[data-filter]', main()).forEach(function (b) { b.classList.remove('is-active'); });
      btn.classList.add('is-active');
      var f = btn.getAttribute('data-filter');
      var filtered = f === 'all' ? list : list.filter(function (o) { return o.kind === f; });
      document.getElementById('orders-list').innerHTML = filtered.length ? orderSections(filtered, settings) : ui.empty('Nothing here', 'Try another filter.');
    });
  }

  function orderRow(o) {
    var icon = o.kind === 'ride' ? ICONS.ride : o.kind === 'delivery' ? ICONS.delivery : ICONS.product;
    var d = new Date(o.created_at);
    var day = ui.date(o.created_at, { day: 'numeric', month: 'short', year: 'numeric' });
    var time = isNaN(d.getTime()) ? '' : d.toLocaleTimeString('en-MW', { hour: '2-digit', minute: '2-digit' });
    return '<a class="activity-card" href="#/orders/' + ui.esc(o.id) + '">' +
      '<span class="activity-card__icon">' + icon + '</span>' +
      '<span class="activity-card__main">' +
        '<strong>' + ui.esc(o.kind === 'shop' ? (o.age_verified ? 'Shop order · 18+' : 'Shop order') : o.kind.charAt(0).toUpperCase() + o.kind.slice(1)) + '</strong>' +
        '<small>' + ui.esc(o.dropoff_address || o.pickup_address || '—') + '</small>' +
        '<small class="muted">' + ui.esc(day) + (time ? ' · ' + ui.esc(time) : '') + '</small>' +
      '</span>' +
      '<span class="activity-card__right">' + ui.statusPill(o.status) + '<strong>' + ui.money(o.total) + '</strong></span>' +
    '</a>';
  }

  async function orderDetail(ctx, session) {
    var order = await db.getOrder(ctx.params.id);
    if (!order) { main().innerHTML = ui.empty('Order not found', '', '<a class="btn btn--primary" href="#/orders">Back to orders</a>'); return; }
    var events = await db.listOrderEvents(order.id);
    var items = await db.listOrderItems(order.id);
    var rider = order.rider_id ? await db.getRider(order.rider_id) : null;
    var ledger = await db.listLedger({ entityId: order.id });
    var settings = await db.getSettings();
    var hide = (order.kind === 'shop') ? !pricing.productPricesVisible(settings) : !pricing.ridePricesVisible(settings);

    main().innerHTML =
      '<div class="page page--order-detail">' +
        '<div class="page-head"><a href="#/orders" class="back-link">' + ICONS.back + ' All orders</a>' +
          '<h1>' + (order.kind === 'ride' ? 'Ride' : order.kind === 'delivery' ? 'Delivery' : 'Order') + ' details</h1>' +
          '<p class="muted">' + ui.date(order.created_at) + ' · ' + ui.esc(order.id) + '</p></div>' +
        '<div class="detail-layout">' +
          '<div>' +
            ui.card(
              '<div class="detail-status"><h2>' + ui.statusPill(order.status) + '</h2>' +
                '<span class="muted">' + ui.esc(order.payment_status) + '</span></div>' +
              '<div class="route-detail">' +
                '<div><span class="dot"></span><div><small>Pickup</small><strong>' + ui.esc(order.pickup_address) + '</strong></div></div>' +
                '<div><span class="dot"></span><div><small>Destination</small><strong>' + ui.esc(order.dropoff_address) + '</strong></div></div>' +
              '</div>' +
              (order.notes ? '<p class="muted">' + ui.esc(order.notes) + '</p>' : '') +
              (rider ? '<div class="rider-card">' + ui.avatar('Biker', '', 44) +
                '<div><strong>Your Biker</strong><small>' + ui.esc(rider.vehicle_type || 'Boda') + ' · ' + ui.esc(rider.plate_number || '') + '</small></div>' +
                '<span class="rating">' + ICONS.star + ' ' + Number(rider.rating || 5).toFixed(1) + '</span></div>' : '') +
              (order.payment_status !== 'paid' && order.payment_method === 'paychangu' && !hide ?
                '<div class="pay-block"><button class="btn btn--primary btn--block btn--large" id="pay-now">Pay ' + ui.money(order.total) + ' with mobile money</button>' +
                '<p class="fineprint" id="pay-stage"></p></div>' :
                '<div class="notice notice--success">' + (order.payment_status === 'paid' ? 'Payment confirmed' : (hide ? 'Confirm fare by call / in person' : 'Pay on delivery')) + '</div>')
            ) +
            (items.length ? ui.card('<h3>Items</h3>' + items.map(function (i) {
              return '<div class="summary-row"><span>' + ui.esc(i.qty) + '× ' + ui.esc(i.name_snapshot) + '<br>' + ui.sourceBadge(i) + '</span>' +
                '<strong>' + ui.money(i.price * i.qty) + '</strong></div>';
            }).join('') +
              '<div class="summary-row summary-row--total"><span>Total</span><strong>' + (hide ? 'Call / negotiate' : ui.money(order.total)) + '</strong></div>') : '') +
            ui.card('<h3>Provenance <span class="tag">supply chain</span></h3>' +
              (ledger.length ? '<div class="timeline timeline--compact">' + ledger.map(function (e) {
                return '<div class="timeline__item"><span class="timeline__dot"></span>' +
                  '<div><strong>' + ui.esc(e.event_type.replace(/_/g, ' ')) + '</strong>' +
                  '<small>' + ui.date(e.created_at) + '</small>' +
                  '<code>' + ui.esc(String(e.hash || '').slice(0, 16)) + '…</code>' +
                  (e.anchored_tx ? '<small class="success-text">Anchored: ' + ui.esc(e.anchored_tx.slice(0, 12)) + '…</small>' : '<small class="muted">Not yet anchored on-chain</small>') +
                  '</div></div>';
              }).join('') + '</div>' : '<p class="muted">No ledger entries for this order yet.</p>')) +
          '<div>' +
            ui.card('<h3>Order total</h3>' +
              '<div class="summary-row"><span>Subtotal</span><strong>' + ui.money(order.subtotal) + '</strong></div>' +
              '<div class="summary-row"><span>Delivery</span><strong>' + ui.money(order.delivery_fee) + '</strong></div>' +
              '<div class="summary-row summary-row--total"><span>Total</span><strong>' + ui.money(order.total) + '</strong></div>' +
              '<div class="summary-row"><span>Payment</span><span>' + ui.esc(order.payment_method === 'cash' ? 'Pay on delivery' : 'PayChangu') + '</span></div>') +
            ui.card('<h3>Progress</h3><div class="timeline">' +
              events.map(function (ev) {
                return '<div class="timeline__item"><span class="timeline__dot"></span>' +
                  '<div><strong>' + ui.esc(ev.status.replace(/_/g, ' ')) + '</strong>' +
                  (ev.note ? '<p class="muted">' + ui.esc(ev.note) + '</p>' : '') +
                  '<small>' + ui.date(ev.created_at) + '</small></div></div>';
              }).join('') + '</div>') +
              (items.length ? ui.card('<button class="btn btn--ghost btn--block" id="reorder-order">Reorder these items</button>') : '') +
          '</div>' +
        '</div>' +
      '</div>';

    var payBtn = document.getElementById('pay-now');
    if (payBtn) payBtn.addEventListener('click', function () { payNow(order, session); });
  }

  // ---------------------------------------------------------------- profile
  async function profile(ctx, session) {
    var p = session.profile || {};
    var demo = KBZ.app && KBZ.app.isDemo && KBZ.app.isDemo();
    var joined = p.created_at ? new Date(p.created_at).getFullYear() : new Date().getFullYear();
    main().innerHTML =
      '<div class="page uber-page profile-page">' +
        '<h1 class="uber-title">Profile</h1>' +
        '<div class="profile-hero">' +
          '<div class="profile-hero__meta">' +
            '<h2>' + ui.esc(p.full_name || 'Customer') + '</h2>' +
            '<p>Joined ' + ui.esc(String(joined)) + '</p>' +
            ((p.usual_spot || p.city) ? '<p class="muted profile-hero__spot">' + ui.esc(p.usual_spot || p.city) + '</p>' : '') +
            '<div class="profile-meta">' +
              (p.phone ? '<span class="pill">Verified</span>' : '') +
              (demo ? '<span class="pill pill--warning">DEMO</span>' : '') +
            '</div>' +
          '</div>' +
          '<label class="avatar-upload" title="Change photo">' + ui.avatar(p.full_name, p.avatar_url, 72) +
            '<input type="file" id="avatar-input" accept="image/*" class="visually-hidden">' +
            '<span class="avatar-upload__badge">Edit</span>' +
          '</label>' +
        '</div>' +

        '<div class="quick-actions">' +
          quickAction('Help', ICONS.location, "location.hash='#/activity'") +
          quickAction('Wallet', ICONS.prices, "location.hash='#/prices'") +
          quickAction('Activity', ICONS.activity, "location.hash='#/activity'") +
          quickAction('Messages', ICONS.search, "window.location.href='tel:" + ui.esc(((window.KBZ_CONFIG || {}).supportPhone) || '+265999008305') + "'") +
        '</div>' +

        '<div class="card profile-card">' +
          '<div class="settings-list">' +
            '<button class="settings-row" id="edit-profile-btn" type="button"><span class="settings-row__icon">' + profileIcon('profile') + '</span><span class="settings-row__body"><strong>Personal details</strong><small>Edit your info</small></span><span class="settings-row__chev">' + ICONS.chevron + '</span></button>' +
            '<button class="settings-row" type="button" data-open-theme-picker="1"><span class="settings-row__icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" width="22" height="22"><path d="M12 2.5a9.5 9.5 0 1 0 0 19c.9 0 1.6-.7 1.6-1.6 0-.4-.2-.8-.5-1.1-.3-.3-.5-.7-.5-1.1 0-.9.7-1.6 1.6-1.6h1.9A3.4 3.4 0 0 0 19.5 12 7.5 7.5 0 0 0 12 2.5Z"/><circle cx="7.5" cy="11.5" r="1" fill="currentColor" stroke="none"/><circle cx="9" cy="7.5" r="1" fill="currentColor" stroke="none"/><circle cx="14.5" cy="7" r="1" fill="currentColor" stroke="none"/><circle cx="17" cy="10.5" r="1" fill="currentColor" stroke="none"/></svg></span><span class="settings-row__body"><strong>Appearance</strong><small data-theme-name>' + ui.esc((KBZ.app && KBZ.app.themeName && KBZ.app.themeName((KBZ.app.getTheme && KBZ.app.getTheme()) || 'dark')) || 'Dark') + '</small></span><span class="settings-row__chev">' + ICONS.chevron + '</span></button>' +
            settingsRow('Privacy checkup', 'Control your data', '../privacy.html', 'privacy', true) +
          '</div>' +
        '</div>' +

        '<div class="card profile-card">' +
          '<div class="profile-card__head"><h3>More</h3></div>' +
          '<div class="settings-list">' +
            settingsRow('KABAZA Ride', 'Rides and pickups', '#/ride', 'ride') +
            settingsRow('KABAZA Groceries', 'Everyday essentials and food', '#/shop/grocery', 'groceries') +
            settingsRow('KABAZA Delivery', 'Send parcels and errands', '#/delivery', 'delivery') +
          '</div>' +
        '</div>' +

        '<div class="section-divider"></div>' +
        '<div class="settings-list">' +
          settingsRow('Legal', 'Terms and privacy', '../terms.html', 'privacy', true) +
          '<button class="settings-row settings-row--danger" id="signout-btn" type="button"><span class="settings-row__icon">' + profileIcon('logout') + '</span><span>Sign out</span></button>' +
        '</div>' +
        '<p class="muted app-version">v' + ui.esc((window.KBZ_CONFIG||{}).version||'1.0.0') + '</p>' +


      '</div>';

    var so = document.getElementById('signout-btn');
    if (so && KBZ.app && KBZ.app.signOut) so.addEventListener('click', function(e){ e.preventDefault(); KBZ.app.signOut(); });
    var editBtn = document.getElementById('edit-profile-btn');
    if (editBtn) editBtn.addEventListener('click', async function () {
      var formHtml = '<div class="form-grid">' +
        ui.field({ label: 'Full name', name: 'full_name', value: p.full_name || '', required: true }) +
        ui.field({ label: 'Phone number', name: 'phone', value: p.phone || '', placeholder: '+265...', required: true }) +
        ui.field({ label: 'Usual spot / area', name: 'usual_spot', value: p.usual_spot || p.city || '', placeholder: 'Where you are usually found' }) +
        '</div>';
      var res = await ui.formModal('Personal details', formHtml, '<button class="btn btn--ghost" data-close type="button">Cancel</button><button class="btn btn--primary" data-action="save" type="button">Save changes</button>');
      if (!res || res.action !== 'save') return;
      var v = res.values || {};
      v.city = v.usual_spot || v.city || '';
      try {
        await db.updateProfile(session.user.id, v);
        session.profile = Object.assign({}, session.profile, v);
        ui.toast('Profile saved', 'success');
        profile(ctx, session);
      } catch (err) {
        ui.toast(err.message || 'Could not save profile', 'error');
      }
    });

    var avatarInput = document.getElementById('avatar-input');
    if (avatarInput) avatarInput.addEventListener('change', async function (e) {
      var file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        ui.toast('Uploading photo...');
        var url = await db.saveAvatar(file, session.user.id);
        session.profile = Object.assign({}, session.profile, { avatar_url: url });
        ui.toast('Profile photo updated', 'success');
        profile(ctx, session);
      } catch (err) {
        ui.toast(err.message || 'Could not upload photo', 'error');
      }
    });


  }

  KBZ.customer = {
    home: home, ride: ride, delivery: delivery, shop: shop, productDetail: productDetail,
    cart: cartPage, checkout: checkout, orders: orders, activity: activity,
    orderDetail: orderDetail, profile: profile, services: services, priceCheck: priceCheck,
    cartCount: cartCount, updateCartBadge: updateCartBadge, addToCart: addToCart
  };
})();
