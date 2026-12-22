/*
 * Shared by the site's pages (the home page and the blog pages). window.NUCLEO_BASE is the prefix back to the site root:
 * "" on the home page, "../" on the blog's list, "../../" on a post. data/addresses.json lists each address with the target
 * it shows (draft or live); this address picks its file. ?preview forces the draft. Without a match, a github.io address
 * shows the draft and any other address shows the live site.
 */
(function () {
  var params = new URLSearchParams(location.search);
  var base = typeof window.NUCLEO_BASE === 'string' ? window.NUCLEO_BASE : '';
  var root = new URL(base || './', location.href);
  var here = (root.host + root.pathname).replace(/\/?$/, '/');
  var fileFor = function (target) { return target === 'live' ? 'data/site.json' : 'data/site.preview.json'; };
  var chooseFile = function (map) {
    if (params.has('preview')) return 'data/site.preview.json';
    var hit = null;
    (Array.isArray(map) ? map : []).forEach(function (e) {
      if (hit || !e || !e.address || !e.target) return;
      var a = String(e.address).replace(/^https?:\/\//i, '');
      if (a.indexOf('/') === -1) a += '/';
      if (a.replace(/\/?$/, '/') === here) hit = e;
    });
    if (hit) return fileFor(hit.target);
    return location.hostname.endsWith('github.io') ? 'data/site.preview.json' : 'data/site.json';
  };
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  /* The site's data for this address, or null when there is none (the page then keeps its demo content). */
  function load() {
    return fetch(new URL('data/addresses.json', root), { cache: 'no-cache' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; })
      .then(function (map) { return fetch(new URL(chooseFile(map), root), { cache: 'no-cache' }); })
      .then(function (r) { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then(function (d) { return d && Array.isArray(d.sections) ? d : null; })
      .catch(function () { return null; });
  }

  /* Which page this is, by its path below the site root: { page, post } from the data, or null when the path is no page. */
  function locate(d) {
    var rel = decodeURIComponent(location.pathname.slice(root.pathname.length)).replace(/\/+$/, '');
    var found = null;
    (d.pages || []).forEach(function (p) {
      var dir = p.slug.replace(/^\/+/, '');
      if (rel === dir) found = { page: p, post: null };
      if (rel.indexOf(dir + '/') === 0) {
        var slug = rel.slice(dir.length + 1);
        var post = (p.posts || []).find(function (x) { return x.slug === slug; });
        if (post) found = { page: p, post: post };
      }
    });
    return found;
  }

  /* A post's detail text from its tree: paragraphs and lists, with bold, italic and links. Nothing else is read. */
  function inline(list) {
    return (list || []).map(function (n) {
      if (n.kind === 'text') return esc(n.text);
      if (n.kind === 'strong') return '<strong>' + inline(n.children) + '</strong>';
      if (n.kind === 'em') return '<em>' + inline(n.children) + '</em>';
      if (n.kind === 'link') return '<a href="' + esc(n.href) + '">' + inline(n.children) + '</a>';
      return '';
    }).join('');
  }
  function body(blocks) {
    return (blocks || []).map(function (b) {
      if (b.kind === 'p') return '<p>' + inline(b.children) + '</p>';
      if (b.kind === 'ul') return '<ul>' + (b.items || []).map(function (i) { return '<li>' + inline(i) + '</li>'; }).join('') + '</ul>';
      return '';
    }).join('');
  }

  /* The day as Spanish text, or '' when the post has no date. */
  function dateText(iso) {
    if (!iso) return '';
    return new Date(iso + 'T00:00:00').toLocaleDateString('es-CR', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  var DAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
  var digits = function (v) { return String(v == null ? '' : v).replace(/\D/g, ''); };

  /* The public Planes, Horarios and Contacto sections, built from the data. A section with no data is left out. */
  function computedBlock(s) {
    var title = esc(s.title || '');
    if (s.kind === 'plans') {
      var plans = s.plans || [];
      if (!plans.length) return null;
      return { id: 'planes', html: '<section id="planes"><h2 class="display">' + title + '</h2><div class="plans">' + plans.map(function (p) {
        return '<div class="plan"><h3>' + esc(p.name) + '</h3><div class="price">' + esc(p.price) + '<small> ' + esc(p.length) + '</small></div></div>';
      }).join('') + '</div></section>' };
    }
    if (s.kind === 'schedule') {
      var slots = s.schedule || [];
      if (!slots.length) return null;
      return { id: 'horarios', html: '<section id="horarios"><h2 class="display">' + title + '</h2><table><tr><th>Día</th><th>Hora</th><th>Clase</th><th>Sala</th></tr>' + slots.map(function (x) {
        return '<tr><td>' + esc(DAYS[x.weekday - 1] || '') + '</td><td>' + esc(x.start) + '</td><td>' + esc(x.className) + '</td><td>' + esc(x.room) + '</td></tr>';
      }).join('') + '</table></section>' };
    }
    var c = s.contact || {};
    var lines = [];
    if (c.address) lines.push(esc(c.address));
    if (c.phone) lines.push('Teléfono: ' + esc(c.phone));
    if (c.whatsapp) lines.push('WhatsApp: <a href="https://wa.me/' + esc(digits(c.whatsapp)) + '">' + esc(c.whatsapp) + '</a>');
    if (c.email) lines.push('<a href="mailto:' + esc(c.email) + '">' + esc(c.email) + '</a>');
    if (c.hours) lines.push(esc(c.hours));
    if (c.instagram) lines.push('Instagram: ' + esc(c.instagram));
    if (c.facebook) lines.push('Facebook: ' + esc(c.facebook));
    if (!lines.length) return null;
    return { id: 'contacto', html: '<section id="contacto" class="contact"><h2 class="display">' + title + '</h2><p>' + lines.join('<br>') + '</p></section>' };
  }

  /*
   * The home page's layout, the same on every page: the hero (the first heading) and the blocks below it, in order. Each
   * block has its anchor id, its title (the menu's label) and its html. Used by the home page and by the menu of the blog.
   */
  function layoutOf(d) {
    var hero = null;
    var blocks = [];
    (d.sections || []).forEach(function (s) {
      if (s.kind === 'heading') {
        if (!hero) { hero = s; return; }
        blocks.push({ id: s.id, title: s.title, html: '<section id="' + esc(s.id) + '"><h2 class="display">' + esc(s.title) + '</h2><p class="lead">' + esc(s.text) + '</p></section>' });
        return;
      }
      if (s.kind === 'plans' || s.kind === 'schedule' || s.kind === 'contact') {
        var block = computedBlock(s);
        if (block) blocks.push({ id: block.id, title: s.title, html: block.html });
        return;
      }
      var entries = (s.collection && s.collection.entries) || [];
      if (!entries.length) return; // a collection with no entries yet is left out
      var rows = s.format === 'rows';
      var cells = entries.map(function (e) {
        var img = e.image ? '<img src="' + esc(e.image) + '" alt="' + esc(e.title) + '">' : '';
        if (rows) return '<div class="row">' + img + '<div><h3>' + esc(e.title) + '</h3><p>' + esc(e.text) + '</p></div></div>';
        return '<div class="cell">' + img + '<h3>' + esc(e.title) + '</h3><p>' + esc(e.text) + '</p></div>';
      }).join('');
      blocks.push({ id: s.id, title: s.title, html: '<section id="' + esc(s.id) + '"><h2 class="display">' + esc(s.title) + '</h2><div class="' + (rows ? 'rows' : 'grid') + '">' + cells + '</div></section>' });
    });
    return { hero: hero, blocks: blocks };
  }

  /* The menu's links, the same on every page: the home page's blocks (anchors), the other pages, then the members' sign-in. */
  function menu(d, prefix) {
    var items = layoutOf(d).blocks.map(function (b) { return '<li><a href="' + esc(prefix + '#' + b.id) + '">' + esc(b.title) + '</a></li>'; });
    (d.pages || []).forEach(function (p) { items.push('<li><a href="' + esc(prefix + p.slug.replace(/^\//, '') + '/') + '">' + esc(p.title) + '</a></li>'); });
    items.push('<li><a href="https://nucleo-fitness.membercamp.com/">Ingreso de socios</a></li>');
    return items.join('');
  }

  /* The picture's address from the site root, on any page of the site. */
  function src(path) { return path ? base + path : ''; }

  window.NucleoSite = { base: base, esc: esc, load: load, locate: locate, body: body, dateText: dateText, src: src, layout: layoutOf, menu: menu };
})();
