// "Read the book": turns pages like a paper book.
// Wide screens show one open spread; Next lifts the right-hand page and swings it over the
// spiral onto the left. Phones show one page and turn it away to the left.
// Buttons, arrow keys and swipes all turn pages. Without JavaScript the page falls back to a
// sideways-scrolling row of spreads.
(function () {
  var book = document.querySelector('[data-book]');
  if (!book) return;
  var status = document.querySelector('[data-book-status]');
  var wide = window.matchMedia('(min-width: 900px)');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var spreads = Array.prototype.slice.call(book.querySelectorAll('.spread'));
  var pages = Array.prototype.slice.call(book.querySelectorAll('.slot:not(.filler):not(.empty)'));
  var TURN_MS = 650;
  var index = 0;
  var busy = false;

  book.classList.add('js-flip');

  function list() { return wide.matches ? spreads : pages; }

  function load(el) {
    if (!el) return;
    Array.prototype.forEach.call(el.querySelectorAll('img[loading="lazy"]'), function (img) { img.loading = 'eager'; });
  }

  function show(i) {
    var items = list();
    index = Math.max(0, Math.min(items.length - 1, i));
    spreads.forEach(function (s) { s.classList.remove('is-current', 'has-current'); });
    pages.forEach(function (p) { p.classList.remove('is-current'); });
    var el = items[index];
    el.classList.add('is-current');
    if (!wide.matches) el.closest('.spread').classList.add('has-current');
    load(el); load(items[index + 1]); load(items[index - 1]);
    if (status) status.textContent = el.getAttribute('data-label') || '';
  }

  function copy(slot, rect, origin) {
    var box = document.createElement('div');
    box.className = 'turn-face';
    if (slot) {
      var c = slot.cloneNode(true);
      c.removeAttribute('id');
      c.classList.remove('is-current', 'slot-left', 'slot-right');
      c.classList.add('slot-copy');
      Array.prototype.forEach.call(c.querySelectorAll('[id]'), function (e) { e.removeAttribute('id'); });
      if (!c.classList.contains('empty')) box.appendChild(c);
    }
    return box;
  }

  function place(el, rect) {
    var b = book.getBoundingClientRect();
    el.style.left = rect.left - b.left + 'px';
    el.style.top = rect.top - b.top + 'px';
    el.style.width = rect.width + 'px';
    el.style.height = rect.height + 'px';
    book.appendChild(el);
  }

  function leaf(front, back, rect, origin, from, to) {
    var l = document.createElement('div');
    l.className = 'turn-leaf';
    l.style.transformOrigin = origin;
    l.style.transform = 'rotateY(' + from + 'deg)';
    front.classList.add('turn-front');
    back.classList.add('turn-back');
    l.appendChild(front);
    l.appendChild(back);
    place(l, rect);
    l.getBoundingClientRect(); // start from the first position before animating
    l.style.transition = 'transform ' + TURN_MS + 'ms cubic-bezier(.45,.05,.35,1)';
    l.style.transform = 'rotateY(' + to + 'deg)';
    return l;
  }

  function finish(parts, after) {
    window.setTimeout(function () {
      parts.forEach(function (p) { if (p && p.parentNode) p.parentNode.removeChild(p); });
      if (after) after();
      busy = false;
    }, TURN_MS + 30);
  }

  function turn(dir) {
    var items = list();
    var next = index + dir;
    if (busy || next < 0 || next >= items.length) return;
    if (reduce.matches) { show(next); return; }
    busy = true;
    var a = items[index], b = items[next];
    if (wide.matches) {
      var aL = a.children[0], aR = a.children[1], bL = b.children[0], bR = b.children[1];
      var rL = aL.getBoundingClientRect(), rR = aR.getBoundingClientRect();
      var cover, l;
      if (dir > 0) {
        cover = copy(aL); place(cover, rL);           // old left page stays until the leaf lands
        show(next);
        l = leaf(copy(aR), copy(bL), rR, 'left center', 0, -180);
      } else {
        cover = copy(aR); place(cover, rR);
        show(next);
        l = leaf(copy(aL), copy(bR), rL, 'right center', 0, 180);
      }
      cover.classList.add('turn-cover');
      finish([cover, l]);
    } else {
      var r = a.getBoundingClientRect();
      if (dir > 0) {
        show(next);                                  // new page underneath, old page turns away
        finish([leaf(copy(a), copy(null), r, 'left center', 0, -180)]);
      } else {
        finish([leaf(copy(b), copy(null), r, 'left center', -180, 0)], function () { show(next); });
      }
    }
  }

  document.querySelector('[data-book-prev]').addEventListener('click', function () { turn(-1); });
  document.querySelector('[data-book-next]').addEventListener('click', function () { turn(1); });
  book.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowRight') { e.preventDefault(); turn(1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); turn(-1); }
  });
  var startX = null, startY = null;
  book.addEventListener('touchstart', function (e) { startX = e.touches[0].clientX; startY = e.touches[0].clientY; }, { passive: true });
  book.addEventListener('touchend', function (e) {
    if (startX === null) return;
    var dx = e.changedTouches[0].clientX - startX, dy = e.changedTouches[0].clientY - startY;
    startX = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) turn(dx < 0 ? 1 : -1);
  }, { passive: true });

  function indexFor(el) {
    if (!el) return 0;
    if (wide.matches) return Math.max(0, spreads.indexOf(el.closest('.spread')));
    var i = pages.indexOf(el);
    if (i < 0) { var first = el.closest('.spread').querySelector('.slot:not(.filler):not(.empty)'); i = pages.indexOf(first); }
    return Math.max(0, i);
  }
  wide.addEventListener('change', function () {
    var cur = book.querySelector('.is-current');
    var target = cur && cur.classList.contains('spread') ? cur.querySelector('.slot:not(.filler):not(.empty)') : cur;
    show(indexFor(target));
  });
  show(indexFor(location.hash && document.getElementById(location.hash.slice(1))));
})();
