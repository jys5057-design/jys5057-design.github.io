
window.C = (function () {
  function $(id){ return document.getElementById(id); }
  function num(id, def){
    var el = $(id); if (!el) return def || 0;
    var v = parseFloat(String(el.value).replace(/,/g, '').trim());
    return isFinite(v) ? v : (def || 0);
  }
  function fmt(n){
    if (!isFinite(n)) return '0';
    var r = Math.round(n);
    var neg = r < 0 ? '-' : ''; r = Math.abs(r);
    return neg + String(r).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  function won(n){ return fmt(n) + '원'; }
  function clamp(x, a, b){ return Math.min(b, Math.max(a, x)); }
  function floor10(x){ return Math.floor(x / 10) * 10; }
  function on(ids, fn){
    ids.forEach(function (id) {
      var el = $(id);
      if (el) { el.addEventListener('input', fn); el.addEventListener('change', fn); }
    });
    fn();
  }
  function set(id, txt){ var el = $(id); if (el) el.textContent = txt; }
  function setHTML(id, html){ var el = $(id); if (el) el.innerHTML = html; }
  function val(id){ var el = $(id); return el ? el.value : ''; }
  function parseDate(s){
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
    if (!m) return null;
    return new Date(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10));
  }
  function days(a, b){ return Math.round((b - a) / 86400000); }
  function addMonths(d, n){
    var y = d.getFullYear(), m = d.getMonth() + n, day = d.getDate();
    var nd = new Date(y, m, 1);
    var last = new Date(nd.getFullYear(), nd.getMonth() + 1, 0).getDate();
    return new Date(nd.getFullYear(), nd.getMonth(), Math.min(day, last));
  }
  function pad(n){ return (n < 10 ? '0' : '') + n; }
  function iso(d){ return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  return { $: $, num: num, fmt: fmt, won: won, clamp: clamp, floor10: floor10,
    on: on, set: set, setHTML: setHTML, val: val, parseDate: parseDate,
    days: days, addMonths: addMonths, iso: iso };
})();
