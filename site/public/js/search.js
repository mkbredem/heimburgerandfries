// Search page: a search box plus sort and filter controls, built on Pagefind's index.
// With no words typed, it lists every recipe (alphabetical by default).
// The query and choices are kept in the address (?q=&sort=&section=...) so a search can be shared.
(function () {
  var form = document.querySelector('[data-search-form]');
  if (!form) return;
  var input = form.querySelector('input[name="q"]');
  var tools = document.querySelector('[data-search-tools]');
  var sortSel = document.querySelector('[data-sort]');
  var sectionSel = document.querySelector('[data-section]');
  var sourceSel = document.querySelector('[data-source]');
  var sharedBoxes = Array.prototype.slice.call(document.querySelectorAll('[data-shared]'));
  var count = document.querySelector('[data-search-count]');
  var list = document.querySelector('[data-search-results]');
  var more = document.querySelector('[data-search-more]');
  var PAGE = 30;
  var pagefind = null, results = [], shown = 0, run = 0;

  var params = new URLSearchParams(location.search);
  input.value = params.get('q') || '';
  sortSel.value = params.get('sort') || 'az';
  sourceSel.value = params.get('show') || '';
  var wantSection = params.get('section') || '';
  var wantShared = params.getAll('has');
  sharedBoxes.forEach(function (b) { b.checked = wantShared.indexOf(b.getAttribute('data-shared')) >= 0; });

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }

  function options() {
    var filters = {};
    if (sectionSel.value) filters.section = sectionSel.value;
    if (sourceSel.value) filters.source = sourceSel.value;
    var shared = sharedBoxes.filter(function (b) { return b.checked; }).map(function (b) { return b.getAttribute('data-shared'); });
    if (shared.length) filters.shared = { all: shared };
    var o = { filters: filters };
    var s = sortSel.value;
    if (s === 'az') o.sort = { title: 'asc' };
    if (s === 'za') o.sort = { title: 'desc' };
    if (s === 'book') o.sort = { book: 'asc' };
    return o;
  }

  function saveToAddress() {
    var p = new URLSearchParams();
    if (input.value.trim()) p.set('q', input.value.trim());
    if (sortSel.value !== 'az') p.set('sort', sortSel.value);
    if (sectionSel.value) p.set('section', sectionSel.value);
    if (sourceSel.value) p.set('show', sourceSel.value);
    sharedBoxes.forEach(function (b) { if (b.checked) p.append('has', b.getAttribute('data-shared')); });
    var qs = p.toString();
    history.replaceState(null, '', location.pathname + (qs ? '?' + qs : ''));
    var head = document.getElementById('site-q');
    if (head) head.value = input.value.trim();
  }

  function render(item) {
    var li = el('li', 'search-result');
    var h = el('h2');
    var a = el('a', null, (item.meta && item.meta.title) || item.url);
    a.href = item.url;
    h.appendChild(a);
    li.appendChild(h);
    if (item.excerpt && input.value.trim()) {
      var p = el('p', 'search-excerpt');
      p.innerHTML = item.excerpt; // Pagefind's excerpt of our own pages, with matches wrapped in <mark>
      li.appendChild(p);
    }
    var tags = el('p', 'search-tags');
    var f = item.filters || {};
    (f.source || []).forEach(function (s) { if (s === 'Family Additions') tags.appendChild(el('span', 'tag tag-blue', 'Family Addition')); });
    (f.section || []).forEach(function (s) { tags.appendChild(el('span', 'tag', s)); });
    (f.shared || []).forEach(function (s) { tags.appendChild(el('span', 'tag tag-green', s)); });
    li.appendChild(tags);
    return li;
  }

  function showNext() {
    var batch = results.slice(shown, shown + PAGE);
    shown += batch.length;
    more.hidden = shown >= results.length;
    batch.forEach(function (item) { list.appendChild(render(item)); });
  }

  // Pagefind also matches shorter forms of a word ("cook" for "cookies"). Keep a result only
  // if its title or a highlighted word starts with most of one of the typed words.
  function stems(q) {
    return q.toLowerCase().split(/\s+/).filter(Boolean).map(function (w) {
      w = w.replace(/[^a-z0-9]/g, '');
      return w.length > 5 ? w.slice(0, w.length - 2) : w;
    }).filter(Boolean);
  }
  function closeMatch(item, st) {
    var words = ((item.meta && item.meta.title) || '').toLowerCase().split(/[^a-z0-9]+/);
    var marks = (item.excerpt || '').toLowerCase().match(/<mark>[^<]*<\/mark>/g) || [];
    marks.forEach(function (m) { words.push(m.replace(/<\/?mark>/g, '').replace(/[^a-z0-9]/g, '')); });
    return st.some(function (s) { return words.some(function (w) { return w.indexOf(s) === 0; }); });
  }

  function search() {
    if (!pagefind) return;
    var mine = ++run;
    saveToAddress();
    var q = input.value.trim();
    pagefind.search(q || null, options()).then(function (res) {
      if (mine !== run || !res) return;
      return Promise.all(res.results.map(function (r) { return r.data(); }));
    }).then(function (items) {
      if (mine !== run || !items) return;
      var st = stems(q);
      results = st.length ? items.filter(function (item) { return closeMatch(item, st); }) : items;
      shown = 0;
      list.textContent = '';
      var n = results.length;
      count.textContent = n === 0
        ? 'No recipes match. Try fewer words or fewer filters.'
        : n + (n === 1 ? ' recipe' : ' recipes') + (q ? ' for “' + q + '”' : '');
      showNext();
    });
  }

  var timer = null;
  input.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(search, 250); });
  form.addEventListener('submit', function (e) { e.preventDefault(); search(); });
  [sortSel, sectionSel, sourceSel].concat(sharedBoxes).forEach(function (c) { c.addEventListener('change', search); });
  more.addEventListener('click', showNext);

  count.textContent = 'Loading…';
  import('/pagefind/pagefind.js').then(function (pf) {
    pagefind = pf;
    return pf.options({ excerptLength: 24 }).then(function () { return pf.filters(); });
  }).then(function (filters) {
    Object.keys((filters && filters.section) || {}).sort().forEach(function (name) {
      var o = el('option', null, name); o.value = name; sectionSel.appendChild(o);
    });
    sectionSel.value = wantSection;
    tools.hidden = false;
    search();
  }).catch(function () {
    count.textContent = 'Search could not load. You can browse all recipes instead.';
  });
})();
// Show the current search in the header search box too.
(function () {
  var q = new URLSearchParams(location.search).get('q');
  var box = document.getElementById('site-q');
  if (q && box) box.value = q;
})();
