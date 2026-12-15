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
      '<div class="notice notice--warn">Alcohol and tobacco products are only sold to people aged 18 and over. A rider may ask for ID on delivery.</div>' +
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
        '<div class="modal__body"><div class="notice notice--warn">Alcohol is only sold to people aged 18 and over. Your rider may ask for ID on delivery.</div>' +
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

  function productCard(p, opts) {
    opts = opts || {};
    var showPrice = opts.showPrice !== false;
    return '<article class="product-card">' +
      '<div class="product-card__img">' +
        (p.image_url ? '<img src="' + ui.esc(p.image_url) + '" alt="">' :
          '<span class="product-card__emoji">' +
            (p.name.toLowerCase().indexOf('chibuku') > -1 ? '🍺' :
             p.name.toLowerCase().indexOf('chicken') > -1 ? '🍗' :
             p.name.toLowerCase().indexOf('maize') > -1 ? '🌽' :
             p.name.toLowerCase().indexOf('water') > -1 ? '💧' :
             p.name.toLowerCase().indexOf('bread') > -1 ? '🍞' : '🛍') + '</span>') +
        (p.age_restricted ? ui.ageBadge() : '') +
        (Number(p.stock_qty) === 0 && p.source === 'kabaza' ? '<span class="out-badge">Out of stock</span>' : '') +
      '</div>' +
      '<div class="product-card__body">' +
        '<h4>' + ui.esc(p.name) + '</h4>' +
        '<div class="product-card__meta">' + ui.sourceBadge(p) + '</div>' +
        '<div class="product-card__foot">' +
          '<strong>' + (showPrice ? ui.money(p.price) : 'Call / negotiate') + '</strong>' +
          '<button class="btn btn--small btn--primary" data-add="' + ui.esc(p.id) + '">Add +</button>' +
        '</div>' +
      '</div>' +
    '</article>';
  }

  function activeOrderCard(order) {
    return '<div class="active-order" onclick="location.hash=\'#/orders/' + ui.esc(order.id) + '\'">' +
      '<div class="active-order__top"><span class="live-dot"></span><strong>' +
        (order.kind === 'ride' ? 'Ride in progress' : order.kind === 'delivery' ? 'Delivery in progress' : 'Order in progress') +
      '</strong>' + ui.statusPill(order.status) + '</div>' +
      '<div class="active-order__route">' +
        '<div><span class="dot dot--green"></span>' + ui.esc(order.pickup_address || 'Pickup') + '</div>' +
        '<div><span class="dot dot--lime"></span>' + ui.esc(order.dropoff_address || 'Destination') + '</div>' +
      '</div>' +
      '<div class="active-order__foot"><span>Tap to track live</span><span>?</span></div>' +
    '</div>';
  }

  function readSavedLocation() {
    try { var v = JSON.parse(localStorage.getItem(LOCATION_KEY) || 'null'); return v && typeof v.lat === 'number' ? v : null; } catch (e) { return null; }
  }
  function saveLocation(pos) { try { localStorage.setItem(LOCATION_KEY, JSON.stringify(pos)); } catch (e) {} }
  async function captureLocation(statusId) {
    var el = statusId ? document.getElementById(statusId) : null;
    if (el) el.textContent = 'Reading your location?';
    if (!navigator.geolocation) { if (el) el.textContent = 'Location is not available on this device.'; return null; }
    return new Promise(function (resolve) {
      navigator.geolocation.getCurrentPosition(function (pos) {
        var out = { lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy };
        saveLocation(out);
        if (el) el.textContent = 'Location ready (' + out.lat.toFixed(4) + ', ' + out.lng.toFixed(4) + ').';
        resolve(out);
      }, function () {
        if (el) el.textContent = 'Location permission needed. Turn on location and try again.';
        resolve(null);
      }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 300000 });
    });
  }

  // ------------------------------------------------------------------- home
  async function home(ctx, session) {
    // Render instantly with cached/default data, then refresh in background.
    var cachedProducts = [];
    try { cachedProducts = JSON.parse(localStorage.getItem('kbz_cache_products') || '[]') || []; } catch(e) {}
    var settings = {};
    try { settings = JSON.parse(localStorage.getItem('kbz_cache_settings') || '{}') || {}; } catch(e) {}
    var fixedPrices = [];
    try { fixedPrices = JSON.parse(localStorage.getItem('kbz_cache_fixed_prices') || '[]') || []; } catch(e) {}
    if (!fixedPrices.length && pricing.DEFAULT_ROUTES) fixedPrices = pricing.DEFAULT_ROUTES;
    var loc = readSavedLocation();

    function renderHome(state) {
      var showRidePrices = pricing.ridePricesVisible(state.settings);
      var showProductPrices = pricing.productPricesVisible(state.settings);
      var active = (state.orders || []).filter(function (o) {
        return ['pending', 'accepted', 'arriving', 'picked_up', 'in_transit'].indexOf(o.status) > -1;
      })[0];

      main().innerHTML =
      '<div class="page uber-page">' +
        '<div class="home-hero-map" aria-hidden="true">' +
          '<iframe class="home-hero-map__frame" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="https://www.google.com/maps?q=Salima,Malawi&z=13&output=embed"></iframe>' +
          '<div class="home-hero-map__shade"></div>' +
          '<div class="home-hero-map__label">Salima, Malawi</div>' +
        '</div>' +
        '<div class="home-search-card">' +
          '<h1 class="uber-title" style="margin:0 0 14px">Where to?</h1>' +
          '<button class="search-hero" id="home-search">' +
            '<span class="search-hero__icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg></span>' +
            '<span class="search-hero__text">Where to?</span>' +
            '<span class="search-hero__pill"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" style="width:16px;height:16px"><circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/></svg> Now</span>' +
          '</button>' +
        '</div>' +
        (!showRidePrices ? pricing.hiddenFareHtml(state.settings, 'ride') : '') +
        '<div class="suggest-list">' +
          '<button class="suggest-row" id="home-use-location">' +
            '<span class="suggest-row__icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 2v3M12 19v3M4.2 12H2M22 12h-2.2"/><circle cx="12" cy="12" r="6.5"/><circle cx="12" cy="12" r="2"/></svg></span>' +
            '<span class="suggest-row__body"><strong>' + (loc ? 'Use your current location' : 'Allow location') + '</strong><small id="home-location-status">' + (loc ? 'Pickup location saved. Tap to refresh.' : 'So we can calculate pickup and trip price.') + '</small></span>' +
          '</button>' +
        '</div>' +
        (active ? '<div style="margin-top:18px">' + activeOrderCard(active) + '</div>' : '') +
        '<h2 class="section-title">Suggestions</h2>' +
        '<div class="service-shortcuts">' +
          shortcut('ride','Ride','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="8"/><path d="M8 14l2-3 4-1 2 3"/><circle cx="9" cy="14" r="1.2" fill="currentColor"/><circle cx="15" cy="14" r="1.2" fill="currentColor"/></svg>') +
          shortcut('delivery','Delivery','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 7h11v8H3z"/><path d="M14 10h4l3 3v2h-7v-5z"/><circle cx="8" cy="18" r="1.5"/><circle cx="18" cy="18" r="1.5"/></svg>') +
          shortcut('shop/food','Food','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M7 3v7"/><path d="M10 3v7"/><path d="M4 3v4a3 3 0 0 0 6 0V3"/><path d="M17 3v18"/><path d="M17 3a3 3 0 0 1 3 3v4h-3"/></svg>') +
          shortcut('shop/grocery','Groceries','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 8V6a6 6 0 1 1 12 0v2"/><path d="M3 8h18l-1 13H4L3 8z"/></svg>') +
        '</div>' +
        '<div class="chip-row" style="margin-top:10px">' +
          '<a class="pill-chip" href="#/shop/alcohol">Drinks 18+</a>' +
          '<a class="pill-chip" href="#/shop">Shop all</a>' +
          '<a class="pill-chip" href="#/prices">Fixed prices</a>' +
        '</div>' +
        '<h2 class="section-title">Popular products</h2>' +
        (!showProductPrices ? '<p class="muted" style="margin:-6px 0 10px"><a href="#/prices">View fixed price list</a> · product prices are hidden right now.</p>' : '') +
        '<div class="carousel" id="popular-products">' + ((state.products && state.products.length) ? state.products.slice(0,8).map(function (p) { return productCard(p, { showPrice: showProductPrices }); }).join('') : '<div class="muted">Loading products…</div>') + '</div>' +
        '<div class="promo-card"><div><h3>Move around Salima</h3><p>Rides, deliveries and shopping in one place. Pay cash or mobile money.</p></div><div class="promo-card__art">K</div></div>' +
      '</div>';

      document.getElementById('home-search').addEventListener('click', function(){ router.go('ride'); });
      var locBtn = document.getElementById('home-use-location');
      if (locBtn) locBtn.addEventListener('click', async function(){
        var got = await captureLocation('home-location-status');
        if (got) { ui.toast('Location saved', 'success'); renderHome(state); }
      });
      ui.on(main(), 'click', '[data-go]', function (e, btn) { router.go(btn.getAttribute('data-go')); });
      wireProducts();
      renderFloatingCart();
    }

    var state = { orders: [], settings: settings, fixedPrices: fixedPrices, products: cachedProducts };
    renderHome(state);

    Promise.all([
      db.listOrders({ customerId: session.user.id }).catch(function(){ return []; }),
      db.getSettings().catch(function(){ return settings || {}; }),
      db.listFixedPrices().catch(function(){ return fixedPrices || []; }),
      db.listProducts({ activeOnly: true }).catch(function(){ return cachedProducts || []; })
    ]).then(function (res) {
      state.orders = res[0] || [];
      state.settings = res[1] || settings || {};
      state.fixedPrices = (res[2] && res[2].length ? res[2] : (pricing.DEFAULT_ROUTES || fixedPrices || []));
      state.products = res[3] || [];
      try { localStorage.setItem('kbz_cache_settings', JSON.stringify(state.settings)); } catch(e) {}
      try { localStorage.setItem('kbz_cache_fixed_prices', JSON.stringify(state.fixedPrices)); } catch(e) {}
      try { localStorage.setItem('kbz_cache_products', JSON.stringify((state.products||[]).slice(0,20))); } catch(e) {}
      renderHome(state);
    }).catch(function(e){ console.warn('home refresh failed', e); });
  }

  function renderFloatingCart() {
    var existing = document.getElementById('floating-cart');
    var n = cartCount();
    if (!n) { if (existing) existing.remove(); return; }
    var total = cart().reduce(function(sum,i){ return sum + Number(i.price||0)*Number(i.qty||0); }, 0);
    var html = '<a class="floating-cart" id="floating-cart" href="#/cart"><span>View cart <small>(' + n + ')</small></span><span>' + ui.money(total) + '</span></a>';
    if (existing) { existing.outerHTML = html; return; }
    var host = document.querySelector('.page') || main();
    if (host) host.insertAdjacentHTML('beforeend', html);
  }
  function shortcut(path, label, icon) {
    return '<a class="shortcut" href="#/' + path + '"><span class="shortcut__icon">' + icon + '</span><span class="shortcut__label">' + ui.esc(label) + '</span></a>';
  }

  function wireProducts() {
    ui.on(main(), 'click', '[data-add]', async function (e, btn) {
      var p = await db.getProduct(btn.getAttribute('data-add'));
      if (p) await addToCart(p);
    });
  }

  // ----------------------------------------------- ride & delivery ordering
  function priceMapSVG(origin, dest, km) {
    var size = 320;
    var cx = 70, cy = 170;
    var scale = 7.2;
    var r = Math.max(20, Math.min(130, Number(km || 1) * scale));
    var dx = cx + r;
    var dy = cy - Math.min(90, r * 0.45);
    var rings = [1,2,3,4].map(function (n) {
      var rr = Math.max(18, n * scale);
      return '<circle cx="'+cx+'" cy="'+cy+'" r="'+rr+'" fill="none" stroke="#9fd3ff" stroke-width="1" stroke-dasharray="4 4"/>' +
        '<text x="'+(cx+rr+3)+'" y="'+(cy-3)+'" font-size="9" fill="#5a7089">'+n+'km</text>';
    }).join('');
    return '<svg viewBox="0 0 '+size+' 220" class="price-map" role="img" aria-label="Distance map">' +
      '<defs><linearGradient id="mapg" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="#eaf6ff"/><stop offset="100%" stop-color="#d7ecfb"/></linearGradient></defs>' +
      '<rect x="0" y="0" width="'+size+'" height="220" rx="16" fill="url(#mapg)"/>' +
      '<path d="M0 150 C50 130 90 170 150 145 C210 120 260 140 320 125 L320 220 L0 220 Z" fill="#c9e7d7" opacity=".7"/>' +
      '<path d="M20 70 L120 60 L190 90 L290 70" fill="none" stroke="#ffffff" stroke-width="8" stroke-linecap="round"/>' +
      '<path d="M20 70 L120 60 L190 90 L290 70" fill="none" stroke="#b7d6ea" stroke-width="3" stroke-linecap="round"/>' +
      rings +
      '<circle cx="'+cx+'" cy="'+cy+'" r="'+r+'" fill="rgba(76,201,240,.10)" stroke="#4cc9f0" stroke-width="2"/>' +
      '<line x1="'+cx+'" y1="'+cy+'" x2="'+dx+'" y2="'+dy+'" stroke="#0b3a72" stroke-width="2.5"/>' +
      '<circle cx="'+cx+'" cy="'+cy+'" r="7" fill="#0b3a72"/><circle cx="'+cx+'" cy="'+cy+'" r="3" fill="#4cc9f0"/>' +
      '<circle cx="'+dx+'" cy="'+dy+'" r="7" fill="#f5b642"/><circle cx="'+dx+'" cy="'+dy+'" r="3" fill="#fff"/>' +
      '<text x="'+(cx+10)+'" y="'+(cy+18)+'" font-size="10" fill="#082247">'+ui.esc(origin||'Pickup')+'</text>' +
      '<text x="'+Math.min(250,dx-10)+'" y="'+Math.max(14,dy-10)+'" font-size="10" fill="#082247">'+ui.esc(dest||'Dropoff')+'</text>' +
      '</svg>';
  }

  function mapEmbedHTML(originLabel, destLabel, originLatLng, destLatLng) {
    var src = '';
    if (originLatLng && destLatLng && typeof originLatLng.lat === 'number' && typeof destLatLng.lat === 'number') {
      src = 'https://www.google.com/maps?saddr=' + encodeURIComponent(originLatLng.lat + ',' + originLatLng.lng) + '&daddr=' + encodeURIComponent(destLatLng.lat + ',' + destLatLng.lng) + '&output=embed';
    } else if (destLatLng && typeof destLatLng.lat === 'number') {
      src = 'https://www.google.com/maps?q=' + encodeURIComponent(destLatLng.lat + ',' + destLatLng.lng) + '&z=14&output=embed';
    } else {
      var q = destLabel || originLabel || 'Salima, Malawi';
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
      '<div class="page-head booking-head">' +
        '<a href="#/home" class="back-link">‹ Back</a>' +
        '<h1 class="uber-title" style="margin-bottom:6px">' + (isRide ? 'Plan your ride' : 'Plan your delivery') + '</h1>' +
        '<p class="muted">Set your pickup and destination to get an estimate.</p>' +
      '</div>' +
      '<form id="book-form" class="book-form">' +
        '<div class="card booking-card">' +
          '<div class="route-inputs route-inputs--uber">' +
            '<div class="route-line"><span class="dot dot--pickup"></span><div class="route-inputs__line"></div><span class="dot dot--drop"></span></div>' +
            '<div class="route-inputs__fields">' +
              ui.field({ label: 'Pickup', name: 'pickup_address', placeholder: 'Your pickup location', required: true, value: saved ? 'My current location' : 'PUMA ENERGY SENGABAY' }) +
              ui.field({ label: 'Destination', name: 'dropoff_address', placeholder: 'Where are you going?', required: true }) +
            '</div>' +
          '</div>' +
          '<div class="location-tools">' +
            '<button type="button" class="btn btn--ghost btn--small" id="use-location">Use my location</button>' +
            '<small id="location-status" class="muted">' + (saved ? 'Location ready. You can refresh it.' : 'Allow location so we can calculate your trip.') + '</small>' +
          '</div>' +
        '</div>' +

        '<div class="card booking-card">' +
          '<div class="profile-card__head"><h3>Choose destination</h3></div>' +
          '<label class="field"><span>Popular destinations</span><select class="input" name="destination_id" id="destination-id">' + destOptions + '</select></label>' +
          '<p class="fineprint">Select a destination or type it above. Price is calculated from your pickup location to destination.</p>' +
        '</div>' +

        '<div class="card booking-card">' +
          '<div class="profile-card__head"><h3>Trip details</h3></div>' +
          ui.field({ label: 'Phone number', name: 'phone', placeholder: '+265...', required: true, value: (KBZ.app.session() && KBZ.app.session().profile && KBZ.app.session().profile.phone) || '' }) +
          (!isRide ? '<div class="form-grid">' + ui.field({ label: 'What are you sending?', name: 'notes', type: 'textarea', placeholder: 'e.g. documents, parcel' }) + ui.field({ label: 'Parcel size', name: 'parcel_size', type: 'select', options: ['Small', 'Medium', 'Large'] }) + '</div>' : '') +
        '</div>' +

        '<div class="card booking-card">' +
          '<div class="profile-card__head"><h3>Map & estimate</h3><a class="link-arrow" href="#/prices">Fixed prices</a></div>' +
          (!showPrice ? pricing.hiddenFareHtml(settings, 'ride') : '') +
          '<div id="map-card">' + mapEmbedHTML('Pickup', 'Salima, Malawi', saved, null) + '</div>' +
          '<p class="fineprint" id="fare-note">' + (showPrice ? 'Estimate updates based on your pickup and destination.' : 'Prices are hidden right now. You can still request and confirm by call.') + '</p>' +
        '</div>' +

        '<div class="booking-bottom">' +
          '<div class="booking-fare-box" id="fare-notice"><small>Estimated fare</small><strong id="fare-output">' + (showPrice ? 'Select destination' : 'Call / negotiate') + '</strong><small class="muted" id="fare-sub">Based on pickup and destination.</small></div>' +
          '<button class="cta-black" type="submit">' + (isRide ? 'Request ride' : 'Request delivery') + '</button>' +
          '<p class="fineprint" style="text-align:center;margin-top:10px">Cash or mobile money after confirmation.</p>' +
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
      if (map) map.innerHTML = mapEmbedHTML(pickupLabel, (dropoffInput && dropoffInput.value) || (dest && dest.label) || 'Salima, Malawi', currentLocation, dest && typeof dest.lat === 'number' ? {lat:dest.lat,lng:dest.lng} : null);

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
        if (pickup && (!pickup.value || pickup.value === 'PUMA ENERGY SENGABAY')) pickup.value = 'My current location';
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
      btn.disabled = true; btn.textContent = 'Finding a rider...';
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
        '<div class="page-head"><a href="#/services" class="back-link">‹ Services</a><h1 class="uber-title" style="margin-bottom:6px">Calculate price</h1><p class="muted">Use your location and destination to get an estimate.</p></div>' +
        '<div class="card booking-card">' +
          '<div class="location-tools"><button type="button" class="btn btn--primary btn--small" id="pc-use-location">Use my location</button><small id="pc-location-status" class="muted">' + (saved ? 'Location ready.' : 'Location needed for estimate.') + '</small></div>' +
          '<label class="field" style="margin-top:14px"><span>Destination</span><select class="input" id="pc-destination"><option value="">Select destination</option>' + dests.map(function(d){ return '<option value="'+ui.esc(d.id)+'">'+ui.esc(d.label)+'</option>'; }).join('') + '</select></label>' +
          ui.field({ label: 'Or type destination name', name: 'pc_dest_text', placeholder: 'e.g. Lakeside Hotel', value: '' }) +
        '</div>' +
        '<div class="card booking-card"><div class="profile-card__head"><h3>Map</h3></div><div id="pc-map">' + mapEmbedHTML('My location', 'Salima, Malawi', saved, null) + '</div></div>' +
        '<div class="card booking-card"><div class="profile-card__head"><h3>Estimate</h3></div>' +
          (!showPrice ? pricing.hiddenFareHtml(settings, 'ride') : '<div class="booking-fare-box" style="padding:0;background:transparent;border:0"><small style="color:#666">Estimated fare</small><strong id="pc-fare" style="font-size:34px;display:block;color:#000">Select destination</strong><small class="muted" id="pc-note">Based on your pickup location and destination.</small></div>') +
          '<div style="margin-top:16px"><a class="cta-black" href="#/ride" id="pc-request" style="display:block;text-align:center;text-decoration:none">Request ride</a></div>' +
        '</div>' +
      '</div>';

    var currentLocation = saved;
    function getDest(){ var id = (document.getElementById('pc-destination')||{}).value || ''; return dests.filter(function(d){ return d.id===id; })[0] || null; }
    function refresh(){
      var dest = getDest();
      var text = (document.querySelector('[name=pc_dest_text]')||{}).value || '';
      var label = (dest && dest.label) || text || 'Salima, Malawi';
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
    var settings = await db.getSettings().catch(function(){ return {}; });
    var showProductPrices = pricing.productPricesVisible(settings);
    var query = String((ctx.query && ctx.query.q) || '');
    var products = await db.listProducts({ categorySlug: slug || undefined, q: query || undefined, activeOnly: true });

    main().innerHTML =
      '<div class="page page--shop uber-page">' +
        '<div class="shop-head">' +
          '<div><a href="#/services" class="back-link">‹ Services</a><p class="eyebrow">KABAZA store</p><h1>' + (activeCat ? ui.esc(activeCat.name) : 'Shopping') + '</h1>' +
          '<p class="muted">Choose a category or search for what you need.</p></div>' +
          '<a href="#/cart" class="cart-link">Cart <span class="cart-badge" id="cart-badge">' + cartCount() + '</span></a>' +
        '</div>' +
        '<div class="search-bar search-bar--shop"><input class="input" id="product-search" placeholder="Search groceries, food, drinks..." value="' + ui.esc(query) + '">' +
          '<button class="btn btn--primary" id="search-btn">Search</button></div>' +
        '<div class="category-chips">' +
          chip('#/shop', 'All', !slug) +
          categories.map(function (c) {
            return chip('#/shop/' + ui.esc(c.slug), (c.icon ? (c.icon + ' ') : '') + ui.esc(c.name), slug === c.slug);
          }).join('') +
        '</div>' +
        (!showProductPrices ? '<div class="notice notice--warn" style="margin-top:8px"><strong>Product prices hidden.</strong> You can still browse and order. <a href="#/prices">View fixed price list</a></div>' : '') +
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

  // ------------------------------------------------------------------- cart
  async function cartPage(ctx, session) {
    var totals = await cartTotals();
    var showProductPrices = pricing.productPricesVisible(totals.settings);
    main().innerHTML =
      '<div class="page page--cart">' +
        '<div class="page-head"><a href="#/shop" class="back-link">← Continue shopping</a>' +
          '<h1>Your cart</h1><p class="muted">' + cartCount() + ' items</p></div>' +
        (!showProductPrices && totals.items.length ? '<div class="notice notice--warn"><strong>Product prices are hidden right now.</strong> Confirm totals by call before delivery. <a href="#/prices">View fixed price list</a></div>' : '') +
        (totals.items.length ?
          '<div class="cart-layout">' +
            '<div class="cart-items">' + totals.items.map(function (item, idx) {
              return '<div class="cart-item">' +
                '<div class="cart-item__img">' + (item.image_url ? '<img src="' + ui.esc(item.image_url) + '">' : '🛍') + '</div>' +
                '<div class="cart-item__info"><strong>' + ui.esc(item.name) + '</strong>' +
                  ui.sourceBadge(item) + (item.age_restricted ? ui.ageBadge() : '') +
                  '<span class="muted">' + (showProductPrices ? ui.money(item.price) + ' each' : 'Price on confirmation') + '</span></div>' +
                '<div class="cart-item__controls">' +
                  '<button class="qty-btn" data-dec="' + idx + '">−</button>' +
                  '<span>' + item.qty + '</span>' +
                  '<button class="qty-btn" data-inc="' + idx + '">+</button>' +
                '</div>' +
                '<strong class="cart-item__price">' + (showProductPrices ? ui.money(item.price * item.qty) : 'Call / negotiate') + '</strong>' +
                '<button class="icon-btn cart-item__remove" data-remove="' + idx + '">×</button>' +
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
        '<div class="page-head"><a href="#/cart" class="back-link">← Back to cart</a>' +
          '<h1>Checkout</h1><p class="muted">Almost there.</p></div>' +
        '<form id="checkout-form" class="checkout-layout">' +
          '<div>' +
            ui.card(
              '<h3>Delivery details</h3>' +
              ui.field('Delivery address', 'address', { placeholder: 'e.g. Chipoka, Salima', required: true, value: session.profile.city || '' }) +
              ui.field('Phone number', 'phone', { placeholder: '+265 999 000 000', required: true, value: session.profile.phone || '' }) +
              ui.field('Delivery note', 'note', { type: 'textarea', placeholder: 'Landmark, instructions…' })
            ) +
            (hasAlcohol ? '<div class="notice notice--warn">This order contains alcohol. You must be 18 or older. ' +
              (ageVerified() ? '✓ Age confirmed.' : '<button type="button" class="link-button" id="verify-age">Verify my age</button>') + '</div>' : '') +
            ui.card(
              '<h3>Payment</h3>' +
              '<label class="radio-row"><input type="radio" name="payment_method" value="paychangu" checked>' +
                '<span><strong>Mobile money</strong><small>Pay securely with PayChangu (TNM Mpamba, Airtel Money)</small></span></label>' +
              '<label class="radio-row"><input type="radio" name="payment_method" value="cash">' +
                '<span><strong>Pay on delivery</strong><small>Pay the rider in cash when your order arrives</small></span></label>'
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
        '<div class="page-head"><a href="#/home" class="back-link">← Back</a><h1>Fixed price list</h1>' +
        '<p class="muted">Current Sengabay route prices. During fuel crises prices may be hidden in booking and negotiated by call.</p></div>' +
        (!showRide ? '<div class="notice notice--warn"><strong>Ride prices are currently hidden in the app.</strong> Use this list as reference, then confirm by phone/call before travel. <a class="btn btn--ghost btn--small" href="tel:'+tel+'">Call '+ui.esc(phone)+'</a></div>' : '') +
        ui.card('<div class="summary-row"><span>Estimate</span><strong>' + (showRide ? 'Based on pickup and destination' : 'Call / negotiate') + '</strong></div>' +
          '<div class="summary-row"><span>Pricing mode</span><strong>' + ui.esc(sset.pricing_mode === 'fixed' ? 'Fixed route prices' : 'Map / distance') + '</strong></div>') +
        ui.section('Sengabay fixed routes', 'Admin-managed reference prices') +
        '<div class="table-wrap"><table class="table"><thead><tr><th>From</th><th>To</th><th>Price</th></tr></thead><tbody>' +
          fixedPrices.map(function (r) {
            return '<tr><td>' + ui.esc(r.from) + '</td><td>' + ui.esc(r.to) + '</td><td><strong>' + (showRide ? ui.money(r.price) : 'Call / negotiate') + '</strong></td></tr>';
          }).join('') +
        '</tbody></table></div>' +
        '<p class="fineprint" style="margin-top:14px">Need a custom trip? Use <a href="#/price-check">Calculate price</a> or <a href="#/ride">request a ride</a>. Call <a href="tel:'+tel+'">'+ui.esc(phone)+'</a>.</p>' +
      '</div>';
  }

  async function services(ctx, session) {
    var count = cartCount();
    main().innerHTML =
      '<div class="page uber-page">' +
        '<h1 class="uber-title">Services</h1>' +
        '<p class="muted" style="margin:-8px 0 18px">Get moving, shop, or check a trip price.</p>' +
        '<div class="services-grid">' +
          serviceTile('ride', 'Ride', 'Request a boda ride', '🏍') +
          serviceTile('delivery', 'Delivery', 'Send a parcel or errand', '📦') +
          serviceTile('shop', 'Shopping', 'Browse groceries, food & drinks', '🛍') +
          serviceTile('price-check', 'Calculate price', 'Get an estimate from your location', '💰') +
          serviceTile('cart', 'Cart', count ? (count + ' item' + (count===1?'':'s') + ' ready') : 'Your cart is empty', '🛒', count ? String(count) : '') +
          serviceTile('activity', 'Activity', 'Trips and orders', '📋') +
        '</div>' +
      '</div>';
  }

  function serviceTile(path, name, sub, icon, badge) {
    return '<a class="service-tile" href="#/' + path + '">' +
      '<div class="service-tile__top"><div class="service-tile__name">' + ui.esc(name) + '</div><div class="service-tile__icon">' + icon + '</div></div>' +
      '<div><div class="service-tile__sub">' + ui.esc(sub) + '</div>' + (badge ? '<div style="margin-top:10px"><span class="service-tile__badge">' + ui.esc(badge) + '</span></div>' : '') + '</div>' +
    '</a>';
  }

  async function activity(ctx, session) {
    return orders(ctx, session, { title: 'Activity', emptyTitle: 'There is no activities', emptyBody: 'Your trips and orders will show up here.' });
  }
  async function orders(ctx, session, opts) {
    opts = opts || {};
    var list = [];
    try { list = await db.listOrders({ customerId: session.user.id }); } catch (e) { list = []; }
    var settings = {};
    try { settings = await db.getSettings(); } catch (e) { settings = {}; }
    main().innerHTML =
      '<div class="page page--orders uber-page">' +
        '<div class="page-head"><h1 class="uber-title" style="margin-bottom:6px">' + ui.esc(opts.title || 'Your orders') + '</h1><p class="muted">Rides, deliveries and shop orders.</p></div>' +
        '<div class="filter-chips">' +
          '<button class="chip is-active" data-filter="all">All</button>' +
          '<button class="chip" data-filter="active">Active</button>' +
          '<button class="chip" data-filter="completed">Completed</button>' +
          '<button class="chip" data-filter="shop">Shop</button>' +
        '</div>' +
        '<div id="orders-list">' + (list.length ? list.map(function(o){ return orderRow(o, settings); }).join('') :
          ui.empty(opts.emptyTitle || 'No orders yet', opts.emptyBody || 'Book a ride or shop to see your orders here.', '<a class="btn btn--primary" href="#/home">Get started</a>')) + '</div>' +
      '</div>';

    ui.on(main(), 'click', '[data-filter]', function (e, btn) {
      ui.qsa('[data-filter]', main()).forEach(function (b) { b.classList.remove('is-active'); });
      btn.classList.add('is-active');
      var f = btn.getAttribute('data-filter');
      var filtered = list.filter(function (o) {
        if (f === 'all') return true;
        if (f === 'active') return ['pending', 'accepted', 'arriving', 'picked_up', 'in_transit'].indexOf(o.status) > -1;
        if (f === 'completed') return o.status === 'completed';
        return o.kind === f;
      });
      document.getElementById('orders-list').innerHTML = filtered.length ? filtered.map(function (o) { return orderRow(o, settings); }).join('') : ui.empty('Nothing here', 'Try another filter.');
    });
  }

  function orderRow(o) {
    var icon = o.kind === 'ride' ? '🏍' : o.kind === 'delivery' ? '📦' : '🛍';
    return '<a class="order-row" href="#/orders/' + ui.esc(o.id) + '">' +
      '<span class="order-row__icon">' + icon + '</span>' +
      '<span class="order-row__main"><strong>' + ui.esc(o.kind === 'shop' ? (o.age_verified ? 'Shop order · 18+' : 'Shop order') : o.kind.charAt(0).toUpperCase() + o.kind.slice(1)) + '</strong>' +
        '<small>' + ui.esc(o.dropoff_address || '—') + '</small>' +
        '<small class="muted">' + ui.date(o.created_at) + '</small></span>' +
      '<span class="order-row__right">' + ui.statusPill(o.status) + '<strong>' + ui.money(o.total) + '</strong></span>' +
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
        '<div class="page-head"><a href="#/orders" class="back-link">← All orders</a>' +
          '<h1>' + (order.kind === 'ride' ? 'Ride' : order.kind === 'delivery' ? 'Delivery' : 'Order') + ' details</h1>' +
          '<p class="muted">' + ui.date(order.created_at) + ' · ' + ui.esc(order.id) + '</p></div>' +
        '<div class="detail-layout">' +
          '<div>' +
            ui.card(
              '<div class="detail-status"><h2>' + ui.statusPill(order.status) + '</h2>' +
                '<span class="muted">' + ui.esc(order.payment_status) + '</span></div>' +
              '<div class="route-detail">' +
                '<div><span class="dot dot--green"></span><div><small>Pickup</small><strong>' + ui.esc(order.pickup_address) + '</strong></div></div>' +
                '<div><span class="dot dot--lime"></span><div><small>Destination</small><strong>' + ui.esc(order.dropoff_address) + '</strong></div></div>' +
              '</div>' +
              (order.notes ? '<p class="muted">' + ui.esc(order.notes) + '</p>' : '') +
              (rider ? '<div class="rider-card">' + ui.avatar('Rider', '', 44) +
                '<div><strong>Your rider</strong><small>' + ui.esc(rider.vehicle_type || 'Boda') + ' · ' + ui.esc(rider.plate_number || '') + '</small></div>' +
                '<span class="rating">★ ' + Number(rider.rating || 5).toFixed(1) + '</span></div>' : '') +
              (order.payment_status !== 'paid' && order.payment_method === 'paychangu' && !hide ?
                '<div class="pay-block"><button class="btn btn--primary btn--block btn--large" id="pay-now">Pay ' + ui.money(order.total) + ' with mobile money</button>' +
                '<p class="fineprint" id="pay-stage"></p></div>' :
                '<div class="notice notice--success">' + (order.payment_status === 'paid' ? '✓ Payment confirmed' : (hide ? 'Confirm fare by call / in person' : 'Pay on delivery')) + '</div>')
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
    var settings = await db.getSettings().catch(function(){ return {}; });
    main().innerHTML =
      '<div class="page uber-page profile-page">' +
        '<h1 class="uber-title">My Profile</h1>' +
        '<div class="profile-hero profile-hero--uber">' +
          '<label class="avatar-upload" title="Change photo">' + ui.avatar(p.full_name, p.avatar_url, 72) +
            '<input type="file" id="avatar-input" accept="image/*" style="display:none">' +
            '<span class="avatar-upload__badge">Edit</span>' +
          '</label>' +
          '<div class="profile-hero__meta">' +
            '<h2>' + ui.esc(p.full_name || 'Customer') + '</h2>' +
            '<p>' + ui.esc(p.phone || p.email || '') + '</p>' +
            (p.city ? '<p class="muted" style="margin-top:4px">' + ui.esc(p.city) + '</p>' : '') +
          '</div>' +
        '</div>' +

        '<div class="card profile-card">' +
          '<div class="profile-card__head"><h3>Personal details</h3><span class="muted">Edit your info</span></div>' +
          '<form id="profile-form" class="form-grid">' +
            ui.field({ label: 'Full name', name: 'full_name', value: p.full_name || '', required: true }) +
            ui.field({ label: 'Phone number', name: 'phone', value: p.phone || '', placeholder: '+265...', required: true }) +
            ui.field({ label: 'Default city', name: 'city', value: p.city || 'Salima' }) +
            '<div class="form-actions"><button class="btn btn--primary" type="submit">Save changes</button></div>' +
          '</form>' +
        '</div>' +

        '<div class="card profile-card">' +
          '<div class="profile-card__head"><h3>Account</h3></div>' +
          '<div class="settings-list">' +
            '<a class="settings-row" href="#/activity"><span class="settings-row__icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M7 3h7l5 5v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M14 3v5h5"/></svg></span><span>Activity</span><span class="settings-row__chev">›</span></a>' +
            '<a class="settings-row" href="#/orders"><span class="settings-row__icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 7h18M6 7V5h12v2M6 7l1 12h10l1-12"/></svg></span><span>Orders</span><span class="settings-row__chev">›</span></a>' +
            '<a class="settings-row" href="#/prices"><span class="settings-row__icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 21s-7-6.2-7-11a7 7 0 1 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.7"/></svg></span><span>Fixed prices</span><span class="settings-row__chev">›</span></a>' +
            '<a class="settings-row" href="tel:' + ui.esc(((window.KBZ_CONFIG || {}).supportPhone) || '+265999008305') + '"><span class="settings-row__icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M22 16.9v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.17 12.81 19.8 19.8 0 0 1 1.11 4.14 2 2 0 0 1 3.09 2h3a2 2 0 0 1 2 1.72c.13 1 .37 1.98.72 2.92a2 2 0 0 1-.45 2.11L7.09 10a16 16 0 0 0 6.91 6.91l1.27-1.27a2 2 0 0 1 2.11-.45c.94.35 1.92.59 2.92.72A2 2 0 0 1 22 16.9z"/></svg></span><span>Support</span><span class="settings-row__chev">›</span></a>' +
            '<a class="settings-row" href="../terms.html" target="_blank" rel="noopener"><span class="settings-row__icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3l7 3v5c0 5-3 7.5-7 9-4-1.5-7-4-7-9V6l7-3z"/></svg></span><span>Terms & privacy</span><span class="settings-row__chev">›</span></a>' +
            (demo ? '<button class="settings-row" id="switch-role-btn" type="button"><span class="settings-row__icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M16 3l4 4-4 4"/><path d="M20 7H9"/><path d="M8 21l-4-4 4-4"/><path d="M4 17h11"/></svg></span><span>Switch role (demo)</span><span class="settings-row__chev">›</span></button>' : '') +
          '</div>' +
        '</div>' +

        '<div class="profile-logout-wrap">' +
          '<button class="btn btn--ghost btn--danger btn--block" id="signout-btn" type="button">Log out</button>' +
          '<p class="muted" style="margin-top:10px;text-align:center;font-size:13px">KABAZA v' + ui.esc((window.KBZ_CONFIG||{}).version||'1.0.0') + '</p>' +
        '</div>' +
      '</div>';

    var sr = document.getElementById('switch-role-btn');
    if (sr && KBZ.app && KBZ.app.switchRole) sr.addEventListener('click', function(e){ e.preventDefault(); KBZ.app.switchRole(); });
    var so = document.getElementById('signout-btn');
    if (so && KBZ.app && KBZ.app.signOut) so.addEventListener('click', function(e){ e.preventDefault(); KBZ.app.signOut(); });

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

    document.getElementById('profile-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      var v = ui.formValues(e.target);
      try {
        await db.updateProfile(session.user.id, v);
        session.profile = Object.assign({}, session.profile, v);
        ui.toast('Profile saved', 'success');
        profile(ctx, session);
      } catch (err) {
        ui.toast(err.message || 'Could not save profile', 'error');
      }
    });
  }

  function readSavedLocation() {
    try { var v = JSON.parse(localStorage.getItem(LOCATION_KEY) || 'null'); return v && typeof v.lat === 'number' ? v : null; } catch (e) { return null; }
  }
  function saveLocation(pos) { try { localStorage.setItem(LOCATION_KEY, JSON.stringify(pos)); } catch (e) {} }
  async function captureLocation(statusId) {
    var el = statusId ? document.getElementById(statusId) : null;
    if (el) el.textContent = 'Reading your location?';
    if (!navigator.geolocation) { if (el) el.textContent = 'Location is not available on this device.'; return null; }
    return new Promise(function (resolve) {
      navigator.geolocation.getCurrentPosition(function (pos) {
        var out = { lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy };
        saveLocation(out);
        if (el) el.textContent = 'Location ready (' + out.lat.toFixed(4) + ', ' + out.lng.toFixed(4) + ').';
        resolve(out);
      }, function () {
        if (el) el.textContent = 'Location permission needed. Turn on location and try again.';
        resolve(null);
      }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 300000 });
    });
  }

  // ------------------------------------------------------------------- home
  function renderFloatingCart() {
    var existing = document.getElementById('floating-cart');
    var n = cartCount();
    if (!n) { if (existing) existing.remove(); return; }
    var total = cart().reduce(function(sum,i){ return sum + Number(i.price||0)*Number(i.qty||0); }, 0);
    var html = '<a class="floating-cart" id="floating-cart" href="#/cart"><span>View cart <small>(' + n + ')</small></span><span>' + ui.money(total) + '</span></a>';
    if (existing) { existing.outerHTML = html; return; }
    var host = document.querySelector('.page') || main();
    if (host) host.insertAdjacentHTML('beforeend', html);
  }
  function shortcut(path, label, icon) {
    return '<a class="shortcut" href="#/' + path + '"><span class="shortcut__icon">' + icon + '</span><span class="shortcut__label">' + ui.esc(label) + '</span></a>';
  }

  function wireProducts() {
    ui.on(main(), 'click', '[data-add]', async function (e, btn) {
      var p = await db.getProduct(btn.getAttribute('data-add'));
      if (p) await addToCart(p);
    });
  }

  // ----------------------------------------------- ride & delivery ordering
  function priceMapSVG(origin, dest, km) {
    var size = 320;
    var cx = 70, cy = 170;
    var scale = 7.2;
    var r = Math.max(20, Math.min(130, Number(km || 1) * scale));
    var dx = cx + r;
    var dy = cy - Math.min(90, r * 0.45);
    var rings = [1,2,3,4].map(function (n) {
      var rr = Math.max(18, n * scale);
      return '<circle cx="'+cx+'" cy="'+cy+'" r="'+rr+'" fill="none" stroke="#9fd3ff" stroke-width="1" stroke-dasharray="4 4"/>' +
        '<text x="'+(cx+rr+3)+'" y="'+(cy-3)+'" font-size="9" fill="#5a7089">'+n+'km</text>';
    }).join('');
    return '<svg viewBox="0 0 '+size+' 220" class="price-map" role="img" aria-label="Distance map">' +
      '<defs><linearGradient id="mapg" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="#eaf6ff"/><stop offset="100%" stop-color="#d7ecfb"/></linearGradient></defs>' +
      '<rect x="0" y="0" width="'+size+'" height="220" rx="16" fill="url(#mapg)"/>' +
      '<path d="M0 150 C50 130 90 170 150 145 C210 120 260 140 320 125 L320 220 L0 220 Z" fill="#c9e7d7" opacity=".7"/>' +
      '<path d="M20 70 L120 60 L190 90 L290 70" fill="none" stroke="#ffffff" stroke-width="8" stroke-linecap="round"/>' +
      '<path d="M20 70 L120 60 L190 90 L290 70" fill="none" stroke="#b7d6ea" stroke-width="3" stroke-linecap="round"/>' +
      rings +
      '<circle cx="'+cx+'" cy="'+cy+'" r="'+r+'" fill="rgba(76,201,240,.10)" stroke="#4cc9f0" stroke-width="2"/>' +
      '<line x1="'+cx+'" y1="'+cy+'" x2="'+dx+'" y2="'+dy+'" stroke="#0b3a72" stroke-width="2.5"/>' +
      '<circle cx="'+cx+'" cy="'+cy+'" r="7" fill="#0b3a72"/><circle cx="'+cx+'" cy="'+cy+'" r="3" fill="#4cc9f0"/>' +
      '<circle cx="'+dx+'" cy="'+dy+'" r="7" fill="#f5b642"/><circle cx="'+dx+'" cy="'+dy+'" r="3" fill="#fff"/>' +
      '<text x="'+(cx+10)+'" y="'+(cy+18)+'" font-size="10" fill="#082247">'+ui.esc(origin||'Pickup')+'</text>' +
      '<text x="'+Math.min(250,dx-10)+'" y="'+Math.max(14,dy-10)+'" font-size="10" fill="#082247">'+ui.esc(dest||'Dropoff')+'</text>' +
      '</svg>';
  }

  function serviceTile(path, name, sub, icon, badge) {
    return '<a class="service-tile" href="#/' + path + '">' +
      '<div class="service-tile__top"><div class="service-tile__name">' + ui.esc(name) + '</div><div class="service-tile__icon">' + icon + '</div></div>' +
      '<div><div class="service-tile__sub">' + ui.esc(sub) + '</div>' + (badge ? '<div style="margin-top:10px"><span class="service-tile__badge">' + ui.esc(badge) + '</span></div>' : '') + '</div>' +
    '</a>';
  }

  function orderRow(o) {
    var icon = o.kind === 'ride' ? '🏍' : o.kind === 'delivery' ? '📦' : '🛍';
    return '<a class="order-row" href="#/orders/' + ui.esc(o.id) + '">' +
      '<span class="order-row__icon">' + icon + '</span>' +
      '<span class="order-row__main"><strong>' + ui.esc(o.kind === 'shop' ? (o.age_verified ? 'Shop order · 18+' : 'Shop order') : o.kind.charAt(0).toUpperCase() + o.kind.slice(1)) + '</strong>' +
        '<small>' + ui.esc(o.dropoff_address || '—') + '</small>' +
        '<small class="muted">' + ui.date(o.created_at) + '</small></span>' +
      '<span class="order-row__right">' + ui.statusPill(o.status) + '<strong>' + ui.money(o.total) + '</strong></span>' +
    '</a>';
  }

  function readSavedLocation() {
    try { var v = JSON.parse(localStorage.getItem(LOCATION_KEY) || 'null'); return v && typeof v.lat === 'number' ? v : null; } catch (e) { return null; }
  }
  function saveLocation(pos) { try { localStorage.setItem(LOCATION_KEY, JSON.stringify(pos)); } catch (e) {} }
  async function captureLocation(statusId) {
    var el = statusId ? document.getElementById(statusId) : null;
    if (el) el.textContent = 'Reading your location?';
    if (!navigator.geolocation) { if (el) el.textContent = 'Location is not available on this device.'; return null; }
    return new Promise(function (resolve) {
      navigator.geolocation.getCurrentPosition(function (pos) {
        var out = { lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy };
        saveLocation(out);
        if (el) el.textContent = 'Location ready (' + out.lat.toFixed(4) + ', ' + out.lng.toFixed(4) + ').';
        resolve(out);
      }, function () {
        if (el) el.textContent = 'Location permission needed. Turn on location and try again.';
        resolve(null);
      }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 300000 });
    });
  }

  // ------------------------------------------------------------------- home
  function shortcut(path, label, icon) {
    return '<a class="shortcut" href="#/' + path + '"><span class="shortcut__icon">' + icon + '</span><span class="shortcut__label">' + ui.esc(label) + '</span></a>';
  }

  function wireProducts() {
    ui.on(main(), 'click', '[data-add]', async function (e, btn) {
      var p = await db.getProduct(btn.getAttribute('data-add'));
      if (p) await addToCart(p);
    });
  }

  // ----------------------------------------------- ride & delivery ordering
  function priceMapSVG(origin, dest, km) {
    var size = 320;
    var cx = 70, cy = 170;
    var scale = 7.2;
    var r = Math.max(20, Math.min(130, Number(km || 1) * scale));
    var dx = cx + r;
    var dy = cy - Math.min(90, r * 0.45);
    var rings = [1,2,3,4].map(function (n) {
      var rr = Math.max(18, n * scale);
      return '<circle cx="'+cx+'" cy="'+cy+'" r="'+rr+'" fill="none" stroke="#9fd3ff" stroke-width="1" stroke-dasharray="4 4"/>' +
        '<text x="'+(cx+rr+3)+'" y="'+(cy-3)+'" font-size="9" fill="#5a7089">'+n+'km</text>';
    }).join('');
    return '<svg viewBox="0 0 '+size+' 220" class="price-map" role="img" aria-label="Distance map">' +
      '<defs><linearGradient id="mapg" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="#eaf6ff"/><stop offset="100%" stop-color="#d7ecfb"/></linearGradient></defs>' +
      '<rect x="0" y="0" width="'+size+'" height="220" rx="16" fill="url(#mapg)"/>' +
      '<path d="M0 150 C50 130 90 170 150 145 C210 120 260 140 320 125 L320 220 L0 220 Z" fill="#c9e7d7" opacity=".7"/>' +
      '<path d="M20 70 L120 60 L190 90 L290 70" fill="none" stroke="#ffffff" stroke-width="8" stroke-linecap="round"/>' +
      '<path d="M20 70 L120 60 L190 90 L290 70" fill="none" stroke="#b7d6ea" stroke-width="3" stroke-linecap="round"/>' +
      rings +
      '<circle cx="'+cx+'" cy="'+cy+'" r="'+r+'" fill="rgba(76,201,240,.10)" stroke="#4cc9f0" stroke-width="2"/>' +
      '<line x1="'+cx+'" y1="'+cy+'" x2="'+dx+'" y2="'+dy+'" stroke="#0b3a72" stroke-width="2.5"/>' +
      '<circle cx="'+cx+'" cy="'+cy+'" r="7" fill="#0b3a72"/><circle cx="'+cx+'" cy="'+cy+'" r="3" fill="#4cc9f0"/>' +
      '<circle cx="'+dx+'" cy="'+dy+'" r="7" fill="#f5b642"/><circle cx="'+dx+'" cy="'+dy+'" r="3" fill="#fff"/>' +
      '<text x="'+(cx+10)+'" y="'+(cy+18)+'" font-size="10" fill="#082247">'+ui.esc(origin||'Pickup')+'</text>' +
      '<text x="'+Math.min(250,dx-10)+'" y="'+Math.max(14,dy-10)+'" font-size="10" fill="#082247">'+ui.esc(dest||'Dropoff')+'</text>' +
      '</svg>';
  }

  function serviceTile(path, name, sub, icon, badge) {
    return '<a class="service-tile" href="#/' + path + '">' +
      '<div class="service-tile__top"><div class="service-tile__name">' + ui.esc(name) + '</div><div class="service-tile__icon">' + icon + '</div></div>' +
      '<div><div class="service-tile__sub">' + ui.esc(sub) + '</div>' + (badge ? '<div style="margin-top:10px"><span class="service-tile__badge">' + ui.esc(badge) + '</span></div>' : '') + '</div>' +
    '</a>';
  }

  function orderRow(o) {
    var icon = o.kind === 'ride' ? '🏍' : o.kind === 'delivery' ? '📦' : '🛍';
    return '<a class="order-row" href="#/orders/' + ui.esc(o.id) + '">' +
      '<span class="order-row__icon">' + icon + '</span>' +
      '<span class="order-row__main"><strong>' + ui.esc(o.kind === 'shop' ? (o.age_verified ? 'Shop order · 18+' : 'Shop order') : o.kind.charAt(0).toUpperCase() + o.kind.slice(1)) + '</strong>' +
        '<small>' + ui.esc(o.dropoff_address || '—') + '</small>' +
        '<small class="muted">' + ui.date(o.created_at) + '</small></span>' +
      '<span class="order-row__right">' + ui.statusPill(o.status) + '<strong>' + ui.money(o.total) + '</strong></span>' +
    '</a>';
  }

  KBZ.customer = {
    home: home, ride: ride, delivery: delivery, shop: shop,
    cart: cartPage, checkout: checkout, orders: orders, activity: activity,
    orderDetail: orderDetail, profile: profile, services: services, priceCheck: priceCheck,
    cartCount: cartCount, updateCartBadge: updateCartBadge, addToCart: addToCart
  };
})();
