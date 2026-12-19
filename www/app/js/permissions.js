// Runtime permission requests for the native APK.
// Android's location permission is declared in AndroidManifest.xml. Calling
// geolocation once makes the system show its runtime dialog; afterwards the
// same API powers pickup maps and rider location updates.
(function () {
  'use strict';

  var KBZ = window.KBZ || (window.KBZ = {});
  var KEY = 'kbz_location_prompted_v1';

  function isNative() {
    return Boolean(window.Capacitor) || /Capacitor/i.test(navigator.userAgent || '');
  }

  function alreadyPrompted() {
    try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; }
  }

  function markPrompted() {
    try { localStorage.setItem(KEY, '1'); } catch (e) {}
  }

  function requestLocation(options) {
    options = options || {};
    if (!navigator.geolocation || !navigator.geolocation.getCurrentPosition) {
      markPrompted();
      return Promise.resolve({ native: true, granted: false, error: 'unavailable' });
    }
    return new Promise(function (resolve) {
      try {
        navigator.geolocation.getCurrentPosition(function (pos) {
          markPrompted();
          resolve({
            native: true,
            granted: true,
            lat: pos && pos.coords ? pos.coords.latitude : null,
            lng: pos && pos.coords ? pos.coords.longitude : null,
            accuracy: pos && pos.coords && typeof pos.coords.accuracy === 'number' ? pos.coords.accuracy : null
          });
        }, function (err) {
          markPrompted();
          var code = err && err.code;
          resolve({ native: true, granted: false, code: code, error: code === 1 ? 'denied' : (code === 2 ? 'unavailable' : 'failed') });
        }, {
          enableHighAccuracy: Boolean(options.highAccuracy),
          timeout: Number(options.timeout) || 12000,
          maximumAge: options.maximumAge != null ? Number(options.maximumAge) : 600000
        });
      } catch (e) {
        markPrompted();
        resolve({ native: true, error: 'failed' });
      }
    });
  }

  function ensureLocation() {
    if (alreadyPrompted()) return Promise.resolve({ skipped: true });
    if (!navigator.geolocation) return Promise.resolve({ skipped: true });
    return requestLocation();
  }

  KBZ.permissions = {
    isNative: isNative,
    requestLocation: requestLocation,
    ensureLocation: ensureLocation,
    alreadyPrompted: alreadyPrompted
  };
})();
