// "Read the book": previous/next buttons, arrow keys and the page counter.
// Wide screens turn one open spread at a time; phones turn one page at a time.
(function () {
  var book = document.querySelector('[data-book]');
  if (!book) return;
  var status = document.querySelector('[data-book-status]');
  var wide = window.matchMedia('(min-width: 900px)');
  function items() {
    var list = book.querySelectorAll(wide.matches ? '.spread' : '.slot:not(.filler):not(.empty)');
    return Array.prototype.filter.call(list, function (el) { return el.getClientRects().length > 0; });
  }
  function current(list) {
    var mid = book.scrollLeft + book.clientWidth / 2, best = 0, dist = Infinity;
    list.forEach(function (el, i) {
      var d = Math.abs(el.offsetLeft + el.offsetWidth / 2 - mid);
      if (d < dist) { dist = d; best = i; }
    });
    return best;
  }
  function show(el, smooth) {
    book.scrollTo({ left: el.offsetLeft - (book.clientWidth - el.offsetWidth) / 2, behavior: smooth ? 'smooth' : 'auto' });
  }
  function update() {
    if (!status) return;
    var list = items();
    if (!list.length) return;
    var el = list[current(list)];
    status.textContent = el.getAttribute('data-label') || '';
  }
  function go(dir) {
    var list = items();
    var i = Math.min(list.length - 1, Math.max(0, current(list) + dir));
    show(list[i], true);
  }
  document.querySelector('[data-book-prev]').addEventListener('click', function () { go(-1); });
  document.querySelector('[data-book-next]').addEventListener('click', function () { go(1); });
  book.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
  });
  var ticking = false;
  book.addEventListener('scroll', function () {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(function () { ticking = false; update(); });
  });
  var target = location.hash && document.getElementById(location.hash.slice(1));
  if (target) show(wide.matches ? target.closest('.spread') || target : target, false);
  wide.addEventListener('change', update);
  update();
})();
