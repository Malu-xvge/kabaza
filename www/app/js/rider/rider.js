// Rider side: go online, receive jobs, accept, navigate, update status, earnings.
(function () {
  'use strict';

  var KBZ = window.KBZ || (window.KBZ = {});
  var ui = KBZ.ui;
  var db = KBZ.db;
  var router = KBZ.router;
  var watchId = null;
  var refreshTimer = null;
  var subscribed = false;

  var ICONS = {
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
    ride: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18.92 6.01C18.72 5.42 18.16 5 17.5 5h-11c-.66 0-1.21.42-1.42 1.01L3 12v8c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h12v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-8l-2.08-5.99zM6.85 7h10.29l1.08 3.11H5.77L6.85 7zM19 17H5v-5h14v5z"/><circle cx="7.5" cy="14.5" r="1.5"/><circle cx="16.5" cy="14.5" r="1.5"/></svg>',
    package: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20 8h-3V4H3c-1.1 0-2 .9-2 2v11h2c0 1.66 1.34 3 3 3s3-1.34 3-3h6c0 1.66 1.34 3 3 3s3-1.34 3-3h2v-5l-3-4zM6 18.5c-.83 0-1.5-.67-1.5-1.5S5.17 15.5 6 15.5s1.5.67 1.5 1.5S6.83 18.5 6 18.5zm13.5-9 1.96 2.5H17V9.5h2.5zm-1.5 9c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5z"/></svg>',
    groceries: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18 6h-2c0-2.21-1.79-4-4-4S8 3.79 8 6H6c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm-6-2c1.1 0 2 .9 2 2h-4c0-1.1.9-2 2-2zm6 16H6V8h2v2c0 .55.45 1 1 1s1-.45 1-1V8h4v2c0 .55.45 1 1 1s1-.45 1-1V8h2v12z"/></svg>',
    nav: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-7-6.2-7-11a7 7 0 1 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.7"/></svg>',
    phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.17 12.81 19.8 19.8 0 0 1 1.11 4.14 2 2 0 0 1 3.09 2h3"/></svg>',
    money: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M7 10h.01M17 14h.01"/></svg>',
    activity: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3h7l5 5v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M14 3v5h5"/></svg>',
    profile: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21a8 8 0 0 0-16 0"/><circle cx="12" cy="8" r="4"/></svg>'
  };

  function ensureSubscription() {
    if (subscribed) return;
    subscribed = true;
    db.subscribe('orders', function () {
      var s = KBZ.app.session();
      if (s && String(location.hash).indexOf('rider') > -1) jobs({}, s);
    });
  }

  function main() { return document.getElementById('main'); }
  function roleLabel() { return 'Biker'; }

  function nextStatus(status) {
    return ({ accepted: 'arriving', arriving: 'picked_up', picked_up: 'in_transit', in_transit: 'completed' })[status] || null;
  }
  function nextLabel(status) {
    return ({ accepted: 'I have arrived', arriving: 'Picked up', picked_up: 'On the way', in_transit: 'Mark delivered' })[status] || '';
  }

  async function startLocationWatch(rider) {
    if (!navigator.geolocation || watchId !== null) return;
    watchId = navigator.geolocation.watchPosition(async function (pos) {
      try {
        await db.updateRider(rider.id, { lat: pos.coords.latitude, lng: pos.coords.longitude, heading: pos.coords.heading || 0 });
      } catch (e) {}
    }, function () {}, { enableHighAccuracy: true, maximumAge: 10000, timeout: 15000 });
  }
  function stopLocationWatch() {
    if (watchId !== null && navigator.geolocation) { navigator.geolocation.clearWatch(watchId); watchId = null; }
  }

  async function jobs(ctx, session) {
    var rider = await db.getRiderForProfile(session.user.id);
    if (!rider) {
      main().innerHTML = ui.empty('Biker profile not set up', 'Ask an admin to approve your biker account.',
        '<button class="btn btn--primary" id="setup-rider">Set up biker profile</button>');
      var setup = document.getElementById('setup-rider');
      if (setup) setup.addEventListener('click', function () { riderSetup(session); });
      return;
    }

    if (!rider.is_approved) {
      main().innerHTML = '<div class="page uber-page">' + ui.empty('Awaiting approval', 'An admin needs to approve your biker account before you can take jobs.') + '</div>';
      return;
    }

    if (rider.is_online) startLocationWatch(rider); else stopLocationWatch();

    var offers = await db.listOrders({ status: 'pending' });
    var mine = await db.listOrders({ riderId: rider.id });
    var active = mine.filter(function (o) { return ['accepted', 'arriving', 'picked_up', 'in_transit'].indexOf(o.status) > -1; })[0];
    var completed = mine.filter(function (o) { return o.status === 'completed'; });
    var today = completed.filter(function (o) { return new Date(o.created_at).toDateString() === new Date().toDateString(); });
    var todayEarn = today.reduce(function (n, o) { return n + Number(o.total || 0); }, 0);

    main().innerHTML =
      '<div class="page uber-page rider-page">' +
        '<div class="rider-top">' +
          '<div><p class="eyebrow">KABAZA BIKER</p><h1>' + (rider.is_online ? 'You are online' : 'You are offline') + '</h1>' +
          '<p class="muted">' + ui.esc(rider.vehicle_type || 'Boda') + (rider.plate_number ? ' · ' + ui.esc(rider.plate_number) : '') + '</p></div>' +
          '<button class="toggle ' + (rider.is_online ? 'is-on' : '') + '" id="online-toggle" aria-pressed="' + (rider.is_online ? 'true' : 'false') + '">' +
            '<span class="toggle__knob"></span><span>' + (rider.is_online ? 'Online' : 'Offline') + '</span></button>' +
        '</div>' +

        '<div class="rider-stats">' +
          stat(todayEarn ? ui.money(todayEarn) : ui.money(0), 'Today') +
          stat(String(completed.length), 'Completed') +
          stat(Number(rider.rating || 5).toFixed(1), 'Rating') +
        '</div>' +

        (active ? activeJobCard(active) : '') +

        '<div class="section-head"><div><h2>Incoming jobs</h2><p class="muted">' + (rider.is_online ? (offers.length ? offers.length + ' available' : 'New requests appear here automatically.') : 'Go online to receive jobs.') + '</p></div></div>' +
        '<div id="job-list">' +
          (offers.length ? offers.map(jobCard).join('') : ui.empty(rider.is_online ? 'No jobs right now' : 'You are offline', rider.is_online ? 'Stay online and we will show new requests here.' : 'Turn online to start receiving ride and delivery requests.')) +
        '</div>' +
      '</div>';

    var toggle = document.getElementById('online-toggle');
    if (toggle) toggle.addEventListener('click', async function () {
      if (!rider.is_online && window.KBZ && KBZ.permissions) { try { await KBZ.permissions.requestLocation({ highAccuracy: true }); } catch (e) {} }
      await db.updateRider(rider.id, { is_online: !rider.is_online });
      ui.toast(!rider.is_online ? 'You are online' : 'You are offline', 'success');
      jobs(ctx, session);
    });

    ui.on(main(), 'click', '[data-accept]', async function (e, btn) {
      var orderId = btn.getAttribute('data-accept');
      btn.disabled = true; btn.textContent = 'Accepting...';
      try {
        await db.updateOrder(orderId, { rider_id: rider.id, status: 'accepted' });
        await db.addOrderEvent(orderId, { status: 'accepted', note: 'Biker accepted the job' });
        await db.appendLedger({ entity_type: 'order', entity_id: orderId, event_type: 'assigned', payload: { rider_id: rider.id, plate: rider.plate_number }, actor_id: session.user.id });
        ui.toast('Job accepted', 'success');
        jobs(ctx, session);
      } catch (err) {
        ui.toast(err.message || 'Could not accept job', 'error');
        btn.disabled = false; btn.textContent = 'Accept';
      }
    });

    ui.on(main(), 'click', '[data-decline]', function (e, btn) {
      var card = btn.closest('.job-card');
      if (card) card.remove();
      ui.toast('Job declined', 'info');
      var list = document.getElementById('job-list');
      if (list && !list.querySelector('.job-card')) list.innerHTML = ui.empty('No jobs right now', 'Stay online and we will show new requests here.');
    });

    ui.on(main(), 'click', '[data-status]', async function (e, btn) {
      var orderId = btn.getAttribute('data-status');
      var order = await db.getOrder(orderId);
      var status = nextStatus(order.status);
      if (!status) return;
      await db.updateOrder(orderId, { status: status });
      await db.addOrderEvent(orderId, { status: status, note: 'Biker updated status' });
      await db.appendLedger({ entity_type: 'order', entity_id: orderId, event_type: status, payload: { status: status, rider_id: rider.id }, actor_id: session.user.id });
      if (status === 'completed') {
        await db.updateRider(rider.id, { total_earnings: Number(rider.total_earnings || 0) + Number(order.total || 0) });
        ui.toast('Job completed', 'success');
      } else {
        ui.toast('Status updated', 'success');
      }
      jobs(ctx, session);
    });

    clearInterval(refreshTimer);
    refreshTimer = setInterval(function () { if (String(location.hash).indexOf('rider') > -1) jobs(ctx, session); }, 8000);
    ensureSubscription();
  }

  function stat(value, label) {
    return '<div class="rider-stat"><strong>' + ui.esc(value) + '</strong><span>' + ui.esc(label) + '</span></div>';
  }

  function jobCard(o) {
    var icon = o.kind === 'ride' ? ICONS.ride : ICONS.package;
    return '<div class="job-card">' +
      '<div class="job-card__head"><span class="job-card__icon">' + icon + '</span>' +
        '<span class="job-card__meta"><strong>' + ui.esc((o.kind || 'Job').charAt(0).toUpperCase() + (o.kind || 'job').slice(1)) + ' request</strong>' +
        '<small class="muted">' + ui.timeAgo(o.created_at) + '</small></span>' +
        '<strong class="job-card__pay">' + ui.money(o.total) + '</strong></div>' +
      '<div class="job-card__route">' +
        '<div><span class="dot"></span><span>' + ui.esc(o.pickup_address || 'Pickup') + '</span></div>' +
        '<div><span class="dot"></span><span>' + ui.esc(o.dropoff_address || 'Destination') + '</span></div>' +
      '</div>' +
      (o.notes ? '<p class="muted small">' + ui.esc(o.notes) + '</p>' : '') +
      '<div class="job-card__actions">' +
        '<button class="btn btn--ghost" data-decline="' + ui.esc(o.id) + '">Decline</button>' +
        '<button class="btn btn--primary" data-accept="' + ui.esc(o.id) + '">Accept</button>' +
      '</div>' +
    '</div>';
  }

  function activeJobCard(o) {
    var next = nextStatus(o.status);
    return '<div class="active-job card">' +
      '<div class="active-job__head"><span class="live-dot"></span><strong>Active job</strong>' + ui.statusPill(o.status) + '</div>' +
      '<div class="route-detail">' +
        '<div><span class="dot"></span><div><small>Pickup</small><strong>' + ui.esc(o.pickup_address) + '</strong></div></div>' +
        '<div><span class="dot"></span><div><small>Dropoff</small><strong>' + ui.esc(o.dropoff_address) + '</strong></div></div>' +
      '</div>' +
      '<div class="active-job__actions">' +
        '<a class="btn btn--ghost" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(o.dropoff_address || '') + '">Navigate</a>' +
        (o.phone ? '<a class="btn btn--ghost" href="tel:' + ui.esc(o.phone) + '">Call customer</a>' : '') +
        (next ? '<button class="btn btn--primary" data-status="' + ui.esc(o.id) + '">' + nextLabel(o.status) + '</button>' : '<a class="btn btn--primary" href="#/orders/' + ui.esc(o.id) + '">View details</a>') +
      '</div>' +
      '<p class="fineprint">' + ui.money(o.total) + ' · ' + ui.esc(o.kind || '') + '</p>' +
    '</div>';
  }

  async function riderSetup(session) {
    return ui.formModal('Set up your biker profile',
      ui.field('Vehicle type', 'vehicle_type', { value: 'Bajaj Boxer' }) +
      ui.field('Plate number', 'plate_number', { placeholder: 'KBZ 1234' }) +
      ui.field('Phone', 'phone', { value: session.profile.phone || '' }) +
      ui.field('City', 'city', { value: session.profile.city || '' }),
      '<button class="btn btn--ghost" data-close>Cancel</button>' +
      '<button class="btn btn--primary" data-action="save">Save</button>'
    ).then(async function (result) {
      if (!result || result.action !== 'save') return;
      var v = result.values;
      var rider = await db.saveRider({
        profile_id: session.user.id, vehicle_type: v.vehicle_type, plate_number: v.plate_number,
        phone: v.phone, city: v.city, is_online: false, is_approved: db.isDemo(),
        lat: -13.9626, lng: 33.7741, heading: 0, rating: 5, total_earnings: 0
      });
      ui.toast(db.isDemo() ? 'Biker profile created' : 'Submitted for approval', 'success');
      router.resolve();
      return rider;
    });
  }

  async function activity(ctx, session) {
    var rider = await db.getRiderForProfile(session.profile.id);
    var jobs = rider ? await db.listOrders({ riderId: rider.id }) : [];
    main().innerHTML =
      '<div class="page uber-page">' +
        '<h1 class="uber-title">Activity</h1>' +
        (jobs.length ? jobs.map(function (o) {
          var icon = o.kind === 'ride' ? ICONS.ride : ICONS.package;
          return '<a class="activity-card" href="#/orders/' + ui.esc(o.id) + '">' +
            '<div class="activity-card__icon">' + icon + '</div>' +
            '<div class="activity-card__main"><strong>' + ui.esc((o.kind || 'Job').charAt(0).toUpperCase() + (o.kind || 'job').slice(1)) + '</strong>' +
            '<small>' + ui.esc(o.pickup_address || '') + ' to ' + ui.esc(o.dropoff_address || '') + '</small>' +
            '<small>' + ui.date(o.created_at) + '</small></div>' +
            '<div class="activity-card__right">' + ui.statusPill(o.status) + '<strong>' + ui.money(o.total) + '</strong></div></a>';
        }).join('') : ui.empty('No activity yet', 'Your completed and active jobs will appear here.')) +
      '</div>';
  }

  async function earnings(ctx, session) {
    var rider = await db.getRiderForProfile(session.user.id);
    var orders = rider ? await db.listOrders({ riderId: rider.id }) : [];
    var completed = orders.filter(function (o) { return o.status === 'completed'; });
    var total = completed.reduce(function (n, o) { return n + Number(o.total || 0); }, 0);
    var today = completed.filter(function (o) { return new Date(o.created_at).toDateString() === new Date().toDateString(); });
    main().innerHTML =
      '<div class="page uber-page">' +
        '<div class="page-head"><a href="#/rider" class="back-link">' + ICONS.back + ' Jobs</a><h1 class="uber-title">Earnings</h1></div>' +
        '<div class="earnings-hero card"><small>Available balance</small><strong>' + ui.money(total) + '</strong>' +
          '<p class="muted">From ' + completed.length + ' completed jobs.</p></div>' +
        '<div class="rider-stats">' +
          stat(ui.money(today.reduce(function (n, o) { return n + Number(o.total || 0); }, 0)), 'Today') +
          stat(String(today.length), 'Jobs today') +
          stat(Number((rider && rider.rating) || 5).toFixed(1), 'Rating') +
        '</div>' +
        '<div class="section-head"><div><h2>Recent payouts</h2><p class="muted">Completed jobs</p></div></div>' +
        (completed.length ? '<div class="compact-list">' + completed.map(function (o) {
          return '<div class="compact-row"><span><strong>' + ui.esc(o.kind) + '</strong><br><small class="muted">' + ui.date(o.created_at) + '</small></span>' +
            '<span class="muted">' + ui.esc(o.dropoff_address) + '</span><strong class="success-text">+' + ui.money(o.total) + '</strong></div>';
        }).join('') + '</div>' : ui.empty('No earnings yet', 'Complete a job to see it here.')) +
      '</div>';
  }

  async function profile(ctx, session) {
    var rider = await db.getRiderForProfile(session.profile.id);
    var p = session.profile || {};
    var demo = KBZ.app && KBZ.app.isDemo && KBZ.app.isDemo();
    var joined = p.created_at ? new Date(p.created_at).getFullYear() : new Date().getFullYear();
    main().innerHTML =
      '<div class="page uber-page profile-page">' +
        '<h1 class="uber-title">Profile</h1>' +
        '<div class="profile-hero">' +
          '<div class="profile-hero__meta"><h2>' + ui.esc(p.full_name || 'Biker') + '</h2><p>Joined ' + ui.esc(String(joined)) + '</p>' +
            '<div class="profile-meta"><span class="pill">' + ui.esc((rider && rider.is_approved) ? 'Approved' : 'Pending approval') + '</span>' + (demo ? '<span class="pill pill--warning">DEMO</span>' : '') + '</div></div>' +
          '<label class="avatar-upload" title="Change photo">' + ui.avatar(p.full_name, p.avatar_url, 72) +
            '<input type="file" id="avatar-input" accept="image/*" class="visually-hidden">' +
            '<span class="avatar-upload__badge">Edit</span>' +
          '</label>' +
        '</div>' +
        '<div class="card profile-card"><div class="settings-list">' +
          settingsRow('Activity', 'Your jobs and trips', '#/activity', ICONS.activity) +
          settingsRow('Earnings', 'Balance and payouts', '#/rider/earnings', ICONS.money) +
          settingsRow('Service pricing', 'View fare guide', '#/prices', ICONS.nav) +
          '<button class="settings-row" type="button" data-open-theme-picker="1"><span class="settings-row__icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" width="22" height="22"><path d="M12 2.5a9.5 9.5 0 1 0 0 19c.9 0 1.6-.7 1.6-1.6 0-.4-.2-.8-.5-1.1-.3-.3-.5-.7-.5-1.1 0-.9.7-1.6 1.6-1.6h1.9A3.4 3.4 0 0 0 19.5 12 7.5 7.5 0 0 0 12 2.5Z"/><circle cx="7.5" cy="11.5" r="1" fill="currentColor" stroke="none"/><circle cx="9" cy="7.5" r="1" fill="currentColor" stroke="none"/><circle cx="14.5" cy="7" r="1" fill="currentColor" stroke="none"/><circle cx="17" cy="10.5" r="1" fill="currentColor" stroke="none"/></svg></span><span class="settings-row__body"><strong>Appearance</strong><small data-theme-name>' + ui.esc((KBZ.app && KBZ.app.themeName && KBZ.app.themeName((KBZ.app.getTheme && KBZ.app.getTheme()) || 'dark')) || 'Dark') + '</small></span><span class="settings-row__chev">' + ICONS.chevron + '</span></button>' +
        '</div></div>' +
        '<div class="card profile-card"><div class="profile-card__head"><h3>Biker details</h3></div>' +
          '<form id="profile-form" class="form-grid">' +
            ui.field({ label: 'Full name', name: 'full_name', value: p.full_name || '', required: true }) +
            ui.field({ label: 'Phone number', name: 'phone', value: p.phone || '', placeholder: '+265...', required: true }) +
            ui.field({ label: 'Usual spot / rank', name: 'usual_spot', value: p.usual_spot || p.city || '', placeholder: 'Where you are usually found' }) +
            '<div class="form-actions"><button class="btn btn--primary" type="submit">Save changes</button></div>' +
          '</form>' +
          '<div class="summary-row"><span>Vehicle</span><strong>' + ui.esc((rider && rider.vehicle_type) || '—') + '</strong></div>' +
          '<div class="summary-row"><span>Plate</span><strong>' + ui.esc((rider && rider.plate_number) || '—') + '</strong></div>' +
        '</div>' +
        '<div class="section-divider"></div>' +
        '<div class="settings-list">' +
          '<button class="settings-row settings-row--danger" id="signout-btn" type="button"><span class="settings-row__icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/></svg></span><span>Sign out</span></button>' +
        '</div>' +
        '<p class="muted app-version">v' + ui.esc((window.KBZ_CONFIG||{}).version||'1.0.0') + '</p>' +
      '</div>';

    var so = document.getElementById('signout-btn');
    if (so && KBZ.app && KBZ.app.signOut) so.addEventListener('click', function(e){ e.preventDefault(); KBZ.app.signOut(); });
    var avatarInput = document.getElementById('avatar-input');
    if (avatarInput) avatarInput.addEventListener('change', async function (e) {
      var file = e.target.files && e.target.files[0];
      if (!file) return;
      try { ui.toast('Uploading photo...'); var url = await db.saveAvatar(file, session.user.id); session.profile = Object.assign({}, session.profile, { avatar_url: url }); ui.toast('Profile photo updated', 'success'); profile(ctx, session); }
      catch (err) { ui.toast(err.message || 'Could not upload photo', 'error'); }
    });
    document.getElementById('profile-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      var v = ui.formValues(e.target);
      v.city = v.usual_spot || v.city || '';
      try { await db.updateProfile(session.user.id, v); session.profile = Object.assign({}, session.profile, v); ui.toast('Profile saved', 'success'); profile(ctx, session); }
      catch (err) { ui.toast(err.message || 'Could not save profile', 'error'); }
    });
  }

  KBZ.rider = { jobs: jobs, activity: activity, earnings: earnings, profile: profile, stopLocationWatch: stopLocationWatch };
})();
