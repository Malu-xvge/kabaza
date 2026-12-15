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
    var orders = await db.listOrders({ customerId: session.user.id });
    var active = orders.filter(function (o) {
      return ['pending', 'accepted', 'arriving', 'picked_up', 'in_transit'].indexOf(o.status) > -1;
    })[0];
    var settings = await db.getSettings();
    var fixedPrices = await db.listFixedPrices();
    if (!fixedPrices.length && pricing.DEFAULT_ROUTES) fixedPrices = pricing.DEFAULT_ROUTES;
    var name = (session.profile.full_name || 'there').split(' ')[0];
    var showRidePrices = pricing.ridePricesVisible(settings);
    var showProductPrices = pricing.productPricesVisible(settings);
    var loc = readSavedLocation();
    var suggestions = fixedPrices.slice(0,3);

    main().innerHTML =
      '<div class="page uber-page">' +
        '<h1 class="uber-title">Where to?</h1>' +
        '<button class="search-hero" id="home-search">' +
          '<span class="search-hero__icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg></span>' +
          '<span class="search-hero__text">Where to?</span>' +
        '</button>' +
        (!showRidePrices ? pricing.hiddenFareHtml(settings, 'ride') : '') +
        '<div class="suggest-list">' +
          '<button class="suggest-row" data-go="ride">' +
            '<span class="suggest-row__icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="8"/><path d="M12 8v5l3 2"/></svg></span>' +
            '<span class="suggest-row__body"><strong>' + (loc ? 'Use your location' : 'Set pickup location') + '</strong><small>' + (loc ? 'Pickup near you · ready for a ride' : 'Allow location for faster pickup') + '</small></span>' +
          '</button>' +
          suggestions.map(function (r) {
            return '<button class="suggest-row" data-route="' + ui.esc(r.id) + '">' +
              '<span class="suggest-row__icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 21s-7-6.2-7-11a7 7 0 1 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.7"/></svg></span>' +
              '<span class="suggest-row__body"><strong>' + ui.esc(r.to) + '</strong><small>' + ui.esc(r.from) + (showRidePrices ? ' · ' + ui.money(r.price) : '') + '</small></span>' +
            '</button>';
          }).join('') +
        '</div>' +

        (active ? '<div style="margin-top:18px">' + activeOrderCard(active) + '</div>' : '') +

        '<h2 class="section-title">Suggestions</h2>' +
        '<div class="service-shortcuts">' +
          shortcut('ride','Ride','🏍') +
          shortcut('delivery','Delivery','📦') +
          shortcut('shop/food','Food','🍛') +
          shortcut('shop/grocery','Groceries','🛒') +
        '</div>' +
        '<div class="chip-row" style="margin-top:10px">' +
          '<a class="pill-chip" href="#/shop/alcohol">Drinks 18+</a>' +
          '<a class="pill-chip" href="#/shop">Shop all</a>' +
          '<a class="pill-chip" href="#/prices">Fixed prices</a>' +
        '</div>' +

        '<h2 class="section-title">Popular products</h2>' +
        (!showProductPrices ? '<p class="muted" style="margin:-6px 0 10px"><a href="#/prices">View fixed price list</a> · product prices are hidden right now.</p>' : '') +
        '<div class="carousel" id="popular-products">' + ui.loading('Loading products…') + '</div>' +

        '<div class="promo-card"><div><h3>Move around Salima</h3><p>Rides, deliveries and shopping in one place. Pay cash or mobile money.</p></div><div class="promo-card__art">K</div></div>' +
      '</div>';

    document.getElementById('home-search').addEventListener('click', function(){ router.go('ride'); });
    ui.on(main(), 'click', '[data-go]', function (e, btn) { router.go(btn.getAttribute('data-go')); });
    ui.on(main(), 'click', '[data-route]', function (e, btn) {
      try { localStorage.setItem('kbz_selected_route', btn.getAttribute('data-route')); } catch(err) {}
      router.go('ride');
    });

    var products = await db.listProducts({ activeOnly: true });
    var el = document.getElementById('popular-products');
    if (el) el.innerHTML = products.slice(0, 8).map(function (p) { return productCard(p, { showPrice: showProductPrices }); }).join('') || ui.empty('No products yet', 'Check back soon.');
    wireProducts();
    renderFloatingCart();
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

  function orderForm(kind, zones, settings, fixedPrices) {
    var isRide = kind === 'ride';
    var sset = pricing.normalizeSettings(settings);
    var showPrice = pricing.ridePricesVisible(settings);
    var mode = sset.pricing_mode || 'map';
    var fixedOptions = '<option value="">Select fixed route (optional)</option>' +
      fixedPrices.map(function (r) { return '<option value="' + ui.esc(r.id) + '">' + ui.esc(pricing.routeLabel(r)) + ' — ' + ui.money(r.price) + '</option>'; }).join('');
    var zoneOptions = zones.map(function (z) { return { value: z.id, label: z.name }; });
    return '<div class="page page--book">' +
      '<div class="page-head"><a href="#/home" class="back-link">← Back</a>' +
        '<h1>' + (isRide ? 'Book a ride' : 'Send a delivery') + '</h1>' +
        '<p class="muted">' + (isRide ? 'A boda rider will pick you up in minutes.' : 'Tell us what to pick up and where to take it.') + '</p></div>' +
      '<form id="book-form" class="book-form">' +
        ui.card(
          '<div class="route-inputs">' +
            '<div class="route-line"><span class="dot dot--green"></span><div class="route-inputs__line"></div><span class="dot dot--lime"></span></div>' +
            '<div class="route-inputs__fields">' +
              ui.field('Pickup location', 'pickup_address', { placeholder: 'e.g. PUMA ENERGY SENGABAY', required: true, value: 'PUMA ENERGY SENGABAY' }) +
              ui.field('Destination', 'dropoff_address', { placeholder: 'e.g. MAFCO GATE', required: true }) +
            '</div>' +
          '</div>' +
          ui.field('Your phone number', 'phone', { placeholder: '+265 999 000 000', required: true, value: (KBZ.app.session() && KBZ.app.session().profile && KBZ.app.session().profile.phone) || '' }) +
          (!isRide ? ui.field('What are you sending?', 'notes', { type: 'textarea', placeholder: 'e.g. Documents, parcel, medicine' }) + ui.field('Parcel size', 'parcel_size', { type: 'select', options: ['Small', 'Medium', 'Large'] }) : '') +
          '<div class="price-mode">' +
            '<label class="radio-row"><input type="radio" name="fare_mode" value="map"' + (mode !== 'fixed' ? ' checked' : '') + '><span><strong>Map / distance</strong><small>Interactive radius pricing (offline map)</small></span></label>' +
            '<label class="radio-row"><input type="radio" name="fare_mode" value="fixed"' + (mode === 'fixed' ? ' checked' : '') + '><span><strong>Fixed route price</strong><small>Use admin-entered Sengabay routes</small></span></label>' +
          '</div>' +
          '<div id="map-pricing-block">' +
            '<div class="zone-row">' + ui.field('Pickup zone', 'pickup_zone', { type: 'select', options: zoneOptions }) + ui.field('Destination zone', 'dropoff_zone', { type: 'select', options: zoneOptions }) + '</div>' +
            '<div class="field"><span>Distance (km)</span><div style="display:flex;gap:10px;align-items:center">' +
              '<input class="input" type="range" name="distance_km" id="distance-km" min="0.5" max="30" step="0.5" value="3" style="flex:1">' +
              '<input class="input" type="number" id="distance-km-input" min="0.5" max="100" step="0.1" value="3" style="width:96px">' +
            '</div><small class="muted">Set distance by slider or type it. Fare updates automatically.</small></div>' +
            '<div class="map-card" id="map-card">' + priceMapSVG('Pickup', 'Dropoff', 3) + '</div>' +
            '<p class="fineprint">Drag the distance slider to see the radius covered on the map. ' + (showPrice ? ('Rate: ' + ui.money(sset.price_per_km) + ' per km.') : '') + ' Future option: OpenStreetMap tiles can be added when internet map mode is enabled.</p>' +
          '</div>' +
          '<div id="fixed-pricing-block" style="display:none">' +
            '<label class="field"><span>Fixed Sengabay route</span><select class="input" name="fixed_route" id="fixed-route">' + fixedOptions + '</select></label>' +
            '<p class="fineprint"><a class="link-arrow" href="#/prices">View full fixed price list →</a></p>' +
          '</div>' +
          '<div class="location-tools"><button type="button" class="btn btn--ghost btn--small" id="use-location">Use my location</button><small id="location-status" class="muted">' + (readSavedLocation() ? 'Saved location available.' : 'Allow location to capture pickup coordinates.') + '</small></div>'
        ) +
        (showPrice ?
          '<div class="fare-card" id="fare-card"><div><span id="fare-label">Estimated fare</span><strong id="fare-value">MK 0</strong></div><small class="muted" id="fare-note">' + ui.esc(sset.pricing_note || 'Final fare is confirmed by your rider.') + '</small></div>' :
          pricing.hiddenFareHtml(settings, 'ride') + '<div class="fare-card fare-card--hidden" id="fare-card"><div><span>Fare</span><strong id="fare-value">Call / negotiate</strong></div><small class="muted" id="fare-note">Fixed list is available if you need a reference price.</small></div>') +
        '<button class="btn btn--primary btn--block btn--large" type="submit">' + (isRide ? 'Request ride' : 'Request delivery') + '</button>' +
        '<p class="fineprint">You can pay the rider in cash or with mobile money after the ' + (isRide ? 'ride' : 'delivery') + ' is confirmed. <a href="#/prices">Fixed price list</a></p>' +
      '</form></div>';
  }

  function fareFor(zones, fromId, toId, distance, settings) {
    var km = Math.max(0.5, Number(distance) || 1);
    var sset = pricing.normalizeSettings(settings);
    var to = zones.filter(function (z) { return z.id === toId; })[0];
    var perKm = (to && Number(to.per_km)) || sset.price_per_km || 5000;
    return Math.round(perKm * km);
  }

  async function wireBooking(kind, zones, session, settings, fixedPrices) {
    var form = document.getElementById('book-form');
    if (!form) return;
    var currentLocation = readSavedLocation();
    var showPrice = pricing.ridePricesVisible(settings);

    function selectedRoute() {
      var id = (ui.qs('#fixed-route', form) || {}).value;
      return fixedPrices.filter(function (r) { return r.id === id; })[0] || null;
    }

    function updateFare() {
      var v = ui.formValues(form);
      var mode = v.fare_mode || 'map';
      var mapBlock = document.getElementById('map-pricing-block');
      var fixedBlock = document.getElementById('fixed-pricing-block');
      if (mapBlock) mapBlock.style.display = mode === 'fixed' ? 'none' : '';
      if (fixedBlock) fixedBlock.style.display = mode === 'fixed' ? '' : 'none';
      var km = Math.max(0.5, Number(v.distance_km) || 1);
      var kmLabel = document.getElementById('distance-km-label');
      if (kmLabel) kmLabel.textContent = km.toFixed(1);
      var kmInput = document.getElementById('distance-km-input');
      if (kmInput && document.activeElement !== kmInput) kmInput.value = String(km);
      var route = selectedRoute();
      var fare = mode === 'fixed' && route ? pricing.fixedRouteFare(route) : fareFor(zones, v.pickup_zone, v.dropoff_zone, km, settings);
      var label = mode === 'fixed' && route ? pricing.routeLabel(route) : ('Distance ' + km.toFixed(1) + ' km');
      var el = document.getElementById('fare-value');
      if (el) el.textContent = showPrice ? ui.money(fare) : 'Call / negotiate';
      var fareLabel = document.getElementById('fare-label');
      if (fareLabel) fareLabel.textContent = mode === 'fixed' && route ? 'Fixed route fare' : 'Estimated fare';
      var note = document.getElementById('fare-note');
      if (note && showPrice) note.textContent = mode === 'fixed' && route ? label : (label + ' · ' + ui.money((zones.filter(function(z){return z.id===v.dropoff_zone;})[0]||{}).per_km || pricing.normalizeSettings(settings).price_per_km) + '/km');
      var map = document.getElementById('map-card');
      if (map) map.innerHTML = priceMapSVG(v.pickup_address || 'Pickup', (mode === 'fixed' && route ? route.to : v.dropoff_address) || 'Dropoff', km);
      return { fare: fare, km: km, route: route, mode: mode };
    }

    form.addEventListener('input', function (e) {
      if (e.target && e.target.id === 'distance-km-input') {
        var range = document.getElementById('distance-km');
        if (range) range.value = e.target.value;
      }
      updateFare();
    });
    form.addEventListener('change', function (e) {
      if (e.target && e.target.name === 'fixed_route') {
        var route = selectedRoute();
        if (route) {
          var pickup = form.querySelector('[name="pickup_address"]');
          var dropoff = form.querySelector('[name="dropoff_address"]');
          if (pickup) pickup.value = route.from;
          if (dropoff) dropoff.value = route.to;
        }
      }
      updateFare();
    });
    var useLocationBtn = document.getElementById('use-location');
    if (useLocationBtn) useLocationBtn.addEventListener('click', async function () { currentLocation = await captureLocation('location-status'); updateFare(); });
    updateFare();

    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      var v = ui.formValues(form);
      var btn = form.querySelector('button[type="submit"]');
      btn.disabled = true; btn.textContent = 'Finding a rider…';
      try {
        var calc = updateFare();
        var from = zones.filter(function (z) { return z.id === v.pickup_zone; })[0] || {};
        var to = zones.filter(function (z) { return z.id === v.dropoff_zone; })[0] || {};
        var fare = calc.fare;
        var order = await db.createOrder({
          customer_id: session.user.id, kind: kind, status: 'pending',
          pickup_address: v.pickup_address, dropoff_address: v.dropoff_address,
          pickup_lat: (currentLocation && currentLocation.lat) || from.center_lat || null,
          pickup_lng: (currentLocation && currentLocation.lng) || from.center_lng || null,
          dropoff_lat: (calc.route && calc.route.lat) || to.center_lat || null,
          dropoff_lng: (calc.route && calc.route.lng) || to.center_lng || null,
          distance_km: Number(calc.km) || 1, subtotal: fare, delivery_fee: 0, total: fare,
          payment_method: 'cash', payment_status: 'unpaid',
          notes: [v.phone && ('Phone: ' + v.phone), v.parcel_size && ('Size: ' + v.parcel_size), v.notes, calc.route ? ('Fixed route: ' + pricing.routeLabel(calc.route)) : ('Distance pricing: ' + calc.km.toFixed(1) + ' km'), !showPrice ? 'PRICE HIDDEN: negotiate/call before trip' : ''].filter(Boolean).join(' · ')
        });
        await db.appendLedger({ entity_type: 'order', entity_id: order.id, event_type: 'order_placed', payload: { kind: kind, total: fare, pickup: v.pickup_address, pricing_mode: calc.mode, fixed_route: calc.route ? calc.route.id : null }, actor_id: session.user.id });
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

  // ------------------------------------------------------------------- shop
  async function shop(ctx, session) {
    var categories = await db.listCategories();
    var slug = ctx.params.category;
    var activeCat = categories.filter(function (c) { return c.slug === slug; })[0];
    var products = await db.listProducts({ categorySlug: slug, activeOnly: true });
    if (!slug) products = await db.listProducts({ activeOnly: true });

    main().innerHTML =
      '<div class="page page--shop">' +
        '<div class="shop-head">' +
          '<div><p class="eyebrow">KABAZA store</p><h1>' + (activeCat ? activeCat.icon + ' ' + ui.esc(activeCat.name) : 'Shop everything') + '</h1>' +
          '<p class="muted">In-stock items and partner products, clearly labelled.</p></div>' +
          '<a href="#/cart" class="cart-link">🛒 Cart <span class="cart-badge" id="cart-badge">' + cartCount() + '</span></a>' +
        '</div>' +
        '<div class="category-chips">' +
          '<a href="#/shop" class="chip ' + (!slug ? 'is-active' : '') + '">All</a>' +
          categories.map(function (c) {
            return '<a href="#/shop/' + ui.esc(c.slug) + '" class="chip ' + (slug === c.slug ? 'is-active' : '') + '">' +
              c.icon + ' ' + ui.esc(c.name) + '</a>';
          }).join('') +
        '</div>' +
        '<div class="search-bar"><input class="input" id="product-search" placeholder="Search products…" value="' + ui.esc(ctx.query.q || '') + '">' +
          '<button class="btn btn--primary" id="search-btn">Search</button></div>' +
        '<div class="legend">' +
          '<span>' + ui.sourceBadge({ source: 'kabaza' }) + '</span>' +
          '<span>' + ui.sourceBadge({ source: 'partner' }) + '</span>' +
          '<span class="age-badge">18+</span><span class="muted">Age restricted</span>' +
        '</div>' +
        '<div class="product-grid" id="product-grid">' +
          (products.length ? products.map(productCard).join('') : ui.empty('Nothing here yet', 'Check back soon or browse another category.')) +
        '</div>' +
      '</div>';

    wireProducts();
    updateCartBadge();

    function runSearch() {
      var q = ui.qs('#product-search').value.trim();
      if (!q) { router.go('shop' + (slug ? '/' + slug : '')); return; }
      db.listProducts({ q: q }).then(function (results) {
        ui.qs('#product-grid').innerHTML = results.length ? results.map(productCard).join('') : ui.empty('No matches', 'Try a different search.');
        wireProducts();
      });
    }
    var searchBtn = document.getElementById('search-btn');
    if (searchBtn) searchBtn.addEventListener('click', runSearch);
    var searchInput = document.getElementById('product-search');
    if (searchInput) searchInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') runSearch();
    });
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
        ui.card('<div class="summary-row"><span>Distance rate (map mode)</span><strong>' + (showRide ? ui.money(sset.price_per_km) + ' / km' : 'Call / negotiate') + '</strong></div>' +
          '<div class="summary-row"><span>Pricing mode</span><strong>' + ui.esc(sset.pricing_mode === 'fixed' ? 'Fixed route prices' : 'Map / distance') + '</strong></div>') +
        ui.section('Sengabay fixed routes', 'Admin-managed reference prices') +
        '<div class="table-wrap"><table class="table"><thead><tr><th>From</th><th>To</th><th>Price</th></tr></thead><tbody>' +
          fixedPrices.map(function (r) {
            return '<tr><td>' + ui.esc(r.from) + '</td><td>' + ui.esc(r.to) + '</td><td><strong>' + (showRide ? ui.money(r.price) : 'Call / negotiate') + '</strong></td></tr>';
          }).join('') +
        '</tbody></table></div>' +
        '<p class="fineprint" style="margin-top:14px">Need a custom trip? Use the <a href="#/ride">ride booking map</a> for distance/radius pricing or call <a href="tel:'+tel+'">'+ui.esc(phone)+'</a>.</p>' +
      '</div>';
  }

  async function services(ctx, session) {
    var totals = await cartTotals();
    var count = cartCount();
    main().innerHTML =
      '<div class="page uber-page">' +
        '<h1 class="uber-title">Services</h1>' +
        '<div class="services-grid">' +
          serviceTile('ride', 'Ride', 'Boda ride across town', '🏍') +
          serviceTile('delivery', 'Delivery', 'Send a parcel or errand', '📦') +
          serviceTile('shop/food', 'Food', 'Meals delivered hot', '🍛') +
          serviceTile('shop/grocery', 'Groceries', 'Shop from home', '🛒') +
          serviceTile('shop/alcohol', 'Drinks', '18+ verified delivery', '🍺', '18+') +
          serviceTile('shop', 'Shop all', 'Everything in one place', '🛍') +
          serviceTile('cart', 'Cart', count ? (count + ' item' + (count===1?'':'s') + ' ready') : 'Your cart is empty', '🛒', count ? String(count) : '') +
          serviceTile('prices', 'Prices', 'Fixed route price list', '📍') +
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
    return orders(ctx, session);
  }
  async function orders(ctx, session) {
    var list = await db.listOrders({ customerId: session.user.id });
    var settings = await db.getSettings();
    main().innerHTML =
      '<div class="page page--orders">' +
        '<div class="page-head"><h1>Your orders</h1><p class="muted">Rides, deliveries and shop orders in one place.</p></div>' +
        '<div class="filter-chips">' +
          '<button class="chip is-active" data-filter="all">All</button>' +
          '<button class="chip" data-filter="active">Active</button>' +
          '<button class="chip" data-filter="completed">Completed</button>' +
          '<button class="chip" data-filter="shop">Shop</button>' +
        '</div>' +
        '<div id="orders-list">' + (list.length ? list.map(orderRow).join('') :
          ui.empty('No orders yet', 'Book a ride or shop to see your orders here.', '<a class="btn btn--primary" href="#/home">Get started</a>')) + '</div>' +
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
  async function home(ctx, session) {
    var orders = await db.listOrders({ customerId: session.user.id });
    var active = orders.filter(function (o) {
      return ['pending', 'accepted', 'arriving', 'picked_up', 'in_transit'].indexOf(o.status) > -1;
    })[0];
    var settings = await db.getSettings();
    var fixedPrices = await db.listFixedPrices();
    if (!fixedPrices.length && pricing.DEFAULT_ROUTES) fixedPrices = pricing.DEFAULT_ROUTES;
    var name = (session.profile.full_name || 'there').split(' ')[0];
    var showRidePrices = pricing.ridePricesVisible(settings);
    var showProductPrices = pricing.productPricesVisible(settings);
    var loc = readSavedLocation();
    var suggestions = fixedPrices.slice(0,3);

    main().innerHTML =
      '<div class="page uber-page">' +
        '<h1 class="uber-title">Where to?</h1>' +
        '<button class="search-hero" id="home-search">' +
          '<span class="search-hero__icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg></span>' +
          '<span class="search-hero__text">Where to?</span>' +
        '</button>' +
        (!showRidePrices ? pricing.hiddenFareHtml(settings, 'ride') : '') +
        '<div class="suggest-list">' +
          '<button class="suggest-row" data-go="ride">' +
            '<span class="suggest-row__icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="8"/><path d="M12 8v5l3 2"/></svg></span>' +
            '<span class="suggest-row__body"><strong>' + (loc ? 'Use your location' : 'Set pickup location') + '</strong><small>' + (loc ? 'Pickup near you · ready for a ride' : 'Allow location for faster pickup') + '</small></span>' +
          '</button>' +
          suggestions.map(function (r) {
            return '<button class="suggest-row" data-route="' + ui.esc(r.id) + '">' +
              '<span class="suggest-row__icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 21s-7-6.2-7-11a7 7 0 1 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.7"/></svg></span>' +
              '<span class="suggest-row__body"><strong>' + ui.esc(r.to) + '</strong><small>' + ui.esc(r.from) + (showRidePrices ? ' · ' + ui.money(r.price) : '') + '</small></span>' +
            '</button>';
          }).join('') +
        '</div>' +

        (active ? '<div style="margin-top:18px">' + activeOrderCard(active) + '</div>' : '') +

        '<h2 class="section-title">Suggestions</h2>' +
        '<div class="service-shortcuts">' +
          shortcut('ride','Ride','🏍') +
          shortcut('delivery','Delivery','📦') +
          shortcut('shop/food','Food','🍛') +
          shortcut('shop/grocery','Groceries','🛒') +
        '</div>' +
        '<div class="chip-row" style="margin-top:10px">' +
          '<a class="pill-chip" href="#/shop/alcohol">Drinks 18+</a>' +
          '<a class="pill-chip" href="#/shop">Shop all</a>' +
          '<a class="pill-chip" href="#/prices">Fixed prices</a>' +
        '</div>' +

        '<h2 class="section-title">Popular products</h2>' +
        (!showProductPrices ? '<p class="muted" style="margin:-6px 0 10px"><a href="#/prices">View fixed price list</a> · product prices are hidden right now.</p>' : '') +
        '<div class="carousel" id="popular-products">' + ui.loading('Loading products…') + '</div>' +

        '<div class="promo-card"><div><h3>Move around Salima</h3><p>Rides, deliveries and shopping in one place. Pay cash or mobile money.</p></div><div class="promo-card__art">K</div></div>' +
      '</div>';

    document.getElementById('home-search').addEventListener('click', function(){ router.go('ride'); });
    ui.on(main(), 'click', '[data-go]', function (e, btn) { router.go(btn.getAttribute('data-go')); });
    ui.on(main(), 'click', '[data-route]', function (e, btn) {
      try { localStorage.setItem('kbz_selected_route', btn.getAttribute('data-route')); } catch(err) {}
      router.go('ride');
    });

    var products = await db.listProducts({ activeOnly: true });
    var el = document.getElementById('popular-products');
    if (el) el.innerHTML = products.slice(0, 8).map(function (p) { return productCard(p, { showPrice: showProductPrices }); }).join('') || ui.empty('No products yet', 'Check back soon.');
    wireProducts();
    renderFloatingCart();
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

  function orderForm(kind, zones, settings, fixedPrices) {
    var isRide = kind === 'ride';
    var sset = pricing.normalizeSettings(settings);
    var showPrice = pricing.ridePricesVisible(settings);
    var mode = sset.pricing_mode || 'map';
    var fixedOptions = '<option value="">Select fixed route (optional)</option>' +
      fixedPrices.map(function (r) { return '<option value="' + ui.esc(r.id) + '">' + ui.esc(pricing.routeLabel(r)) + ' — ' + ui.money(r.price) + '</option>'; }).join('');
    var zoneOptions = zones.map(function (z) { return { value: z.id, label: z.name }; });
    return '<div class="page page--book">' +
      '<div class="page-head"><a href="#/home" class="back-link">← Back</a>' +
        '<h1>' + (isRide ? 'Book a ride' : 'Send a delivery') + '</h1>' +
        '<p class="muted">' + (isRide ? 'A boda rider will pick you up in minutes.' : 'Tell us what to pick up and where to take it.') + '</p></div>' +
      '<form id="book-form" class="book-form">' +
        ui.card(
          '<div class="route-inputs">' +
            '<div class="route-line"><span class="dot dot--green"></span><div class="route-inputs__line"></div><span class="dot dot--lime"></span></div>' +
            '<div class="route-inputs__fields">' +
              ui.field('Pickup location', 'pickup_address', { placeholder: 'e.g. PUMA ENERGY SENGABAY', required: true, value: 'PUMA ENERGY SENGABAY' }) +
              ui.field('Destination', 'dropoff_address', { placeholder: 'e.g. MAFCO GATE', required: true }) +
            '</div>' +
          '</div>' +
          ui.field('Your phone number', 'phone', { placeholder: '+265 999 000 000', required: true, value: (KBZ.app.session() && KBZ.app.session().profile && KBZ.app.session().profile.phone) || '' }) +
          (!isRide ? ui.field('What are you sending?', 'notes', { type: 'textarea', placeholder: 'e.g. Documents, parcel, medicine' }) + ui.field('Parcel size', 'parcel_size', { type: 'select', options: ['Small', 'Medium', 'Large'] }) : '') +
          '<div class="price-mode">' +
            '<label class="radio-row"><input type="radio" name="fare_mode" value="map"' + (mode !== 'fixed' ? ' checked' : '') + '><span><strong>Map / distance</strong><small>Interactive radius pricing (offline map)</small></span></label>' +
            '<label class="radio-row"><input type="radio" name="fare_mode" value="fixed"' + (mode === 'fixed' ? ' checked' : '') + '><span><strong>Fixed route price</strong><small>Use admin-entered Sengabay routes</small></span></label>' +
          '</div>' +
          '<div id="map-pricing-block">' +
            '<div class="zone-row">' + ui.field('Pickup zone', 'pickup_zone', { type: 'select', options: zoneOptions }) + ui.field('Destination zone', 'dropoff_zone', { type: 'select', options: zoneOptions }) + '</div>' +
            '<div class="field"><span>Distance (km)</span><div style="display:flex;gap:10px;align-items:center">' +
              '<input class="input" type="range" name="distance_km" id="distance-km" min="0.5" max="30" step="0.5" value="3" style="flex:1">' +
              '<input class="input" type="number" id="distance-km-input" min="0.5" max="100" step="0.1" value="3" style="width:96px">' +
            '</div><small class="muted">Set distance by slider or type it. Fare updates automatically.</small></div>' +
            '<div class="map-card" id="map-card">' + priceMapSVG('Pickup', 'Dropoff', 3) + '</div>' +
            '<p class="fineprint">Drag the distance slider to see the radius covered on the map. ' + (showPrice ? ('Rate: ' + ui.money(sset.price_per_km) + ' per km.') : '') + ' Future option: OpenStreetMap tiles can be added when internet map mode is enabled.</p>' +
          '</div>' +
          '<div id="fixed-pricing-block" style="display:none">' +
            '<label class="field"><span>Fixed Sengabay route</span><select class="input" name="fixed_route" id="fixed-route">' + fixedOptions + '</select></label>' +
            '<p class="fineprint"><a class="link-arrow" href="#/prices">View full fixed price list →</a></p>' +
          '</div>' +
          '<div class="location-tools"><button type="button" class="btn btn--ghost btn--small" id="use-location">Use my location</button><small id="location-status" class="muted">' + (readSavedLocation() ? 'Saved location available.' : 'Allow location to capture pickup coordinates.') + '</small></div>'
        ) +
        (showPrice ?
          '<div class="fare-card" id="fare-card"><div><span id="fare-label">Estimated fare</span><strong id="fare-value">MK 0</strong></div><small class="muted" id="fare-note">' + ui.esc(sset.pricing_note || 'Final fare is confirmed by your rider.') + '</small></div>' :
          pricing.hiddenFareHtml(settings, 'ride') + '<div class="fare-card fare-card--hidden" id="fare-card"><div><span>Fare</span><strong id="fare-value">Call / negotiate</strong></div><small class="muted" id="fare-note">Fixed list is available if you need a reference price.</small></div>') +
        '<button class="btn btn--primary btn--block btn--large" type="submit">' + (isRide ? 'Request ride' : 'Request delivery') + '</button>' +
        '<p class="fineprint">You can pay the rider in cash or with mobile money after the ' + (isRide ? 'ride' : 'delivery') + ' is confirmed. <a href="#/prices">Fixed price list</a></p>' +
      '</form></div>';
  }

  function fareFor(zones, fromId, toId, distance, settings) {
    var km = Math.max(0.5, Number(distance) || 1);
    var sset = pricing.normalizeSettings(settings);
    var to = zones.filter(function (z) { return z.id === toId; })[0];
    var perKm = (to && Number(to.per_km)) || sset.price_per_km || 5000;
    return Math.round(perKm * km);
  }

  async function wireBooking(kind, zones, session, settings, fixedPrices) {
    var form = document.getElementById('book-form');
    if (!form) return;
    var currentLocation = readSavedLocation();
    var showPrice = pricing.ridePricesVisible(settings);

    function selectedRoute() {
      var id = (ui.qs('#fixed-route', form) || {}).value;
      return fixedPrices.filter(function (r) { return r.id === id; })[0] || null;
    }

    function updateFare() {
      var v = ui.formValues(form);
      var mode = v.fare_mode || 'map';
      var mapBlock = document.getElementById('map-pricing-block');
      var fixedBlock = document.getElementById('fixed-pricing-block');
      if (mapBlock) mapBlock.style.display = mode === 'fixed' ? 'none' : '';
      if (fixedBlock) fixedBlock.style.display = mode === 'fixed' ? '' : 'none';
      var km = Math.max(0.5, Number(v.distance_km) || 1);
      var kmLabel = document.getElementById('distance-km-label');
      if (kmLabel) kmLabel.textContent = km.toFixed(1);
      var kmInput = document.getElementById('distance-km-input');
      if (kmInput && document.activeElement !== kmInput) kmInput.value = String(km);
      var route = selectedRoute();
      var fare = mode === 'fixed' && route ? pricing.fixedRouteFare(route) : fareFor(zones, v.pickup_zone, v.dropoff_zone, km, settings);
      var label = mode === 'fixed' && route ? pricing.routeLabel(route) : ('Distance ' + km.toFixed(1) + ' km');
      var el = document.getElementById('fare-value');
      if (el) el.textContent = showPrice ? ui.money(fare) : 'Call / negotiate';
      var fareLabel = document.getElementById('fare-label');
      if (fareLabel) fareLabel.textContent = mode === 'fixed' && route ? 'Fixed route fare' : 'Estimated fare';
      var note = document.getElementById('fare-note');
      if (note && showPrice) note.textContent = mode === 'fixed' && route ? label : (label + ' · ' + ui.money((zones.filter(function(z){return z.id===v.dropoff_zone;})[0]||{}).per_km || pricing.normalizeSettings(settings).price_per_km) + '/km');
      var map = document.getElementById('map-card');
      if (map) map.innerHTML = priceMapSVG(v.pickup_address || 'Pickup', (mode === 'fixed' && route ? route.to : v.dropoff_address) || 'Dropoff', km);
      return { fare: fare, km: km, route: route, mode: mode };
    }

    form.addEventListener('input', function (e) {
      if (e.target && e.target.id === 'distance-km-input') {
        var range = document.getElementById('distance-km');
        if (range) range.value = e.target.value;
      }
      updateFare();
    });
    form.addEventListener('change', function (e) {
      if (e.target && e.target.name === 'fixed_route') {
        var route = selectedRoute();
        if (route) {
          var pickup = form.querySelector('[name="pickup_address"]');
          var dropoff = form.querySelector('[name="dropoff_address"]');
          if (pickup) pickup.value = route.from;
          if (dropoff) dropoff.value = route.to;
        }
      }
      updateFare();
    });
    var useLocationBtn = document.getElementById('use-location');
    if (useLocationBtn) useLocationBtn.addEventListener('click', async function () { currentLocation = await captureLocation('location-status'); updateFare(); });
    updateFare();

    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      var v = ui.formValues(form);
      var btn = form.querySelector('button[type="submit"]');
      btn.disabled = true; btn.textContent = 'Finding a rider…';
      try {
        var calc = updateFare();
        var from = zones.filter(function (z) { return z.id === v.pickup_zone; })[0] || {};
        var to = zones.filter(function (z) { return z.id === v.dropoff_zone; })[0] || {};
        var fare = calc.fare;
        var order = await db.createOrder({
          customer_id: session.user.id, kind: kind, status: 'pending',
          pickup_address: v.pickup_address, dropoff_address: v.dropoff_address,
          pickup_lat: (currentLocation && currentLocation.lat) || from.center_lat || null,
          pickup_lng: (currentLocation && currentLocation.lng) || from.center_lng || null,
          dropoff_lat: (calc.route && calc.route.lat) || to.center_lat || null,
          dropoff_lng: (calc.route && calc.route.lng) || to.center_lng || null,
          distance_km: Number(calc.km) || 1, subtotal: fare, delivery_fee: 0, total: fare,
          payment_method: 'cash', payment_status: 'unpaid',
          notes: [v.phone && ('Phone: ' + v.phone), v.parcel_size && ('Size: ' + v.parcel_size), v.notes, calc.route ? ('Fixed route: ' + pricing.routeLabel(calc.route)) : ('Distance pricing: ' + calc.km.toFixed(1) + ' km'), !showPrice ? 'PRICE HIDDEN: negotiate/call before trip' : ''].filter(Boolean).join(' · ')
        });
        await db.appendLedger({ entity_type: 'order', entity_id: order.id, event_type: 'order_placed', payload: { kind: kind, total: fare, pickup: v.pickup_address, pricing_mode: calc.mode, fixed_route: calc.route ? calc.route.id : null }, actor_id: session.user.id });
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

  // ------------------------------------------------------------------- shop
  async function shop(ctx, session) {
    var categories = await db.listCategories();
    var slug = ctx.params.category;
    var activeCat = categories.filter(function (c) { return c.slug === slug; })[0];
    var products = await db.listProducts({ categorySlug: slug, activeOnly: true });
    if (!slug) products = await db.listProducts({ activeOnly: true });

    main().innerHTML =
      '<div class="page page--shop">' +
        '<div class="shop-head">' +
          '<div><p class="eyebrow">KABAZA store</p><h1>' + (activeCat ? activeCat.icon + ' ' + ui.esc(activeCat.name) : 'Shop everything') + '</h1>' +
          '<p class="muted">In-stock items and partner products, clearly labelled.</p></div>' +
          '<a href="#/cart" class="cart-link">🛒 Cart <span class="cart-badge" id="cart-badge">' + cartCount() + '</span></a>' +
        '</div>' +
        '<div class="category-chips">' +
          '<a href="#/shop" class="chip ' + (!slug ? 'is-active' : '') + '">All</a>' +
          categories.map(function (c) {
            return '<a href="#/shop/' + ui.esc(c.slug) + '" class="chip ' + (slug === c.slug ? 'is-active' : '') + '">' +
              c.icon + ' ' + ui.esc(c.name) + '</a>';
          }).join('') +
        '</div>' +
        '<div class="search-bar"><input class="input" id="product-search" placeholder="Search products…" value="' + ui.esc(ctx.query.q || '') + '">' +
          '<button class="btn btn--primary" id="search-btn">Search</button></div>' +
        '<div class="legend">' +
          '<span>' + ui.sourceBadge({ source: 'kabaza' }) + '</span>' +
          '<span>' + ui.sourceBadge({ source: 'partner' }) + '</span>' +
          '<span class="age-badge">18+</span><span class="muted">Age restricted</span>' +
        '</div>' +
        '<div class="product-grid" id="product-grid">' +
          (products.length ? products.map(productCard).join('') : ui.empty('Nothing here yet', 'Check back soon or browse another category.')) +
        '</div>' +
      '</div>';

    wireProducts();
    updateCartBadge();

    function runSearch() {
      var q = ui.qs('#product-search').value.trim();
      if (!q) { router.go('shop' + (slug ? '/' + slug : '')); return; }
      db.listProducts({ q: q }).then(function (results) {
        ui.qs('#product-grid').innerHTML = results.length ? results.map(productCard).join('') : ui.empty('No matches', 'Try a different search.');
        wireProducts();
      });
    }
    var searchBtn = document.getElementById('search-btn');
    if (searchBtn) searchBtn.addEventListener('click', runSearch);
    var searchInput = document.getElementById('product-search');
    if (searchInput) searchInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') runSearch();
    });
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
        ui.card('<div class="summary-row"><span>Distance rate (map mode)</span><strong>' + (showRide ? ui.money(sset.price_per_km) + ' / km' : 'Call / negotiate') + '</strong></div>' +
          '<div class="summary-row"><span>Pricing mode</span><strong>' + ui.esc(sset.pricing_mode === 'fixed' ? 'Fixed route prices' : 'Map / distance') + '</strong></div>') +
        ui.section('Sengabay fixed routes', 'Admin-managed reference prices') +
        '<div class="table-wrap"><table class="table"><thead><tr><th>From</th><th>To</th><th>Price</th></tr></thead><tbody>' +
          fixedPrices.map(function (r) {
            return '<tr><td>' + ui.esc(r.from) + '</td><td>' + ui.esc(r.to) + '</td><td><strong>' + (showRide ? ui.money(r.price) : 'Call / negotiate') + '</strong></td></tr>';
          }).join('') +
        '</tbody></table></div>' +
        '<p class="fineprint" style="margin-top:14px">Need a custom trip? Use the <a href="#/ride">ride booking map</a> for distance/radius pricing or call <a href="tel:'+tel+'">'+ui.esc(phone)+'</a>.</p>' +
      '</div>';
  }

  async function services(ctx, session) {
    var totals = await cartTotals();
    var count = cartCount();
    main().innerHTML =
      '<div class="page uber-page">' +
        '<h1 class="uber-title">Services</h1>' +
        '<div class="services-grid">' +
          serviceTile('ride', 'Ride', 'Boda ride across town', '🏍') +
          serviceTile('delivery', 'Delivery', 'Send a parcel or errand', '📦') +
          serviceTile('shop/food', 'Food', 'Meals delivered hot', '🍛') +
          serviceTile('shop/grocery', 'Groceries', 'Shop from home', '🛒') +
          serviceTile('shop/alcohol', 'Drinks', '18+ verified delivery', '🍺', '18+') +
          serviceTile('shop', 'Shop all', 'Everything in one place', '🛍') +
          serviceTile('cart', 'Cart', count ? (count + ' item' + (count===1?'':'s') + ' ready') : 'Your cart is empty', '🛒', count ? String(count) : '') +
          serviceTile('prices', 'Prices', 'Fixed route price list', '📍') +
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
    return orders(ctx, session);
  }
  async function orders(ctx, session) {
    var list = await db.listOrders({ customerId: session.user.id });
    var settings = await db.getSettings();
    main().innerHTML =
      '<div class="page page--orders">' +
        '<div class="page-head"><h1>Your orders</h1><p class="muted">Rides, deliveries and shop orders in one place.</p></div>' +
        '<div class="filter-chips">' +
          '<button class="chip is-active" data-filter="all">All</button>' +
          '<button class="chip" data-filter="active">Active</button>' +
          '<button class="chip" data-filter="completed">Completed</button>' +
          '<button class="chip" data-filter="shop">Shop</button>' +
        '</div>' +
        '<div id="orders-list">' + (list.length ? list.map(orderRow).join('') :
          ui.empty('No orders yet', 'Book a ride or shop to see your orders here.', '<a class="btn btn--primary" href="#/home">Get started</a>')) + '</div>' +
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
    var p = session.profile;
    var demo = KBZ.app && KBZ.app.isDemo && KBZ.app.isDemo();
    main().innerHTML =
      '<div class="page uber-page">' +
        '<h1 class="uber-title">My Profile</h1>' +
        '<div class="profile-hero">' + ui.avatar(p.full_name, p.avatar_url, 64) +
          '<div class="profile-hero__meta"><h2>' + ui.esc(p.full_name || 'Customer') + '</h2>' +
            '<p>' + ui.esc(p.phone || p.email || '') + '</p>' +
            (demo ? '<div style="margin-top:8px"><span class="demo-chip">DEMO</span></div>' : '') +
          '</div></div>' +
        ui.card('<h3>Your details</h3>' +
          '<form id="profile-form" class="form-grid">' +
            ui.field({ label: 'Full name', name: 'full_name', value: p.full_name || '', required: true }) +
            ui.field({ label: 'Phone', name: 'phone', value: p.phone || '', placeholder: '+265...', required: true }) +
            ui.field({ label: 'Default city', name: 'city', value: p.city || 'Salima' }) +
            '<div class="form-actions"><button class="btn btn--primary">Save profile</button></div>' +
          '</form>') +
        ui.card('<h3>Account</h3>' +
          '<div class="settings-list">' +
            '<a class="settings-row" href="#/activity"><span class="settings-row__icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M7 3h7l5 5v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M14 3v5h5"/></svg></span><span>Activity</span><span class="settings-row__chev">›</span></a>' +
            '<a class="settings-row" href="#/prices"><span class="settings-row__icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 21s-7-6.2-7-11a7 7 0 1 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.7"/></svg></span><span>Fixed prices</span><span class="settings-row__chev">›</span></a>' +
            '<a class="settings-row" href="tel:' + ui.esc(((window.KBZ_CONFIG || {}).supportPhone) || '+265999008305') + '"><span class="settings-row__icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M22 16.9v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.17 12.81 19.8 19.8 0 0 1 1.11 4.14 2 2 0 0 1 3.09 2h3a2 2 0 0 1 2 1.72c.13 1 .37 1.98.72 2.92a2 2 0 0 1-.45 2.11L7.09 10a16 16 0 0 0 6.91 6.91l1.27-1.27a2 2 0 0 1 2.11-.45c.94.35 1.92.59 2.92.72A2 2 0 0 1 22 16.9z"/></svg></span><span>Support</span><span class="settings-row__chev">›</span></a>' +
            '<a class="settings-row" href="../terms.html" target="_blank" rel="noopener"><span class="settings-row__icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3l7 3v5c0 5-3 7.5-7 9-4-1.5-7-4-7-9V6l7-3z"/></svg></span><span>Terms & privacy</span><span class="settings-row__chev">›</span></a>' +
            (demo ? '<button class="settings-row" id="switch-role-btn" type="button"><span class="settings-row__icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M16 3l4 4-4 4"/><path d="M20 7H9"/><path d="M8 21l-4-4 4-4"/><path d="M4 17h11"/></svg></span><span>Switch role</span><span class="settings-row__chev">›</span></button>' : '') +
            '<button class="settings-row settings-row--danger" id="signout-btn" type="button"><span class="settings-row__icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/></svg></span><span>Sign out</span><span class="settings-row__chev">›</span></button>' +
          '</div>') +
      '</div>';

    var sr = document.getElementById('switch-role-btn');
    if (sr && KBZ.app && KBZ.app.switchRole) sr.addEventListener('click', KBZ.app.switchRole);
    var so = document.getElementById('signout-btn');
    if (so && KBZ.app && KBZ.app.signOut) so.addEventListener('click', KBZ.app.signOut);

    document.getElementById('profile-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      var v = ui.formValues(e.target);
      try {
        await db.updateProfile(session.user.id, v);
        session.profile = Object.assign({}, session.profile, v);
        ui.toast('Profile saved', 'success');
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
  async function home(ctx, session) {
    var orders = await db.listOrders({ customerId: session.user.id });
    var active = orders.filter(function (o) {
      return ['pending', 'accepted', 'arriving', 'picked_up', 'in_transit'].indexOf(o.status) > -1;
    })[0];
    var settings = await db.getSettings();
    var fixedPrices = await db.listFixedPrices();
    if (!fixedPrices.length && pricing.DEFAULT_ROUTES) fixedPrices = pricing.DEFAULT_ROUTES;
    var name = (session.profile.full_name || 'there').split(' ')[0];
    var showRidePrices = pricing.ridePricesVisible(settings);
    var showProductPrices = pricing.productPricesVisible(settings);
    var loc = readSavedLocation();
    var suggestions = fixedPrices.slice(0,3);

    main().innerHTML =
      '<div class="page uber-page">' +
        '<h1 class="uber-title">Where to?</h1>' +
        '<button class="search-hero" id="home-search">' +
          '<span class="search-hero__icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg></span>' +
          '<span class="search-hero__text">Where to?</span>' +
        '</button>' +
        (!showRidePrices ? pricing.hiddenFareHtml(settings, 'ride') : '') +
        '<div class="suggest-list">' +
          '<button class="suggest-row" data-go="ride">' +
            '<span class="suggest-row__icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="8"/><path d="M12 8v5l3 2"/></svg></span>' +
            '<span class="suggest-row__body"><strong>' + (loc ? 'Use your location' : 'Set pickup location') + '</strong><small>' + (loc ? 'Pickup near you · ready for a ride' : 'Allow location for faster pickup') + '</small></span>' +
          '</button>' +
          suggestions.map(function (r) {
            return '<button class="suggest-row" data-route="' + ui.esc(r.id) + '">' +
              '<span class="suggest-row__icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 21s-7-6.2-7-11a7 7 0 1 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.7"/></svg></span>' +
              '<span class="suggest-row__body"><strong>' + ui.esc(r.to) + '</strong><small>' + ui.esc(r.from) + (showRidePrices ? ' · ' + ui.money(r.price) : '') + '</small></span>' +
            '</button>';
          }).join('') +
        '</div>' +

        (active ? '<div style="margin-top:18px">' + activeOrderCard(active) + '</div>' : '') +

        '<h2 class="section-title">Suggestions</h2>' +
        '<div class="service-shortcuts">' +
          shortcut('ride','Ride','🏍') +
          shortcut('delivery','Delivery','📦') +
          shortcut('shop/food','Food','🍛') +
          shortcut('shop/grocery','Groceries','🛒') +
        '</div>' +
        '<div class="chip-row" style="margin-top:10px">' +
          '<a class="pill-chip" href="#/shop/alcohol">Drinks 18+</a>' +
          '<a class="pill-chip" href="#/shop">Shop all</a>' +
          '<a class="pill-chip" href="#/prices">Fixed prices</a>' +
        '</div>' +

        '<h2 class="section-title">Popular products</h2>' +
        (!showProductPrices ? '<p class="muted" style="margin:-6px 0 10px"><a href="#/prices">View fixed price list</a> · product prices are hidden right now.</p>' : '') +
        '<div class="carousel" id="popular-products">' + ui.loading('Loading products…') + '</div>' +

        '<div class="promo-card"><div><h3>Move around Salima</h3><p>Rides, deliveries and shopping in one place. Pay cash or mobile money.</p></div><div class="promo-card__art">K</div></div>' +
      '</div>';

    document.getElementById('home-search').addEventListener('click', function(){ router.go('ride'); });
    ui.on(main(), 'click', '[data-go]', function (e, btn) { router.go(btn.getAttribute('data-go')); });
    ui.on(main(), 'click', '[data-route]', function (e, btn) {
      try { localStorage.setItem('kbz_selected_route', btn.getAttribute('data-route')); } catch(err) {}
      router.go('ride');
    });

    var products = await db.listProducts({ activeOnly: true });
    var el = document.getElementById('popular-products');
    if (el) el.innerHTML = products.slice(0, 8).map(function (p) { return productCard(p, { showPrice: showProductPrices }); }).join('') || ui.empty('No products yet', 'Check back soon.');
    wireProducts();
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

  function orderForm(kind, zones, settings, fixedPrices) {
    var isRide = kind === 'ride';
    var sset = pricing.normalizeSettings(settings);
    var showPrice = pricing.ridePricesVisible(settings);
    var mode = sset.pricing_mode || 'map';
    var fixedOptions = '<option value="">Select fixed route (optional)</option>' +
      fixedPrices.map(function (r) { return '<option value="' + ui.esc(r.id) + '">' + ui.esc(pricing.routeLabel(r)) + ' — ' + ui.money(r.price) + '</option>'; }).join('');
    var zoneOptions = zones.map(function (z) { return { value: z.id, label: z.name }; });
    return '<div class="page page--book">' +
      '<div class="page-head"><a href="#/home" class="back-link">← Back</a>' +
        '<h1>' + (isRide ? 'Book a ride' : 'Send a delivery') + '</h1>' +
        '<p class="muted">' + (isRide ? 'A boda rider will pick you up in minutes.' : 'Tell us what to pick up and where to take it.') + '</p></div>' +
      '<form id="book-form" class="book-form">' +
        ui.card(
          '<div class="route-inputs">' +
            '<div class="route-line"><span class="dot dot--green"></span><div class="route-inputs__line"></div><span class="dot dot--lime"></span></div>' +
            '<div class="route-inputs__fields">' +
              ui.field('Pickup location', 'pickup_address', { placeholder: 'e.g. PUMA ENERGY SENGABAY', required: true, value: 'PUMA ENERGY SENGABAY' }) +
              ui.field('Destination', 'dropoff_address', { placeholder: 'e.g. MAFCO GATE', required: true }) +
            '</div>' +
          '</div>' +
          ui.field('Your phone number', 'phone', { placeholder: '+265 999 000 000', required: true, value: (KBZ.app.session() && KBZ.app.session().profile && KBZ.app.session().profile.phone) || '' }) +
          (!isRide ? ui.field('What are you sending?', 'notes', { type: 'textarea', placeholder: 'e.g. Documents, parcel, medicine' }) + ui.field('Parcel size', 'parcel_size', { type: 'select', options: ['Small', 'Medium', 'Large'] }) : '') +
          '<div class="price-mode">' +
            '<label class="radio-row"><input type="radio" name="fare_mode" value="map"' + (mode !== 'fixed' ? ' checked' : '') + '><span><strong>Map / distance</strong><small>Interactive radius pricing (offline map)</small></span></label>' +
            '<label class="radio-row"><input type="radio" name="fare_mode" value="fixed"' + (mode === 'fixed' ? ' checked' : '') + '><span><strong>Fixed route price</strong><small>Use admin-entered Sengabay routes</small></span></label>' +
          '</div>' +
          '<div id="map-pricing-block">' +
            '<div class="zone-row">' + ui.field('Pickup zone', 'pickup_zone', { type: 'select', options: zoneOptions }) + ui.field('Destination zone', 'dropoff_zone', { type: 'select', options: zoneOptions }) + '</div>' +
            '<div class="field"><span>Distance (km)</span><div style="display:flex;gap:10px;align-items:center">' +
              '<input class="input" type="range" name="distance_km" id="distance-km" min="0.5" max="30" step="0.5" value="3" style="flex:1">' +
              '<input class="input" type="number" id="distance-km-input" min="0.5" max="100" step="0.1" value="3" style="width:96px">' +
            '</div><small class="muted">Set distance by slider or type it. Fare updates automatically.</small></div>' +
            '<div class="map-card" id="map-card">' + priceMapSVG('Pickup', 'Dropoff', 3) + '</div>' +
            '<p class="fineprint">Drag the distance slider to see the radius covered on the map. ' + (showPrice ? ('Rate: ' + ui.money(sset.price_per_km) + ' per km.') : '') + ' Future option: OpenStreetMap tiles can be added when internet map mode is enabled.</p>' +
          '</div>' +
          '<div id="fixed-pricing-block" style="display:none">' +
            '<label class="field"><span>Fixed Sengabay route</span><select class="input" name="fixed_route" id="fixed-route">' + fixedOptions + '</select></label>' +
            '<p class="fineprint"><a class="link-arrow" href="#/prices">View full fixed price list →</a></p>' +
          '</div>' +
          '<div class="location-tools"><button type="button" class="btn btn--ghost btn--small" id="use-location">Use my location</button><small id="location-status" class="muted">' + (readSavedLocation() ? 'Saved location available.' : 'Allow location to capture pickup coordinates.') + '</small></div>'
        ) +
        (showPrice ?
          '<div class="fare-card" id="fare-card"><div><span id="fare-label">Estimated fare</span><strong id="fare-value">MK 0</strong></div><small class="muted" id="fare-note">' + ui.esc(sset.pricing_note || 'Final fare is confirmed by your rider.') + '</small></div>' :
          pricing.hiddenFareHtml(settings, 'ride') + '<div class="fare-card fare-card--hidden" id="fare-card"><div><span>Fare</span><strong id="fare-value">Call / negotiate</strong></div><small class="muted" id="fare-note">Fixed list is available if you need a reference price.</small></div>') +
        '<button class="btn btn--primary btn--block btn--large" type="submit">' + (isRide ? 'Request ride' : 'Request delivery') + '</button>' +
        '<p class="fineprint">You can pay the rider in cash or with mobile money after the ' + (isRide ? 'ride' : 'delivery') + ' is confirmed. <a href="#/prices">Fixed price list</a></p>' +
      '</form></div>';
  }

  function fareFor(zones, fromId, toId, distance, settings) {
    var km = Math.max(0.5, Number(distance) || 1);
    var sset = pricing.normalizeSettings(settings);
    var to = zones.filter(function (z) { return z.id === toId; })[0];
    var perKm = (to && Number(to.per_km)) || sset.price_per_km || 5000;
    return Math.round(perKm * km);
  }

  async function wireBooking(kind, zones, session, settings, fixedPrices) {
    var form = document.getElementById('book-form');
    if (!form) return;
    var currentLocation = readSavedLocation();
    var showPrice = pricing.ridePricesVisible(settings);

    function selectedRoute() {
      var id = (ui.qs('#fixed-route', form) || {}).value;
      return fixedPrices.filter(function (r) { return r.id === id; })[0] || null;
    }

    function updateFare() {
      var v = ui.formValues(form);
      var mode = v.fare_mode || 'map';
      var mapBlock = document.getElementById('map-pricing-block');
      var fixedBlock = document.getElementById('fixed-pricing-block');
      if (mapBlock) mapBlock.style.display = mode === 'fixed' ? 'none' : '';
      if (fixedBlock) fixedBlock.style.display = mode === 'fixed' ? '' : 'none';
      var km = Math.max(0.5, Number(v.distance_km) || 1);
      var kmLabel = document.getElementById('distance-km-label');
      if (kmLabel) kmLabel.textContent = km.toFixed(1);
      var kmInput = document.getElementById('distance-km-input');
      if (kmInput && document.activeElement !== kmInput) kmInput.value = String(km);
      var route = selectedRoute();
      var fare = mode === 'fixed' && route ? pricing.fixedRouteFare(route) : fareFor(zones, v.pickup_zone, v.dropoff_zone, km, settings);
      var label = mode === 'fixed' && route ? pricing.routeLabel(route) : ('Distance ' + km.toFixed(1) + ' km');
      var el = document.getElementById('fare-value');
      if (el) el.textContent = showPrice ? ui.money(fare) : 'Call / negotiate';
      var fareLabel = document.getElementById('fare-label');
      if (fareLabel) fareLabel.textContent = mode === 'fixed' && route ? 'Fixed route fare' : 'Estimated fare';
      var note = document.getElementById('fare-note');
      if (note && showPrice) note.textContent = mode === 'fixed' && route ? label : (label + ' · ' + ui.money((zones.filter(function(z){return z.id===v.dropoff_zone;})[0]||{}).per_km || pricing.normalizeSettings(settings).price_per_km) + '/km');
      var map = document.getElementById('map-card');
      if (map) map.innerHTML = priceMapSVG(v.pickup_address || 'Pickup', (mode === 'fixed' && route ? route.to : v.dropoff_address) || 'Dropoff', km);
      return { fare: fare, km: km, route: route, mode: mode };
    }

    form.addEventListener('input', function (e) {
      if (e.target && e.target.id === 'distance-km-input') {
        var range = document.getElementById('distance-km');
        if (range) range.value = e.target.value;
      }
      updateFare();
    });
    form.addEventListener('change', function (e) {
      if (e.target && e.target.name === 'fixed_route') {
        var route = selectedRoute();
        if (route) {
          var pickup = form.querySelector('[name="pickup_address"]');
          var dropoff = form.querySelector('[name="dropoff_address"]');
          if (pickup) pickup.value = route.from;
          if (dropoff) dropoff.value = route.to;
        }
      }
      updateFare();
    });
    var useLocationBtn = document.getElementById('use-location');
    if (useLocationBtn) useLocationBtn.addEventListener('click', async function () { currentLocation = await captureLocation('location-status'); updateFare(); });
    updateFare();

    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      var v = ui.formValues(form);
      var btn = form.querySelector('button[type="submit"]');
      btn.disabled = true; btn.textContent = 'Finding a rider…';
      try {
        var calc = updateFare();
        var from = zones.filter(function (z) { return z.id === v.pickup_zone; })[0] || {};
        var to = zones.filter(function (z) { return z.id === v.dropoff_zone; })[0] || {};
        var fare = calc.fare;
        var order = await db.createOrder({
          customer_id: session.user.id, kind: kind, status: 'pending',
          pickup_address: v.pickup_address, dropoff_address: v.dropoff_address,
          pickup_lat: (currentLocation && currentLocation.lat) || from.center_lat || null,
          pickup_lng: (currentLocation && currentLocation.lng) || from.center_lng || null,
          dropoff_lat: (calc.route && calc.route.lat) || to.center_lat || null,
          dropoff_lng: (calc.route && calc.route.lng) || to.center_lng || null,
          distance_km: Number(calc.km) || 1, subtotal: fare, delivery_fee: 0, total: fare,
          payment_method: 'cash', payment_status: 'unpaid',
          notes: [v.phone && ('Phone: ' + v.phone), v.parcel_size && ('Size: ' + v.parcel_size), v.notes, calc.route ? ('Fixed route: ' + pricing.routeLabel(calc.route)) : ('Distance pricing: ' + calc.km.toFixed(1) + ' km'), !showPrice ? 'PRICE HIDDEN: negotiate/call before trip' : ''].filter(Boolean).join(' · ')
        });
        await db.appendLedger({ entity_type: 'order', entity_id: order.id, event_type: 'order_placed', payload: { kind: kind, total: fare, pickup: v.pickup_address, pricing_mode: calc.mode, fixed_route: calc.route ? calc.route.id : null }, actor_id: session.user.id });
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

  // ------------------------------------------------------------------- shop
  async function shop(ctx, session) {
    var categories = await db.listCategories();
    var slug = ctx.params.category;
    var activeCat = categories.filter(function (c) { return c.slug === slug; })[0];
    var products = await db.listProducts({ categorySlug: slug, activeOnly: true });
    if (!slug) products = await db.listProducts({ activeOnly: true });

    main().innerHTML =
      '<div class="page page--shop">' +
        '<div class="shop-head">' +
          '<div><p class="eyebrow">KABAZA store</p><h1>' + (activeCat ? activeCat.icon + ' ' + ui.esc(activeCat.name) : 'Shop everything') + '</h1>' +
          '<p class="muted">In-stock items and partner products, clearly labelled.</p></div>' +
          '<a href="#/cart" class="cart-link">🛒 Cart <span class="cart-badge" id="cart-badge">' + cartCount() + '</span></a>' +
        '</div>' +
        '<div class="category-chips">' +
          '<a href="#/shop" class="chip ' + (!slug ? 'is-active' : '') + '">All</a>' +
          categories.map(function (c) {
            return '<a href="#/shop/' + ui.esc(c.slug) + '" class="chip ' + (slug === c.slug ? 'is-active' : '') + '">' +
              c.icon + ' ' + ui.esc(c.name) + '</a>';
          }).join('') +
        '</div>' +
        '<div class="search-bar"><input class="input" id="product-search" placeholder="Search products…" value="' + ui.esc(ctx.query.q || '') + '">' +
          '<button class="btn btn--primary" id="search-btn">Search</button></div>' +
        '<div class="legend">' +
          '<span>' + ui.sourceBadge({ source: 'kabaza' }) + '</span>' +
          '<span>' + ui.sourceBadge({ source: 'partner' }) + '</span>' +
          '<span class="age-badge">18+</span><span class="muted">Age restricted</span>' +
        '</div>' +
        '<div class="product-grid" id="product-grid">' +
          (products.length ? products.map(productCard).join('') : ui.empty('Nothing here yet', 'Check back soon or browse another category.')) +
        '</div>' +
      '</div>';

    wireProducts();
    updateCartBadge();

    function runSearch() {
      var q = ui.qs('#product-search').value.trim();
      if (!q) { router.go('shop' + (slug ? '/' + slug : '')); return; }
      db.listProducts({ q: q }).then(function (results) {
        ui.qs('#product-grid').innerHTML = results.length ? results.map(productCard).join('') : ui.empty('No matches', 'Try a different search.');
        wireProducts();
      });
    }
    var searchBtn = document.getElementById('search-btn');
    if (searchBtn) searchBtn.addEventListener('click', runSearch);
    var searchInput = document.getElementById('product-search');
    if (searchInput) searchInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') runSearch();
    });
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
        ui.card('<div class="summary-row"><span>Distance rate (map mode)</span><strong>' + (showRide ? ui.money(sset.price_per_km) + ' / km' : 'Call / negotiate') + '</strong></div>' +
          '<div class="summary-row"><span>Pricing mode</span><strong>' + ui.esc(sset.pricing_mode === 'fixed' ? 'Fixed route prices' : 'Map / distance') + '</strong></div>') +
        ui.section('Sengabay fixed routes', 'Admin-managed reference prices') +
        '<div class="table-wrap"><table class="table"><thead><tr><th>From</th><th>To</th><th>Price</th></tr></thead><tbody>' +
          fixedPrices.map(function (r) {
            return '<tr><td>' + ui.esc(r.from) + '</td><td>' + ui.esc(r.to) + '</td><td><strong>' + (showRide ? ui.money(r.price) : 'Call / negotiate') + '</strong></td></tr>';
          }).join('') +
        '</tbody></table></div>' +
        '<p class="fineprint" style="margin-top:14px">Need a custom trip? Use the <a href="#/ride">ride booking map</a> for distance/radius pricing or call <a href="tel:'+tel+'">'+ui.esc(phone)+'</a>.</p>' +
      '</div>';
  }

  async function services(ctx, session) {
    var totals = await cartTotals();
    var count = cartCount();
    main().innerHTML =
      '<div class="page uber-page">' +
        '<h1 class="uber-title">Services</h1>' +
        '<div class="services-grid">' +
          serviceTile('ride', 'Ride', 'Boda ride across town', '🏍') +
          serviceTile('delivery', 'Delivery', 'Send a parcel or errand', '📦') +
          serviceTile('shop/food', 'Food', 'Meals delivered hot', '🍛') +
          serviceTile('shop/grocery', 'Groceries', 'Shop from home', '🛒') +
          serviceTile('shop/alcohol', 'Drinks', '18+ verified delivery', '🍺', '18+') +
          serviceTile('shop', 'Shop all', 'Everything in one place', '🛍') +
          serviceTile('cart', 'Cart', count ? (count + ' item' + (count===1?'':'s') + ' ready') : 'Your cart is empty', '🛒', count ? String(count) : '') +
          serviceTile('prices', 'Prices', 'Fixed route price list', '📍') +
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
    return orders(ctx, session);
  }
  async function orders(ctx, session) {
    var list = await db.listOrders({ customerId: session.user.id });
    var settings = await db.getSettings();
    main().innerHTML =
      '<div class="page page--orders">' +
        '<div class="page-head"><h1>Your orders</h1><p class="muted">Rides, deliveries and shop orders in one place.</p></div>' +
        '<div class="filter-chips">' +
          '<button class="chip is-active" data-filter="all">All</button>' +
          '<button class="chip" data-filter="active">Active</button>' +
          '<button class="chip" data-filter="completed">Completed</button>' +
          '<button class="chip" data-filter="shop">Shop</button>' +
        '</div>' +
        '<div id="orders-list">' + (list.length ? list.map(orderRow).join('') :
          ui.empty('No orders yet', 'Book a ride or shop to see your orders here.', '<a class="btn btn--primary" href="#/home">Get started</a>')) + '</div>' +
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
    var p = session.profile;
    main().innerHTML =
      '<div class="page page--profile">' +
        '<div class="page-head"><h1>Your profile</h1></div>' +
        ui.card('<div class="profile-head">' + ui.avatar(p.full_name, p.avatar_url, 72) +
          '<div><h2>' + ui.esc(p.full_name) + '</h2><p class="muted">' + ui.esc(p.email || p.phone || '') + '</p>' +
          '<span class="pill pill--customer">' + ui.esc(p.role) + '</span></div></div>') +
        ui.card('<h3>Details</h3>' +
          '<form id="profile-form" class="form-grid">' +
            ui.field('Full name', 'full_name', { value: p.full_name, required: true }) +
            ui.field('Phone', 'phone', { value: p.phone }) +
            ui.field('City', 'city', { value: p.city }) +
            '<div class="form-actions"><button class="btn btn--primary" type="submit">Save changes</button></div>' +
          '</form>') +
        ui.card('<h3>Safety & preferences</h3>' +
          '<div class="pref-row"><span>🛡</span><div><strong>Verified rider network</strong><small>All KABAZA riders are vetted.</small></div></div>' +
          '<div class="pref-row"><span>🍺</span><div><strong>Alcohol age checks</strong><small>' + (ageVerified() ? 'Age verified on this device.' : 'You will be asked to verify when ordering alcohol.') + '</small></div></div>' +
          '<div class="pref-row"><span>⛓</span><div><strong>Provenance ledger</strong><small>Every order is recorded in an audit trail, ready for future on-chain anchoring.</small></div></div>') +
      '</div>';

    document.getElementById('profile-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      var values = ui.formValues(e.target);
      try {
        var updated = await db.updateProfile(p.id, values);
        KBZ.app.setSession(Object.assign({}, session, { profile: updated }));
        ui.toast('Profile updated', 'success');
      } catch (err) {
        ui.toast(err.message || 'Could not save', 'error');
      }
    });
  }

  KBZ.customer = {
    home: home, ride: ride, delivery: delivery, shop: shop,
    cart: cartPage, checkout: checkout, orders: orders,
    orderDetail: orderDetail, profile: profile,
    cartCount: cartCount, updateCartBadge: updateCartBadge, addToCart: addToCart
  };
})();
