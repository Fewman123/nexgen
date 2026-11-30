/* Nexgen · отчёт «было → стало» — общие скрипты: подсказки, фильтр меток,
   оглавление, связи на схеме главной. Без внешних библиотек. */
(function () {
  'use strict';

  /* ---------- подсказки к непонятным словам ---------- */
  var tip = document.createElement('div');
  tip.id = 'tip';
  tip.setAttribute('role', 'tooltip');
  document.body.appendChild(tip);
  var tipOwner = null;

  function placeTip(el) {
    var r = el.getBoundingClientRect();
    var tw = tip.offsetWidth, th = tip.offsetHeight;
    var x = r.left + r.width / 2 - tw / 2;
    x = Math.max(12, Math.min(x, window.innerWidth - tw - 12));
    var y = r.top - th - 8;
    if (y < 64) y = r.bottom + 8;
    tip.style.left = x + 'px';
    tip.style.top = y + 'px';
  }
  function showTip(el) {
    var t = el.getAttribute('data-tip');
    if (!t) return;
    tipOwner = el;
    tip.textContent = '';
    var head = el.getAttribute('data-t');
    if (head) { var b = document.createElement('b'); b.textContent = head; tip.appendChild(b); }
    tip.appendChild(document.createTextNode(t));
    tip.classList.add('on');
    placeTip(el);
    el.setAttribute('aria-describedby', 'tip');
  }
  function hideTip() {
    if (tipOwner) tipOwner.removeAttribute('aria-describedby');
    tipOwner = null;
    tip.classList.remove('on');
  }
  document.querySelectorAll('.term').forEach(function (el) {
    if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '0');
    el.addEventListener('mouseenter', function () { showTip(el); });
    el.addEventListener('mouseleave', hideTip);
    el.addEventListener('focus', function () { showTip(el); });
    el.addEventListener('blur', hideTip);
    el.addEventListener('click', function (e) {
      e.preventDefault();
      if (tipOwner === el) hideTip(); else showTip(el);
    });
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') hideTip(); });
  window.addEventListener('scroll', function () { if (tipOwner) placeTip(tipOwner); }, { passive: true });
  document.addEventListener('click', function (e) {
    if (tipOwner && !e.target.closest('.term')) hideTip();
  });

  /* ---------- фильтр меток ---------- */
  document.querySelectorAll('.filter[data-for]').forEach(function (bar) {
    var scope = document.querySelector(bar.getAttribute('data-for'));
    if (!scope) return;
    var items = Array.prototype.slice.call(scope.querySelectorAll('[data-s]'));
    var btns = Array.prototype.slice.call(bar.querySelectorAll('.fbtn'));
    btns.forEach(function (b) {
      var f = b.getAttribute('data-f');
      var c = b.querySelector('.c');
      if (c) c.textContent = f === 'all' ? items.length : items.filter(function (it) {
        return (' ' + it.getAttribute('data-s') + ' ').indexOf(' ' + f + ' ') > -1;
      }).length;
    });
    var empty = scope.querySelector('.empty-msg');
    function apply(f) {
      btns.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-f') === f)); });
      var shown = 0;
      items.forEach(function (it) {
        var ok = f === 'all' || (' ' + it.getAttribute('data-s') + ' ').indexOf(' ' + f + ' ') > -1;
        it.classList.toggle('is-hidden', !ok);
        if (ok) shown++;
      });
      scope.querySelectorAll('[data-fgroup]').forEach(function (g) {
        var any = g.querySelector('[data-s]:not(.is-hidden)');
        g.classList.toggle('is-hidden', !any);
      });
      if (empty) empty.classList.toggle('is-hidden', shown > 0);
      document.dispatchEvent(new CustomEvent('report:filtered'));
    }
    btns.forEach(function (b) {
      b.addEventListener('click', function () {
        var f = b.getAttribute('data-f');
        var on = b.getAttribute('aria-pressed') === 'true';
        apply(on && f !== 'all' ? 'all' : f);
      });
    });
    apply('all');
  });

  /* ---------- вкладки страниц: текущая видна и на узком экране ---------- */
  var tabs = document.querySelector('.tabs');
  var cur = tabs && tabs.querySelector('[aria-current="page"]');
  if (tabs && cur && tabs.scrollWidth > tabs.clientWidth) {
    var x = cur.getBoundingClientRect().left - tabs.getBoundingClientRect().left + tabs.scrollLeft;
    tabs.scrollLeft = Math.max(0, x - tabs.clientWidth / 2 + cur.offsetWidth / 2);
  }

  /* ---------- оглавление страницы: подсветка текущего раздела ---------- */
  var tocLinks = Array.prototype.slice.call(document.querySelectorAll('.toc a[href^="#"]'));
  if (tocLinks.length && 'IntersectionObserver' in window) {
    var map = {};
    tocLinks.forEach(function (a) { map[a.getAttribute('href').slice(1)] = a; });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting && map[en.target.id]) {
          tocLinks.forEach(function (a) { a.classList.remove('on'); });
          map[en.target.id].classList.add('on');
        }
      });
    }, { rootMargin: '-30% 0px -60% 0px' });
    Object.keys(map).forEach(function (id) { var s = document.getElementById(id); if (s) io.observe(s); });
  }

  /* ---------- схема главной: линии «что куда переехало» ---------- */
  document.querySelectorAll('.scheme').forEach(function (wrap) {
    var svg = wrap.querySelector('svg.links');
    if (!svg) return;
    var NS = 'http://www.w3.org/2000/svg';
    var olds = Array.prototype.slice.call(wrap.querySelectorAll('.blk[data-to]'));
    function colorOf(el) { return getComputedStyle(el).getPropertyValue('--c').trim() || '#888'; }
    function draw() {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      if (getComputedStyle(svg).display === 'none') return;
      var box = wrap.getBoundingClientRect();
      svg.setAttribute('viewBox', '0 0 ' + box.width + ' ' + box.height);
      olds.forEach(function (o) {
        var r1 = o.getBoundingClientRect();
        o.getAttribute('data-to').split(/\s+/).forEach(function (t) {
          var dashed = t.slice(-1) === '~';
          var id = dashed ? t.slice(0, -1) : t;
          var n = document.getElementById(id);
          if (!n) return;
          var c = colorOf(n);
          var r2 = n.getBoundingClientRect();
          var x1 = r1.right - box.left, y1 = r1.top + Math.min(r1.height / 2, 24) - box.top;
          var x2 = r2.left - box.left, y2 = r2.top + Math.min(r2.height / 2, 24) - box.top;
          var dx = (x2 - x1) * 0.5;
          var p = document.createElementNS(NS, 'path');
          p.setAttribute('d', 'M' + x1 + ',' + y1 + ' C' + (x1 + dx) + ',' + y1 + ' ' + (x2 - dx) + ',' + y2 + ' ' + x2 + ',' + y2);
          p.setAttribute('stroke', c);
          if (dashed) p.setAttribute('class', 'dash');
          p.setAttribute('data-a', o.id); p.setAttribute('data-b', id);
          svg.appendChild(p);
          [[x1, y1], [x2, y2]].forEach(function (pt) {
            var ci = document.createElementNS(NS, 'circle');
            ci.setAttribute('cx', pt[0]); ci.setAttribute('cy', pt[1]); ci.setAttribute('r', '3');
            ci.setAttribute('fill', c);
            svg.appendChild(ci);
          });
        });
      });
    }
    function hl(card) {
      if (getComputedStyle(svg).display === 'none') return;
      var rel = {}; rel[card.id] = 1;
      svg.querySelectorAll('path').forEach(function (p) {
        var on = p.getAttribute('data-a') === card.id || p.getAttribute('data-b') === card.id;
        p.classList.toggle('on', on);
        if (on) { rel[p.getAttribute('data-a')] = 1; rel[p.getAttribute('data-b')] = 1; }
      });
      wrap.querySelectorAll('.blk').forEach(function (b) { b.classList.toggle('on', !!rel[b.id]); });
      wrap.classList.add('hl');
    }
    function clear() {
      wrap.classList.remove('hl');
      wrap.querySelectorAll('.on').forEach(function (e) { e.classList.remove('on'); });
    }
    wrap.querySelectorAll('.blk[id]').forEach(function (b) {
      if (!b.hasAttribute('tabindex')) b.setAttribute('tabindex', '0');
      b.addEventListener('mouseenter', function () { hl(b); });
      b.addEventListener('mouseleave', clear);
      b.addEventListener('focus', function () { hl(b); });
      b.addEventListener('blur', clear);
    });
    var raf;
    function later() { cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); }
    window.addEventListener('resize', later);
    window.addEventListener('load', later);
    if ('ResizeObserver' in window) new ResizeObserver(later).observe(wrap);
    document.addEventListener('report:filtered', later);
    draw();
  });
})();
