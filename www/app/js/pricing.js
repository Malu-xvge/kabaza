// KABAZA pricing logic.
// One place for the "hide prices" switch, fixed route prices, and the
// distance/radius estimate. The admin pricing form writes settings/fixedPrices;
// customer/rider screens read through these helpers.
(function () {
  'use strict';

  var KBZ = window.KBZ || (window.KBZ = {});
  var cfg = window.KBZ_CONFIG || {};

  // Fixed Sengabay routes (source list from operations). Stored in demo DB /
  // Supabase settings as fixed_prices so admin can adjust them without code.
  var DEFAULT_ROUTES = [
    { id: 'route-mafco', from: 'PUMA ENERGY SENGABAY', to: 'MAFCO GATE', price: 8000, lat: -13.7667, lng: 34.6167 },
    { id: 'route-lifuwu', from: 'PUMA ENERGY SENGABAY', to: 'LIFUWU MARKET', price: 8000, lat: -13.7550, lng: 34.6220 },
    { id: 'route-parachute', from: 'PUMA ENERGY SENGABAY', to: 'PARACHUTE BATTALLION (HOME OF AIRBORNE)', price: 3000, lat: -13.7720, lng: 34.6100 },
    { id: 'route-baobab', from: 'PUMA ENERGY SENGABAY', to: 'MKUNKHULA BAOBAB LODGE', price: 5000, lat: -13.7810, lng: 34.6280 },
    { id: 'route-lakeside', from: 'PUMA ENERGY SENGABAY', to: 'LAKESIDE HOTEL', price: 3009, lat: -13.7630, lng: 34.6205 },
    { id: 'route-chigolo', from: 'PUMA ENERGY SENGABAY', to: 'CHIGOLO BVC', price: 20000, lat: -13.7100, lng: 34.5500 },
    { id: 'route-total', from: 'PUMA ENERGY SENGABAY', to: 'TOTAL ENERGIES SALIMA BOMA SEFVICE STATION', price: 15000, lat: -13.8990, lng: 34.6020 },
    { id: 'route-maganga', from: 'PUMA ENERGY SENGABAY', to: 'MAGANGA SALIMA', price: 15000, lat: -13.8840, lng: 34.5900 }
  ];

  function normalizeSettings(settings) {
    var s = settings || {};
    return {
      pricing_mode: s.pricing_mode || 'map', // map | fixed
      hide_ride_prices: s.hide_ride_prices === true || s.hide_ride_prices === 'true',
      hide_product_prices: s.hide_product_prices === true || s.hide_product_prices === 'true',
      base_fare: Number(s.base_fare || 1500),
      price_per_km: Number(s.price_per_km || 450),
      delivery_fee: Number(s.delivery_fee || 700),
      free_delivery_over: Number(s.free_delivery_over || 25000),
      support_phone: s.support_phone || cfg.supportPhone || '+265 123 456 789',
      flag_fares: s.flag_fares || 'Call to agree the fare before the ride.',
      pricing_note: s.pricing_note || 'Fares are estimates. Final fare is confirmed by your biker.'
    };
  }

  function ridePricesVisible(settings) {
    // Code switch in config.js always wins. Admin can also hide ride prices.
    if (cfg.ridePricesEnabled === false) return false;
    return !normalizeSettings(settings).hide_ride_prices;
  }

  function productPricesVisible(settings) {
    return !normalizeSettings(settings).hide_product_prices;
  }

  function haversineKm(aLat, aLng, bLat, bLng) {
    var toRad = function (v) { return v * Math.PI / 180; };
    var R = 6371;
    var dLat = toRad(bLat - aLat);
    var dLng = toRad(bLng - aLng);
    var s = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) *
      Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return R * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
  }

  function estimateFare(settings, distanceKm) {
    var s = normalizeSettings(settings);
    var km = Math.max(0.5, Number(distanceKm) || 0.5);
    return Math.round((Number(s.base_fare) || 1500) + km * (Number(s.price_per_km) || 450));
  }

  function fixedRouteFare(route) {
    return route ? Number(route.price || 0) : 0;
  }

  function routeLabel(route) {
    if (!route) return '';
    return String(route.from || 'Sengabay') + ' → ' + String(route.to || '');
  }

  function routeMatches(route, from, to) {
    var f = String(from || '').toLowerCase();
    var t = String(to || '').toLowerCase();
    return String(route.from || '').toLowerCase().indexOf(f) > -1 &&
      String(route.to || '').toLowerCase().indexOf(t) > -1;
  }

  function findRoute(routes, from, to) {
    var list = routes && routes.length ? routes : DEFAULT_ROUTES;
    return list.filter(function (r) { return routeMatches(r, from, to); })[0] || null;
  }

  function formatMoney(value) {
    var n = Number(value || 0);
    try { return 'MK ' + n.toLocaleString('en-US', { maximumFractionDigits: 0 }); }
    catch (e) { return 'MK ' + Math.round(n); }
  }

  function hiddenFareHtml(settings, context) {
    var s = normalizeSettings(settings);
    var phone = String(s.support_phone || cfg.supportPhone || '+265 123 456 789');
    var tel = phone.replace(/[^\d+]/g, '');
    return '<div class="notice notice--warn price-hidden">' +
      '<strong>Prices are currently off.</strong>' +
      '<p>' + (context === 'ride'
        ? 'Agree the fare with your biker by phone or in person before the trip.'
        : 'Prices are hidden right now. Please confirm before ordering.') + '</p>' +
      '<div class="price-hidden__actions">' +
        '<a class="btn btn--ghost btn--small" href="#/prices">View fixed price list</a>' +
        '<a class="btn btn--primary btn--small" href="tel:' + tel + '">Call ' + phone + '</a>' +
      '</div></div>';
  }

  KBZ.pricing = {
    DEFAULT_ROUTES: DEFAULT_ROUTES,
    normalizeSettings: normalizeSettings,
    ridePricesVisible: ridePricesVisible,
    productPricesVisible: productPricesVisible,
    haversineKm: haversineKm,
    estimateFare: estimateFare,
    fixedRouteFare: fixedRouteFare,
    routeLabel: routeLabel,
    findRoute: findRoute,
    formatMoney: formatMoney,
    hiddenFareHtml: hiddenFareHtml
  };
})();
