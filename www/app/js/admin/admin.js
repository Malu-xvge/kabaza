// Admin console: stock, pricing, orders, riders, users, vendors, provenance.
(function () {
  'use strict';

  var KBZ = window.KBZ || (window.KBZ = {});
  var ui = KBZ.ui;
  var db = KBZ.db;
  var router = KBZ.router;

  var ICONS = {
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z"/></svg>',
    power: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v9"/><path d="M6.3 6.3a8 8 0 1 0 11.4 0"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 14h10l1-14"/><path d="M10 11v6M14 11v6"/></svg>',
    star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5-5.8-3-5.8 3 1.1-6.5L2.6 9.8l6.5-.9L12 3z"/></svg>',
    chevron: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
    location: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s7-6.3 7-11a7 7 0 1 0-14 0c0 4.7 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>',
    stock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7l9-4 9 4-9 4-9-4z"/><path d="M3 7v10l9 4 9-4V7"/><path d="M12 11v10"/></svg>'
  };

  function main() { return document.getElementById('main'); }

  function page(title, subtitle, actions, body) {
    return '<div class="page page--admin">' +
      '<div class="page-head"><div><p class="eyebrow">KABAZA operations</p><h1>' + ui.esc(title) + '</h1>' +
      (subtitle ? '<p class="muted">' + ui.esc(subtitle) + '</p>' : '') + '</div>' +
      (actions ? '<div class="page-actions">' + actions + '</div>' : '') + '</div>' + body + '</div>';
  }

  function table(headers, rows, emptyText) {
    if (!rows.length) return ui.empty(emptyText || 'Nothing to show', '');
    // rows are already HTML <tr> strings; add data-label attributes for mobile cards
    var labeled = rows.map(function(row){
      var i = 0;
      return row.replace(/<(td|th)([^>]*)>/g, function(m, tag, attrs){
        var label = headers[i] || '';
        i++;
        attrs = attrs || '';
        if (/data-label=/.test(attrs)) return m;
        return '<' + tag + attrs + ' data-label="' + ui.esc(label) + '">';
      });
    });
    return '<div class="table-wrap"><table class="table table--stack"><thead><tr>' +
      headers.map(function (h) { return '<th>' + ui.esc(h) + '</th>'; }).join('') +
      '</tr></thead><tbody>' + labeled.join('') + '</tbody></table></div>';
  }

  // --------------------------------------------------------------- dashboard
  async function dashboard(ctx, session) {
    var orders = await db.listOrders();
    var products = await db.listProducts({ activeOnly: false });
    var riders = await db.listRiders();
    var users = await db.listUsers();
    var payments = await db.listPayments();
    var today = orders.filter(function (o) {
      return new Date(o.created_at).toDateString() === new Date().toDateString();
    });
    var revenue = orders.filter(function (o) { return o.payment_status === 'paid'; })
      .reduce(function (n, o) { return n + Number(o.total || 0); }, 0);
    var lowStock = products.filter(function (p) {
      return p.source === 'kabaza' && Number(p.stock_qty) < 10;
    });
    var activeOrders = orders.filter(function (o) {
      return ['pending', 'accepted', 'arriving', 'picked_up', 'in_transit'].indexOf(o.status) > -1;
    });
    var partnerCount = products.filter(function (p) { return p.source === 'partner'; }).length;

    main().innerHTML =
      '<div class="page page--admin dashboard-page">' +
        '<div class="stat-strip">' +
          '<div class="stat-card"><span>Orders today</span><strong>' + today.length + '</strong><small>' + activeOrders.length + ' active now</small></div>' +
          '<div class="stat-card"><span>Revenue paid</span><strong>' + ui.money(revenue) + '</strong><small>' + payments.length + ' transactions</small></div>' +
          '<div class="stat-card"><span>Active bikers</span><strong>' + riders.filter(function (r) { return r.is_online; }).length + '</strong><small>of ' + riders.length + ' registered</small></div>' +
          '<div class="stat-card"><span>Products</span><strong>' + products.length + '</strong><small>' + partnerCount + ' partner-sourced</small></div>' +
        '</div>' +

        (lowStock.length ? '<div class="notice notice--warn"><strong>' + lowStock.length +
          ' items are low on stock.</strong> <a href="#/admin/products">Review products →</a></div>' : '') +

        '<div class="dash-grid">' +
          '<section class="dash-panel">' +
            ui.section('Recent orders', '', '<a class="link-arrow" href="#/admin/orders">All orders →</a>') +
            '<div class="compact-list">' + orders.slice(0, 6).map(function (o) {
              return '<a class="compact-row" href="#/orders/' + ui.esc(o.id) + '">' +
                '<span class="compact-row__main"><strong>' + ui.esc(o.kind) + '</strong><small class="muted">' + ui.esc(o.dropoff_address || '—') + '</small></span>' +
                ui.statusPill(o.status) + '<strong>' + ui.money(o.total) + '</strong></a>';
            }).join('') + '</div>' +
          '</section>' +
          '<section class="dash-panel">' +
            ui.section('Stock watch', '', '<a class="link-arrow" href="#/admin/stopwatch">Stopwatch →</a>') +
            '<div class="compact-list">' + (lowStock.length ? lowStock.slice(0, 5).map(function (p) {
              return '<div class="compact-row"><span class="compact-row__main">' + ui.esc(p.name) + '</span>' +
                '<span class="pill pill--warning">' + Number(p.stock_qty) + ' left</span></div>';
            }).join('') : '<p class="muted">All stock levels look healthy.</p>') + '</div>' +
            ui.section('Team', '') +
            '<div class="compact-list">' +
              '<div class="compact-row"><span class="compact-row__main">Admins</span><strong>' + users.filter(function (u) { return u.role === 'admin'; }).length + '</strong></div>' +
              '<div class="compact-row"><span class="compact-row__main">Bikers</span><strong>' + users.filter(function (u) { return u.role === 'rider'; }).length + '</strong></div>' +
              '<div class="compact-row"><span class="compact-row__main">Customers</span><strong>' + users.filter(function (u) { return u.role === 'customer'; }).length + '</strong></div>' +
            '</div>' +
          '</section>' +
        '</div>' +
      '</div>';
  }

  // --------------------------------------------------------------- stopwatch
  async function stopwatch(ctx, session) {
    var products = await db.listProducts({ activeOnly: false });
    var owned = products.filter(function (p) { return p.source === 'kabaza'; });
    var qty = function (p) { return Math.max(0, Number(p.stock_qty) || 0); };
    var available = owned.reduce(function (n, p) { return n + qty(p); }, 0);
    var outCount = owned.filter(function (p) { return qty(p) === 0; }).length;
    var lowCount = owned.filter(function (p) { return qty(p) > 0 && qty(p) < 10; }).length;
    var healthyCount = owned.length - lowCount - outCount;

    main().innerHTML = page('Stopwatch', 'General stock overview', '',
      '<div class="stat-strip stat-strip--stock">' +
        '<div class="stat-card"><span>Products tracked</span><strong>' + products.length + '</strong><small>' + owned.length + ' in KABAZA stock</small></div>' +
        '<div class="stat-card"><span>Available units</span><strong>' + available + '</strong><small>Across KABAZA stock</small></div>' +
        '<div class="stat-card"><span>Low stock</span><strong>' + lowCount + '</strong><small>Fewer than 10 units</small></div>' +
        '<div class="stat-card"><span>Out of stock</span><strong>' + outCount + '</strong><small>Needs restock</small></div>' +
      '</div>' +
      ui.section('Quick stock levels', '', '') +
      '<div class="compact-list">' +
        '<div class="compact-row"><span class="compact-row__main">Healthy (10+ units)</span><strong>' + healthyCount + '</strong></div>' +
        '<div class="compact-row"><span class="compact-row__main">Low (1–9 units)</span><strong>' + lowCount + '</strong></div>' +
        '<div class="compact-row"><span class="compact-row__main">Out of stock</span><strong>' + outCount + '</strong></div>' +
      '</div>' +
      (lowCount + outCount
        ? ui.section('Needs attention', '', '') +
          '<div class="compact-list">' + owned.filter(function (p) { return qty(p) < 10; }).slice(0, 8).map(function (p) {
            return '<div class="compact-row"><span class="compact-row__main">' + ui.esc(p.name) + '</span>' +
              '<span class="pill pill--warning">' + qty(p) + ' left</span></div>';
          }).join('') + '</div>'
        : '')
    );
  }

  // ---------------------------------------------------------------- products
  async function products(ctx, session) {
    var products = await db.listProducts({ activeOnly: false });
    var categories = await db.listCategories();
    var vendors = await db.listVendors();
    var filter = ctx.query.filter || 'all';

    main().innerHTML = page('Products', '',
      '<button class="btn btn--primary" id="add-product">+ Add product</button>',
      '<div class="toolbar">' +
        '<input class="input" id="product-filter-text" placeholder="Search products…">' +
        '<select class="input" id="product-filter-source">' +
          '<option value="all">All sources</option>' +
          '<option value="kabaza" ' + (filter === 'kabaza' ? 'selected' : '') + '>In KABAZA stock</option>' +
          '<option value="partner" ' + (filter === 'partner' ? 'selected' : '') + '>Bought elsewhere</option>' +
        '</select>' +
      '</div>' +
      '<div id="products-table">' + productsTable(products, categories, filter) + '</div>' +
      '<p class="fineprint">Source labels are shown to customers on every product. ' +
        '<strong>In KABAZA stock</strong> means we hold the inventory; ' +
        '<strong>Bought elsewhere</strong> means a partner sources it at purchase time.</p>'
    );

    function rerender() {
      var q = ui.qs('#product-filter-text').value.toLowerCase();
      var src = ui.qs('#product-filter-source').value;
      var list = products.filter(function (p) {
        return (src === 'all' || p.source === src) &&
          (!q || (p.name + ' ' + (p.description || '')).toLowerCase().indexOf(q) > -1);
      });
      ui.qs('#products-table').innerHTML = productsTable(list, categories, src);
      wireRows();
    }

    function wireRows() {
      var tableEl = ui.qs('#products-table');
      if (!tableEl || tableEl.dataset.wired === '1') return;
      tableEl.dataset.wired = '1';
      ui.on(tableEl, 'click', '[data-edit-product]', async function (e, btn) {
        var p = products.filter(function (x) { return x.id === btn.getAttribute('data-edit-product'); })[0];
        if (p) { await productForm(p, categories, vendors, session); products(ctx, session); }
      });
      ui.on(tableEl, 'click', '[data-toggle-product]', async function (e, btn) {
        var p = products.filter(function (x) { return x.id === btn.getAttribute('data-toggle-product'); })[0];
        if (!p) return;
        await db.saveProduct(Object.assign({}, p, { is_active: !p.is_active }));
        await db.appendLedger({
          entity_type: 'product', entity_id: p.id,
          event_type: p.is_active ? 'deactivated' : 'activated',
          payload: { name: p.name }, actor_id: session.user.id
        });
        ui.toast('Product updated', 'success');
        products(ctx, session);
      });

      ui.on(tableEl, 'click', '[data-delete-product]', async function (e, btn) {
        var id = btn.getAttribute('data-delete-product');
        if (await ui.confirm('Delete product?', 'This cannot be undone.', 'Delete')) {
          await db.deleteProduct(id);
          ui.toast('Product deleted', 'success');
          products(ctx, session);
        }
      });
    }

    ui.qs('#add-product').addEventListener('click', async function () {
      await productForm(null, categories, vendors, session);
      products(ctx, session);
    });
    ui.qs('#product-filter-text').addEventListener('input', rerender);
    ui.qs('#product-filter-source').addEventListener('change', function () {
      ui.qs('#products-table').innerHTML = productsTable(products, categories, this.value);
      wireRows();
    });
    wireRows();
  }

  function productsTable(list, categories, filter) {
    if (!list.length) return ui.empty('No products found', '');
    return '<div class="product-list">' + list.map(function (p) {
      var cat = categories.filter(function (c) { return c.id === p.category_id; })[0];
      var stock = p.source === 'kabaza' ? (Number(p.stock_qty) || 0) : null;
      return '<div class="product-row">' +
        '<div class="product-row__main"><strong>' + ui.esc(p.name) + '</strong>' +
          '<small>' + ui.esc(p.sku || '') + '</small>' + (p.age_restricted ? ui.ageBadge() : '') + '</div>' +
        '<div class="product-row__meta">' + ui.esc(cat ? cat.name : '—') + '</div>' +
        '<div class="product-row__meta">' + ui.sourceBadge(p) + '</div>' +
        '<div class="product-row__price">' + ui.money(p.price) + '</div>' +
        '<div class="product-row__stock' + (stock !== null && stock < 10 ? ' danger-text' : '') + '">' +
          (stock === null ? '—' : stock) + '</div>' +
        '<div class="product-row__status">' + ui.statusPill(p.is_active ? 'online' : 'offline') + '</div>' +
        '<div class="actions-cell product-row__actions">' +
          '<button class="icon-btn" data-edit-product="' + ui.esc(p.id) + '" title="Edit">' + ICONS.edit + '</button>' +
          '<button class="icon-btn" data-toggle-product="' + ui.esc(p.id) + '" title="Activate / deactivate">' + ICONS.power + '</button>' +
          '<button class="icon-btn icon-btn--danger" data-delete-product="' + ui.esc(p.id) + '" title="Delete">' + ICONS.trash + '</button>' +
        '</div>' +
      '</div>';
    }).join('') + '</div>';
  }


  function imagePickerField(name, label, value, opts) {
    opts = opts || {};
    var url = String(value || '');
    var aspect = opts.aspect || '1 / 1';
    var hint = opts.hint || 'Upload a photo. The framed area shows what customers will see.';
    return '<div class="field image-picker" data-image-picker>' +
      '<span class="field__label">' + ui.esc(label) + '</span>' +
      '<div class="image-picker__frame" style="aspect-ratio:' + ui.esc(aspect) + ';">' +
        (url
          ? '<img class="image-picker__img" data-image-preview src="' + ui.esc(url) + '" alt="">' 
          : '<div class="image-picker__empty" data-image-preview-empty>Upload image</div><img class="image-picker__img" data-image-preview alt="" style="display:none">') +
      '</div>' +
      '<div class="image-picker__controls">' +
        '<input type="file" accept="image/*" class="input image-picker__file" data-image-file>' +
        '<input type="hidden" name="' + ui.esc(name) + '" value="' + ui.esc(url) + '" data-image-value>' +
        '<button type="button" class="btn btn--ghost btn--small" data-image-clear' + (url ? '' : ' style="display:none"') + '>Remove</button>' +
      '</div>' +
      '<small class="muted">' + ui.esc(hint) + '</small>' +
    '</div>';
  }

  function wireImagePickers(root, folder) {
    (root || document).querySelectorAll('[data-image-picker]').forEach(function (wrap) {
      var file = wrap.querySelector('[data-image-file]');
      var value = wrap.querySelector('[data-image-value]');
      var img = wrap.querySelector('[data-image-preview]');
      var empty = wrap.querySelector('[data-image-preview-empty]');
      var clear = wrap.querySelector('[data-image-clear]');
      function show(url) {
        if (img) { img.src = url || ''; img.style.display = url ? 'block' : 'none'; }
        if (empty) empty.style.display = url ? 'none' : 'grid';
        if (clear) clear.style.display = url ? '' : 'none';
        if (value) value.value = url || '';
      }
      if (file) file.addEventListener('change', async function () {
        var f = file.files && file.files[0];
        if (!f) return;
        try {
          ui.toast('Uploading image...', 'info');
          var url = await db.uploadImage(f, { folder: folder || 'uploads', name: (folder || 'image') });
          show(url);
          ui.toast('Image ready', 'success');
        } catch (err) {
          ui.toast((err && err.message) || 'Upload failed', 'error');
        }
        file.value = '';
      });
      if (clear) clear.addEventListener('click', function () { show(''); });
    });
  }
  async function productForm(product, categories, vendors, session) {
    var isEdit = Boolean(product && product.id);
    var html =
      ui.field('Product name', 'name', { value: product && product.name, required: true }) +
      '<div class="form-grid">' +
        ui.field('Category', 'category_id', { type: 'select', value: (product && product.category_id) || categories[0].id,
          options: categories.map(function (c) { return { value: c.id, label: c.name }; }) }) +
        ui.field('Supplier / vendor', 'vendor_id', { type: 'select', value: (product && product.vendor_id) || '',
          options: [{ value: '', label: 'None' }].concat(vendors.map(function (v) {
            return { value: v.id, label: v.name };
          })) }) +
      '</div>' +
      '<div class="form-grid">' +
        ui.field('Price (MWK)', 'price', { type: 'number', min: '0', step: '1', value: (product && product.price) || 0, required: true }) +
        ui.field('Stock quantity', 'stock_qty', { type: 'number', min: '0', step: '1', value: (product && product.stock_qty) || 0 }) +
      '</div>' +
      ui.field('Description', 'description', { type: 'textarea', value: product && product.description }) +
      imagePickerField('image_url', 'Product photo', product && product.image_url, { aspect: '1 / 1', hint: 'Upload the product photo. The square frame shows how it will appear to customers.' }) +
      '<div class="form-grid">' +
        ui.field('SKU', 'sku', { value: product && product.sku }) +
        ui.field('Unit', 'unit', { value: (product && product.unit) || 'each' }) +
      '</div>' +
      '<hr>' +
      ui.field('Source', 'source', { type: 'select', value: (product && product.source) || 'kabaza',
        options: [{ value: 'kabaza', label: 'In KABAZA stock (we hold inventory)' },
                  { value: 'partner', label: 'Bought elsewhere (partner sourced)' }] }) +
      ui.field('Customer-facing source label', 'source_label', {
        value: product && product.source_label,
        placeholder: 'In KABAZA stock / Bought from a partner shop' }) +
      '<div class="check-row"><input type="checkbox" name="age_restricted" id="age-restricted"' +
        ((product && product.age_restricted) ? ' checked' : '') + '><label for="age-restricted">Age restricted (18+)</label></div>' +

      '<div class="check-row"><input type="checkbox" name="is_active" id="is-active"' +
        ((!product || product.is_active) ? ' checked' : '') + '><label for="is-active">Active / visible to customers</label></div>';

    return new Promise(function (resolve) {
      var overlay = ui.el('<div class="modal-overlay"><div class="modal modal--wide" role="dialog">' +
        '<div class="modal__head"><h3>' + (isEdit ? 'Edit product' : 'New product') + '</h3>' +
        '<button class="icon-btn" data-cancel aria-label="Close">Close</button></div>' +
        '<form id="product-form"><div class="modal__body">' + html + '</div>' +
        '<div class="modal__foot"><button type="button" class="btn btn--ghost" data-cancel>Cancel</button>' +
        '<button type="submit" class="btn btn--primary">' + (isEdit ? 'Save product' : 'Add product') + '</button></div></form>' +
        '</div></div>');

      function close(value) {
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
        resolve(value);
      }
      overlay.addEventListener('click', function (e) {
        if (e.target === overlay || e.target.closest('[data-cancel]')) close(null);
      });
      overlay.addEventListener('submit', async function (e) {
        e.preventDefault();
        var form = e.target;
        var v = ui.formValues(form);
        v.price = Number(v.price);
        v.stock_qty = Number(v.stock_qty);
        v.age_restricted = ui.qs('[name="age_restricted"]', form).checked;
        v.is_active = ui.qs('[name="is_active"]', form).checked;
        v.is_featured = false;
        v.featured_rank = null;
        if (!v.source_label) v.source_label = v.source === 'partner' ? 'Bought from a partner shop' : 'In KABAZA stock';
        var saved = Object.assign({}, product || {}, v);
        if (!saved.id) saved.id = db.uid('prod');
        try {
          // featured UI removed; keep schema-compatible fields false
          await db.saveProduct(saved);
          await db.appendLedger({
            entity_type: 'product', entity_id: saved.id,
            event_type: isEdit ? 'product_updated' : 'stocked',
            payload: { name: saved.name, price: saved.price, source: saved.source, stock: saved.stock_qty },
            actor_id: session.user.id
          });
          ui.toast(isEdit ? 'Product saved' : 'Product added', 'success');
          close(saved);
        } catch (err) {
          ui.toast(err.message || 'Could not save product', 'error');
        }
      });
      document.body.appendChild(overlay);
      wireImagePickers(overlay, 'products');
    });
  }

  // ---------------------------------------------------------------- vendors
  async function vendors(ctx, session) {
    var vendors = await db.listVendors();
    main().innerHTML = page('Vendors & suppliers', 'Where our products come from.',
      '<button class="btn btn--primary" id="add-vendor">+ Add vendor</button>',
      table(['Name', 'Category', 'City', 'Type', 'Contact', 'Status', 'Actions'],
        vendors.map(function (v) {
          return '<tr><td><strong>' + ui.esc(v.name) + '</strong><br><small class="muted">' + ui.esc(v.address || '') + '</small></td>' +
            '<td>' + ui.esc(v.category) + '</td><td>' + ui.esc(v.city || '—') + '</td>' +
            '<td>' + (v.is_kabaza_owned ? '<span class="pill pill--online">KABAZA owned</span>' : '<span class="pill pill--partner">Partner</span>') + '</td>' +
            '<td>' + ui.esc(v.phone || '—') + '</td>' +
            '<td>' + ui.statusPill(v.is_active ? 'online' : 'offline') + '</td>' +
            '<td class="actions-cell"><button class="icon-btn" data-edit-vendor="' + ui.esc(v.id) + '">' + ICONS.edit + '</button>' +
            '<button class="icon-btn icon-btn--danger" data-delete-vendor="' + ui.esc(v.id) + '">' + ICONS.trash + '</button></td></tr>';
        }), 'No vendors yet'));

    ui.qs('#add-vendor').addEventListener('click', function () { vendorForm(null, session); });
    ui.on(main(), 'click', '[data-edit-vendor]', async function (e, btn) {
      var v = vendors.filter(function (x) { return x.id === btn.getAttribute('data-edit-vendor'); })[0];
      if (v) vendorForm(v, session);
    });
    ui.on(main(), 'click', '[data-delete-vendor]', async function (e, btn) {
      if (await ui.confirm('Delete vendor?', 'Products linked to this vendor will remain but lose the link.', 'Delete')) {
        await db.deleteVendor(btn.getAttribute('data-delete-vendor'));
        ui.toast('Vendor deleted', 'success');
        vendors(ctx, session);
      }
    });
  }

  async function vendorForm(vendor, session) {
    // Kept separate for clarity; called from vendors() instead of vendorForm.
    var html =
      ui.field('Vendor name', 'name', { value: vendor && vendor.name, required: true }) +
      '<div class="form-grid">' +
        ui.field('Category', 'category', { type: 'select', value: (vendor && vendor.category) || 'general',
          options: ['general', 'food', 'grocery', 'alcohol'] }) +
        ui.field('City', 'city', { value: vendor && vendor.city }) +
      '</div>' +
      ui.field('Address', 'address', { value: vendor && vendor.address }) +
      ui.field('Phone', 'phone', { value: vendor && vendor.phone }) +
      imagePickerField('logo_url', 'Vendor photo/logo', vendor && vendor.logo_url, { aspect: '1 / 1', hint: 'Upload a vendor photo or logo. The framed area shows how it will appear.' }) +
      '<div class="check-row"><input type="checkbox" name="is_kabaza_owned" id="kabaza-owned"' +
        ((vendor && vendor.is_kabaza_owned) ? ' checked' : '') + '><label for="kabaza-owned">KABAZA-owned inventory</label></div>' +
      '<div class="check-row"><input type="checkbox" name="is_active" id="vendor-active"' +
        ((!vendor || vendor.is_active) ? ' checked' : '') + '><label for="vendor-active">Active</label></div>';

    return new Promise(function (resolve) {
      var overlay = ui.el('<div class="modal-overlay"><div class="modal" role="dialog">' +
        '<div class="modal__head"><h3>' + (vendor ? 'Edit vendor' : 'New vendor') + '</h3>' +
        '<button class="icon-btn" data-cancel aria-label="Close">Close</button></div>' +
        '<form id="vendor-form"><div class="modal__body">' + html + '</div>' +
        '<div class="modal__foot"><button type="button" class="btn btn--ghost" data-cancel>Cancel</button>' +
        '<button type="submit" class="btn btn--primary">Save</button></div></form></div></div>');
      function close(v) { if (overlay.parentNode) overlay.parentNode.removeChild(overlay); resolve(v); }
      overlay.addEventListener('click', function (e) {
        if (e.target === overlay || e.target.closest('[data-cancel]')) close(null);
      });
      overlay.addEventListener('submit', async function (e) {
        e.preventDefault();
        var v = ui.formValues(e.target);
        v.is_kabaza_owned = ui.qs('[name="is_kabaza_owned"]', e.target).checked;
        v.is_active = ui.qs('[name="is_active"]', e.target).checked;
        var saved = Object.assign({}, vendor || {}, v);
        if (!saved.id) saved.id = db.uid('vend');
        try {
          await db.saveVendor(saved);
          ui.toast(vendor ? 'Vendor saved' : 'Vendor added', 'success');
          close(saved);
        } catch (err) { ui.toast(err.message || 'Could not save', 'error'); }
      });
      document.body.appendChild(overlay);
      wireImagePickers(overlay, 'vendors');
    });
  }

  // ------------------------------------------------------------------ orders
  async function orders(ctx, session) {
    var orders = await db.listOrders();
    var riders = await db.listRiders();
    var filter = ctx.query.status || 'all';
    var filtered = filter === 'all' ? orders : orders.filter(function (o) { return o.status === filter; });

    main().innerHTML = page('Orders', 'Track and manage every ride, delivery and shop order.',
      '<div class="select-wrap"><select class="input" id="order-filter">' +
        ['all', 'pending', 'accepted', 'arriving', 'picked_up', 'in_transit', 'completed', 'cancelled'].map(function (s) {
          return '<option value="' + s + '" ' + (filter === s ? 'selected' : '') + '>' +
            (s === 'all' ? 'All statuses' : s.replace(/_/g, ' ')) + '</option>';
        }).join('') + '</select></div>',
      table(['Order', 'Customer', 'Type', 'Status', 'Biker', 'Payment', 'Total', 'Date', ''],
        filtered.map(function (o) {
          var rider = riders.filter(function (r) { return r.id === o.rider_id; })[0];
          return '<tr>' +
            '<td><a href="#/orders/' + ui.esc(o.id) + '"><strong>' + ui.esc((o.id || '').slice(-8)) + '</strong></a>' +
              '<br><small class="muted">' + ui.esc(o.dropoff_address || '') + '</small></td>' +
            '<td>' + ui.esc((o.customer_id || '').slice(0, 12)) + '</td>' +
            '<td>' + ui.esc(o.kind) + '</td>' +
            '<td>' + ui.statusPill(o.status) + '</td>' +
            '<td>' + (rider ? ui.esc(rider.plate_number) : '<button class="link-button" data-assign="' + ui.esc(o.id) + '">Assign</button>') + '</td>' +
            '<td>' + ui.statusPill(o.payment_status) + '</td>' +
            '<td>' + ui.money(o.total) + '</td>' +
            '<td>' + ui.date(o.created_at, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + '</td>' +
            '<td class="actions-cell"><a class="icon-btn" href="#/orders/' + ui.esc(o.id) + '">View</a></td></tr>';
        }), 'No orders found'));

    ui.qs('#order-filter').addEventListener('change', function () {
      router.go('admin/orders?status=' + this.value);
    });

    ui.on(main(), 'click', '[data-assign]', async function (e, btn) {
      var orderId = btn.getAttribute('data-assign');
      var choice = await ui.formModal('Assign a biker',
        ui.field('Biker', 'rider_id', { type: 'select', options: riders.map(function (r) {
          return { value: r.id, label: (r.plate_number || 'Biker') + ' · ' + (r.vehicle_type || '') + (r.is_online ? ' (online)' : '') };
        }) }),
        '<button class="btn btn--ghost" data-close>Cancel</button><button class="btn btn--primary" data-action="ok">Assign</button>');
      if (!choice || choice.action !== 'ok' || !choice.values.rider_id) return;
      var rider = riders.filter(function (r) { return r.id === choice.values.rider_id; })[0];
      if (!rider) return;
      await db.updateOrder(orderId, { rider_id: rider.id, status: 'accepted' });
      await db.addOrderEvent(orderId, { status: 'accepted', note: 'Assigned by admin: ' + rider.plate_number });
      await db.appendLedger({ entity_type: 'order', entity_id: orderId, event_type: 'assigned',
        payload: { rider_id: rider.id, by_admin: true }, actor_id: session.user.id });
      ui.toast('Biker assigned', 'success');
      orders(ctx, session);
    });
  }

  async function orderDetail(ctx, session) {
    var order = await db.getOrder(ctx.params.id);
    if (!order) { main().innerHTML = ui.empty('Order not found'); return; }
    var events = await db.listOrderEvents(order.id);
    var items = await db.listOrderItems(order.id);
    var riders = await db.listRiders();
    var ledger = await db.listLedger({ entityId: order.id });
    var statuses = ['pending', 'accepted', 'arriving', 'picked_up', 'in_transit', 'completed', 'cancelled'];

    main().innerHTML = page('Order ' + String(order.id).slice(-8), ui.date(order.created_at),
      '<a class="btn btn--ghost" href="#/admin/orders">' + ICONS.back + ' All orders</a>',
      '<div class="detail-layout"><div>' +
        ui.card('<div class="detail-status"><h2>' + ui.statusPill(order.status) + ' ' + ui.statusPill(order.payment_status) + '</h2></div>' +
          '<div class="route-detail">' +
            '<div><span class="dot"></span><div><small>Pickup</small><strong>' + ui.esc(order.pickup_address) + '</strong></div></div>' +
            '<div><span class="dot"></span><div><small>Destination</small><strong>' + ui.esc(order.dropoff_address) + '</strong></div></div>' +
          '</div>' +
          '<p class="muted">' + ui.esc(order.notes || '') + '</p>' +
          '<div class="form-grid">' +
            ui.field('Status', 'status', { type: 'select', value: order.status,
              options: statuses.map(function (s) { return { value: s, label: s.replace(/_/g, ' ') }; }) }) +
            ui.field('Biker', 'rider_id', { type: 'select', value: order.rider_id || '',
              options: [{ value: '', label: 'Unassigned' }].concat(riders.map(function (r) {
                return { value: r.id, label: r.plate_number + ' · ' + (r.vehicle_type || '') };
              })) }) +
          '</div>' +
          '<button class="btn btn--primary" id="save-order">Save order</button>') +
        (items.length ? ui.card('<h3>Items</h3>' + items.map(function (i) {
          return '<div class="summary-row"><span>' + ui.esc(i.qty) + '× ' + ui.esc(i.name_snapshot) + '<br>' + ui.sourceBadge(i) + '</span>' +
            '<strong>' + ui.money(i.price * i.qty) + '</strong></div>';
        }).join('') + '<div class="summary-row summary-row--total"><span>Total</span><strong>' + ui.money(order.total) + '</strong></div>') : '') +
        ui.card('<h3>Provenance chain</h3><div class="timeline timeline--compact">' +
          (ledger.length ? ledger.map(function (e) {
            return '<div class="timeline__item"><span class="timeline__dot"></span><div>' +
              '<strong>' + ui.esc(e.event_type.replace(/_/g, ' ')) + '</strong> <small>' + ui.date(e.created_at) + '</small>' +
              '<br><code>' + ui.esc(String(e.hash || '').slice(0, 24)) + '…</code>' +
              (e.anchored_tx ? '<br><small class="success-text">On-chain: ' + ui.esc(e.anchored_tx) + '</small>' : '') +
              '</div></div>';
          }).join('') : '<p class="muted">No entries.</p>') + '</div>') +
      '</div><div>' +
        ui.card('<h3>Totals</h3>' +
          '<div class="summary-row"><span>Subtotal</span><strong>' + ui.money(order.subtotal) + '</strong></div>' +
          '<div class="summary-row"><span>Delivery</span><strong>' + ui.money(order.delivery_fee) + '</strong></div>' +
          '<div class="summary-row summary-row--total"><span>Total</span><strong>' + ui.money(order.total) + '</strong></div>' +
          '<div class="summary-row"><span>Method</span><span>' + ui.esc(order.payment_method) + '</span></div>' +
          '<div class="summary-row"><span>tx_ref</span><code>' + ui.esc(order.tx_ref || '—') + '</code></div>') +
        ui.card('<h3>Timeline</h3><div class="timeline">' + events.map(function (ev) {
          return '<div class="timeline__item"><span class="timeline__dot"></span><div>' +
            '<strong>' + ui.esc(ev.status.replace(/_/g, ' ')) + '</strong>' +
            (ev.note ? '<p class="muted">' + ui.esc(ev.note) + '</p>' : '') +
            '<small>' + ui.date(ev.created_at) + '</small></div></div>';
        }).join('') + '</div>') +
      '</div></div>');

    ui.qs('#save-order').addEventListener('click', async function () {
      var form = ui.qs('.detail-layout form') || ui.qs('.detail-layout');
      var statusEl = ui.qs('[name="status"]', main());
      var riderEl = ui.qs('[name="rider_id"]', main());
      await db.updateOrder(order.id, { status: statusEl.value, rider_id: riderEl.value || null });
      if (statusEl.value !== order.status) {
        await db.addOrderEvent(order.id, { status: statusEl.value, note: 'Updated by admin' });
        await db.appendLedger({ entity_type: 'order', entity_id: order.id, event_type: statusEl.value,
          payload: { by_admin: true }, actor_id: session.user.id });
      }
      ui.toast('Order updated', 'success');
      orderDetail(ctx, session);
    });
  }

  // ------------------------------------------------------------------ riders
  async function riders(ctx, session) {
    var riders = await db.listRiders();
    var users = await db.listUsers();
    main().innerHTML = page('Bikers', 'Approve bikers and watch who is on the road.',
      '<button class="btn btn--primary" id="add-rider">Add biker</button>',
      table(['Biker', 'Vehicle', 'Plate', 'City', 'Status', 'Earnings', 'Rating', 'Actions'],
        riders.map(function (r) {
          var u = users.filter(function (x) { return x.id === r.profile_id; })[0];
          return '<tr><td><strong>' + ui.esc((u && u.full_name) || 'Biker') + '</strong><br>' +
            '<small class="muted">' + ui.esc(r.phone || '') + '</small></td>' +
            '<td>' + ui.esc(r.vehicle_type || '—') + '</td><td>' + ui.esc(r.plate_number || '—') + '</td>' +
            '<td>' + ui.esc(r.city || '—') + '</td>' +
            '<td>' + ui.statusPill(r.is_online ? 'online' : 'offline') + ' ' +
              ui.statusPill(r.is_approved ? 'online' : 'pending_approval') + '</td>' +
            '<td>' + ui.money(r.total_earnings) + '</td>' +
            '<td class="rating">' + ICONS.star + ' ' + Number(r.rating || 5).toFixed(1) + '</td>' +
            '<td class="actions-cell"><button class="btn btn--small ' + (r.is_approved ? 'btn--ghost' : 'btn--primary') +
              '" data-approve="' + ui.esc(r.id) + '" data-value="' + (!r.is_approved) + '">' +
              (r.is_approved ? 'Suspend' : 'Approve') + '</button></td></tr>';
        }), 'No bikers yet'));

    ui.qs('#add-rider').addEventListener('click', async function () {
      var choice = await ui.formModal('Add biker',
        ui.field('Biker name', 'name', { required: true }) +
        ui.field('Phone', 'phone') +
        '<div class="form-grid">' +
          ui.field('Vehicle type', 'vehicle_type', { value: 'Bajaj Boxer' }) +
          ui.field('Plate number', 'plate_number') +
        '</div>' +
        ui.field('City', 'city', { value: '' }),
        '<button class="btn btn--ghost" data-close>Cancel</button><button class="btn btn--primary" data-action="ok">Add</button>');
      if (!choice || choice.action !== 'ok') return;
      var v = choice.values;
      var profile = await db.createProfile({
        full_name: v.name || 'Biker', phone: v.phone || '',
        email: 'rider+' + Date.now() + '@kabaza.mw', role: 'rider', is_active: true
      });
      var profileId = (profile && profile.id) || db.uid('usr');
      await db.saveRider({
        profile_id: profileId, vehicle_type: v.vehicle_type, plate_number: v.plate_number,
        phone: v.phone, city: v.city, is_online: false, is_approved: true,
        lat: -13.9626, lng: 33.7741, heading: 0, rating: 5, total_earnings: 0
      });
      ui.toast('Biker added', 'success');
      riders(ctx, session);
    });

    ui.on(main(), 'click', '[data-approve]', async function (e, btn) {
      var approved = btn.getAttribute('data-value') === 'true';
      await db.updateRider(btn.getAttribute('data-approve'), { is_approved: approved });
      await db.appendLedger({ entity_type: 'rider', entity_id: btn.getAttribute('data-approve'),
        event_type: approved ? 'rider_approved' : 'rider_suspended', payload: {}, actor_id: session.user.id });
      ui.toast(approved ? 'Biker approved' : 'Biker suspended', 'success');
      riders(ctx, session);
    });
  }

  // ------------------------------------------------------------------- users
  async function users(ctx, session) {
    var users = await db.listUsers();
    main().innerHTML = page('Users', 'Manage roles and account access.', '',
      table(['Name', 'Email', 'Phone', 'City', 'Role', 'Status', 'Actions'],
        users.map(function (u) {
          return '<tr><td><strong>' + ui.esc(u.full_name || '—') + '</strong></td>' +
            '<td>' + ui.esc(u.email || '—') + '</td><td>' + ui.esc(u.phone || '—') + '</td>' +
            '<td>' + ui.esc(u.city || '—') + '</td>' +
            '<td><span class="pill pill--' + ui.esc(u.role) + '">' + ui.esc(u.role) + '</span></td>' +
            '<td>' + ui.statusPill(u.is_active ? 'online' : 'offline') + '</td>' +
            '<td class="actions-cell">' +
              (u.id !== session.user.id ? '<button class="btn btn--small btn--ghost" data-role="' + ui.esc(u.id) + '">Change role</button>' : '—') +
            '</td></tr>';
        }), 'No users yet'));

    ui.on(main(), 'click', '[data-role]', async function (e, btn) {
      var id = btn.getAttribute('data-role');
      var u = users.filter(function (x) { return x.id === id; })[0];
      var choice = await ui.formModal('Change role for ' + (u.full_name || 'user'),
        ui.field('Role', 'role', { type: 'select', value: u.role,
          options: [{ value: 'customer', label: 'Customer' }, { value: 'rider', label: 'Biker' }, { value: 'admin', label: 'Admin' }] }),
        '<button class="btn btn--ghost" data-close>Cancel</button><button class="btn btn--primary" data-action="ok">Save</button>');
      if (!choice || choice.action !== 'ok') return;
      await db.updateProfile(id, { role: choice.values.role });
      ui.toast('Role updated', 'success');
      users(ctx, session);
    });
  }

  // ------------------------------------------------------------------- zones
  async function zones(ctx, session) {
    var zones = await db.listZones();
    main().innerHTML = page('Zones & pricing', 'Set service areas and bike fares.',
      '<button class="btn btn--primary" id="add-zone">+ Add zone</button>',
      table(['Zone', 'City', 'Radius', 'Base fare', 'Per km', 'Status', 'Actions'],
        zones.map(function (z) {
          return '<tr><td><strong>' + ui.esc(z.name) + '</strong></td><td>' + ui.esc(z.city) + '</td>' +
            '<td>' + z.radius_km + ' km</td><td>' + ui.money(z.base_fare) + '</td>' +
            '<td>' + ui.money(z.per_km) + '</td>' +
            '<td>' + ui.statusPill(z.is_active ? 'online' : 'offline') + '</td>' +
            '<td class="actions-cell"><button class="icon-btn" data-edit-zone="' + ui.esc(z.id) + '">' + ICONS.edit + '</button></td></tr>';
        }), 'No zones yet'));

    ui.qs('#add-zone').addEventListener('click', function () { zoneForm(null, session); });
    ui.on(main(), 'click', '[data-edit-zone]', async function (e, btn) {
      var z = zones.filter(function (x) { return x.id === btn.getAttribute('data-edit-zone'); })[0];
      if (z) zoneForm(z, session);
    });
  }

  async function zoneForm(zone, session) {
    var html =
      ui.field('Zone name', 'name', { value: zone && zone.name, required: true }) +
      ui.field('City', 'city', { value: (zone && zone.city) || '' }) +
      '<div class="form-grid">' +
        ui.field('Centre latitude', 'center_lat', { type: 'number', step: '0.0001', value: (zone && zone.center_lat) || -13.9626 }) +
        ui.field('Centre longitude', 'center_lng', { type: 'number', step: '0.0001', value: (zone && zone.center_lng) || 33.7741 }) +
      '</div>' +
      '<div class="form-grid">' +
        ui.field('Radius (km)', 'radius_km', { type: 'number', step: '0.5', value: (zone && zone.radius_km) || 8 }) +
        ui.field('Base fare (MWK)', 'base_fare', { type: 'number', value: (zone && zone.base_fare) || 800 }) +
        ui.field('Per km (MWK)', 'per_km', { type: 'number', value: (zone && zone.per_km) || 300 }) +
      '</div>' +
      '<div class="check-row"><input type="checkbox" name="is_active" id="zone-active"' +
        ((!zone || zone.is_active) ? ' checked' : '') + '><label for="zone-active">Active</label></div>';

    return new Promise(function (resolve) {
      var overlay = ui.el('<div class="modal-overlay"><div class="modal" role="dialog">' +
        '<div class="modal__head"><h3>' + (zone ? 'Edit zone' : 'New zone') + '</h3>' +
        '<button class="icon-btn" data-cancel aria-label="Close">Close</button></div>' +
        '<form id="zone-form"><div class="modal__body">' + html + '</div>' +
        '<div class="modal__foot"><button type="button" class="btn btn--ghost" data-cancel>Cancel</button>' +
        '<button type="submit" class="btn btn--primary">Save</button></div></form></div></div>');
      function close(v) { if (overlay.parentNode) overlay.parentNode.removeChild(overlay); resolve(v); }
      overlay.addEventListener('click', function (e) {
        if (e.target === overlay || e.target.closest('[data-cancel]')) close(null);
      });
      overlay.addEventListener('submit', async function (e) {
        e.preventDefault();
        var v = ui.formValues(e.target);
        ['center_lat','center_lng','radius_km','base_fare','per_km'].forEach(function (k) { v[k] = Number(v[k]); });
        v.is_active = ui.qs('[name="is_active"]', e.target).checked;
        var saved = Object.assign({}, zone || {}, v);
        if (!saved.id) saved.id = db.uid('zone');
        await db.saveZone(saved);
        ui.toast('Zone saved', 'success');
        close(saved);
      });
      document.body.appendChild(overlay);
    });
  }

  // ------------------------------------------------------------------ ledger
  async function ledger(ctx, session) {
    var entries = await db.listLedger();
    var valid = entries.every(function (e, i) {
      return i === 0 || e.prev_hash === entries[i - 1].hash;
    });
    main().innerHTML = page('Provenance ledger', 'Append-only audit trail for the KABAZA supply chain.',
      '<div class="pill ' + (valid ? 'pill--online' : 'pill--failed') + '">' +
        (valid ? 'Chain intact' : 'Chain mismatch') + '</div>',
      '<div class="notice notice--info"><strong>Blockchain-ready by design.</strong> Each entry stores a SHA-256 hash of the previous entry plus its own data. ' +
        'The <code>anchored_tx</code> field is reserved for publishing a Merkle root on-chain later — no crypto is used today.</div>' +
      '<div class="ledger-list">' + entries.slice().reverse().map(function (e) {
        return '<div class="ledger-row">' +
          '<span class="ledger-row__seq">#' + e.seq + '</span>' +
          '<div class="ledger-row__main"><strong>' + ui.esc(e.event_type.replace(/_/g, ' ')) + '</strong>' +
            '<small class="muted">' + ui.esc(e.entity_type) + ' · ' + ui.esc(String(e.entity_id).slice(0, 14)) + '</small>' +
            '<code>prev ' + ui.esc(String(e.prev_hash).slice(0, 12)) + '… → hash ' + ui.esc(String(e.hash).slice(0, 12)) + '…</code>' +
          '</div>' +
          '<div class="ledger-row__right"><small>' + ui.date(e.created_at) + '</small>' +
            (e.anchored_tx ? '<span class="pill pill--paid">Anchored</span>' : '<span class="muted">Not anchored</span>') + '</div>' +
        '</div>';
      }).join('') + '</div>');
  }

  // ---------------------------------------------------------------- settings

  function themeImageControls() {
    var themes = (KBZ.app && KBZ.app.THEMES) || [];
    return '<div class="theme-admin-grid">' + themes.map(function (t) {
      var id = t.id;
      var current = (KBZ.app && KBZ.app.getThemeBgOverride) ? KBZ.app.getThemeBgOverride(id) : '';
      var preview = current ? 'url(\"' + ui.esc(current) + '\")' : 'none';
      return '<div class="theme-admin-card" data-theme-admin="' + ui.esc(id) + '">' +
        '<div class="theme-admin-card__head"><strong>' + ui.esc(t.name) + '</strong><small class="muted">' + ui.esc(id) + '</small></div>' +
        '<div class="theme-admin-card__frame"><div class="theme-admin-card__preview" data-theme-preview style="background-image:' + preview + ';"></div><div class="theme-admin-card__overlay"><span>Background area</span></div></div>' +
        '<div class="theme-admin-card__controls">' +
          '<input type="file" accept="image/*" class="input" data-theme-bg-file="' + ui.esc(id) + '">' +
          '<button type="button" class="btn btn--ghost btn--small" data-theme-bg-clear="' + ui.esc(id) + '">Remove</button>' +
        '</div>' +
      '</div>';
    }).join('') + '</div>';
  }

  function wireThemeImageControls() {
    var root = main();
    root.querySelectorAll('[data-theme-bg-file]').forEach(function (input) {
      input.addEventListener('change', async function () {
        var id = input.getAttribute('data-theme-bg-file');
        var file = input.files && input.files[0];
        if (!file || !id) return;
        try {
          ui.toast('Uploading theme image...', 'info');
          var url = await db.uploadImage(file, { folder: 'themes', name: id });
          if (KBZ.app && KBZ.app.setThemeBgOverride) KBZ.app.setThemeBgOverride(id, url);
          try { await db.saveSetting('theme_bg_' + id, url); } catch (e) { /* local override still applied */ }
          if (KBZ.app && KBZ.app.getTheme && KBZ.app.getTheme() === id && KBZ.app.applyThemeBgOverride) KBZ.app.applyThemeBgOverride(id);
          var card = root.querySelector('[data-theme-admin=\"' + id + '\"]');
          var preview = card && card.querySelector('[data-theme-preview]');
          if (preview) preview.style.backgroundImage = 'url(\"' + url + '\")';
          ui.toast('Theme image saved', 'success');
        } catch (err) { ui.toast(err.message || 'Upload failed', 'error'); }
        input.value = '';
      });
    });
    root.querySelectorAll('[data-theme-bg-clear]').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        var id = btn.getAttribute('data-theme-bg-clear');
        if (!id) return;
        if (KBZ.app && KBZ.app.setThemeBgOverride) KBZ.app.setThemeBgOverride(id, '');
        if (KBZ.app && KBZ.app.getTheme && KBZ.app.getTheme() === id && KBZ.app.applyThemeBgOverride) KBZ.app.applyThemeBgOverride(id);
        var card = root.querySelector('[data-theme-admin=\"' + id + '\"]');
        var preview = card && card.querySelector('[data-theme-preview]');
        if (preview) preview.style.backgroundImage = 'none';
        ui.toast('Theme image removed', 'success');
      });
    });
  }
  async function settings(ctx, session) {
    var settings = await db.getSettings();
    var fixedPrices = await db.listFixedPrices();
    var cfg = window.KBZ_CONFIG || {};
    var rideHidden = settings.hide_ride_prices === true || settings.hide_ride_prices === 'true' || cfg.ridePricesEnabled === false;
    var productHidden = settings.hide_product_prices === true || settings.hide_product_prices === 'true';
    main().innerHTML = page('Settings', '', '',
      ui.card('<h3>Pricing controls</h3>' +
        '<p class="muted">Master code switch: <code>ridePricesEnabled</code> in <code>www/app/js/config.js</code> is currently <strong>' + (cfg.ridePricesEnabled === false ? 'OFF' : 'ON') + '</strong>. Set it to <code>false</code> to hide all ride prices everywhere in one line. Admin can still manage prices here.</p>' +
        '<form id="settings-form" class="form-grid">' +
          ui.field('Pricing mode', 'pricing_mode', { type: 'select', value: settings.pricing_mode || 'map', options: [{value:'map',label:'Map / distance estimate'},{value:'fixed',label:'Fixed route price list'}] }) +
          ui.field('Starting fare (MWK)', 'base_fare', { type: 'number', value: settings.base_fare || 1500 }) +
          ui.field('Distance rate (MWK per km)', 'price_per_km', { type: 'number', value: settings.price_per_km || 450 }) +
          ui.field('Delivery fee (MWK)', 'delivery_fee', { type: 'number', value: settings.delivery_fee || 700 }) +
          ui.field('Free delivery over (MWK)', 'free_delivery_over', { type: 'number', value: settings.free_delivery_over || 25000 }) +
          ui.field('Support / call number', 'support_phone', { value: settings.support_phone || cfg.supportPhone || '' }) +
          ui.field('Pricing note', 'pricing_note', { type: 'textarea', value: settings.pricing_note || '' }) +
          ui.field('When prices hidden, message', 'flag_fares', { type: 'textarea', value: settings.flag_fares || 'Call to agree the fare before the ride.' }) +
          '<label class="check-row"><input type="checkbox" name="hide_ride_prices"' + (rideHidden ? ' checked' : '') + '> Hide ride/delivery prices (customers see call/negotiate + fixed price list link)</label>' +
          '<label class="check-row"><input type="checkbox" name="hide_product_prices"' + (productHidden ? ' checked' : '') + '> Hide product/shop prices too</label>' +
          '<div class="form-actions"><button class="btn btn--primary" type="submit">Save pricing settings</button></div>' +
        '</form>' +
        '<p class="fineprint">Map estimates use Google Maps with your pickup location and chosen destination. Fixed  routes stay available as admin-managed reference prices.</p>') +
      ui.card('<div class="section-head section-head--compact"><div><h3>Fixed route prices ()</h3><p class="muted">Used in fixed-price mode and shown as reference when prices are hidden.</p></div><button class="btn btn--ghost btn--small" id="add-fixed-route">+ Add route</button></div>' +
        '<div class="table-wrap"><table class="table"><thead><tr><th>From</th><th>To</th><th>Price (MWK)</th><th>Actions</th></tr></thead><tbody id="fixed-routes-body">' +
          fixedPrices.map(function (r) { return fixedRouteRow(r); }).join('') +
        '</tbody></table></div>' +
        (fixedPrices.length ? '' : '<p class="muted">No fixed routes yet. Add the  routes you are using.</p>')) +
      ui.card('<h3>Payment service</h3>' +
        '<p class="muted">Payment API base: <code>' + ui.esc(cfg.paymentApiBase || 'not configured') + '</code></p>' +
        '<p class="fineprint">Set PAYCHANGU_SECRET_KEY and SUPABASE_SERVICE_ROLE_KEY on the server - never in this app.</p>') +
      ui.card('<h3>Theme background images</h3><p class="muted">Upload a photo for a theme background. The rectangular frame shows the area that will appear behind the app.</p>' + themeImageControls()));

    ui.qs('#settings-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      var v = ui.formValues(e.target);
      v.hide_ride_prices = !!ui.qs('[name="hide_ride_prices"]', e.target).checked;
      v.hide_product_prices = !!ui.qs('[name="hide_product_prices"]', e.target).checked;
      ['delivery_fee','free_delivery_over','base_fare','price_per_km'].forEach(function (k) { v[k] = Number(v[k] || 0); });
      for (var key in v) {
        if (!Object.prototype.hasOwnProperty.call(v, key)) continue;
        await db.saveSetting(key, v[key]);
      }
      ui.toast('Pricing settings saved', 'success');
      settings(ctx, session);
    });

    wireThemeImageControls();
    ui.qs('#add-fixed-route').addEventListener('click', function () { fixedRouteForm(null, ctx, session); });
    ui.on(main(), 'click', '[data-edit-route]', async function (e, btn) {
      var id = btn.getAttribute('data-edit-route');
      var route = (await db.listFixedPrices()).filter(function (r) { return r.id === id; })[0];
      if (route) fixedRouteForm(route, ctx, session);
    });
    ui.on(main(), 'click', '[data-del-route]', async function (e, btn) {
      var id = btn.getAttribute('data-del-route');
      if (!(await ui.confirm('Remove route?', 'This fixed route will be removed from the price list.', 'Remove'))) return;
      await db.deleteFixedPrice(id);
      ui.toast('Route removed', 'success');
      settings(ctx, session);
    });
  }

  function fixedRouteRow(r) {
    return '<tr><td>' + ui.esc(r.from) + '</td><td><strong>' + ui.esc(r.to) + '</strong></td><td>' + ui.money(r.price) + '</td>' +
      '<td class="actions-cell"><button class="icon-btn" data-edit-route="' + ui.esc(r.id) + '">' + ICONS.edit + '</button>' +
      '<button class="icon-btn icon-btn--danger" data-del-route="' + ui.esc(r.id) + '">' + ICONS.trash + '</button></td></tr>';
  }

  async function fixedRouteForm(route, ctx, session) {
    var html = ui.field('From', 'from', { value: (route && route.from) || 'Main pickup', required: true }) +
      ui.field('To / destination', 'to', { value: route && route.to, required: true, placeholder: 'e.g. MAFCO GATE' }) +
      ui.field('Price (MWK)', 'price', { type: 'number', value: route ? route.price : '', required: true }) +
      '<div class="form-grid">' +
        ui.field('Destination lat (optional)', 'lat', { type: 'number', step: '0.0001', value: route && route.lat != null ? route.lat : '' }) +
        ui.field('Destination lng (optional)', 'lng', { type: 'number', step: '0.0001', value: route && route.lng != null ? route.lng : '' }) +
      '</div>';
    return ui.formModal(route ? 'Edit fixed route' : 'Add fixed route', html,
      '<button class="btn btn--ghost" data-close>Cancel</button><button class="btn btn--primary" data-action="save">Save route</button>'
    ).then(async function (result) {
      if (!result || result.action !== 'save') return;
      var v = result.values;
      if (!v.to || !v.price) { ui.toast('Destination and price are required', 'error'); return; }
      await db.saveFixedPrice(Object.assign({}, route || {}, {
        from: v.from || 'Main pickup',
        to: v.to,
        price: Number(v.price),
        lat: v.lat === '' ? null : Number(v.lat),
        lng: v.lng === '' ? null : Number(v.lng)
      }));
      ui.toast('Fixed route saved', 'success');
      settings(ctx, session);
    });
  }

  async function profile(ctx, session) {
    var p = session.profile || {};
    var demo = KBZ.app && KBZ.app.isDemo && KBZ.app.isDemo();
    main().innerHTML =
      '<div class="page uber-page profile-page">' +
        '<div class="profile-hero profile-hero--uber">' +
          '<div class="profile-hero__meta"><h2>' + ui.esc(p.full_name || 'Admin') + '</h2><p>' + ui.esc(p.phone || p.email || '') + '</p></div>' +
          '<label class="avatar-upload" title="Change photo">' + ui.avatar(p.full_name, p.avatar_url, 64) +
            '<input type="file" id="avatar-input" accept="image/*" class="visually-hidden">' +
            '<span class="avatar-upload__badge">Edit</span>' +
          '</label>' +
        '</div>' +
        '<div class="card profile-card"><div class="profile-card__head"><h3>Personal details</h3></div>' +
          '<form id="profile-form" class="form-grid">' +
            ui.field({ label: 'Full name', name: 'full_name', value: p.full_name || '', required: true }) +
            ui.field({ label: 'Phone number', name: 'phone', value: p.phone || '', placeholder: '+265...' }) +
            ui.field({ label: 'Usual spot / area', name: 'usual_spot', value: p.usual_spot || p.city || '', placeholder: 'Where you are usually found' }) +
            '<div class="form-actions"><button class="btn btn--primary" type="submit">Save changes</button></div>' +
          '</form></div>' +
        '<div class="card profile-card"><div class="settings-list">' +
          '<a class="settings-row" href="#/admin/manage"><span class="settings-row__icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 6h16M4 12h16M4 18h16"/></svg></span><span class="settings-row__body"><strong>Services</strong><small>Manage the KABAZA network</small></span><span class="settings-row__chev">' + ICONS.chevron + '</span></a>' +
          '<button class="settings-row" type="button" data-open-theme-picker="1"><span class="settings-row__icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" width="22" height="22"><path d="M12 2.5a9.5 9.5 0 1 0 0 19c.9 0 1.6-.7 1.6-1.6 0-.4-.2-.8-.5-1.1-.3-.3-.5-.7-.5-1.1 0-.9.7-1.6 1.6-1.6h1.9A3.4 3.4 0 0 0 19.5 12 7.5 7.5 0 0 0 12 2.5Z"/><circle cx="7.5" cy="11.5" r="1" fill="currentColor" stroke="none"/><circle cx="9" cy="7.5" r="1" fill="currentColor" stroke="none"/><circle cx="14.5" cy="7" r="1" fill="currentColor" stroke="none"/><circle cx="17" cy="10.5" r="1" fill="currentColor" stroke="none"/></svg></span><span class="settings-row__body"><strong>Appearance</strong><small data-theme-name>' + ui.esc((KBZ.app && KBZ.app.themeName && KBZ.app.themeName((KBZ.app.getTheme && KBZ.app.getTheme()) || 'dark')) || 'Dark') + '</small></span><span class="settings-row__chev">' + ICONS.chevron + '</span></button>' +
          '<a class="settings-row" href="#/admin/settings"><span class="settings-row__icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1l2.1-1.6-2-3.4-2.4 1a7 7 0 0 0-1.7-1l-.3-2.6H9.4L9 6a7 7 0 0 0-1.7 1l-2.4-1-2 3.4L5 11a7 7 0 0 0 0 2l-2.1 1.6 2 3.4 2.4-1c.5.4 1.1.8 1.7 1l.4 2.6h5.2l.3-2.6c.6-.2 1.2-.6 1.7-1l2.4 1 2-3.4L18.9 13c.1-.3.1-.7.1-1z"/></svg></span><span class="settings-row__body"><strong>Settings</strong><small>Pricing, payments and backgrounds</small></span><span class="settings-row__chev">' + ICONS.chevron + '</span></a>' +
          '<a class="settings-row" href="#/admin/ledger"><span class="settings-row__icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M10 13a5 5 0 0 0 7.1 0l2-2A5 5 0 0 0 12 3.9l-1.1 1.1"/><path d="M14 11a5 5 0 0 0-7.1 0l-2 2A5 5 0 0 0 12 20.1l1.1-1.1"/></svg></span><span class="settings-row__body"><strong>View ledger</strong><small>Provenance chain</small></span><span class="settings-row__chev">' + ICONS.chevron + '</span></a>' +
        '</div></div>' +
        '<div class="profile-logout-wrap"><button class="btn btn--ghost btn--danger btn--block" id="signout-btn" type="button">Log out</button></div>' +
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

  async function manage(ctx, session) {
    main().innerHTML =
      '<div class="page uber-page admin-services-page">' +
        '<div class="page-head"><div><p class="eyebrow">KABAZA operations</p>' +
          '<h1 class="uber-title">Services</h1><p class="muted">Manage the KABAZA network and stock.</p></div></div>' +
        '<div class="manage-grid">' + manageLinks().join('') + '</div>' +
      '</div>';
  }

  function manageLinks() {
    var links = [
      { path: '#/admin/products', label: 'Products', sub: 'Catalog and stock', icon: ICONS.edit },
      { path: '#/admin/vendors', label: 'Vendors', sub: 'Supply partners', icon: ICONS.chevron },
      { path: '#/admin/riders', label: 'Bikers', sub: 'Approvals and coverage', icon: ICONS.star },
      { path: '#/admin/users', label: 'Users', sub: 'Roles and access', icon: ICONS.chevron },
      { path: '#/admin/zones', label: 'Zones & pricing', sub: 'Areas and fares', icon: ICONS.location },
      { path: '#/admin/stopwatch', label: 'Stopwatch', sub: 'General stock overview', icon: ICONS.stock }
    ];
    return links.map(function (x) {
      return '<a class="manage-tile" href="' + x.path + '">' +
        '<span class="manage-tile__icon">' + x.icon + '</span>' +
        '<span class="manage-tile__body"><strong>' + ui.esc(x.label) + '</strong><small>' + ui.esc(x.sub) + '</small></span>' +
        '<span class="manage-tile__chev">' + ICONS.chevron + '</span>' +
      '</a>';
    });
  }

  KBZ.admin = { manage: manage,
    dashboard: dashboard, stopwatch: stopwatch, products: products, vendors: vendors, orders: orders,
    orderDetail: orderDetail, riders: riders, users: users, zones: zones,
    ledger: ledger, settings: settings, profile: profile
  };
})();
