// KABAZA public configuration.
// Safe to expose in the app. NEVER put the Supabase service_role key or the
// PayChangu secret key here — those live only in server/.env.
(function () {
  'use strict';

  window.KBZ_CONFIG = {
    appName: 'KABAZA',
    currency: 'MWK',
    country: '',

    // Paste your new KABAZA Supabase project URL and anon/publishable key here.
    // Leave supabaseUrl empty to run the full app in local demo mode.
    supabaseUrl: 'https://lireychwvpdqrbhxocka.supabase.co',
    supabaseAnonKey: 'sb_publishable_sMKyFv0R4DlOwjD4MxNM_Q_Uav6nbNb',

    // Public URL of the KABAZA payments service (server/ on Render).
    // Never put the PayChangu or Supabase secret keys here.
    paymentApiBase: 'https://kabaza-payments.onrender.com',
    paymentsEnabled: true,

    // Optional Google Maps browser key for Places/Maps JavaScript APIs.
    // Restrict this key to your app/web origins in Google Cloud Console.
    // Leave empty to use the built-in fallback (OpenStreetMap search + map embed).
    googleMapsApiKey: '',

    // Demo role used when Supabase is not configured. Change in the login screen.
    demoRole: 'customer',

    // MASTER PRICING SWITCH.
    // Set to false during fuel crises to hide every ride/delivery fare in the
    // customer and rider apps. Users then call or negotiate in person. Admin
    // screens still show fares so operations can manage the business.
    ridePricesEnabled: true,

    // Test credentials used on the login screen (password 1234).
    // Biker is covered by the rider role — no separate biker role is needed.
    testAccounts: [
      { role: 'admin', email: 'admin@kabaza.mw', password: '1234', label: 'Admin' },
      { role: 'rider', email: 'rider@kabaza.mw', password: '1234', label: 'Biker' },
      { role: 'customer', email: 'customer@kabaza.mw', password: '1234', label: 'Customer' }
    ],

    supportPhone: '+265 999 008 305',
    alcoholMinAge: 18,
    version: '1.0.6'
  };
})();
