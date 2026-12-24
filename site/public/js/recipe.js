// Recipe page: open the scan in a full-size viewer, print the typed recipe,
// and multiply the typed ingredient amounts (½ recipe, double, triple, or any number).
(function (root) {
  'use strict';

  // ---------- Amount arithmetic (no page access; also run by the build test) ----------
  var UNI = { '½': 1 / 2, '¼': 1 / 4, '¾': 3 / 4, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 1 / 8, '⅜': 3 / 8, '⅝': 5 / 8, '⅞': 7 / 8 };
  var NUM = '(?:\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|\\d*\\.\\d+|\\d+(?:\\s*[½¼¾⅓⅔⅛⅜⅝⅞])?|[½¼¾⅓⅔⅛⅜⅝⅞])';
  // Optional "about"/"approx.", an amount, an optional second amount ("2-3", "6 to 7"), then the rest.
  var LEAD = new RegExp('^(\\s*(?:about|approx\\.?|approximately)\\s+)?(' + NUM + ')(?:(\\s*(?:-|–|to)\\s*)(' + NUM + '))?(.*)$', 'i');
  // "1 - 16 oz can": the second number is the size of the can, so only the first number changes.
  var SIZE = /^\s*(?:oz|ounces?|lbs?|pounds?|g|grams?|qts?|quarts?|pints?|ml|ct|count)\b/i;
  var CUP = /^(\s*)(cups?|c\.)(?=[\s.,;)]|$)/i;
  var TBSP = /^(\s*)(?:tablespoons?|tbsps?\.?|tbs\.?|T)(?=[\s.,;)]|$)/;
  var TBSP_I = /^(\s*)(?:tablespoons?|tbsps?\.?|tbs\.?)(?=[\s.,;)]|$)/i;
  var TSP = /^(\s*)(teaspoons?|tsps?\.?)(?=[\s.,;)]|$)/i;
  var PLURALS = {
    cup: 'cups', tablespoon: 'tablespoons', teaspoon: 'teaspoons', egg: 'eggs', clove: 'cloves', can: 'cans',
    package: 'packages', stick: 'sticks', onion: 'onions', potato: 'potatoes', apple: 'apples', bottle: 'bottles',
    jar: 'jars', box: 'boxes', bag: 'bags', slice: 'slices', pound: 'pounds', quart: 'quarts', pint: 'pints',
    envelope: 'envelopes', loaf: 'loaves', banana: 'bananas', lemon: 'lemons', carrot: 'carrots', tomato: 'tomatoes',
    breast: 'breasts', stalk: 'stalks', square: 'squares', shot: 'shots', container: 'containers', gallon: 'gallons',
    head: 'heads', bunch: 'bunches', carton: 'cartons', tube: 'tubes', pie: 'pies', crust: 'crusts', lime: 'limes', orange: 'oranges', turkey: 'turkeys'
  };
  var SINGULARS = {};
  Object.keys(PLURALS).forEach(function (k) { SINGULARS[PLURALS[k]] = k; });

  function parseAmount(s) {
    s = s.trim();
    var m;
    if ((m = s.match(/^(\d+)\s+(\d+)\/(\d+)$/))) return +m[1] + m[2] / m[3];
    if ((m = s.match(/^(\d+)\/(\d+)$/))) return m[1] / m[2];
    if ((m = s.match(/^(\d*)\s*([½¼¾⅓⅔⅛⅜⅝⅞])$/))) return (m[1] ? +m[1] : 0) + UNI[m[2]];
    return parseFloat(s);
  }

  // Kitchen fractions: eighths plus thirds. Big amounts round to whole numbers or halves.
  var STEPS = [[0, ''], [1 / 8, '1/8'], [1 / 4, '1/4'], [1 / 3, '1/3'], [3 / 8, '3/8'], [1 / 2, '1/2'], [5 / 8, '5/8'], [2 / 3, '2/3'], [3 / 4, '3/4'], [7 / 8, '7/8'], [1, '']];
  function formatAmount(n) {
    if (n >= 20) return String(Math.round(n));
    if (n >= 10) { var h = Math.round(n * 2) / 2; return h % 1 ? Math.floor(h) + ' 1/2' : String(h); }
    var whole = Math.floor(n), frac = n - whole, best = STEPS[0];
    STEPS.forEach(function (st) { if (Math.abs(st[0] - frac) < Math.abs(best[0] - frac)) best = st; });
    if (best[0] === 1) { whole += 1; best = STEPS[0]; }
    if (whole === 0 && !best[1]) return '1/8'; // never show zero
    return whole ? (best[1] ? whole + ' ' + best[1] : String(whole)) : best[1];
  }

  // Make the word after the amount agree with it: "1 cup" doubled is "2 cups"; "2 eggs" halved is "1 egg".
  function agree(rest, value) {
    return rest.replace(/^(\s*(?:(?:(?:extra\s+)?large|small|medium|jumbo|whole|beaten|well-beaten|heaping|level|scant|fresh|ripe)\s+)*)([A-Za-z]+)/, function (all, pre, word) {
      var lower = word.toLowerCase(), swap = null;
      if (value > 1 && PLURALS[lower] && PLURALS[lower] !== lower) swap = PLURALS[lower];
      if (value <= 1 && SINGULARS[lower] && SINGULARS[lower] !== lower) swap = SINGULARS[lower];
      if (!swap) return all;
      if (word[0] === word[0].toUpperCase()) swap = swap[0].toUpperCase() + swap.slice(1);
      return pre + swap;
    });
  }

  var WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };

  // Returns the line with its amount multiplied, or the same line when no amount is found.
  function scaleLine(line, factor) {
    if (factor === 1) return line;
    var out = scaleLead(line, factor), m;
    if (out !== null) return out;
    // "One 14-ounce can diced tomatoes": a number word, then often a package size. Doubled: "2 (14-ounce) cans diced tomatoes".
    if ((m = line.match(/^(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b(.*)$/i))) {
      var n = WORDS[m[1].toLowerCase()] * factor;
      var size = m[2].match(/^\s+(\d[\d\s\/.-]*(?:to\s+\d+)?-?\s*(?:pound|ounce|inch|quart|oz|lb)\S*)(\s.*|$)/i);
      if (size) return formatAmount(n) + ' (' + size[1] + ')' + agree(size[2], n);
      return formatAmount(n) + agree(m[2], n);
    }
    // "Butter: 2 tbsp, melted": a label, then the amount.
    if ((m = line.match(/^([^:()]{1,40}:\s*)(.+)$/)) && (out = scaleLead(m[2], factor)) !== null) return m[1] + out;
    // "Juice of 2 lemons", "Zest and juice of 1 lime".
    if ((m = line.match(/^([^0-9()]*?\b(?:of|from)\s+)(.+)$/i)) && (out = scaleLead(m[2], factor)) !== null) return m[1] + out;
    // "Cherry Pie Filling - 1 can", "cornflakes - about 1 1/2 cups".
    if ((m = line.match(/^([^0-9()]+?\s[-–]\s*)(.+)$/)) && (out = scaleLead(m[2], factor)) !== null) return m[1] + out;
    // "salt (1/2 tsp)", "Blueberries to taste (about 3/4 cup of each)".
    if ((m = line.match(/^([^0-9()]+\()([^()]+)(\).*)$/)) && (out = scaleLead(m[2], factor)) !== null) return m[1] + out + m[3];
    return line;
  }

  // Multiplies an amount at the start of the text. Returns null when the text does not start with an amount.
  function scaleLead(line, factor) {
    var m = line.match(LEAD);
    if (!m) return null;
    var prefix = m[1] || '', a = parseAmount(m[2]), sep = m[3], b = m[4] ? parseAmount(m[4]) : null, rest = m[5];
    if (!(a > 0)) return null;
    if (b !== null && !/to/i.test(sep) && SIZE.test(rest)) {
      // Count of cans or packages: change the count, keep the size ("1 - 16 oz can" doubled is "2 - 16 oz cans").
      var n = a * factor;
      return prefix + formatAmount(n) + sep + m[4] + agreeAfterSize(rest, n);
    }
    if (b !== null) return prefix + formatAmount(a * factor) + sep + formatAmount(b * factor) + agree(rest, b * factor);
    // "2 liter bottle of ginger ale": the 2 is the bottle size. Doubled: "2 (2 liter) bottles of ginger ale".
    var bottle = rest.match(/^\s*-?\s*(liter|litre)\s+(bottles?)(.*)$/i);
    if (bottle) return prefix + formatAmount(factor) + ' (' + m[2] + ' ' + bottle[1] + ') ' + (factor > 1 ? 'bottles' : 'bottle') + bottle[3];
    // "1 16 oz pkg. manicotti": a count, then the package size with no dash. Doubled: "2 (16 oz) pkg. manicotti".
    var sized = rest.match(/^\s+(\d+(?:\.\d+)?\s*(?:oz\.?|ounces?|lbs?\.?|pounds?|g|grams?))(\s.*|$)/i);
    if (sized) return prefix + formatAmount(a * factor) + ' (' + sized[1].replace(/\.$/, '') + ')' + agree(sized[2], a * factor);

    var v = a * factor, mm;
    // Small cup amounts read better in tablespoons, small tablespoon amounts in teaspoons.
    if ((mm = rest.match(CUP)) && v < 1 / 4) {
      return prefix + formatAmount(v * 16) + ' Tbsp.' + rest.slice(mm[0].length).replace(/^\./, '');
    }
    if (((mm = rest.match(TBSP)) || (mm = rest.match(TBSP_I))) && v < 1) {
      return prefix + formatAmount(v * 3) + ' tsp.' + rest.slice(mm[0].length).replace(/^\./, '');
    }
    return prefix + formatAmount(v) + agree(rest, v);
  }
  function agreeAfterSize(rest, n) {
    // "16 oz can crushed pineapple": the container word follows the size.
    return rest.replace(/^(\s*\S+\s*)(.*)$/, function (all, size, after) { return size + agree(after, n); });
  }

  // Reads ".5", "2", "1.5", "3/4", "1 1/2", "½" or "2x". Returns null when it is not a usable number.
  function parseFactor(text) {
    var s = String(text || '').trim().replace(/[x×]$/i, '').trim();
    if (!s) return null;
    if (!/^(\d+\s+\d+\/\d+|\d+\/\d+|\d*\.?\d+|\d*\s*[½¼¾⅓⅔⅛⅜⅝⅞])$/.test(s)) return null;
    var f = parseAmount(s);
    return f > 0 && f <= 20 ? f : null;
  }

  // ---------- Directions: scale measured amounts, mark times, temperatures and pan sizes ----------
  var RANGE = NUM + '(?:\\s*(?:-|–|to)\\s*' + NUM + ')?';
  var UNITS = '(?:cups?|c\\.|tablespoons?|tbsps?\\.?|tbs\\.?|T|teaspoons?|tsps?\\.?|ounces?|oz\\.?|pounds?|lbs?\\.?|pints?|pts?\\.?|quarts?|qts?\\.?|gallons?|sticks?|eggs?)';
  var DIR = new RegExp(
    '(\\b' + RANGE + '\\s*' + UNITS + '(?![A-Za-z]))' +                                    // 1: amount with a measuring unit
    '|(\\b' + RANGE + '\\s*(?:minutes?|mins?\\.?|hours?|hrs?\\.?|seconds?|secs?\\.?)(?![A-Za-z]))' + // 2: time
    '|(\\b\\d{3}\\s*(?:°(?:\\s*F\\b)?|degrees(?:\\s*F\\b)?))' +                                      // 3: oven temperature
    '|(\\b\\d+(?:\\s*[x×X]\\s*\\d+){1,2}(?:\\s*-?\\s*inch(?:es)?\\b|")?' +
    '|\\b\\d+(?:\\.\\d+)?\\s*(?:-?\\s*inch(?:es)?\\b|")(?:\\s*(?:round|square|loaf|tube|bundt|springform|pie|baking|cake|cast-iron))*\\s*(?:pans?|dish(?:es)?|plates?|skillets?|ramekins?|molds?|casseroles?)\\b' +
    '|\\b(?:one|two|three|four|\\d+)\\s+(?:(?:loaf|round|square|pie|cake|baking|muffin|bundt|tube)\\s+)?(?:pans?|tins?|pie plates?)\\b)', // 4: pan size
    'gi');

  // Splits one piece of directions text into plain text, scaled amounts ("amount") and things to check ("check").
  function directionPieces(text, factor) {
    var out = [], last = 0, m;
    DIR.lastIndex = 0;
    while ((m = DIR.exec(text))) {
      if (!m[0]) { DIR.lastIndex++; continue; } // never loop on an empty match
      if (m.index > last) out.push({ text: text.slice(last, m.index) });
      if (m[1]) {
        var scaled = scaleLead(m[1], factor);
        out.push(scaled !== null && scaled !== m[1] ? { text: scaled, kind: 'amount', was: m[1] } : { text: m[1] });
      } else {
        out.push({ text: m[0], kind: 'check' });
      }
      last = DIR.lastIndex;
    }
    if (last < text.length) out.push({ text: text.slice(last) });
    return out;
  }

  root.HFScale = { scaleLine: scaleLine, formatAmount: formatAmount, parseFactor: parseFactor, directionPieces: directionPieces };
  if (!root.document) return;

  // ---------- Page behavior ----------
  var doc = root.document;
  var link = doc.querySelector('[data-viewer]');
  var dialog = doc.querySelector('dialog.viewer');
  if (link && dialog && typeof dialog.showModal === 'function') {
    link.addEventListener('click', function (e) { e.preventDefault(); dialog.showModal(); });
    dialog.addEventListener('click', function (e) { if (e.target === dialog) dialog.close(); });
  }
  var print = doc.querySelector('[data-print]');
  if (print) print.addEventListener('click', function () { root.print(); });

  var scaler = doc.querySelector('[data-scaler]');
  if (!scaler) return;
  var each = function (sel, fn) { Array.prototype.forEach.call(scaler.querySelectorAll(sel), fn); };
  var buttons = Array.prototype.slice.call(scaler.querySelectorAll('[data-scale]'));
  var form = scaler.querySelector('[data-scale-form]');
  var input = scaler.querySelector('[data-scale-input]');
  var note = scaler.querySelector('[data-scale-note]');
  var words = { 0.5: 'half the recipe', 2: 'double the recipe', 3: 'triple the recipe' };
  var start = parseFactor(new URLSearchParams(root.location.search).get('x'));
  var adjusted = start !== null && start !== 1;

  function adjustedUrl(f) { return root.location.pathname + '?x=' + encodeURIComponent(String(f)); }
  function label(f) { return words[f] || 'the recipe × ' + formatAmount(f); }

  if (!adjusted) {
    // Recipe page: the amounts never change here. Each choice opens the adjusted copy in its own window.
    function openAdjusted(f) {
      var w = Math.min(680, Math.max(420, Math.floor(root.screen.availWidth / 2)));
      var h = Math.max(500, root.screen.availHeight - 60);
      var left = (root.screen.availLeft || 0) + root.screen.availWidth - w;
      var win = root.open(adjustedUrl(f), 'hf-adjusted', 'popup=yes,width=' + w + ',height=' + h + ',left=' + left + ',top=' + (root.screen.availTop || 0));
      if (win) { win.focus(); return true; }
      return false;
    }
    buttons.forEach(function (b) {
      b.addEventListener('click', function (e) {
        // If the browser blocks the window, the link opens the adjusted copy in a new tab instead.
        if (openAdjusted(+b.getAttribute('data-scale'))) e.preventDefault();
      });
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var f = parseFactor(input.value);
      input.setAttribute('aria-invalid', String(f === null));
      if (f === null) { input.focus(); return; }
      if (f === 1) return;
      if (!openAdjusted(f)) root.location.href = adjustedUrl(f);
    });
    input.addEventListener('input', function () { input.removeAttribute('aria-invalid'); });
    scaler.hidden = false;
    return;
  }

  // ---------- Adjusted window: the same page with ?x= in the address ----------
  doc.documentElement.classList.add('adjusted-view');
  each('[data-orig-only]', function (el) { el.hidden = true; });
  each('[data-adj-only]', function (el) { el.hidden = false; });
  var closeBtn = scaler.querySelector('[data-adj-close]');
  if (root.opener || root.history.length <= 1) {
    closeBtn.hidden = false;
    closeBtn.addEventListener('click', function () { root.close(); });
  }
  scaler.querySelector('[data-adj-print]').addEventListener('click', function () { root.print(); });
  var baseTitle = doc.title;

  var targets = Array.prototype.slice.call(doc.querySelectorAll('.ingredients li, [data-serves]'));
  targets.forEach(function (el) { el.setAttribute('data-orig', el.textContent); });
  var directions = doc.querySelector('.directions');
  var original = directions ? directions.cloneNode(true) : null;

  function markDirections(factor) {
    if (!directions) return { amounts: 0, checks: 0 };
    var fresh = original.cloneNode(true);
    var counts = { amounts: 0, checks: 0 };
    var walker = doc.createTreeWalker(fresh, NodeFilter.SHOW_TEXT);
    var nodes = [];
    while (walker.nextNode()) {
      if (walker.currentNode.parentNode.closest('h2')) continue;
      nodes.push(walker.currentNode);
    }
    nodes.forEach(function (node) {
      var pieces = directionPieces(node.nodeValue, factor);
      if (pieces.length === 1 && !pieces[0].kind) return;
      var frag = doc.createDocumentFragment();
      pieces.forEach(function (p) {
        if (!p.kind) { frag.appendChild(doc.createTextNode(p.text)); return; }
        var mark = doc.createElement('mark');
        mark.textContent = p.text;
        if (p.kind === 'amount') {
          mark.className = 'adj-amount';
          mark.title = 'Original recipe: ' + p.was;
          counts.amounts++;
        } else {
          mark.className = 'adj-check';
          mark.title = 'For the original recipe size';
          counts.checks++;
        }
        frag.appendChild(mark);
      });
      node.parentNode.replaceChild(frag, node);
    });
    directions.parentNode.replaceChild(fresh, directions);
    directions = fresh;
    return counts;
  }

  // ---------- Step checkmarks (adjusted window only) ----------
  // Saved in a cookie for this recipe page that expires 3 days after the last checkmark changes,
  // so closing the window, or a recipe that chills overnight or marinates for 2 days, keeps the
  // checkmarks. Every change starts the 3 days again. "Start over" deletes the cookie.
  var STEP_DAYS = 3;
  // Cookie value: "<number of steps>:<checked step numbers>", for example "12:0,1,4".
  var stepCookie = 'hf_steps';
  var stepPath = root.location.pathname;
  var done = {};
  var stepCount = 0;

  function readSteps() {
    var m = doc.cookie.match(/(?:^|;\s*)hf_steps=([^;]*)/);
    if (!m) return null;
    var parts = decodeURIComponent(m[1]).split(':');
    var count = parseInt(parts[0], 10);
    if (!(count > 0)) return null;
    var idx = (parts[1] || '').split(',').filter(Boolean).map(Number).filter(function (n) { return n >= 0 && n < count; });
    return { count: count, idx: idx };
  }
  function cookieTail() {
    return '; path=' + stepPath + '; SameSite=Strict' + (root.location.protocol === 'https:' ? '; Secure' : '');
  }
  function saveSteps() {
    var idx = Object.keys(done).filter(function (k) { return done[k]; });
    if (!idx.length) { forgetSteps(); return; }
    doc.cookie = stepCookie + '=' + encodeURIComponent(stepCount + ':' + idx.join(',')) +
      '; max-age=' + (STEP_DAYS * 24 * 60 * 60) + cookieTail();
  }
  function forgetSteps() {
    doc.cookie = stepCookie + '=; max-age=0' + cookieTail();
  }

  var stepBar = doc.createElement('div');
  stepBar.className = 'step-bar';
  stepBar.setAttribute('data-pagefind-ignore', '');
  stepBar.innerHTML =
    '<p class="step-status" aria-live="polite"></p>' +
    '<p class="step-help">Tap a step to check it off. Checkmarks are saved on this device, even if you close this window, ' +
    'and are cleared 3 days after your last checkmark.</p>' +
    '<div class="step-actions">' +
    '<button type="button" class="btn btn-outline" data-steps-reset>Start over</button>' +
    '<span class="step-confirm" hidden>Clear every checkmark for this recipe? ' +
    '<button type="button" class="btn btn-rose" data-steps-yes>Yes, start over</button> ' +
    '<button type="button" class="btn btn-outline" data-steps-no>Cancel</button></span>' +
    '</div>';
  var stepStatus = stepBar.querySelector('.step-status');
  var resetBtn = stepBar.querySelector('[data-steps-reset]');
  var confirmBox = stepBar.querySelector('.step-confirm');
  if (directions) directions.parentNode.insertBefore(stepBar, directions);

  function updateStatus() {
    var n = Object.keys(done).filter(function (k) { return done[k]; }).length;
    stepStatus.textContent = n === stepCount && n > 0
      ? 'All ' + stepCount + ' steps done.'
      : n + ' of ' + stepCount + ' steps done';
    resetBtn.disabled = n === 0;
  }

  // Called after every change of amount, because the directions are redrawn each time.
  function addChecks() {
    if (!directions) return;
    var items = Array.prototype.slice.call(directions.querySelectorAll('ol > li'));
    stepCount = items.length;
    items.forEach(function (li, i) {
      var box = doc.createElement('input');
      box.type = 'checkbox';
      box.className = 'step-check';
      box.setAttribute('aria-label', 'Step ' + (i + 1) + ' done');
      box.checked = !!done[i];
      li.classList.add('step');
      li.classList.toggle('step-done', box.checked);
      li.insertBefore(box, li.firstChild);
      box.addEventListener('change', function () {
        done[i] = box.checked;
        li.classList.toggle('step-done', box.checked);
        saveSteps();
        updateStatus();
      });
      li.addEventListener('click', function (e) {
        if (e.target === box || e.target.closest('a, button, input')) return;
        box.click();
      });
    });
    updateStatus();
  }

  var saved = readSteps();
  var savedCount = saved ? saved.count : 0;
  if (saved) saved.idx.forEach(function (i) { done[i] = true; });

  resetBtn.addEventListener('click', function () { resetBtn.hidden = true; confirmBox.hidden = false; });
  stepBar.querySelector('[data-steps-no]').addEventListener('click', function () { confirmBox.hidden = true; resetBtn.hidden = false; resetBtn.focus(); });
  stepBar.querySelector('[data-steps-yes]').addEventListener('click', function () {
    done = {};
    forgetSteps();
    Array.prototype.forEach.call(directions.querySelectorAll('.step-check'), function (box) {
      box.checked = false;
      box.parentNode.classList.remove('step-done');
    });
    confirmBox.hidden = true;
    resetBtn.hidden = false;
    updateStatus();
  });

  function apply(factor, fromInput) {
    targets.forEach(function (el) {
      var orig = el.getAttribute('data-orig');
      var out = scaleLine(orig, factor);
      el.textContent = out;
      el.classList.toggle('scaled', out !== orig);
    });
    var counts = markDirections(factor);
    addChecks();
    buttons.forEach(function (b) { b.setAttribute('aria-pressed', String(+b.getAttribute('data-scale') === factor)); });
    if (!fromInput) input.value = String(factor);
    var text = 'Showing ' + label(factor) + '. Pink amounts were changed from the original.';
    if (counts.checks) {
      text += ' Yellow times, temperatures and pan sizes are still for the original recipe size: check them as you cook.';
    } else {
      text += ' Cooking times, temperatures and pan sizes are still for the original recipe size.';
    }
    note.textContent = text;
    note.hidden = false;
    doc.title = 'Adjusted (' + label(factor) + ') · ' + baseTitle;
    try { root.history.replaceState(null, '', adjustedUrl(factor)); } catch (e) { /* the page still works */ }
  }

  buttons.forEach(function (b) {
    b.addEventListener('click', function (e) { e.preventDefault(); apply(+b.getAttribute('data-scale'), false); });
  });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var f = parseFactor(input.value);
    input.setAttribute('aria-invalid', String(f === null));
    if (f !== null) apply(f, true);
  });
  input.addEventListener('input', function () {
    var f = parseFactor(input.value);
    input.setAttribute('aria-invalid', String(!!input.value.trim() && f === null));
    if (f !== null) apply(f, true);
  });

  scaler.hidden = false;
  apply(start, false);
  if (saved && savedCount !== stepCount) {
    done = {};
    forgetSteps();
    apply(start, false);
  }
})(typeof window !== 'undefined' ? window : globalThis);
