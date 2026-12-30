/* app.js — לוגיקת החנות. לא צריך לגעת בקובץ הזה כדי להחליף מוצרים. */
(function () {
  'use strict';

  var SHOP = window.SHOP || {};
  var PRODUCTS = Array.isArray(SHOP.products) ? SHOP.products : [];
  var CART_KEY = 'shop_cart_v1';
  var DETAIL_KEY = 'shop_customer_v1';
  var CART_MAX = 99;

  /* ---------- עזרי טקסט ---------- */
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function money(n) {
    var r = Math.round(Number(n) * 100) / 100;
    return (r % 1 === 0 ? String(r) : r.toFixed(2)) + ' ₪';
  }
  function waNumber() {
    var p = String(SHOP.whatsapp || '').replace(/[^0-9]/g, '');
    return p;
  }
  function waHref(text) {
    return 'https://wa.me/' + waNumber() + (text ? '?text=' + encodeURIComponent(text) : '');
  }
  function cfgGet(path, fallback) {
    var cur = SHOP, parts = path.split('.'), i;
    for (i = 0; i < parts.length; i++) {
      if (cur == null) return fallback;
      cur = cur[parts[i]];
    }
    return (cur == null || cur === '') ? fallback : cur;
  }

  var ICON_WA = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.5 15.2L2 22l4.9-1.4A10 10 0 1 0 12 2Zm0 18a8 8 0 0 1-4.1-1.1l-.3-.2-2.9.8.8-2.8-.2-.3A8 8 0 1 1 12 20Z"/></svg>';
  var ICON_CART = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 3.5h2.3l2.3 11.4a1.8 1.8 0 0 0 1.8 1.4h7.9a1.8 1.8 0 0 0 1.8-1.4L20 7.2H6.2"/><circle cx="9.6" cy="20" r="1.5"/><circle cx="17.6" cy="20" r="1.5"/></svg>';

  /* ---------- מוצרים ---------- */
  function productById(id) {
    for (var i = 0; i < PRODUCTS.length; i++) if (PRODUCTS[i].id === id) return PRODUCTS[i];
    return null;
  }
  function colorImage(p, colorName) {
    if (p && p.colorImages && colorName && p.colorImages[colorName]) return p.colorImages[colorName];
    return p ? p.img : '';
  }
  function paintColorImage(pid, colorName) {
    var p = productById(pid);
    var img = document.getElementById('pimg-' + pid);
    if (!p || !img) return;
    var src = colorImage(p, colorName);
    if (!src || img.getAttribute('src') === src) return;
    img.setAttribute('src', src);
    img.setAttribute('alt', colorName ? (p.name + ' בצבע ' + colorName) : (p.alt || p.name));
  }
  function deliveryText(p) {
    var a = p.delivery_min, b = p.delivery_max;
    if (b && a && a !== b) return 'אספקה ' + a + ' עד ' + b + ' ימי עסקים';
    if (a) return 'אספקה ' + a + ' ימי עסקים';
    var eta = cfgGet('shipping.eta', '');
    return eta ? 'אספקה ' + eta : '';
  }
  function hasVariants(p) {
    return !!(p && p.colors && p.colors.length && p.models && p.models.length);
  }
  function variantLabel(p, color, model) {
    var bits = [p.name];
    if (color) bits.push('צבע: ' + color);
    if (model) bits.push('דגם: ' + model);
    return bits.join(' · ');
  }
  function cartKey(id, color, model) {
    return id + '|' + (color || '') + '|' + (model || '');
  }
  function parseKey(k) {
    var parts = String(k).split('|');
    return { id: parts[0], color: parts[1] || '', model: parts[2] || '' };
  }
  function orderText(p, color, model) {
    var head = (SHOP.name ? SHOP.name + '\n' : '') + 'היי, אני רוצה להזמין: ' + p.name;
    if (color) head += '\nצבע: ' + color;
    if (model) head += '\nדגם מכשיר: ' + model;
    return head + ', ב-' + p.price + ' ₪' +
      '\n\nכתובת:\nאימייל:';
  }

  function cardHTML(p) {
    var badge = cfgGet('sale.badge', '');
    var free = SHOP.shipping && SHOP.shipping.free ? '<span aria-hidden="true">·</span><span class="free">' + esc(cfgGet('shipping.short', 'משלוח חינם')) + '</span>' : '';
    var prev = (p.prevPrice && p.prevPrice > p.price) ? '<s class="price-old">' + esc(money(p.prevPrice)) + '</s>' : '';
    return '<article class="card">' +
      '<a class="media" href="#' + esc(p.id) + '" tabindex="-1" aria-hidden="true">' +
        (badge && SHOP.sale && SHOP.sale.on ? '<span class="badge">' + esc(badge) + '</span>' : '') +
        '<img src="' + esc(p.img) + '" alt="" width="600" height="600" loading="lazy">' +
      '</a>' +
      '<div class="body">' +
        '<h3><a href="#' + esc(p.id) + '">' + esc(p.name) + '</a></h3>' +
        '<p class="short">' + esc(p.short) + '</p>' +
        '<div class="price-row"><span class="price">' + esc(money(p.price)) + '</span>' + prev + '</div>' +
        '<div class="meta"><span>' + esc(deliveryText(p)) + '</span>' + free + '</div>' +
        '<div class="cta cta-row">' +
          (hasVariants(p)
            ? '<a class="btn btn-add" href="#' + esc(p.id) + '">' + ICON_CART + 'בחירת צבע ודגם</a>'
            : '<button class="btn btn-add" type="button" data-add="' + esc(p.id) + '">' + ICON_CART + '<span class="btn-add-label">הוסף לסל</span></button>') +
          '<a class="btn btn-wa" href="' + esc(waHref(orderText(p))) + '">' + ICON_WA + 'הזמנה בוואטסאפ</a>' +
        '</div>' +
      '</div></article>';
  }

  function variantBlock(p) {
    if (!hasVariants(p)) return '';
    var id = esc(p.id);
    var colorOpts = '<option value="">בחרו צבע</option>' + p.colors.map(function (c) {
      return '<option value="' + esc(c) + '">' + esc(c) + '</option>';
    }).join('');
    var modelOpts = '<option value="">בחרו דגם מכשיר</option>' + p.models.map(function (m) {
      return '<option value="' + esc(m) + '">' + esc(m) + '</option>';
    }).join('');
    return '<div class="variants">' +
      '<label class="v-row"><span>צבע</span>' +
        '<select id="vc-' + id + '" data-vcolor="' + id + '" aria-describedby="vh-' + id + '">' + colorOpts + '</select></label>' +
      '<label class="v-row"><span>דגם מכשיר</span>' +
        '<select id="vm-' + id + '" data-vmodel="' + id + '" aria-describedby="vh-' + id + '">' + modelOpts + '</select></label>' +
      '<p class="v-hint" id="vh-' + id + '" role="status">כדי להוסיף לסל צריך לבחור גם צבע וגם דגם מכשיר.</p>' +
      '</div>';
  }

  function productHTML(p) {
    var copy = (p.long || []).map(function (x) { return '<p>' + esc(x) + '</p>'; }).join('');
    var note = p.note ? '<div class="note">' + esc(p.note) + '</div>' : '';
    var wa = waHref(orderText(p));
    var prev = (p.prevPrice && p.prevPrice > p.price) ? '<s class="price-old">' + esc(money(p.prevPrice)) + '</s>' : '';
    var free = SHOP.shipping && SHOP.shipping.free ? '<span aria-hidden="true">·</span><span class="free">' + esc(cfgGet('shipping.short', 'משלוח חינם')) + '</span>' : '';
    var returns = (SHOP.returns && SHOP.returns.lines ? SHOP.returns.lines : []).map(function (l) { return '<p>' + esc(l) + '</p>'; }).join('');
    return '<section class="view" id="view-' + esc(p.id) + '" data-title="' + esc(p.name) + ' · ' + esc(money(p.price)) + ' | ' + esc(SHOP.name || '') + '">' +
      '<main class="product wrap">' +
        '<a class="back" href="#home">→ חזרה לכל המוצרים</a>' +
        '<div class="photo"><img id="pimg-' + esc(p.id) + '" src="' + esc(p.img) + '" alt="' + esc(p.alt || p.name) + '" width="600" height="600"></div>' +
        '<h1>' + esc(p.name) + '</h1>' +
        '<div class="price-row"><span class="price">' + esc(money(p.price)) + '</span>' + prev + '</div>' +
        '<p class="short">' + esc(p.short) + '</p>' +
        '<div class="meta"><span>' + esc(deliveryText(p)) + '</span>' + free + '</div>' +
        variantBlock(p) +
        '<div class="cta cta-row">' +
          '<button class="btn btn-add" type="button" data-add="' + esc(p.id) + '"' +
            (hasVariants(p) ? ' data-need-variant="1" disabled' : '') + '>' + ICON_CART + '<span class="btn-add-label">הוסף לסל</span></button>' +
          '<a class="btn btn-wa" data-wa-product="' + esc(p.id) + '" href="' + esc(wa) + '">' + ICON_WA + 'הזמנה בוואטסאפ</a>' +
        '</div>' +
        (copy ? '<div class="copy">' + copy + '</div>' : '') + note +
        '<section class="section"><h2>משלוח והחזרות</h2>' +
          '<p>' + esc(cfgGet('shipping.full', '')) + ' ' + esc(deliveryText(p)) + '.</p>' + returns +
          '<p><a href="#delivery">הפירוט המלא</a></p>' +
        '</section>' +
        '<a class="btn btn-ghost btn-block" href="#home">לכל המוצרים</a>' +
        '<footer class="site"><div><p>' + esc(SHOP.name || '') + ' · ' + esc(SHOP.tagline || '') + '</p>' +
        '<p><a href="' + esc(waHref('')) + '">וואטסאפ</a> · <a href="accessibility.html">הצהרת נגישות</a></p></div></footer>' +
      '</main>' +
      '<div class="buybar"><div class="inner">' +
        '<div class="bp"><b>' + esc(money(p.price)) + '</b></div>' +
        '<a class="btn btn-wa" href="' + esc(wa) + '">' + ICON_WA + 'הזמנה בוואטסאפ</a>' +
      '</div></div>' +
      '</section>';
  }

  /* ---------- כותרת, קטלוג, משלוח ---------- */
  function paintTheme() {
    var t = SHOP.theme || {}, r = document.documentElement.style, k;
    var map = { brand: '--brand', brand2: '--brand-2', accent: '--accent', bg: '--bg', ink: '--ink' };
    for (k in map) if (t[k]) r.setProperty(map[k], t[k]);
    if (t.accent) r.setProperty('--accent-soft', '#fdeeeb');
  }

  // Sale end date: "D.M" or "D.M.YYYY". Without a year it uses the current year,
  // rolling forward a year when that date already passed long ago.
  function parseSaleEnd(txt) {
    if (!txt) return null;
    var m = String(txt).trim().match(/^(\d{1,2})\.(\d{1,2})(?:\.(\d{2,4}))?$/);
    if (!m) return null;
    var d = +m[1], mo = +m[2], y = m[3] ? +m[3] : new Date().getFullYear();
    if (y < 100) y += 2000;
    var end = new Date(y, mo - 1, d, 23, 59, 59, 999);
    if (!m[3] && end.getTime() < Date.now() - 86400000 * 180) end = new Date(y + 1, mo - 1, d, 23, 59, 59, 999);
    return end;
  }

  function paintChrome() {
    document.title = (SHOP.name || 'חנות') + (SHOP.tagline ? ' — ' + SHOP.tagline : '');
    var v = document.getElementById('view-home');
    if (v) v.setAttribute('data-title', document.title);

    var strip = document.getElementById('salestrip');
    var stripText = document.getElementById('salestrip-text');
    if (strip && stripText) {
      var saleEnd = parseSaleEnd(SHOP.sale && SHOP.sale.endsText);
      var saleLive = !!(SHOP.sale && SHOP.sale.on && SHOP.sale.strip) && (!saleEnd || saleEnd.getTime() > Date.now());
      if (saleLive) {
        stripText.textContent = SHOP.sale.strip + (saleEnd ? ' \u00b7 \u05e2\u05d3 ' + SHOP.sale.endsText : '');
        strip.hidden = false;
      } else strip.hidden = true;
    }
    var bn = document.getElementById('brand-name'); if (bn) bn.textContent = SHOP.name || 'חנות';
    var fn = document.getElementById('foot-name'); if (fn) fn.textContent = SHOP.name || 'חנות';
    var ft = document.getElementById('foot-tag'); if (ft) ft.textContent = SHOP.tagline || '';
    var tw = document.getElementById('top-wa'); if (tw) tw.href = waHref('היי, יש לי שאלה לגבי המוצרים');
    var fw = document.getElementById('foot-wa'); if (fw) fw.href = waHref('');

    var pill = document.getElementById('hero-pill');
    if (pill) {
      if (SHOP.sale && SHOP.sale.on && SHOP.sale.pill) { pill.textContent = SHOP.sale.pill; pill.hidden = false; }
      else pill.hidden = true;
    }
    var ht = document.getElementById('hero-title'); if (ht) ht.textContent = cfgGet('hero.title', '');
    var hs = document.getElementById('hero-sub'); if (hs) hs.textContent = cfgGet('hero.sub', '');
    var hc = document.getElementById('hero-cta'); if (hc) hc.textContent = cfgGet('hero.cta', 'לקטלוג');

    var chips = document.getElementById('hero-chips');
    if (chips) {
      var list = [];
      if (SHOP.shipping && SHOP.shipping.free) list.push(cfgGet('shipping.short', 'משלוח חינם'));
      if (SHOP.returns && SHOP.returns.days) list.push(SHOP.returns.days + ' יום להחזרה');
      if (SHOP.shipping && SHOP.shipping.eta) list.push(SHOP.shipping.eta);
      chips.innerHTML = list.map(function (c) { return '<span class="chip">' + esc(c) + '</span>'; }).join('');
    }

    var cs = document.getElementById('catalog-sub');
    if (cs) {
      var n = PRODUCTS.length;
      cs.textContent = n === 1 ? 'מוצר אחד בקטלוג' : n + ' מוצרים בקטלוג';
    }

    var db = document.getElementById('delivery-body');
    if (db) {
      var html = '';
      if (cfgGet('shipping.full', '')) html += '<p><strong>משלוח.</strong> ' + esc(cfgGet('shipping.full', '')) + '</p>';
      if (cfgGet('shipping.eta', '')) html += '<p>זמן אספקה: ' + esc(cfgGet('shipping.eta', '')) + ' מההזמנה.</p>';
      (SHOP.returns && SHOP.returns.lines ? SHOP.returns.lines : []).forEach(function (l) { html += '<p>' + esc(l) + '</p>'; });
      html += '<p>רוצה לבטל או להחזיר? דברו איתי בוואטסאפ ונסגור את זה.</p>';
      html += '<p>הזמנות ושאלות: <a href="' + esc(waHref('היי, יש לי שאלה')) + '">וואטסאפ ' + esc(SHOP.phoneDisplay || '') + '</a>.</p>';
      db.innerHTML = html;
    }

    var ship = document.getElementById('cart-ship');
    if (ship) ship.textContent = cfgGet('shipping.short', 'משלוח חינם');
  }

  function paintCatalog() {
    var host = document.getElementById('catalog-host');
    var views = document.getElementById('product-views');
    if (!host) return;
    if (!PRODUCTS.length) {
      host.innerHTML = '<p class="short">הקטלוג בהכנה.</p>';
      if (views) views.innerHTML = '';
      return;
    }
    /* קיבוץ לפי קטגוריה, לפי סדר ההופעה בנתונים */
    var order = [], groups = {};
    PRODUCTS.forEach(function (p) {
      var c = p.category || 'מוצרים';
      if (!groups[c]) { groups[c] = []; order.push(c); }
      groups[c].push(p);
    });
    var html = '';
    order.forEach(function (c) {
      if (order.length > 1) html += '<div class="cat"><h2>' + esc(c) + '</h2></div>';
      html += '<div class="grid">' + groups[c].map(cardHTML).join('') + '</div>';
    });
    host.innerHTML = html;
    if (views) views.innerHTML = PRODUCTS.map(productHTML).join('');
  }

  /* ---------- ניתוב ---------- */
  var lastHash = null;
  var firstRoute = true;
  function route() {
    var h = (location.hash || '').replace(/^#\/?/, '');
    if (h === 'catalog' || h === 'delivery') h = 'home';
    var changed = (h !== lastHash);
    lastHash = h;
    var id = (h && document.getElementById('view-' + h)) ? 'view-' + h : 'view-home';
    var views = document.querySelectorAll('.view');
    for (var i = 0; i < views.length; i++) views[i].className = 'view';
    var target = document.getElementById(id);
    if (target) {
      target.className = 'view active';
      document.title = target.getAttribute('data-title') || document.title;
      var mains = document.querySelectorAll('main');
      for (var m = 0; m < mains.length; m++) if (mains[m].id === 'main-content') mains[m].removeAttribute('id');
      var activeMain = target.querySelector('main');
      if (activeMain) activeMain.id = 'main-content';
      if (changed && !firstRoute) {
        var hd = target.querySelector('h1');
        if (hd) {
          hd.setAttribute('tabindex', '-1');
          try { hd.focus({ preventScroll: true }); } catch (e) { try { hd.focus(); } catch (e2) {} }
        }
      }
    }
    if (h === 'delivery' || h === 'catalog') {
      var t = document.getElementById(h);
      if (t) t.scrollIntoView();
    } else if (changed) {
      window.scrollTo(0, 0);
    }
    firstRoute = false;
  }

  /* ---------- סל ---------- */
  var cart = {};
  var cartOpener = null;
  var toastTimer = null;

  function cartLoad() {
    try {
      var raw = window.localStorage.getItem(CART_KEY);
      if (!raw) return;
      var o = JSON.parse(raw);
      for (var k in o) {
        if (!Object.prototype.hasOwnProperty.call(o, k)) continue;
        var q = parseInt(o[k], 10);
        if (q > 0) cart[String(k)] = Math.min(q, CART_MAX);
      }
    } catch (e) {}
  }
  function cartSave() { try { window.localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch (e) {} }
  function cartCount() {
    var n = 0;
    for (var id in cart) if (Object.prototype.hasOwnProperty.call(cart, id) && cart[id] > 0) n += cart[id];
    return n;
  }
  function cartLines() {
    var out = [], known = {}, changed = false, k;
    for (k in cart) {
      if (!Object.prototype.hasOwnProperty.call(cart, k)) continue;
      var q = cart[k];
      if (!(q > 0)) continue;
      var parts = parseKey(k);
      var p = productById(parts.id);
      if (!p) { delete cart[k]; changed = true; continue; }
      known[k] = 1;
      out.push({
        key: k, id: p.id, name: p.name, price: p.price, qty: q,
        color: parts.color, model: parts.model,
        label: variantLabel(p, parts.color, parts.model),
        line: Math.round(p.price * q * 100) / 100, img: p.img
      });
    }
    if (changed) cartSave();
    return out;
  }
  function cartTotal(lines) {
    var t = 0;
    lines.forEach(function (l) { t += l.line; });
    return Math.round(t * 100) / 100;
  }
  function details() {
    function val(id) { var el = document.getElementById(id); return el ? String(el.value || '').trim() : ''; }
    return { name: val('cf-name'), phone: val('cf-phone'), address: val('cf-addr') };
  }
  function detailsOk(d) {
    return d.name.length >= 2 && d.phone.replace(/[^0-9]/g, '').length >= 9 && d.address.length >= 6;
  }
  function detailsSave() { try { window.sessionStorage.setItem(DETAIL_KEY, JSON.stringify(details())); } catch (e) {} }
  function detailsLoad() {
    var d = null;
    try { d = JSON.parse(window.sessionStorage.getItem(DETAIL_KEY) || 'null'); } catch (e) {}
    if (!d) return;
    var n = document.getElementById('cf-name'), p = document.getElementById('cf-phone'), a = document.getElementById('cf-addr');
    if (n && !n.value && d.name) n.value = d.name;
    if (p && !p.value && d.phone) p.value = d.phone;
    if (a && !a.value && d.address) a.value = d.address;
  }
  function cartWaLink(lines, total) {
    var msg = [SHOP.name || 'החנות', '', 'היי, אני רוצה להזמין:', ''];
    lines.forEach(function (l) { msg.push('• ' + l.label + ' × ' + l.qty + ' — ' + money(l.line)); });
    msg.push('');
    msg.push('סכום כולל: ' + money(total) + (SHOP.shipping && SHOP.shipping.free ? ' (משלוח חינם)' : ''));
    var d = details();
    if (detailsOk(d)) {
      msg.push('');
      msg.push('שם: ' + d.name);
      msg.push('טלפון: ' + d.phone);
      msg.push('כתובת למשלוח: ' + d.address);
    }
    msg.push('');
    msg.push('אימייל:');
    return waHref(msg.join('\n'));
  }
  function cartRender() {
    var lines = cartLines();
    var total = cartTotal(lines);
    var n = cartCount();

    var btn = document.getElementById('cart-open');
    if (btn) btn.setAttribute('data-empty', n ? '0' : '1');
    var cnt = document.getElementById('cart-count');
    if (cnt) { cnt.textContent = n > CART_MAX ? '99+' : String(n); cnt.hidden = n < 1; }

    var host = document.getElementById('cart-items');
    if (host) {
      if (!lines.length) {
        host.innerHTML = '<div class="cart-empty"><p aria-hidden="true">' + ICON_CART + '</p>' +
          '<p>הסל ריק.</p><p>מוסיפים מוצרים מהקטלוג והם יופיעו כאן.</p></div>';
      } else {
        host.innerHTML = lines.map(function (x) {
          var vars = (x.color || x.model)
            ? '<span class="ci-var">' + (x.color ? 'צבע: ' + esc(x.color) : '') + (x.color && x.model ? ' · ' : '') + (x.model ? 'דגם: ' + esc(x.model) : '') + '</span>'
            : '';
          return '<div class="ci" data-key="' + esc(x.key) + '">' +
            '<div class="ci-thumb">' + (x.img ? '<img src="' + esc(x.img) + '" alt="">' : '') + '</div>' +
            '<div class="ci-main"><div class="ci-top">' +
              '<p class="ci-name">' + esc(x.name) + vars + '</p>' +
              '<button class="ci-rm" type="button" data-remove="' + esc(x.key) + '" aria-label="הסרת ' + esc(x.label) + ' מהסל">&#10005;</button>' +
            '</div><div class="ci-bottom">' +
              '<div class="qty">' +
                '<button type="button" data-qty="' + esc(x.key) + '" data-d="-1" aria-label="הפחתת כמות של ' + esc(x.label) + '">−</button>' +
                '<span aria-live="polite">' + x.qty + '</span>' +
                '<button type="button" data-qty="' + esc(x.key) + '" data-d="1" aria-label="הגדלת כמות של ' + esc(x.label) + '">+</button>' +
              '</div>' +
              '<span class="ci-line">' + esc(money(x.line)) + '</span>' +
            '</div></div></div>';
        }).join('');
      }
    }

    var meta = document.getElementById('cart-meta');
    if (meta) meta.textContent = lines.length ? (n === 1 ? 'פריט אחד בסל' : n + ' פריטים בסל') : '';
    var tot = document.getElementById('cart-total');
    if (tot) tot.textContent = money(total);
    var panel = document.querySelector('.cart-panel');
    if (panel) { if (lines.length) panel.classList.remove('is-empty'); else panel.classList.add('is-empty'); }

    var wa = document.getElementById('cart-wa');
    if (wa) {
      if (lines.length) { wa.href = cartWaLink(lines, total); wa.hidden = false; wa.removeAttribute('aria-disabled'); }
      else { wa.hidden = true; wa.setAttribute('aria-disabled', 'true'); }
    }
  }
  function toast(msg) {
    var box = document.getElementById('toast'), txt = document.getElementById('toast-text');
    if (!box || !txt) return;
    txt.textContent = msg;
    var bar = document.querySelector('.view.active .buybar');
    box.className = 'toast show' + (bar ? ' high' : '');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { box.className = 'toast'; }, 1900);
  }
  function cartOpen() {
    var layer = document.getElementById('cart-layer');
    if (!layer) return;
    cartOpener = document.activeElement;
    layer.hidden = false;
    void layer.offsetHeight;
    layer.className = 'cart-layer open';
    document.body.classList.add('cart-open');
    var btn = document.getElementById('cart-open');
    if (btn) btn.setAttribute('aria-expanded', 'true');
    var x = layer.querySelector('.cart-x');
    if (x) try { x.focus({ preventScroll: true }); } catch (e) { x.focus(); }
  }
  function cartClose() {
    var layer = document.getElementById('cart-layer');
    if (!layer || layer.hidden) return;
    layer.className = 'cart-layer';
    document.body.classList.remove('cart-open');
    var btn = document.getElementById('cart-open');
    if (btn) btn.setAttribute('aria-expanded', 'false');
    setTimeout(function () { if (layer.className.indexOf('open') === -1) layer.hidden = true; }, 260);
    if (cartOpener && cartOpener.focus) try { cartOpener.focus({ preventScroll: true }); } catch (e) {}
  }
  function addToCart(id, btnEl, color, model) {
    var p = productById(id);
    if (!p) return;
    var key = cartKey(id, color, model);
    cart[key] = Math.min((cart[key] || 0) + 1, CART_MAX);
    cartSave(); cartRender();
    toast('נוסף לסל: ' + variantLabel(p, color, model));
    if (btnEl) {
      var lbl = btnEl.querySelector('.btn-add-label');
      if (lbl) {
        btnEl.classList.add('is-added'); lbl.textContent = 'נוסף לסל';
        if (btnEl._t) clearTimeout(btnEl._t);
        btnEl._t = setTimeout(function () { btnEl.classList.remove('is-added'); lbl.textContent = 'הוסף לסל'; }, 1300);
      }
    }
  }

  /* ---------- אירועים ---------- */
  document.addEventListener('click', function (e) {
    var t = e.target;
    var el = (t && t.closest) ? t.closest('[data-add],[data-qty],[data-remove],[data-cart-open],[data-cart-close]') : null;
    if (!el) return;
    var id, d, q;
    if (el.hasAttribute('data-add')) {
      e.preventDefault();
      var pid = el.getAttribute('data-add');
      var prod = productById(pid);
      if (!prod) return;
      var cSel = document.getElementById('vc-' + pid);
      var mSel = document.getElementById('vm-' + pid);
      if (cSel && mSel) {
        var color = cSel.value;
        var model = mSel.value;
        var hint = document.getElementById('vh-' + pid);
        var missing = [];
        if (!color) { missing.push(cSel); cSel.setAttribute('aria-invalid', 'true'); }
        if (!model) { missing.push(mSel); mSel.setAttribute('aria-invalid', 'true'); }
        if (missing.length) {
          if (hint) { hint.textContent = 'כדי להוסיף לסל צריך לבחור גם צבע וגם דגם מכשיר.'; hint.className = 'v-hint bad'; }
          try { missing[0].focus(); } catch (err) {}
          toast('צריך לבחור צבע ודגם מכשיר');
          return;
        }
        addToCart(pid, el, color, model);
        return;
      }
      addToCart(pid, el, '', '');
      return;
    }
    else if (el.hasAttribute('data-qty')) {
      e.preventDefault();
      id = el.getAttribute('data-qty');
      d = parseInt(el.getAttribute('data-d'), 10) || 0;
      q = (cart[id] || 0) + d;
      if (q <= 0) delete cart[id]; else cart[id] = Math.min(q, CART_MAX);
      cartSave(); cartRender();
    } else if (el.hasAttribute('data-remove')) {
      e.preventDefault();
      delete cart[el.getAttribute('data-remove')];
      cartSave(); cartRender();
    } else if (el.hasAttribute('data-cart-open')) { e.preventDefault(); cartOpen(); }
    else if (el.hasAttribute('data-cart-close')) { e.preventDefault(); cartClose(); }
  });

  function validate() {
    var d = details(), bad = [];
    if (!(d.name.length >= 2)) bad.push('cf-name');
    if (!(d.phone.replace(/[^0-9]/g, '').length >= 9)) bad.push('cf-phone');
    if (!(d.address.length >= 6)) bad.push('cf-addr');
    ['cf-name', 'cf-phone', 'cf-addr'].forEach(function (f) {
      var el = document.getElementById(f);
      if (!el) return;
      if (bad.indexOf(f) > -1) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid');
    });
    var err = document.getElementById('cf-err');
    if (err) err.hidden = bad.length === 0;
    return bad;
  }
  document.addEventListener('click', function (e) {
    var t = e.target;
    var wa = (t && t.closest) ? t.closest('#cart-wa') : null;
    if (!wa) return;
    var bad = validate();
    if (bad.length) {
      e.preventDefault();
      var first = document.getElementById(bad[0]);
      if (first) try { first.focus(); } catch (err) {}
      return;
    }
    detailsSave();
    var lines = cartLines();
    wa.href = cartWaLink(lines, cartTotal(lines));
  });
  function syncVariant(pid) {
    var p = productById(pid);
    if (!p || !hasVariants(p)) return;
    var cSel = document.getElementById('vc-' + pid);
    var mSel = document.getElementById('vm-' + pid);
    var color = cSel ? cSel.value : '';
    var model = mSel ? mSel.value : '';
    var btn = document.querySelector('[data-add="' + pid + '"]');
    if (btn) btn.disabled = !(color && model);
    var hint = document.getElementById('vh-' + pid);
    if (hint) {
      var ok = color && model;
      hint.textContent = ok ? ('נבחר: ' + color + ' · ' + model) : 'כדי להוסיף לסל צריך לבחור גם צבע וגם דגם מכשיר.';
      if (ok) hint.className = 'v-hint';
    }
    var wa = document.querySelector('[data-wa-product="' + pid + '"]');
    if (wa) wa.href = waHref(orderText(p, color, model));
  }
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (!t || !t.getAttribute) return;
    var pid = t.getAttribute('data-vcolor') || t.getAttribute('data-vmodel');
    if (!pid) return;
    if (t.value) t.removeAttribute('aria-invalid');
    if (t.getAttribute('data-vcolor')) paintColorImage(pid, t.value);
    syncVariant(pid);
  });

  document.addEventListener('input', function (e) {
    var t = e.target;
    if (!t || !t.id || ['cf-name', 'cf-phone', 'cf-addr'].indexOf(t.id) === -1) return;
    t.removeAttribute('aria-invalid');
    var err = document.getElementById('cf-err');
    if (err) err.hidden = true;
    detailsSave();
    var wa = document.getElementById('cart-wa');
    if (wa && !wa.hidden) {
      var lines = cartLines();
      wa.href = cartWaLink(lines, cartTotal(lines));
    }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' || e.keyCode === 27) { cartClose(); return; }
    if (e.key !== 'Tab' && e.keyCode !== 9) return;
    var layer = document.getElementById('cart-layer');
    if (!layer || layer.hidden || layer.className.indexOf('open') === -1) return;
    var f = layer.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])');
    var vis = [];
    for (var i = 0; i < f.length; i++) if (f[i].offsetParent !== null) vis.push(f[i]);
    if (!vis.length) return;
    var first = vis[0], last = vis[vis.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  /* ---------- התחלה ---------- */
  function start() {
    cartLoad();
    paintTheme();
    paintChrome();
    paintCatalog();
    detailsLoad();
    cartRender();
    route();
    window.addEventListener('hashchange', route);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
