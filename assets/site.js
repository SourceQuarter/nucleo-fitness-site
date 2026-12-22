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

  /* The picture's address from the site root, on any page of the site. */
  function src(path) { return path ? base + path : ''; }

  window.NucleoSite = { base: base, esc: esc, load: load, locate: locate, body: body, dateText: dateText, src: src };
})();
