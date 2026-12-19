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

  var PRODUCT_IMAGES = {
    'Chibuku Shake Shake 500ml': 'assets/img/product-chibuku.webp',
    'Carlsberg Lager 330ml': 'assets/img/product-lager.webp',
    'Castle Lager 330ml': 'assets/img/product-lager.webp',
    'Mosi Lager 330ml': 'assets/img/product-lager.webp',
    'PremiumPremium Gin 750ml': 'assets/img/product-gin.webp',
    'Redds Apple Cider 330ml': 'assets/img/product-cider.webp',
    'Savanna Dry 330ml': 'assets/img/product-cider.webp',
    'Chicken Curry & Rice': 'assets/img/product-curry.webp',
    'Nsima & Chicken Plate': 'assets/img/product-nsima.webp',
    'Nsima & Fish Plate': 'assets/img/product-nsima.webp',
    'Kapenta (dried) 250g': 'assets/img/product-kapenta.webp',
    'Mineral Water 500ml': 'assets/img/product-water.webp',
    'Coca-Cola 500ml': 'assets/img/product-cider.webp'
  };

  function productImage(p) {
    if (p && p.image_url) return p.image_url;
    return (p && PRODUCT_IMAGES[p.name]) || '';
  }

  function productCard(p, opts) {
    opts = opts || {};
    var showPrice = opts.showPrice !== false;
    var img = productImage(p);
    var badges = '';
    if (p.age_restricted) badges += '<span class="age-badge">18+</span>';
    if (p.is_featured) badges += '<span class="tag">Best seller</span>';
    return '<article class="product-card">' +
      '<a class="product-card__link" href="#/product/' + ui.esc(p.id) + '" aria-label="' + ui.esc(p.name) + ' details">' +
        '<div class="product-card__img">' +
          (img ? '<img src="' + ui.esc(img) + '" alt="">' :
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
  async function captureLocation(statusId, opts) {
    opts = opts || {};
    var el = statusId ? document.getElementById(statusId) : null;
    var silent = !!opts.silent;
    if (el) el.textContent = opts.message || 'Getting your current location...';
    if (!navigator.geolocation || !navigator.geolocation.getCurrentPosition) {
      var unsupportedMsg = 'Location is not supported on this device. Enter pickup manually or use Set location on map.';
      if (el) el.textContent = unsupportedMsg;
      if (!silent) ui.toast(unsupportedMsg, 'error');
      return null;
    }
    var res = (KBZ.permissions && KBZ.permissions.requestLocation)
      ? await KBZ.permissions.requestLocation({
          highAccuracy: true,
          maximumAge: opts.maximumAge != null ? opts.maximumAge : 15000,
          timeout: opts.timeout || 12000
        })
      : null;
    if (!res || !res.granted || typeof res.lat !== 'number') {
      var denied = Boolean(res && (res.error === 'denied' || res.code === 1));
      var msg = denied
        ? 'Location permission denied. You can still enter pickup manually or use Set location on map.'
        : 'Could not get your location. Check GPS and try again, or use Set location on map.';
      if (el) el.textContent = msg;
      if (!silent) ui.toast(msg, denied ? 'info' : 'error');
      return null;
    }
    var out = {
      lat: res.lat, lng: res.lng, accuracy: res.accuracy || null,
      label: 'Current location', savedAt: new Date().toISOString()
    };
    saveLocation(out);
    try { localStorage.setItem('kbz_last_location', JSON.stringify(out)); } catch (e) {}
    if (el) {
      el.textContent = opts.successMessage || ('Location ready (' + out.lat.toFixed(4) + ', ' + out.lng.toFixed(4) + (out.accuracy ? ', ~' + Math.round(out.accuracy) + 'm' : '') + ').');
    }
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
    } else if (originLatLng && typeof originLatLng.lat === 'number') {
      src = 'https://www.google.com/maps?q=' + encodeURIComponent(originLatLng.lat + ',' + originLatLng.lng) + '&z=15&output=embed';
    } else if (destLatLng && typeof destLatLng.lat === 'number') {
      src = 'https://www.google.com/maps?q=' + encodeURIComponent(destLatLng.lat + ',' + destLatLng.lng) + '&z=14&output=embed';
    } else {
      var q = destLabel || originLabel || 'Malawi';
      src = 'https://www.google.com/maps?q=' + encodeURIComponent(q) + '&z=13&output=embed';
    }
    return '<div class="map-card map-card--google"><iframe class="google-map" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="' + src + '"></iframe></div>';
  }

  function mapsConfigured() {
    var key = ((window.KBZ_CONFIG || {}).googleMapsApiKey || '').trim();
    return Boolean(key);
  }

  function loadGoogleMaps() {
    if (window.google && window.google.maps && window.google.maps.places) return Promise.resolve(window.google.maps);
    var key = ((window.KBZ_CONFIG || {}).googleMapsApiKey || '').trim();
    if (!key) return Promise.reject(new Error('No Google Maps key configured'));
    if (window.__kbzGoogleMapsPromise) return window.__kbzGoogleMapsPromise;
    window.__kbzGoogleMapsPromise = new Promise(function (resolve, reject) {
      var cb = '__kbzMapsReady_' + Date.now();
      window[cb] = function () { resolve(window.google.maps); try { delete window[cb]; } catch (e) {} };
      var s = document.createElement('script');
      s.src = 'https://maps.googleapis.com/maps/api/js?key=' + encodeURIComponent(key) + '&libraries=places,geometry&callback=' + cb;
      s.async = true; s.defer = true;
      s.onerror = function () { reject(new Error('Google Maps could not load')); };
      document.head.appendChild(s);
    });
    return window.__kbzGoogleMapsPromise;
  }

  var LOCAL_PLACES = [
    // Salima launch area (real/common place names; coords are approximate for offline fallback)
    { label: 'MAFCO GATE', sub: 'Salima', lat: -13.7667, lng: 34.6167, aliases: ['mafco gate', 'mafco'] },
    { label: 'LIFUWU MARKET', sub: 'Salima', lat: -13.7550, lng: 34.6220, aliases: ['lifuwu market', 'lifuwu'] },
    { label: 'PARACHUTE BATTALLION (HOME OF AIRBORNE)', sub: 'Salima', lat: -13.7720, lng: 34.6100, aliases: ['parachute battalion', 'home of airborne', 'parachute', 'airborne'] },
    { label: 'MKUNKHULA BAOBAB LODGE', sub: 'Salima', lat: -13.7810, lng: 34.6280, aliases: ['mkunkhula baobab lodge', 'mkunkhula', 'baobab lodge'] },
    { label: 'LAKESIDE HOTEL', sub: 'Senga Bay, Salima', lat: -13.7630, lng: 34.6205, aliases: ['lakeside hotel', 'lakeside'] },
    { label: 'CHIGOLO BVC', sub: 'Salima', lat: -13.7100, lng: 34.5500, aliases: ['chigolo bvc', 'chigolo'] },
    { label: 'TOTAL ENERGIES BOMA SERVICE STATION', sub: 'Salima Boma', lat: -13.7808, lng: 34.4305, aliases: ['total energies boma service station', 'total boma', 'total energies', 'service station'] },
    { label: 'MAGANGA', sub: 'Salima', lat: -13.8840, lng: 34.5900, aliases: ['maganga'] },
    { label: 'Salima Boma', sub: 'Salima Town', lat: -13.7804, lng: 34.4587, aliases: ['salima town', 'boma', 'salima'] },
    { label: 'Salima Bus Depot', sub: 'Salima', lat: -13.7792, lng: 34.4580, aliases: ['bus depot', 'bus stage', 'depot'] },
    { label: 'Salima District Hospital', sub: 'Salima', lat: -13.7765, lng: 34.4565, aliases: ['district hospital', 'hospital'] },
    { label: 'Salima Police Station', sub: 'Salima', lat: -13.7785, lng: 34.4575, aliases: ['police', 'police station'] },
    { label: 'Salima Market', sub: 'Salima Boma', lat: -13.7795, lng: 34.4595, aliases: ['salima market', 'market'] },
    { label: 'Senga Bay', sub: 'Salima', lat: -13.7200, lng: 34.6250, aliases: ['senga bay', 'senga'] },
    { label: 'Kambiri Beach', sub: 'Senga Bay, Salima', lat: -13.7445, lng: 34.6225, aliases: ['kambiri beach', 'kambiri'] },
    { label: 'Sunbird Livingstonia Beach', sub: 'Senga Bay, Salima', lat: -13.7097, lng: 34.6249, aliases: ['sunbird livingstonia', 'livingstonia beach', 'livingstonia'] },
    { label: 'Safari Beach Lodge', sub: 'Senga Bay, Salima', lat: -13.7075, lng: 34.6255, aliases: ['safari beach lodge', 'safari beach'] },
    { label: 'Cool Runnings', sub: 'Senga Bay, Salima', lat: -13.7180, lng: 34.6235, aliases: ['cool runnings'] },
    { label: 'Red Zebra Lodge', sub: 'Senga Bay, Salima', lat: -13.7440, lng: 34.6230, aliases: ['red zebra'] },
    { label: 'Wheelhouse Marina', sub: 'Senga Bay, Salima', lat: -13.7370, lng: 34.6220, aliases: ['wheelhouse', 'marina'] },
    { label: 'Salima Secondary School', sub: 'Salima', lat: -13.7825, lng: 34.4520, aliases: ['secondary school', 'salima secondary'] },
    { label: 'Kamuzu Road Salima', sub: 'Salima', lat: -13.7800, lng: 34.4525, aliases: ['kamuzu road'] }
  ];

  function localPlaceSearch(query, near) {
    var q = String(query || '').trim().toLowerCase();
    if (q.length < 2) return [];
    var list = LOCAL_PLACES.slice();
    // include fixed route destinations too (real names used by operations)
    try {
      (pricing.DEFAULT_ROUTES || []).forEach(function (r) {
        if (r && r.to && typeof r.lat === 'number' && typeof r.lng === 'number') {
          list.push({ label: String(r.to), sub: 'Saved route destination', lat: Number(r.lat), lng: Number(r.lng), aliases: [String(r.to).toLowerCase()] });
        }
      });
    } catch (e) {}
    var scored = [];
    list.forEach(function (p) {
      var hay = (String(p.label || '') + ' ' + String(p.sub || '') + ' ' + (p.aliases || []).join(' ')).toLowerCase();
      var idx = hay.indexOf(q);
      if (idx === -1) return;
      var score = idx === 0 ? 0 : (hay.indexOf(' ' + q) > -1 ? 1 : 2);
      if (near && typeof near.lat === 'number' && typeof p.lat === 'number') {
        score += Math.min(3, pricing.haversineKm(near.lat, near.lng, p.lat, p.lng) / 50);
      }
      scored.push({ score: score, item: { label: p.label, sub: p.sub || 'Malawi', lat: p.lat, lng: p.lng, local: true } });
    });
    scored.sort(function (a, b) { return a.score - b.score; });
    var seen = {};
    return scored.map(function (s) { return s.item; }).filter(function (it) {
      var k = String(it.label).toLowerCase();
      if (seen[k]) return false; seen[k] = true; return true;
    }).slice(0, 6);
  }

  function nominatimSearch(query, near) {
    var local = localPlaceSearch(query, near);
    var url = 'https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&countrycodes=mw&q=' + encodeURIComponent(query);
    if (near && typeof near.lat === 'number') {
      var d = 0.35;
      url += '&viewbox=' + encodeURIComponent((near.lng - d) + ',' + (near.lat + d) + ',' + (near.lng + d) + ',' + (near.lat - d)) + '&bounded=0';
    }
    return fetch(url, { headers: { 'Accept': 'application/json' } }).then(function (r) { return r.json(); }).then(function (rows) {
      var remote = (rows || []).map(function (r) {
        return { label: r.display_name.split(',').slice(0, 3).join(',').trim(), sub: (r.display_name.split(',').slice(3, 5).join(',') || 'Malawi').trim(), lat: Number(r.lat), lng: Number(r.lon), placeId: r.place_id };
      }).filter(function (r) { return isFinite(r.lat) && isFinite(r.lng); });
      return local.concat(remote);
    }).catch(function () { return local; });
  }

  function reverseGeocode(lat, lng) {
    var url = 'https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=' + encodeURIComponent(lat) + '&lon=' + encodeURIComponent(lng);
    return fetch(url, { headers: { 'Accept': 'application/json' } }).then(function (r) { return r.json(); }).then(function (r) {
      if (!r) return null;
      var name = r.name || (r.display_name || '').split(',')[0] || 'Selected location';
      return { label: name, address: r.display_name || name, lat: lat, lng: lng };
    }).catch(function () { return { label: 'Selected location', address: lat.toFixed(5) + ', ' + lng.toFixed(5), lat: lat, lng: lng }; });
  }

  function fetchRoute(origin, dest) {
    if (mapsConfigured()) {
      return loadGoogleMaps().then(function (gm) {
        return new Promise(function (resolve) {
          try {
            var svc = new gm.DirectionsService();
            svc.route({
              origin: { lat: origin.lat, lng: origin.lng },
              destination: { lat: dest.lat, lng: dest.lng },
              travelMode: gm.TravelMode.DRIVING
            }, function (result, status) {
              if (status !== 'OK' || !result || !result.routes || !result.routes[0]) return resolve(null);
              var route = result.routes[0];
              var leg = (route.legs && route.legs[0]) || {};
              var coords = [];
              if (route.overview_path && route.overview_path.length) {
                coords = route.overview_path.map(function (p) { return [p.lng(), p.lat()]; });
              }
              resolve({
                distanceKm: Number((leg.distance && leg.distance.value) || 0) / 1000,
                durationMin: Number((leg.duration && leg.duration.value) || 0) / 60,
                geometry: coords.length ? { type: 'LineString', coordinates: coords } : null
              });
            });
          } catch (e) { resolve(null); }
        });
      }).catch(function () {
        return fetchRouteOSRM(origin, dest);
      });
    }
    return fetchRouteOSRM(origin, dest);
  }

  function fetchRouteOSRM(origin, dest) {
    var url = 'https://router.project-osrm.org/route/v1/driving/' + origin.lng + ',' + origin.lat + ';' + dest.lng + ',' + dest.lat + '?overview=full&geometries=geojson';
    return fetch(url).then(function (r) { return r.json(); }).then(function (data) {
      var route = data && data.routes && data.routes[0];
      if (!route) return null;
      return { distanceKm: Number(route.distance || 0) / 1000, durationMin: Number(route.duration || 0) / 60, geometry: route.geometry };
    }).catch(function () { return null; });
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

    return '<div class="page uber-page booking-page">' +
      '<div class="booking-topbar">' +
        '<a href="#/home" class="booking-back" aria-label="Back">' + ICONS.back + '</a>' +
        '<h1 class="booking-topbar__title">' + (isRide ? 'Plan your ride' : 'Plan your delivery') + '</h1>' +
        '<span class="booking-topbar__spacer"></span>' +
      '</div>' +
      '<form id="book-form" class="book-form" autocomplete="off">' +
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
                '<div class="location-input-row__field">' +
                  '<input class="location-input-row__input" id="pickup-input" name="pickup_address" placeholder="Your pickup location" required value="">' +
                  '<div class="place-suggestions" id="pickup-suggestions" hidden></div>' +
                '</div>' +
              '</label>' +
              '<div class="location-input-card__divider"></div>' +
              '<label class="location-input-row">' +
                '<span class="location-input-row__label">Destination</span>' +
                '<div class="location-input-row__field">' +
                  '<input class="location-input-row__input" id="dropoff-input" name="dropoff_address" placeholder="Where you\'re going" required>' +
                  '<div class="place-suggestions" id="dropoff-suggestions" hidden></div>' +
                '</div>' +
                '<button type="button" class="location-input-row__clear" id="clear-destination" aria-label="Clear destination">&times;</button>' +
              '</label>' +
            '</div>' +
          '</div>' +
          '<div class="booking-quick-actions">' +
            '<button type="button" class="booking-quick-action" id="use-my-location">' +
              '<span class="booking-quick-action__icon">' + ICONS.locate + '</span>' +
              '<span class="booking-quick-action__text">Use my location</span>' +
            '</button>' +
            '<button type="button" class="booking-quick-action" id="pick-on-map">' +
              '<span class="booking-quick-action__icon">' + ICONS.pin + '</span>' +
              '<span class="booking-quick-action__text">Set location on map</span>' +
            '</button>' +
          '</div>' +
        '</div>' +

        '<div class="booking-card">' +
          '<div class="profile-card__head"><h3>Trip details</h3></div>' +
          ui.field({ label: 'Phone number', name: 'phone', placeholder: '+265...', required: true, value: (KBZ.app.session() && KBZ.app.session().profile && KBZ.app.session().profile.phone) || '' }) +
          (!isRide ? '<div class="form-grid">' + ui.field({ label: 'What are you sending?', name: 'notes', type: 'textarea', placeholder: 'e.g. documents, parcel' }) + ui.field({ label: 'Parcel size', name: 'parcel_size', type: 'select', options: ['Small', 'Medium', 'Large'] }) + '</div>' : '') +
          '<small id="location-status" class="muted booking-location-status">' + (saved ? 'Using your saved location. Tap "Use my location" to refresh GPS.' : 'Detecting your current location...') + '</small>' +
        '</div>' +

        '<div class="booking-card" id="map-estimate-card">' +
          '<div class="profile-card__head"><h3>Map & estimate</h3><div class="map-mode-toggle" id="map-mode-toggle">' +
            '<button type="button" class="map-mode-toggle__btn is-active" data-map-mode="route">Route view</button>' +
            '<button type="button" class="map-mode-toggle__btn" data-map-mode="radius">Radius pricing</button>' +
          '</div></div>' +
          (!showPrice ? pricing.hiddenFareHtml(settings, 'ride') : '') +
          '<div id="map-card">' + mapEmbedHTML('Pickup', 'Your destination', saved, null) + '</div>' +
          '<div id="radius-card" class="radius-card" hidden></div>' +
          '<p class="fineprint" id="fare-note">' + (showPrice ? 'Select pickup and destination to see the route and fare.' : 'Prices are hidden right now. You can still request and confirm by call.') + '</p>' +
          '<div class="booking-fare-inline" id="fare-notice"><span class="booking-fare-inline__label">Estimated fare</span><strong class="booking-fare-inline__value" id="fare-output">' + (showPrice ? 'Select destination' : 'Call / negotiate') + '</strong><small class="muted" id="fare-sub">Based on actual route distance when available.</small></div>' +
          '<div id="rider-availability" class="rider-availability muted"></div>' +
        '</div>' +

        '<div class="booking-card">' +
          '<div class="profile-card__head"><h3>Choose a ride</h3></div>' +
          '<div class="option-row option-row--static">' +
            '<span class="option-row__icon">' + (isRide ? ICONS.ride : ICONS.delivery) + '</span>' +
            '<span class="option-row__body"><strong>' + (isRide ? 'Motorcycle Taxi' : 'Parcel Delivery') + '</strong><small>' + (isRide ? 'Fast motorcycle pickup' : 'Send a parcel with a biker') + '</small></span>' +
            '<strong class="option-row__fare" id="ride-option-fare">' + (showPrice ? '—' : 'Call') + '</strong>' +
          '</div>' +
        '</div>' +

        '<div class="booking-bottom" id="booking-bottom">' +
          '<button class="cta-black" id="request-ride-btn" type="submit">' + (isRide ? 'REQUEST A RIDE' : 'REQUEST DELIVERY') + '</button>' +
          '<p class="fineprint booking-footnote">Cash or mobile money after confirmation.</p>' +
        '</div>' +
      '</form></div>';
  }

  async function wireBooking(kind, zones, session, settings, fixedPrices) {
    var form = document.getElementById('book-form');
    var dests = allDestinations(fixedPrices, zones);
    var showPrice = pricing.ridePricesVisible(settings);
    var currentLocation = readSavedLocation();
    var pickupPoint = currentLocation ? { lat: currentLocation.lat, lng: currentLocation.lng, label: 'Current location', address: 'Current location' } : null;
    var destPoint = null;
    var mapMode = 'route';
    var routeInfo = null;
    var riderMarkers = [];
    var map = null;
    var routeLine = null;
    var pickupMarker = null;
    var destMarker = null;
    var radiusLayer = null;
    var riderLayer = null;
    var submitting = false;

    function setStatus(msg) { var el = document.getElementById('location-status'); if (el) el.textContent = msg; }
    function pickupInput() { return form.querySelector('#pickup-input'); }
    function dropoffInput() { return form.querySelector('#dropoff-input'); }

    function ensureMap() {
      var host = document.getElementById('map-card');
      if (!host) return null;
      if (!window.L) { host.innerHTML = mapEmbedHTML('Pickup', (destPoint && destPoint.label) || 'Destination', pickupPoint, destPoint); return null; }
      if (map && host.querySelector('.leaflet-container')) return map;
      host.innerHTML = '<div class="live-map" id="live-map"></div>';
      map = L.map('live-map', { zoomControl: true, attributionControl: false });
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(map);
      riderLayer = L.layerGroup().addTo(map);
      radiusLayer = L.layerGroup().addTo(map);
      setTimeout(function(){ try { map.invalidateSize(); } catch(e){} }, 60);
      return map;
    }

    function iconDot(color) {
      return L.divIcon({ className: 'kbz-map-pin', html: '<span style="background:' + color + '"></span>', iconSize: [18,18], iconAnchor:[9,9] });
    }
    function iconBike() {
      return L.divIcon({ className: 'kbz-bike-pin', html: '<span>🏍</span>', iconSize: [28,28], iconAnchor:[14,14] });
    }

    function renderMap(targetMap, targetRiderLayer, targetRadiusLayer) {
      var m = targetMap || ensureMap();
      var rl = targetRiderLayer || riderLayer;
      var rad = targetRadiusLayer || radiusLayer;
      if (!m) return;
      // for main map clear managed layers
      if (!targetMap) {
        [pickupMarker,destMarker,routeLine].forEach(function(l){ if(l){ try{m.removeLayer(l);}catch(e){} } });
        pickupMarker = destMarker = routeLine = null;
        if (rad) rad.clearLayers();
      } else {
        if (rad) rad.clearLayers();
      }
      var pMark = null, dMark = null, rLine = null;
      if (pickupPoint) pMark = L.marker([pickupPoint.lat, pickupPoint.lng], { icon: iconDot('#111') }).addTo(m).bindPopup('Pickup');
      if (destPoint) dMark = L.marker([destPoint.lat, destPoint.lng], { icon: iconDot('#05A357') }).addTo(m).bindPopup('Destination');
      if (mapMode === 'route' && routeInfo && routeInfo.geometry && routeInfo.geometry.coordinates) {
        var latlngs = routeInfo.geometry.coordinates.map(function(c){ return [c[1], c[0]]; });
        rLine = L.polyline(latlngs, { color: '#3F8CFF', weight: 5, opacity: 0.9 }).addTo(m);
        m.fitBounds(rLine.getBounds().pad(0.25));
      } else if (mapMode === 'route' && pickupPoint && destPoint) {
        rLine = L.polyline([[pickupPoint.lat,pickupPoint.lng],[destPoint.lat,destPoint.lng]], { color: '#3F8CFF', weight: 4, opacity: 0.7, dashArray: '8 8' }).addTo(m);
        m.fitBounds(rLine.getBounds().pad(0.25));
      } else if (mapMode === 'radius' && pickupPoint) {
        drawRadiusPricing(m, rad);
      } else if (pickupPoint) {
        m.setView([pickupPoint.lat, pickupPoint.lng], 14);
      } else {
        m.setView([-13.98, 33.78], 7);
      }
      if (!targetMap) { pickupMarker = pMark; destMarker = dMark; routeLine = rLine; }
      renderRiders(rl);
      return { map:m, riderLayer:rl, radiusLayer:rad };
    }

    function radiusKmList() {
      var s = pricing.normalizeSettings(settings);
      var base = Number(s.base_fare || 1500);
      var perKm = Number(s.price_per_km || 450);
      // use sensible defaults around configured pricing; admin can tune by base/perKm.
      return [1,2,3,5,10].map(function(km){ return { km: km, fare: Math.round(base + Math.max(0.5, km) * perKm) }; });
    }

    function drawRadiusPricing(m, layer) {
      if (!pickupPoint || !window.L) return;
      var target = layer || radiusLayer;
      var list = radiusKmList();
      var colors = ['#3F8CFF','#05A357','#FFC043','#FF7A45','#E11900'];
      list.forEach(function(item, idx){
        var circle = L.circle([pickupPoint.lat, pickupPoint.lng], {
          radius: item.km * 1000,
          color: colors[idx % colors.length],
          weight: 2,
          fillColor: colors[idx % colors.length],
          fillOpacity: 0.06
        }).addTo(target);
        circle.on('click', function(){
          var note = document.getElementById('fare-note');
          var out = document.getElementById('fare-output');
          var sub = document.getElementById('fare-sub');
          if (out) out.textContent = showPrice ? ui.money(item.fare) : 'Call / negotiate';
          if (sub) sub.textContent = 'Radius estimate: ' + item.km + ' km from pickup (straight-line).';
          if (note) note.textContent = 'Radius pricing is a straight-line guide from pickup. Actual trip fare uses route distance when you request a ride.';
        });
      });
      var group = L.featureGroup(target.getLayers());
      if (group.getLayers().length) m.fitBounds(group.getBounds().pad(0.12));
      var box = document.getElementById('radius-card');
      if (box) {
        box.hidden = false;
        box.innerHTML = '<div class="radius-card__head"><strong>Radius pricing</strong><small>Tap a circle on the map. Straight-line distance, not road distance.</small></div>' +
          '<div class="radius-list">' + list.map(function(item){
            return '<button type="button" class="radius-pill" data-radius-km="' + item.km + '"><span>' + item.km + ' km</span><strong>' + (showPrice ? ui.money(item.fare) : 'Call') + '</strong></button>';
          }).join('') + '</div>';
        box.querySelectorAll('[data-radius-km]').forEach(function(btn){
          btn.addEventListener('click', function(){
            var km = Number(btn.getAttribute('data-radius-km'));
            var found = list.filter(function(x){return x.km===km;})[0];
            if (found) {
              var out = document.getElementById('fare-output');
              var sub = document.getElementById('fare-sub');
              var note = document.getElementById('fare-note');
              if (out) out.textContent = showPrice ? ui.money(found.fare) : 'Call / negotiate';
              if (sub) sub.textContent = 'Radius estimate: ' + found.km + ' km from pickup (straight-line).';
              if (note) note.textContent = 'Radius pricing is a straight-line guide from pickup. Actual trip fare uses route distance when you request a ride.';
            }
          });
        });
      }
    }

    async function renderRiders(targetLayer) {
      var host = document.getElementById('rider-availability');
      try {
        var riders = await db.listAvailableRiders();
        riders = (riders || []).filter(function(r){ return typeof r.lat === 'number' && typeof r.lng === 'number' && isFinite(r.lat) && isFinite(r.lng); });
        if (host) host.textContent = riders.length ? (riders.length + ' motorcycle' + (riders.length === 1 ? '' : 's') + ' available nearby.') : 'No motorcycles available nearby right now. You can still request a ride.';
        var layer = targetLayer || riderLayer;
        if (layer && window.L) {
          layer.clearLayers();
          riders.slice(0, 30).forEach(function(r){
            L.marker([r.lat, r.lng], { icon: iconBike() }).addTo(layer).bindPopup('Available motorcycle');
          });
        }
        return riders;
      } catch (e) {
        if (host) host.textContent = 'Motorcycle availability will appear when location service is connected.';
        return [];
      }
    }

    function syncModeUI() {
      document.querySelectorAll('[data-map-mode]').forEach(function(btn){
        btn.classList.toggle('is-active', btn.getAttribute('data-map-mode') === mapMode);
      });
      var radius = document.getElementById('radius-card');
      if (radius) radius.hidden = mapMode !== 'radius';
    }

    async function computeAndRender(openMap) {
      routeInfo = null;
      var out = document.getElementById('fare-output');
      var sub = document.getElementById('fare-sub');
      var note = document.getElementById('fare-note');
      var optionFare = document.getElementById('ride-option-fare');
      var fare = 0;
      var distanceKm = 0;
      var usedRoad = false;

      if (pickupPoint && destPoint) {
        var road = await fetchRoute(pickupPoint, destPoint);
        if (road && road.distanceKm) {
          routeInfo = road;
          distanceKm = road.distanceKm;
          fare = pricing.estimateFare(settings, distanceKm);
          usedRoad = true;
        } else {
          distanceKm = pricing.haversineKm(pickupPoint.lat, pickupPoint.lng, destPoint.lat, destPoint.lng);
          fare = pricing.estimateFare(settings, distanceKm);
        }
      } else if (!pickupPoint && destPoint) {
        var match = dests.filter(function(d){ return d.label === destPoint.label && d.price; })[0];
        if (match) fare = match.price;
      }

      if (out) out.textContent = showPrice ? (fare > 0 ? ui.money(fare) : 'Select destination') : 'Call / negotiate';
      if (optionFare) optionFare.textContent = showPrice ? (fare > 0 ? ui.money(fare) : '—') : 'Call';
      if (sub) sub.textContent = mapMode === 'radius'
        ? 'Tap a radius circle for a straight-line estimate.'
        : (pickupPoint && destPoint ? (usedRoad ? ('Road distance: ' + distanceKm.toFixed(1) + ' km' + (routeInfo && routeInfo.durationMin ? (' · about ' + Math.max(1, Math.round(routeInfo.durationMin)) + ' min') : '')) : ('Estimated distance: ' + distanceKm.toFixed(1) + ' km (straight-line fallback)')) : 'Based on actual route distance when available.');
      if (note) note.textContent = mapMode === 'radius'
        ? 'Radius pricing is a straight-line guide from pickup. Actual trip fare uses route distance when you request a ride.'
        : (showPrice ? (pickupPoint && destPoint ? (usedRoad ? 'Fare is calculated from the actual road route and current pricing settings.' : 'Route service unavailable; fare uses straight-line distance fallback. You can still request a ride.') : 'Select pickup and destination to see the route and fare.') : 'Prices are hidden right now. You can still request and confirm by call.');

      renderMap();
      if (openMap && pickupPoint && destPoint && typeof pickupPoint.lat === 'number' && typeof destPoint.lat === 'number') {
        openRouteScreen({ fare: fare, distanceKm: distanceKm, usedRoad: usedRoad });
      }
      return { fare: fare, distanceKm: distanceKm, usedRoad: usedRoad };
    }

    function openRouteScreen(calc) {
      if (!pickupPoint || !destPoint || typeof pickupPoint.lat !== 'number' || typeof destPoint.lat !== 'number') return;
      var existing = document.querySelector('.map-picker.route-screen'); if (existing) existing.remove();
      var overlay = ui.el('<div class="map-picker route-screen" role="dialog" aria-modal="true">' +
        '<div class="map-picker__canvas" id="route-map"></div>' +
        '<button type="button" class="map-picker__back" data-route-close aria-label="Back">' + ICONS.back + '</button>' +
        '<div class="map-picker__sheet">' +
          '<div class="sheet-handle"></div>' +
          '<p class="eyebrow">Trip route</p>' +
          '<h2>' + ui.esc((destPoint && destPoint.label) || 'Destination') + '</h2>' +
          '<p class="muted">' + ui.esc((pickupPoint && pickupPoint.label) || 'Pickup') + ' ? ' + ui.esc((destPoint && destPoint.label) || 'Destination') + '</p>' +
          '<p class="muted" id="route-screen-note">' + (calc && calc.usedRoad ? ('Road distance: ' + Number(calc.distanceKm||0).toFixed(1) + ' km') : 'Estimated route') + '</p>' +
          '<div class="booking-fare-inline" style="margin-top:10px;"><span class="booking-fare-inline__label">Estimated fare</span><strong class="booking-fare-inline__value">' + (showPrice ? ((calc && calc.fare)>0 ? ui.money(calc.fare) : 'Select destination') : 'Call / negotiate') + '</strong><small class="muted">Fare uses actual route distance and current pricing settings.</small></div>' +
          '<button type="button" class="cta-black" id="route-request-btn" style="margin-top:14px;">' + (kind === 'ride' ? 'REQUEST A RIDE' : 'REQUEST DELIVERY') + '</button>' +
        '</div></div>');
      document.body.appendChild(overlay);
      if (window.L) {
        var rmap = L.map(overlay.querySelector('#route-map'), { zoomControl:true, attributionControl:false });
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(rmap);
        var rl = L.layerGroup().addTo(rmap);
        var rad = L.layerGroup().addTo(rmap);
        setTimeout(function(){ try{ rmap.invalidateSize(); renderMap(rmap, rl, rad); } catch(e){} }, 80);
      } else {
        overlay.querySelector('#route-map').innerHTML = mapEmbedHTML((pickupPoint&&pickupPoint.label)||'Pickup', (destPoint&&destPoint.label)||'Destination', pickupPoint, destPoint);
      }
      overlay.addEventListener('click', function(e){ if (e.target.closest('[data-route-close]')) overlay.remove(); });
      overlay.querySelector('#route-request-btn').addEventListener('click', function(){ overlay.remove(); var btn = document.getElementById('request-ride-btn'); if (btn) btn.click(); });
    }

    function bindAutocomplete(input, type) {
      if (!input) return;
      var box = document.getElementById(type === 'pickup' ? 'pickup-suggestions' : 'dropoff-suggestions');
      var timer = null;
      function close() { if (box) { box.hidden = true; box.innerHTML = ''; } }
      function render(items) {
        if (!box) return;
        if (!items.length) { close(); return; }
        box.hidden = false;
        box.innerHTML = items.map(function(item, idx){
          return '<button type="button" class="place-suggestion" data-idx="' + idx + '"><strong>' + ui.esc(item.label) + '</strong><small>' + ui.esc(item.sub || '') + '</small></button>';
        }).join('');
        box.querySelectorAll('[data-idx]').forEach(function(btn){
          btn.addEventListener('mousedown', function(ev){ ev.preventDefault(); });
          btn.addEventListener('click', function(){
            var item = items[Number(btn.getAttribute('data-idx'))];
            if (!item) return;
            if (type === 'pickup') {
              pickupPoint = { lat: item.lat, lng: item.lng, label: item.label, address: item.sub || item.label };
              input.value = item.label;
              currentLocation = { lat: item.lat, lng: item.lng, label: item.label, accuracy: null, savedAt: new Date().toISOString() };
              saveLocation(currentLocation);
            } else {
              destPoint = { lat: item.lat, lng: item.lng, label: item.label, address: item.sub || item.label };
              input.value = item.label;
            }
            close();
            computeAndRender(true);
          });
        });
      }

      input.addEventListener('input', function(){
        var q = (input.value || '').trim();
        if (type === 'pickup') { if (pickupPoint && q !== pickupPoint.label) pickupPoint = null; }
        if (type === 'dropoff') { if (destPoint && q !== destPoint.label) destPoint = null; }
        clearTimeout(timer);
        if (q.length < 2) { close(); return; }
        timer = setTimeout(async function(){
          var items = [];
          if (mapsConfigured()) {
            try {
              var gm = await loadGoogleMaps();
              var service = new gm.places.AutocompleteService();
              var bias = (pickupPoint || currentLocation) ? { lat: (pickupPoint||currentLocation).lat, lng: (pickupPoint||currentLocation).lng } : { lat: -13.7804, lng: 34.4587 };
              items = await new Promise(function(resolve){
                service.getPlacePredictions({ input: q, componentRestrictions: { country: 'mw' }, locationBias: new gm.Circle({ center: bias, radius: 50000 }).getBounds() }, function(preds, status){
                  if (status !== gm.places.PlacesServiceStatus.OK || !preds) return resolve([]);
                  var tmp = document.createElement('div');
                  var places = new gm.places.PlacesService(tmp);
                  var out = []; var pending = Math.min(preds.length, 5);
                  preds.slice(0,5).forEach(function(p){
                    places.getDetails({ placeId: p.place_id, fields: ['geometry','name','formatted_address'] }, function(detail, st){
                      if (st === gm.places.PlacesServiceStatus.OK && detail && detail.geometry && detail.geometry.location) {
                        out.push({ label: detail.name || p.structured_formatting.main_text, sub: detail.formatted_address || p.description, lat: detail.geometry.location.lat(), lng: detail.geometry.location.lng() });
                      }
                      pending -= 1; if (pending === 0) resolve(out);
                    });
                  });
                });
              });
            } catch (e) { items = []; }
          }
          if (!items.length) items = await nominatimSearch(q, pickupPoint || currentLocation);
          // always merge local Salima/offline landmarks so they work even with Google/noisy internet
          var local = localPlaceSearch(q, pickupPoint || currentLocation);
          if (local.length) items = local.concat(items);
          // also include matching fixed destinations / known Salima places (offline-friendly)
          var ql = q.toLowerCase();
          var extra = [];
          if (type === 'dropoff') {
            dests.forEach(function(d){
              var hay = (String(d.label||'') + ' ' + String(d.from||'')).toLowerCase();
              if (hay.indexOf(ql) > -1 && typeof d.lat === 'number') {
                extra.push({ label: d.label, sub: 'Saved destination (fixed route)', lat: d.lat, lng: d.lng, price: d.price, local:true });
              }
            });
          }
          if (extra.length) items = extra.concat(items);
          var seen = {};
          items = items.filter(function(it){ var k=(it.label+'|'+it.lat.toFixed(4)+','+it.lng.toFixed(4)).toLowerCase(); if(seen[k]) return false; seen[k]=true; return true; }).slice(0,6);
          render(items);
        }, 260);
      });
      input.addEventListener('blur', function(){ setTimeout(close, 160); });
    }

    bindAutocomplete(pickupInput(), 'pickup');
    bindAutocomplete(dropoffInput(), 'dropoff');

    var clearBtn = document.getElementById('clear-destination');
    if (clearBtn) clearBtn.addEventListener('click', function(){ destPoint = null; if (dropoffInput()) { dropoffInput().value=''; dropoffInput().focus(); } computeAndRender(); });

    document.querySelectorAll('[data-map-mode]').forEach(function(btn){
      btn.addEventListener('click', function(){ mapMode = btn.getAttribute('data-map-mode'); syncModeUI(); renderMap(); if (mapMode==='radius') computeAndRender(); });
    });

    // Auto-capture pickup GPS with permission (and keep manual "Use my location" button).
    async function autoPickup(manual) {
      if (!manual && pickupPoint && pickupInput() && pickupInput().value) { return; }
      if (!manual && KBZ.permissions && KBZ.permissions.alreadyPrompted && KBZ.permissions.alreadyPrompted() && !readSavedLocation()) {
        setStatus('Location was not granted. Enter pickup manually, tap "Use my location", or use Set location on map.');
        return;
      }
      setStatus(manual ? 'Getting your current location...' : 'Detecting your current location...');
      var loc = await captureLocation(null, { silent: !manual, maximumAge: manual ? 0 : 120000, timeout: 12000 });
      if (!loc) {
        var saved = readSavedLocation();
        if (saved && !pickupPoint) {
          currentLocation = saved;
          var revSaved = await reverseGeocode(saved.lat, saved.lng);
          pickupPoint = { lat: saved.lat, lng: saved.lng, label: (revSaved && revSaved.label) || 'Saved location', address: (revSaved && revSaved.address) || 'Saved location' };
          if (pickupInput() && !pickupInput().value) pickupInput().value = pickupPoint.label;
          setStatus('Using your last saved location. Tap "Use my location" to refresh GPS.');
          computeAndRender();
          return;
        }
        setStatus('Could not get GPS. Enter pickup manually or use Set location on map.');
        return;
      }
      currentLocation = loc;
      var rev = await reverseGeocode(loc.lat, loc.lng);
      pickupPoint = { lat: loc.lat, lng: loc.lng, label: (rev && rev.label) || 'Current location', address: (rev && rev.address) || 'Current location', accuracy: loc.accuracy || null };
      if (pickupInput()) pickupInput().value = pickupPoint.label;
      var accuracyText = loc.accuracy ? ' (~' + Math.round(loc.accuracy) + 'm)' : '';
      setStatus('Pickup set from your current location' + accuracyText + '.');
      computeAndRender();
    }

    // Map picker (real)
    var mapPickBtn = document.getElementById('pick-on-map');
    if (mapPickBtn) mapPickBtn.addEventListener('click', function(){ openMapPicker(); });
    var useMyLocationBtn = document.getElementById('use-my-location');
    if (useMyLocationBtn) useMyLocationBtn.addEventListener('click', function(){
      if (useMyLocationBtn) { useMyLocationBtn.disabled = true; useMyLocationBtn.classList.add('is-loading'); }
      Promise.resolve(autoPickup(true)).finally(function(){
        if (useMyLocationBtn) { useMyLocationBtn.disabled = false; useMyLocationBtn.classList.remove('is-loading'); }
      });
    });

    function openMapPicker() {
      var existing = document.querySelector('.map-picker'); if (existing) existing.remove();
      var overlay = ui.el('<div class="map-picker" role="dialog" aria-modal="true">' +
        '<div class="map-picker__canvas" id="picker-map"></div>' +
        '<button type="button" class="map-picker__back" data-picker-close aria-label="Back">' + ICONS.back + '</button>' +
        '<span class="map-picker__pin">' + ICONS.pin + '</span>' +
        '<button type="button" class="map-picker__locate" id="picker-locate" aria-label="Locate me">' + ICONS.locate + '</button>' +
        '<div class="map-picker__sheet">' +
          '<div class="sheet-handle"></div>' +
          '<p class="eyebrow">Set location on map</p>' +
          '<h2>Move the map to choose</h2>' +
          '<p class="muted" id="picker-status">Drag the map so the pin points to your pickup or destination.</p>' +
          '<label class="field"><span>Selected location</span><input class="input" id="picker-address" value="' + ui.esc((pickupPoint && pickupPoint.label) || '') + '"></label>' +
          '<div class="row" style="gap:8px;margin-top:10px;">' +
            '<button type="button" class="btn btn--ghost" id="picker-use-pickup" style="flex:1">Use as pickup</button>' +
            '<button type="button" class="btn btn--primary" id="picker-use-dest" style="flex:1">Use as destination</button>' +
          '</div>' +
        '</div></div>');
      document.body.appendChild(overlay);
      var pmap = null; var center = pickupPoint || currentLocation || {lat:-13.9833,lng:33.7833};
      if (window.L) {
        pmap = L.map(overlay.querySelector('#picker-map'), { zoomControl:true, attributionControl:false }).setView([center.lat, center.lng], pickupPoint?15:12);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(pmap);
        setTimeout(function(){ try{pmap.invalidateSize();}catch(e){} }, 80);
      } else {
        overlay.querySelector('#picker-map').innerHTML = mapEmbedHTML('Pickup','Destination',center,null);
      }
      var addr = overlay.querySelector('#picker-address');
      var pstatus = overlay.querySelector('#picker-status');
      async function lookupCenter() {
        if (!pmap) return;
        var c = pmap.getCenter();
        pstatus.textContent = 'Finding place name...';
        var rev = await reverseGeocode(c.lat, c.lng);
        addr.value = (rev && rev.label) || (c.lat.toFixed(5) + ', ' + c.lng.toFixed(5));
        addr.dataset.lat = c.lat; addr.dataset.lng = c.lng; addr.dataset.address = (rev && rev.address) || addr.value;
        pstatus.textContent = 'Pin location updated.';
      }
      if (pmap) { pmap.on('moveend', lookupCenter); lookupCenter(); }
      overlay.addEventListener('click', function(e){ if (e.target.closest('[data-picker-close]')) overlay.remove(); });
      overlay.querySelector('#picker-locate').addEventListener('click', async function(){
        pstatus.textContent = 'Finding your location...';
        try {
          var pos = await new Promise(function(resolve,reject){ navigator.geolocation.getCurrentPosition(resolve,reject,{enableHighAccuracy:true,timeout:12000,maximumAge:300000}); });
          if (pmap) pmap.setView([pos.coords.latitude,pos.coords.longitude], 16);
        } catch(e){ pstatus.textContent = 'Could not get your location.'; }
      });
      function apply(type) {
        var lat = Number(addr.dataset.lat || center.lat); var lng = Number(addr.dataset.lng || center.lng);
        var point = { lat: lat, lng: lng, label: (addr.value || '').trim() || 'Selected location', address: addr.dataset.address || addr.value || '' };
        if (type === 'pickup') { pickupPoint = point; if (pickupInput()) pickupInput().value = point.label; currentLocation = {lat:lat,lng:lng,label:point.label,accuracy:null,savedAt:new Date().toISOString()}; saveLocation(currentLocation); setStatus('Pickup set from map.'); }
        else { destPoint = point; if (dropoffInput()) dropoffInput().value = point.label; }
        overlay.remove(); computeAndRender(type === 'dest');
      }
      overlay.querySelector('#picker-use-pickup').addEventListener('click', function(){ apply('pickup'); });
      overlay.querySelector('#picker-use-dest').addEventListener('click', function(){ apply('dest'); });
    }

    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      if (submitting) return;
      var btn = document.getElementById('request-ride-btn');
      var v = ui.formValues(form);
      try {
        if (!pickupPoint && pickupInput() && pickupInput().value.trim()) {
          // allow manual text pickup with no coords
          pickupPoint = { label: pickupInput().value.trim(), address: pickupInput().value.trim() };
        }
        if (!destPoint && dropoffInput() && dropoffInput().value.trim()) {
          var typed = dropoffInput().value.trim().toLowerCase();
          var match = dests.filter(function(d){ return String(d.label||'').toLowerCase() === typed && typeof d.lat === 'number'; })[0];
          if (match) {
            destPoint = { lat: match.lat, lng: match.lng, label: match.label, address: match.label };
          } else {
            setStatus('Please select a destination suggestion so we can calculate the route.');
            throw new Error('Select a destination from suggestions or use Set location on map.');
          }
        }
        var calc = await computeAndRender();
        var fare = calc.fare || 0;
        if (showPrice && fare <= 0) throw new Error('Select a destination to calculate the fare.');
        submitting = true;
        if (btn) { btn.disabled = true; btn.textContent = 'REQUESTING...'; }
        var pickupLat = pickupPoint && typeof pickupPoint.lat === 'number' ? pickupPoint.lat : null;
        var pickupLng = pickupPoint && typeof pickupPoint.lng === 'number' ? pickupPoint.lng : null;
        var dropLat = destPoint && typeof destPoint.lat === 'number' ? destPoint.lat : null;
        var dropLng = destPoint && typeof destPoint.lng === 'number' ? destPoint.lng : null;
        var km = Number(calc.distanceKm || ((pickupLat!=null && dropLat!=null) ? pricing.haversineKm(pickupLat,pickupLng,dropLat,dropLng) : 1));

        var order = await db.createOrder({
          customer_id: session.user.id, kind: kind, status: 'pending',
          pickup_address: (pickupPoint && pickupPoint.label) || v.pickup_address, dropoff_address: (destPoint && destPoint.label) || v.dropoff_address,
          pickup_lat: pickupLat, pickup_lng: pickupLng,
          dropoff_lat: dropLat, dropoff_lng: dropLng,
          distance_km: Number(km || 1), subtotal: fare, delivery_fee: 0, total: fare,
          payment_method: 'cash', payment_status: 'unpaid',
          notes: [v.phone && ('Phone: ' + v.phone), v.parcel_size && ('Size: ' + v.parcel_size), v.notes, destPoint ? ('Destination: ' + destPoint.label) : '', !showPrice ? 'PRICE HIDDEN: negotiate/call before trip' : ''].filter(Boolean).join(' · ')
        });
        await db.appendLedger({ entity_type: 'order', entity_id: order.id, event_type: 'order_placed', payload: { kind: kind, total: fare, pickup: (pickupPoint && pickupPoint.label) || v.pickup_address, dropoff: (destPoint && destPoint.label) || v.dropoff_address }, actor_id: session.user.id });
        ui.toast(kind === 'ride' ? 'Ride requested' : 'Delivery requested', 'success');
        router.go('orders/' + order.id);
      } catch (err) {
        ui.toast(err.message || 'Could not place request', 'error');
        submitting = false;
        if (btn) { btn.disabled = false; btn.textContent = kind === 'ride' ? 'REQUEST A RIDE' : 'REQUEST DELIVERY'; }
      }
    });

    syncModeUI();
    ensureMap();
    await autoPickup();
    renderRiders();
    setInterval(renderRiders, 15000);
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
          '<small id="pc-location-status" class="muted">' + (saved ? 'Using your saved location.' : 'Detecting your current location...') + '</small>' +
          '<label class="field" style="margin-top:10px;"><span>Destination</span><select class="input" id="pc-destination"><option value="">Select destination</option>' + dests.map(function(d){ return '<option value="'+ui.esc(d.id)+'">'+ui.esc(d.label)+'</option>'; }).join('') + '</select></label>' +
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
    document.getElementById('pc-destination').addEventListener('change', function(e){
      var dest = getDest();
      var t = document.querySelector('[name=pc_dest_text]');
      if (dest && t) t.value = dest.label;
      refresh();
    });
    var txt = document.querySelector('[name=pc_dest_text]');
    if (txt) txt.addEventListener('input', refresh);
    var pcUse = document.getElementById('pc-use-my-location');
    if (pcUse) pcUse.addEventListener('click', async function(){
      pcUse.disabled = true;
      try { var loc = await captureLocation('pc-location-status', { message: 'Getting your current location...', successMessage: 'Location updated. Calculating fares...' }); if (loc) { currentLocation = loc; refresh(); } } catch(e) {}
      pcUse.disabled = false;
    });
    refresh();
    (async function autoPc(){
      if (currentLocation) return;
      if (KBZ.permissions && KBZ.permissions.alreadyPrompted && KBZ.permissions.alreadyPrompted() && !readSavedLocation()) return;
      try {
        var loc = await captureLocation('pc-location-status', { silent: true });
        if (loc) { currentLocation = loc; refresh(); }
      } catch(e) {}
    })();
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
          ((productImage(p)) ? '<img src="' + ui.esc(productImage(p)) + '" alt="">' :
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
                '<div class="cart-item__img">' + ((item.image_url || PRODUCT_IMAGES[item.name]) ? '<img src="' + ui.esc(item.image_url || PRODUCT_IMAGES[item.name]) + '" alt="">' : '<span class="product-card__icon">' + ICONS.product + '</span>') + '</div>' +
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
        '<strong>' + ui.esc(o.kind === 'shop' ? (o.age_verified ? 'Shop order (18+)' : 'Shop order') : o.kind.charAt(0).toUpperCase() + o.kind.slice(1)) + '</strong>' +
        '<small>' + ui.esc(o.dropoff_address || o.pickup_address || 'No address') + '</small>' +
        '<small class="muted">' + ui.esc(day) + (time ? ' ? ' + ui.esc(time) : '') + '</small>' +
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
        '<div class="profile-hero">' +
          '<div class="profile-hero__meta">' +
            '<p class="eyebrow">KABAZA ' + ui.esc((KBZ.app && KBZ.app.role && KBZ.app.role() === 'rider') ? 'Biker' : 'Customer') + '</p>' +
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

        '<div class="card profile-card">' +
          '<div class="settings-list">' +
            '<button class="settings-row" id="edit-profile-btn" type="button"><span class="settings-row__icon">' + profileIcon('profile') + '</span><span class="settings-row__body"><strong>Personal details</strong><small>Edit your info</small></span><span class="settings-row__chev">' + ICONS.chevron + '</span></button>' +
            '<button class="settings-row" type="button" data-open-theme-picker="1"><span class="settings-row__icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" width="22" height="22"><path d="M12 2.5a9.5 9.5 0 1 0 0 19c.9 0 1.6-.7 1.6-1.6 0-.4-.2-.8-.5-1.1-.3-.3-.5-.7-.5-1.1 0-.9.7-1.6 1.6-1.6h1.9A3.4 3.4 0 0 0 19.5 12 7.5 7.5 0 0 0 12 2.5Z"/><circle cx="7.5" cy="11.5" r="1" fill="currentColor" stroke="none"/><circle cx="9" cy="7.5" r="1" fill="currentColor" stroke="none"/><circle cx="14.5" cy="7" r="1" fill="currentColor" stroke="none"/><circle cx="17" cy="10.5" r="1" fill="currentColor" stroke="none"/></svg></span><span class="settings-row__body"><strong>Appearance</strong><small data-theme-name>' + ui.esc((KBZ.app && KBZ.app.themeName && KBZ.app.themeName((KBZ.app.getTheme && KBZ.app.getTheme()) || 'dark')) || 'Dark Mode') + '</small></span><span class="settings-row__chev">' + ICONS.chevron + '</span></button>' +
            settingsRow('Privacy checkup', 'Control your data', '../privacy.html', 'privacy', true) +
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
