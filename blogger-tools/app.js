/* =========================================================================
   90초 블로거툴 — app.js
   1) Pipe3Core : 순수 로직(썸네일 배치 계산, TSV 파싱, HTML 표 생성) — 단위 테스트 대상
   2) 화면 제어 : 캔버스 그리기, 표 편집기, 복사/다운로드, 저장
   외부 라이브러리·서버·네트워크 요청 없음.
   ========================================================================= */
(function () {
  'use strict';

  /* =======================================================================
     코어
     ======================================================================= */

  var RATIOS = [
    { id: '16x9', label: '16:9', w: 1200, h: 675, note: '티스토리·유튜브' },
    { id: 'og', label: '1200×630', w: 1200, h: 630, note: 'OG·X·스레드' },
    { id: '1x1', label: '1:1', w: 1080, h: 1080, note: '인스타·네이버' }
  ];

  var PRESETS = [
    {
      id: 'navyGold', label: '딥네이비 골드',
      bg: ['#0a1a33', '#16325f'],
      title: '#ffffff', sub: '#c3d2ec', accent: '#e6b34a',
      badgeBg: '#e6b34a', badgeText: '#12203a', brandText: '#ffffff'
    },
    {
      id: 'modernWhite', label: '모던 화이트',
      bg: ['#ffffff', '#eef3fb'],
      title: '#101f3c', sub: '#55627d', accent: '#1f56d6',
      badgeBg: '#1f56d6', badgeText: '#ffffff', brandText: '#101f3c'
    },
    {
      id: 'emerald', label: '에메랄드 경제',
      bg: ['#04382f', '#0a6b55'],
      title: '#ffffff', sub: '#bfe6d9', accent: '#6ee7b7',
      badgeBg: '#6ee7b7', badgeText: '#04382f', brandText: '#ffffff'
    },
    {
      id: 'cream', label: '크림 베이지',
      bg: ['#fbf4e6', '#f0dfc0'],
      title: '#3b2f1e', sub: '#7a6a52', accent: '#b5731f',
      badgeBg: '#b5731f', badgeText: '#fff6e8', brandText: '#3b2f1e'
    },
    {
      id: 'darkRed', label: '다크 레드',
      bg: ['#2a0a12', '#521323'],
      title: '#ffffff', sub: '#f2c6cd', accent: '#ff7b7b',
      badgeBg: '#ff7b7b', badgeText: '#2a0a12', brandText: '#ffffff'
    },
    {
      id: 'softBlue', label: '소프트 블루',
      bg: ['#eaf2ff', '#cfe0ff'],
      title: '#0e2a5c', sub: '#47608c', accent: '#2563eb',
      badgeBg: '#2563eb', badgeText: '#ffffff', brandText: '#0e2a5c'
    }
  ];

  var TABLE_THEMES = [
    {
      id: 'navy', label: '딥네이비',
      headBg: '#12305c', headText: '#ffffff', accent: '#2f6bd8',
      border: '#dbe3f0', highlightHead: '#0a2244', highlightCell: '#eef4ff',
      firstColBg: '#f5f8fd'
    },
    {
      id: 'emerald', label: '에메랄드',
      headBg: '#0d6b52', headText: '#ffffff', accent: '#10b981',
      border: '#d6ece4', highlightHead: '#07493a', highlightCell: '#eafaf3',
      firstColBg: '#f3fbf7'
    },
    {
      id: 'charcoal', label: '차콜',
      headBg: '#2b3444', headText: '#ffffff', accent: '#94a3b8',
      border: '#e2e8f0', highlightHead: '#1b2331', highlightCell: '#f1f5f9',
      firstColBg: '#f7f9fc'
    },
    {
      id: 'clay', label: '테라코타',
      headBg: '#8a3b2a', headText: '#ffffff', accent: '#d97757',
      border: '#f0ded7', highlightHead: '#6b2c1f', highlightCell: '#fdf1ec',
      firstColBg: '#fdf8f6'
    }
  ];

  function clamp(n, lo, hi) {
    n = Number(n);
    if (!isFinite(n)) return lo;
    return n < lo ? lo : (n > hi ? hi : n);
  }

  function getRatio(id) {
    for (var i = 0; i < RATIOS.length; i++) if (RATIOS[i].id === id) return RATIOS[i];
    return RATIOS[0];
  }

  function getPreset(id) {
    for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) return PRESETS[i];
    return PRESETS[0];
  }

  function getTheme(id) {
    for (var i = 0; i < TABLE_THEMES.length; i++) if (TABLE_THEMES[i].id === id) return TABLE_THEMES[i];
    return TABLE_THEMES[0];
  }

  function hexToRgb(hex) {
    var s = String(hex == null ? '' : hex).trim().replace(/^#/, '');
    if (s.length === 3) s = s.charAt(0) + s.charAt(0) + s.charAt(1) + s.charAt(1) + s.charAt(2) + s.charAt(2);
    if (!/^[0-9a-fA-F]{6}$/.test(s)) return [0, 0, 0];
    return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
  }

  function rgba(hex, alpha) {
    var c = hexToRgb(hex);
    return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + alpha + ')';
  }

  function isLight(hex) {
    var c = hexToRgb(hex);
    return (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255 > 0.62;
  }

  /* ---- 제목 배치 -------------------------------------------------------- */

  /**
   * 주어진 측정 함수로 폭에 맞춰 줄을 나눈다.
   * measure(str) -> px
   */
  function wrapByMeasure(text, maxWidth, measure) {
    var out = [];
    var src = String(text == null ? '' : text).replace(/\r\n?/g, '\n');
    if (!src.trim()) return out;
    var paras = src.split('\n');
    var width = Math.max(1, Number(maxWidth) || 0);

    for (var p = 0; p < paras.length; p++) {
      var para = paras[p].replace(/\s+$/, '');
      if (!para.trim()) { out.push(''); continue; }
      var words = para.trim().split(/\s+/);
      var line = '';
      for (var i = 0; i < words.length; i++) {
        var word = words[i];
        var cand = line ? line + ' ' + word : word;
        if (measure(cand) <= width) { line = cand; continue; }
        if (line) { out.push(line); line = ''; }
        if (measure(word) > width) {
          // 단어 하나가 폭보다 길면 글자 단위로 자른다(긴 URL·한글 붙여쓰기 대응)
          var chunk = '';
          for (var c = 0; c < word.length; c++) {
            if (chunk && measure(chunk + word.charAt(c)) > width) { out.push(chunk); chunk = ''; }
            chunk += word.charAt(c);
          }
          line = chunk;
        } else {
          line = word;
        }
      }
      if (line) out.push(line);
      if (!line && !out.length) out.push('');
    }
    return out;
  }

  function truncateToWidth(text, maxWidth, measure) {
    var t = String(text == null ? '' : text);
    if (measure(t + '…') <= maxWidth) return t + '…';
    while (t.length > 1 && measure(t + '…') > maxWidth) t = t.slice(0, -1);
    return t.replace(/[\s·,\-]+$/, '') + '…';
  }

  /**
   * 제목을 최대 maxLines 줄로 배치하고, 넘치면 글자를 줄인 뒤 말줄임표로 자른다.
   * opts: { mode:'auto'|'manual', maxWidth, maxLines, baseSize, minSize, measure }
   * measure(str, size) -> px
   */
  function layoutTitle(title, opts) {
    var o = opts || {};
    var mode = o.mode === 'manual' ? 'manual' : 'auto';
    var maxWidth = Math.max(20, Number(o.maxWidth) || 400);
    var maxLines = Math.max(1, Number(o.maxLines) || 2);
    var base = Math.max(8, Math.round(Number(o.baseSize) || 80));
    var min = clamp(o.minSize || Math.round(base * 0.55), 8, base);
    var measure = typeof o.measure === 'function' ? o.measure : function (str) { return String(str).length * base * 0.55; };
    var text = String(title == null ? '' : title).replace(/\r\n?/g, '\n');
    var size = base;
    var lines = [];
    var truncated = false;

    function m(str, s) { return measure(str, s); }

    if (!text.trim()) {
      return { size: base, lines: [], truncated: false };
    }

    if (mode === 'manual') {
      var raw = text.split('\n').map(function (s) { return s.trim(); }).filter(function (s) { return s.length > 0; });
      var step = Math.max(1, Math.round(base * 0.04));
      while (size > min && raw.some(function (l) { return m(l, size) > maxWidth; })) {
        size = Math.max(min, size - step);
      }
      lines = raw.slice(0, maxLines);
      if (raw.length > maxLines) truncated = true;
      lines = lines.map(function (l) {
        return m(l, size) > maxWidth ? truncateToWidth(l, maxWidth, function (s) { return m(s, size); }) : l;
      });
    } else {
      var stepA = Math.max(1, Math.round(base * 0.04));
      var guard = 0;
      while (guard++ < 40) {
        lines = wrapByMeasure(text, maxWidth, function (s) { return m(s, size); });
        if (lines.length <= maxLines) break;
        if (size <= min) break;
        size = Math.max(min, size - stepA);
      }
      if (lines.length > maxLines) {
        lines = lines.slice(0, maxLines);
        lines[maxLines - 1] = truncateToWidth(lines[maxLines - 1], maxWidth, function (s) { return m(s, size); });
        truncated = true;
      }
    }

    return { size: size, lines: lines, truncated: truncated };
  }

  /* ---- 썸네일 치수 ------------------------------------------------------ */

  function thumbMetrics(w, h) {
    w = Math.max(200, Number(w) || 1200);
    h = Math.max(200, Number(h) || 675);
    return {
      w: w,
      h: h,
      margin: Math.round(w * 0.072),
      gap: Math.round(w * 0.03),
      badgeSize: Math.round(w * 0.0205),
      titleBase: Math.round(w * 0.078),
      titleMin: Math.round(w * 0.046),
      subSize: Math.round(w * 0.0255),
      brandSize: Math.round(w * 0.0235),
      barWidth: Math.max(5, Math.round(w * 0.0055)),
      radius: Math.round(w * 0.012)
    };
  }

  /* ---- 시트(TSV/CSV) 파싱 ----------------------------------------------- */

  function parseDelimited(text, delim) {
    var s = String(text == null ? '' : text).replace(/\r\n?/g, '\n');
    var rows = [];
    var row = [];
    var cell = '';
    var i = 0;
    var inQuotes = false;

    while (i < s.length) {
      var ch = s.charAt(i);
      if (inQuotes) {
        if (ch === '"') {
          if (s.charAt(i + 1) === '"') { cell += '"'; i += 2; continue; }
          inQuotes = false; i += 1; continue;
        }
        cell += ch; i += 1; continue;
      }
      if (ch === '"' && cell === '') { inQuotes = true; i += 1; continue; }
      if (ch === delim) { row.push(cell); cell = ''; i += 1; continue; }
      if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; i += 1; continue; }
      cell += ch; i += 1;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }

    while (rows.length && rows[rows.length - 1].every(function (c) { return String(c).trim() === ''; })) {
      rows.pop();
    }
    return rows;
  }

  function parseSheet(text) {
    var s = String(text == null ? '' : text).replace(/\r\n?/g, '\n');
    if (!s.trim()) return { grid: [], delimiter: 'tab' };
    var firstLine = s.split('\n')[0];
    var tabs = (firstLine.match(/\t/g) || []).length;
    var commas = (firstLine.match(/,/g) || []).length;
    var delim = tabs > 0 ? '\t' : (commas > 0 ? ',' : '\t');
    return {
      grid: parseDelimited(s, delim),
      delimiter: delim === '\t' ? 'tab' : 'comma'
    };
  }

  function normalizeGrid(grid, minRows, minCols) {
    minRows = Math.max(1, Number(minRows) || 2);
    minCols = Math.max(1, Number(minCols) || 2);
    var src = Array.isArray(grid) ? grid : [];
    var cols = minCols;
    var rows = [];
    var r, c;
    for (r = 0; r < src.length; r++) {
      var row = Array.isArray(src[r]) ? src[r] : [src[r]];
      if (row.length > cols) cols = row.length;
      rows.push(row);
    }
    while (rows.length < minRows) rows.push([]);
    var out = [];
    for (r = 0; r < rows.length; r++) {
      var line = [];
      for (c = 0; c < cols; c++) {
        var v = rows[r][c];
        line.push(v == null ? '' : String(v));
      }
      out.push(line);
    }
    return out;
  }

  function addRow(grid, at) {
    var g = normalizeGrid(grid, 2, 2);
    var cols = g[0].length;
    var empty = [];
    for (var c = 0; c < cols; c++) empty.push('');
    var idx = (at == null || at < 0 || at > g.length) ? g.length : at;
    g.splice(idx, 0, empty);
    return g;
  }

  function removeRow(grid, at) {
    var g = normalizeGrid(grid, 2, 2);
    if (g.length <= 2) return g;
    var idx = clamp(at, 1, g.length - 1);
    g.splice(idx, 1);
    return g;
  }

  function addCol(grid, at) {
    var g = normalizeGrid(grid, 2, 2);
    var cols = g[0].length;
    var idx = (at == null || at < 0 || at > cols) ? cols : at;
    for (var r = 0; r < g.length; r++) g[r].splice(idx, 0, '');
    return g;
  }

  function removeCol(grid, at) {
    var g = normalizeGrid(grid, 2, 2);
    var cols = g[0].length;
    if (cols <= 2) return g;
    var idx = clamp(at, 0, cols - 1);
    for (var r = 0; r < g.length; r++) g[r].splice(idx, 1);
    return g;
  }

  /* ---- 숫자 판별 -------------------------------------------------------- */

  function detectNumeric(value) {
    var s = String(value == null ? '' : value).trim();
    if (!s) return false;
    s = s.replace(/[−–—]/g, '-').replace(/\u00a0/g, ' ');
    s = s.replace(/^[\$₩￦]\s*/, '');
    s = s.replace(/\s*(원|%|개|건|명|회|점|배|주|일|년|월)$/, '');
    s = s.replace(/,/g, '').trim();
    if (/^\([-+]?\d+(\.\d+)?\)$/.test(s)) return true;
    return /^[-+]?\d+(\.\d+)?$/.test(s);
  }

  /* ---- HTML 생성 -------------------------------------------------------- */

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function cellHTML(value) {
    var s = escapeHtml(String(value == null ? '' : value).replace(/\r\n?/g, '\n').replace(/^\n+|\n+$/g, ''));
    if (!s) return '&nbsp;';
    return s.replace(/\n/g, '<br>');
  }

  function buildTableHTML(cfg) {
    cfg = cfg || {};
    var grid = normalizeGrid(cfg.grid || [], 2, 2);
    var theme = getTheme(cfg.theme);
    var hl = typeof cfg.highlightCol === 'number' ? cfg.highlightCol : -1;
    var numeric = !!cfg.numericAlign;
    var zebra = cfg.zebra !== false;
    var firstColBold = cfg.firstColBold !== false;
    var caption = String(cfg.caption == null ? '' : cfg.caption).trim();
    var cols = grid[0].length;
    var minWidth = Math.round(Math.max(320, Math.min(760, 96 + cols * 130)));
    var font = "'Malgun Gothic','Apple SD Gothic Neo','Noto Sans KR',-apple-system,BlinkMacSystemFont,sans-serif";
    var out = [];
    var r, c;

    out.push('<!-- 90초 블로거툴로 만든 비교표 -->');
    out.push('<div style="width:100%;margin:20px 0;overflow-x:auto;-webkit-overflow-scrolling:touch;">');
    out.push('<table style="width:100%;min-width:' + minWidth + 'px;border-collapse:collapse;border:1px solid ' +
      theme.border + ';background:#ffffff;font-family:' + font +
      ';font-size:15px;line-height:1.6;color:#1f2937;word-break:keep-all;">');

    if (caption) {
      out.push('<caption style="caption-side:top;text-align:left;padding:0 0 8px;font-size:13px;font-weight:600;color:#64748b;">' +
        escapeHtml(caption) + '</caption>');
    }

    out.push('<thead><tr>');
    for (c = 0; c < cols; c++) {
      var isHl = c === hl;
      var thStyle = [
        'padding:12px 14px',
        'background:' + (isHl ? theme.highlightHead : theme.headBg),
        'color:' + theme.headText,
        'font-weight:700',
        'font-size:15px',
        'text-align:left',
        'border-bottom:2px solid ' + theme.accent,
        'white-space:nowrap',
        'word-break:keep-all'
      ].join(';');
      out.push('<th scope="col" style="' + thStyle + ';">' + cellHTML(grid[0][c]) + '</th>');
    }
    out.push('</tr></thead>');
    out.push('<tbody>');

    for (r = 1; r < grid.length; r++) {
      out.push('<tr>');
      var rowBg = (zebra && r % 2 === 0) ? '#f8fafc' : '#ffffff';
      for (c = 0; c < cols; c++) {
        var val = grid[r][c];
        var highlight = c === hl;
        var firstCol = c === 0;
        var align = (numeric && !firstCol && detectNumeric(val)) ? 'right' : 'left';
        var bg = highlight ? theme.highlightCell : (firstCol && firstColBold ? theme.firstColBg : rowBg);
        var style = [
          'padding:11px 14px',
          'border-top:1px solid ' + theme.border,
          'background:' + bg,
          'text-align:' + align,
          'vertical-align:top',
          'font-size:15px',
          'line-height:1.6',
          'word-break:keep-all',
          'overflow-wrap:anywhere'
        ];
        if (highlight) style.push('font-weight:600');
        if (firstCol) style.push('font-weight:600');
        if (align === 'right') style.push('white-space:nowrap', 'font-variant-numeric:tabular-nums');
        out.push('<td' + (firstCol ? ' scope="row"' : '') + ' style="' + style.join(';') + ';">' + cellHTML(val) + '</td>');
      }
      out.push('</tr>');
    }

    out.push('</tbody>');
    out.push('</table>');
    out.push('</div>');
    return out.join('\n');
  }

  function buildMarkdown(cfg) {
    cfg = cfg || {};
    var grid = normalizeGrid(cfg.grid || [], 2, 2);
    var out = [];
    var caption = String(cfg.caption == null ? '' : cfg.caption).trim();
    function esc(v) {
      return String(v == null ? '' : v).replace(/\|/g, '\\|').replace(/\r?\n/g, '<br>').trim() || ' ';
    }
    if (caption) { out.push('**' + caption + '**'); out.push(''); }
    var cols = grid[0].length;
    var head = [];
    var sep = [];
    for (var c = 0; c < cols; c++) { head.push(esc(grid[0][c])); sep.push('---'); }
    out.push('| ' + head.join(' | ') + ' |');
    out.push('| ' + sep.join(' | ') + ' |');
    for (var r = 1; r < grid.length; r++) {
      var line = [];
      for (var k = 0; k < cols; k++) line.push(esc(grid[r][k]));
      out.push('| ' + line.join(' | ') + ' |');
    }
    return out.join('\n');
  }

  function buildTSV(grid) {
    return normalizeGrid(grid, 2, 2).map(function (row) {
      return row.map(function (v) { return String(v == null ? '' : v).replace(/\r?\n/g, ' '); }).join('\t');
    }).join('\n');
  }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function fileName(state, type, date) {
    var ratio = getRatio(state && state.ratio);
    var d = (date instanceof Date && !isNaN(date.getTime())) ? date : new Date();
    var stamp = d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
    var ext = (type === 'jpg' || type === 'jpeg' || type === 'image/jpeg') ? 'jpg' : 'png';
    return 'thumbnail-' + ratio.w + 'x' + ratio.h + '-' + stamp + '.' + ext;
  }

  var Core = {
    RATIOS: RATIOS,
    PRESETS: PRESETS,
    TABLE_THEMES: TABLE_THEMES,
    clamp: clamp,
    getRatio: getRatio,
    getPreset: getPreset,
    getTheme: getTheme,
    hexToRgb: hexToRgb,
    rgba: rgba,
    isLight: isLight,
    wrapByMeasure: wrapByMeasure,
    truncateToWidth: truncateToWidth,
    layoutTitle: layoutTitle,
    thumbMetrics: thumbMetrics,
    parseDelimited: parseDelimited,
    parseSheet: parseSheet,
    normalizeGrid: normalizeGrid,
    addRow: addRow,
    removeRow: removeRow,
    addCol: addCol,
    removeCol: removeCol,
    detectNumeric: detectNumeric,
    escapeHtml: escapeHtml,
    buildTableHTML: buildTableHTML,
    buildMarkdown: buildMarkdown,
    buildTSV: buildTSV,
    fileName: fileName
  };

  if (typeof window !== 'undefined') {
    window.Pipe3Core = Core;
  } else if (typeof globalThis !== 'undefined') {
    globalThis.Pipe3Core = Core;
  }

  /* =======================================================================
     화면 제어
     ======================================================================= */
  if (typeof document === 'undefined') return;

  var FONT_STACK = '"Pretendard","Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic","맑은 고딕",sans-serif';
  var STORE_KEY = 'pipe3.state.v1';
  var SAMPLE_TITLES = [
    { badge: '2026년 기준', title: '미국주식 양도소득세\n연 250만 원 공제 계산법', sub: '초과분 22% · 5월 신고' },
    { badge: '3분 정리', title: '연금저축·IRP\n연말정산 세액공제', sub: '최대 900만 원 납입' },
    { badge: '무료 PDF', title: '퇴직금 계산\n3가지 체크리스트', sub: '평균임금 · 근속연수 · 지급기한' }
  ];

  var DEFAULT_THUMB = {
    ratio: '16x9',
    preset: 'navyGold',
    bg: 'gradient',
    badge: '2026년 기준',
    title: '미국주식 양도소득세\n연 250만 원 공제 계산법',
    sub: '초과분 22% · 5월 신고',
    brand: '90초 스피드경제',
    align: 'left',
    mode: 'auto'
  };

  var DEFAULT_GRID = [
    ['구분', 'ISA', '연금저축·IRP', '일반 계좌'],
    ['세액공제 한도(만 원)', '0', '900', '0'],
    ['과세 방식', '비과세·분리과세', '과세이연', '배당 15.4%'],
    ['중도 인출', '가능(불이익)', '가능(제한)', '자유'],
    ['추천 대상', '단기 자금', '노후 준비', '직접 투자']
  ];

  var DEFAULT_TABLE = {
    grid: DEFAULT_GRID,
    theme: 'navy',
    highlightCol: 1,
    numericAlign: true,
    zebra: true,
    firstColBold: true,
    caption: '',
    view: 'mobile'
  };

  var state = {
    thumb: Object.assign({}, DEFAULT_THUMB),
    table: { grid: DEFAULT_GRID.map(function (r) { return r.slice(); }) }
  };
  Object.assign(state.table, DEFAULT_TABLE, { grid: DEFAULT_GRID.map(function (r) { return r.slice(); }) });

  var toastTimer = null;
  var saveTimer = null;
  var canvas = null;
  var ctx = null;
  var currentPreviewHTML = '';
  var els = {};

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function loadState() {
    try {
      var raw = window.localStorage && window.localStorage.getItem(STORE_KEY);
      if (!raw) return;
      var saved = JSON.parse(raw);
      if (saved && saved.thumb) Object.assign(state.thumb, saved.thumb);
      if (saved && saved.table) {
        if (Array.isArray(saved.table.grid) && saved.table.grid.length) state.table.grid = saved.table.grid;
        ['theme', 'highlightCol', 'numericAlign', 'zebra', 'firstColBold', 'caption', 'view'].forEach(function (k) {
          if (saved.table[k] !== undefined) state.table[k] = saved.table[k];
        });
      }
    } catch (e) { /* 저장값이 깨져 있으면 기본값으로 시작 */ }
    state.table.grid = Core.normalizeGrid(state.table.grid, 2, 2);
    if (state.table.highlightCol >= state.table.grid[0].length) state.table.highlightCol = -1;
  }

  function saveState() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      try {
        if (window.localStorage) window.localStorage.setItem(STORE_KEY, JSON.stringify(state));
      } catch (e) { /* 저장 공간이 없으면 무시 */ }
    }, 300);
  }

  function toast(message) {
    var el = els.toast;
    if (!el) return;
    el.textContent = message;
    el.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 2600);
  }

  /* ---- 테마 ------------------------------------------------------------- */
  function initTheme() {
    var saved = null;
    try { saved = window.localStorage && window.localStorage.getItem('pipe3.theme'); } catch (e) {}
    var prefersDark = false;
    try { prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches; } catch (e) {}
    var theme = saved || (prefersDark ? 'dark' : 'light');
    applyTheme(theme);
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    var btn = els.themeToggle;
    if (btn) {
      var dark = theme === 'dark';
      btn.setAttribute('aria-pressed', dark ? 'true' : 'false');
      btn.setAttribute('title', dark ? '라이트 모드로 전환' : '다크 모드로 전환');
      if (els.themeIcon) els.themeIcon.textContent = dark ? '☀' : '☾';
    }
  }

  /* ---- 탭 --------------------------------------------------------------- */
  function switchTab(id, focus) {
    var n = String(id) === '2' ? '2' : '1';
    $$('.tab').forEach(function (tab) {
      var on = tab.getAttribute('data-tab') === n;
      tab.classList.toggle('is-on', on);
      tab.setAttribute('aria-selected', on ? 'true' : 'false');
      tab.tabIndex = on ? 0 : -1;
      if (on && focus) tab.focus();
    });
    $$('.panel').forEach(function (panel) {
      panel.hidden = panel.id !== 'panel-' + n;
    });
    if (n === '1' && canvas) drawThumb();
    if (n === '2') renderPreview();
    if (history && history.replaceState) history.replaceState(null, '', '#tab' + n);
  }

  /* =======================================================================
     도구 1 · 썸네일
     ======================================================================= */
  function measureFactory(size, weight) {
    return function (str, s) {
      var px = s || size;
      ctx.font = (weight || 700) + ' ' + px + 'px ' + FONT_STACK;
      return ctx.measureText(str).width;
    };
  }

  function roundRect(c, x, y, w, h, r) {
    var rr = Math.min(r, h / 2, w / 2);
    c.beginPath();
    c.moveTo(x + rr, y);
    c.arcTo(x + w, y, x + w, y + h, rr);
    c.arcTo(x + w, y + h, x, y + h, rr);
    c.arcTo(x, y + h, x, y, rr);
    c.arcTo(x, y, x + w, y, rr);
    c.closePath();
  }

  function drawThumb() {
    if (!canvas || !ctx) return;
    var t = state.thumb;
    var ratio = Core.getRatio(t.ratio);
    var preset = Core.getPreset(t.preset);
    var w = ratio.w;
    var h = ratio.h;
    var M = Core.thumbMetrics(w, h);
    var margin = M.margin;

    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    ctx.clearRect(0, 0, w, h);

    // 배경
    if (t.bg === 'solid') {
      ctx.fillStyle = preset.bg[0];
      ctx.fillRect(0, 0, w, h);
    } else {
      var grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, preset.bg[0]);
      grad.addColorStop(1, preset.bg[1]);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }

    // 은은한 빛
    var glowR = w * 0.62;
    var glow = ctx.createRadialGradient(w * 0.86, h * 0.1, 0, w * 0.86, h * 0.1, glowR);
    glow.addColorStop(0, Core.rgba(preset.accent, 0.22));
    glow.addColorStop(1, Core.rgba(preset.accent, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    // 가운데 정렬 여부
    var centered = t.align === 'center';

    // 뱃지
    var badge = String(t.badge || '').trim();
    var badgeBottom = margin;
    var textTopStart = margin + M.gap;

    if (badge) {
      var badgeMeasure = measureFactory(M.badgeSize, 700);
      var bText = badge;
      var maxBadgeW = w - margin * 2;
      if (badgeMeasure(bText, M.badgeSize) > maxBadgeW - M.badgeSize * 2) {
        bText = Core.truncateToWidth(bText, maxBadgeW - M.badgeSize * 2, function (s) { return badgeMeasure(s, M.badgeSize); });
      }
      var bw = badgeMeasure(bText, M.badgeSize) + M.badgeSize * 1.6;
      var bh = Math.round(M.badgeSize * 1.9);
      var bx = centered ? (w - bw) / 2 : margin;
      ctx.fillStyle = preset.badgeBg;
      roundRect(ctx, bx, margin, bw, bh, bh / 2);
      ctx.fill();
      ctx.font = '700 ' + M.badgeSize + 'px ' + FONT_STACK;
      ctx.fillStyle = preset.badgeText;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillText(bText, bx + M.badgeSize * 0.8, margin + bh / 2 + 1);
      badgeBottom = margin + bh;
      textTopStart = badgeBottom + M.gap;
    }

    // 제목/부제목 자리 계산
    var titleMaxW = w - margin * 2 - (centered ? 0 : Math.round(w * 0.022));
    var titleTextX = centered ? w / 2 : margin + Math.round(w * 0.022);
    var subText = String(t.sub || '').trim();
    var subMeasure = measureFactory(M.subSize, 500);
    var subLines = [];
    if (subText) {
      subLines = Core.wrapByMeasure(subText, w - margin * 2, function (s) { return subMeasure(s, M.subSize); });
      if (subLines.length > 2) {
        subLines = subLines.slice(0, 2);
        subLines[1] = Core.truncateToWidth(subLines[1], w - margin * 2, function (s) { return subMeasure(s, M.subSize); });
      }
    }
    var subLineH = Math.round(M.subSize * 1.45);
    var subGap = Math.round(M.subSize * 0.85);
    var subH = subLines.length ? subLines.length * subLineH : 0;

    // 브랜드 바닥선
    var brand = String(t.brand || '').trim();
    var brandH = brand ? Math.round(M.brandSize * 1.3) : 0;
    var dividerY = h - margin - brandH - Math.round(h * 0.045);

    var regionTop = textTopStart;
    var regionBottom = dividerY - Math.round(M.gap * 0.8);
    var availForTitle = Math.max(40, regionBottom - regionTop - (subLines.length ? subH + subGap : 0));

    var base = M.titleBase;
    var lay = null;
    for (var guard = 0; guard < 16; guard++) {
      lay = Core.layoutTitle(t.title, {
        mode: t.mode,
        maxWidth: titleMaxW,
        maxLines: 2,
        baseSize: base,
        minSize: M.titleMin,
        measure: measureFactory(base, 800)
      });
      // measureFactory 는 base 로 폰트를 만들지만 layoutTitle 이 size 를 넘겨주므로 크기별로 측정된다.
      var nLines = Math.max(1, lay.lines.length);
      if (nLines * lay.size * 1.2 <= availForTitle || base <= M.titleMin) break;
      base = Math.max(M.titleMin, Math.round(base * 0.94));
    }

    var titleLineH = lay.size * 1.2;
    var titleH = lay.lines.length * titleLineH;
    var blockH = titleH + (subLines.length ? subGap + subH : 0);
    var blockTop = regionTop + Math.max(0, (regionBottom - regionTop - blockH) / 2);

    // 장식선
    ctx.fillStyle = preset.accent;
    if (centered) {
      var lineW = Math.round(w * 0.055);
      ctx.fillRect((w - lineW) / 2, blockTop - Math.round(h * 0.035), lineW, Math.max(4, Math.round(h * 0.006)));
    } else {
      ctx.fillRect(margin, blockTop + 2, M.barWidth, Math.max(12, titleH - 4));
    }

    // 제목
    ctx.textAlign = centered ? 'center' : 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = preset.title;
    ctx.font = '800 ' + lay.size + 'px ' + FONT_STACK;
    for (var i = 0; i < lay.lines.length; i++) {
      ctx.fillText(lay.lines[i], titleTextX, blockTop + i * titleLineH);
    }

    // 부제목
    if (subLines.length) {
      var subTop = blockTop + titleH + subGap;
      ctx.fillStyle = preset.sub;
      ctx.font = '500 ' + M.subSize + 'px ' + FONT_STACK;
      for (var k = 0; k < subLines.length; k++) {
        ctx.fillText(subLines[k], centered ? w / 2 : titleTextX, subTop + k * subLineH);
      }
    }

    // 구분선 + 브랜드
    ctx.strokeStyle = Core.rgba(preset.accent, 0.42);
    ctx.lineWidth = Math.max(1, Math.round(w * 0.0012));
    ctx.beginPath();
    ctx.moveTo(margin, dividerY);
    ctx.lineTo(w - margin, dividerY);
    ctx.stroke();

    if (brand) {
      var brandY = dividerY + Math.round(h * 0.028);
      ctx.fillStyle = preset.accent;
      var sq = Math.round(M.brandSize * 0.62);
      ctx.fillRect(centered ? (w - measureFactory(M.brandSize, 700)(brand, M.brandSize) - sq - 10) / 2 : margin, brandY + Math.round(M.brandSize * 0.22), sq, sq);
      ctx.fillStyle = preset.brandText;
      ctx.font = '700 ' + M.brandSize + 'px ' + FONT_STACK;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      var brandTextX = centered
        ? (w - ctx.measureText(brand).width + sq + 10) / 2
        : margin + sq + 10;
      ctx.fillText(brand, brandTextX, brandY);
    }

    // 미리보기 안내
    var meta = els.thumbMeta;
    if (meta) {
      meta.textContent = ratio.w + '×' + ratio.h + ' · ' + ratio.note +
        (lay.truncated ? ' · 제목이 길어 끝을 줄였습니다' : '') +
        ' · 미리보기는 화면 폭에 맞춰 줄어들고, 저장은 원본 크기로 됩니다.';
    }
  }

  function syncThumbButtons() {
    $$('[data-ratio]').forEach(function (b) {
      var on = b.getAttribute('data-ratio') === state.thumb.ratio;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    $$('[data-preset]').forEach(function (b) {
      var on = b.getAttribute('data-preset') === state.thumb.preset;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    $$('[data-bg]').forEach(function (b) {
      var on = b.getAttribute('data-bg') === state.thumb.bg;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    $$('[data-align]').forEach(function (b) {
      var on = b.getAttribute('data-align') === state.thumb.align;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    $$('[data-mode]').forEach(function (b) {
      var on = b.getAttribute('data-mode') === state.thumb.mode;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if (els.titleHint) {
      els.titleHint.textContent = state.thumb.mode === 'manual'
        ? '수동 줄바꿈: 엔터로 줄을 나눕니다. 두 줄까지만 표시되고, 세 줄째부터는 표시되지 않습니다.'
        : '자동 줄바꿈: 폭에 맞춰 2줄로 나눕니다. 줄을 직접 바꾸려면 아래 ‘수동’을 고르세요.';
    }
  }

  function syncThumbInputs() {
    if (els.tbBadge) els.tbBadge.value = state.thumb.badge;
    if (els.tbTitle) els.tbTitle.value = state.thumb.title;
    if (els.tbSub) els.tbSub.value = state.thumb.sub;
    if (els.tbBrand) els.tbBrand.value = state.thumb.brand;
  }

  function clearCanvasPending() {
    if (canvas && canvas.getContext) {
      var c = canvas.getContext('2d');
      c.clearRect(0, 0, canvas.width, canvas.height);
    }
  }

  function downloadThumb(kind) {
    if (!canvas) return;
    var name = Core.fileName(state.thumb, kind);
    var mime = kind === 'jpg' ? 'image/jpeg' : 'image/png';
    var trigger = function (href) {
      var a = document.createElement('a');
      a.href = href;
      a.download = name;
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    };
    if (canvas.toBlob) {
      canvas.toBlob(function (blob) {
        if (!blob) {
          try { trigger(canvas.toDataURL(mime, 0.92)); toast('이미지를 저장했습니다: ' + name); }
          catch (e) { toast('이 브라우저에서는 저장이 막혔습니다. 이미지를 길게 눌러 저장해 주세요.'); }
          return;
        }
        var url = URL.createObjectURL(blob);
        trigger(url);
        setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
        toast('저장했습니다: ' + name);
      }, mime, 0.92);
    } else {
      try { trigger(canvas.toDataURL(mime, 0.92)); toast('저장했습니다: ' + name); }
      catch (e) { toast('이 브라우저에서는 저장이 막혔습니다.'); }
    }
  }

  function bindThumb() {
    if (els.formThumb) {
      els.formThumb.addEventListener('submit', function (ev) { ev.preventDefault(); });
    }
    if (els.tbBadge) {
      els.tbBadge.addEventListener('input', function () { state.thumb.badge = this.value; drawThumb(); saveState(); });
    }
    if (els.tbTitle) {
      els.tbTitle.addEventListener('input', function () { state.thumb.title = this.value; drawThumb(); saveState(); });
    }
    if (els.tbSub) {
      els.tbSub.addEventListener('input', function () { state.thumb.sub = this.value; drawThumb(); saveState(); });
    }
    if (els.tbBrand) {
      els.tbBrand.addEventListener('input', function () { state.thumb.brand = this.value; drawThumb(); saveState(); });
    }

    function pick(attr, key) {
      $$('[' + attr + ']').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.thumb[key] = btn.getAttribute(attr);
          syncThumbButtons();
          drawThumb();
          saveState();
        });
      });
    }
    pick('data-ratio', 'ratio');
    pick('data-preset', 'preset');
    pick('data-bg', 'bg');
    pick('data-align', 'align');
    pick('data-mode', 'mode');

    if (els.dlPng) els.dlPng.addEventListener('click', function () { downloadThumb('png'); });
    if (els.dlJpg) els.dlJpg.addEventListener('click', function () { downloadThumb('jpg'); });
    if (els.fillSample) {
      els.fillSample.addEventListener('click', function () {
        var sample = SAMPLE_TITLES[Math.floor(Math.random() * SAMPLE_TITLES.length)];
        state.thumb.badge = sample.badge;
        state.thumb.title = sample.title;
        state.thumb.sub = sample.sub;
        syncThumbInputs();
        drawThumb();
        saveState();
        toast('예시 문구를 넣었습니다. 자유롭게 고쳐 쓰세요.');
      });
    }
  }

  /* =======================================================================
     도구 2 · 비교표
     ======================================================================= */
  function renderTableEditor() {
    var grid = state.table.grid;
    var cols = grid[0].length;
    var html = ['<table>', '<thead><tr>'];
    var c, r;
    for (c = 0; c < cols; c++) {
      html.push('<th><span class="cell-wrap">' +
        '<input class="cell-input" data-r="0" data-c="' + c + '" value="' + Core.escapeHtml(grid[0][c]) +
        '" aria-label="' + (c + 1) + '열 머리글" spellcheck="false">' +
        '<button type="button" class="del" data-del-col="' + c + '" title="' + (c + 1) + '열 삭제" aria-label="' + (c + 1) + '열 삭제">×</button>' +
        '</span></th>');
    }
    html.push('<th class="op" aria-label="행 삭제 열"></th></tr></thead><tbody>');
    for (r = 1; r < grid.length; r++) {
      html.push('<tr>');
      for (c = 0; c < cols; c++) {
        html.push('<td><input class="cell-input" data-r="' + r + '" data-c="' + c + '" value="' +
          Core.escapeHtml(grid[r][c]) + '" aria-label="' + r + '행 ' + (c + 1) + '열" spellcheck="false"></td>');
      }
      html.push('<td class="op"><button type="button" class="del" data-del-row="' + r + '" title="이 행 삭제" aria-label="' + r + '행 삭제">×</button></td>');
      html.push('</tr>');
    }
    html.push('</tbody></table>');
    if (els.gridEditor) els.gridEditor.innerHTML = html.join('');
    if (els.gridSize) els.gridSize.textContent = cols + '열 × ' + grid.length + '행';
  }

  function renderHighlightSelect() {
    var sel = els.hlCol;
    if (!sel) return;
    var grid = state.table.grid;
    var cols = grid[0].length;
    var hl = state.table.highlightCol;
    var opts = ['<option value="-1">강조 없음</option>'];
    for (var c = 0; c < cols; c++) {
      var head = String(grid[0][c] || '').trim().slice(0, 12);
      opts.push('<option value="' + c + '">' + (c + 1) + '열' + (head ? ' · ' + Core.escapeHtml(head) : '') + '</option>');
    }
    sel.innerHTML = opts.join('');
    if (hl >= cols) { hl = -1; state.table.highlightCol = -1; }
    sel.value = String(hl);
  }

  function renderPreview() {
    var cfg = state.table;
    if (els.tablePreview) {
      currentPreviewHTML = Core.buildTableHTML(cfg);
      els.tablePreview.innerHTML = currentPreviewHTML;
    }
    if (els.htmlOut) els.htmlOut.value = currentPreviewHTML;
    if (els.tableDevice) {
      els.tableDevice.classList.toggle('is-mobile', cfg.view !== 'pc');
      els.tableDevice.classList.toggle('is-pc', cfg.view === 'pc');
    }
    if (els.deviceLabel) els.deviceLabel.textContent = cfg.view === 'pc' ? '넓은 화면' : '375px';
    $$('[data-view]').forEach(function (b) {
      var on = b.getAttribute('data-view') === cfg.view;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function renderTableAll() {
    renderTableEditor();
    renderHighlightSelect();
    renderPreview();
  }

  function setStatus(message, kind) {
    if (!els.tableStatus) return;
    els.tableStatus.textContent = message || '';
    els.tableStatus.classList.remove('is-ok', 'is-error');
    if (kind) els.tableStatus.classList.add(kind === 'error' ? 'is-error' : 'is-ok');
  }

  function applyParsedGrid(grid, delimiter) {
    var normalized = Core.normalizeGrid(grid, 2, 2);
    var rows = normalized.length;
    var cols = normalized[0].length;
    if (rows < 1 || cols < 1) { setStatus('읽을 수 있는 표가 없습니다.', 'error'); return; }
    state.table.grid = normalized;
    if (state.table.highlightCol >= cols) state.table.highlightCol = -1;
    renderTableAll();
    saveState();
    setStatus(cols + '열 × ' + rows + '행 표를 적용했습니다. ' +
      (delimiter === 'comma' ? '쉼표(CSV)로 읽었습니다.' : delimiter === 'html' ? '붙여넣은 표 서식을 읽었습니다.' : '탭(TSV)으로 읽었습니다.') +
      ' 디자인과 강조 열을 골라 HTML을 복사하세요.', 'ok');
  }

  function applyPasteText(text) {
    var parsed = Core.parseSheet(text);
    if (!parsed.grid.length) {
      setStatus('붙여넣은 내용이 비어 있습니다. 엑셀에서 셀을 복사해 다시 붙여넣어 주세요.', 'error');
      return;
    }
    applyParsedGrid(parsed.grid, parsed.delimiter);
  }

  function parseHtmlTable(html) {
    try {
      var doc = new DOMParser().parseFromString(html, 'text/html');
      var table = doc.querySelector('table');
      if (!table) return null;
      var grid = [];
      Array.prototype.forEach.call(table.rows, function (row) {
        var line = [];
        Array.prototype.forEach.call(row.cells, function (cell) {
          var clone = cell.cloneNode(true);
          Array.prototype.forEach.call(clone.querySelectorAll('br'), function (br) {
            if (br.parentNode) br.parentNode.replaceChild(doc.createTextNode('\n'), br);
          });
          line.push(String(clone.textContent || '').replace(/\u00a0/g, ' ').replace(/\n+$/g, '').trim());
        });
        grid.push(line);
      });
      return grid.length ? grid : null;
    } catch (e) {
      return null;
    }
  }

  function copyText(text, okMessage) {
    var done = function () { toast(okMessage); setStatus(okMessage, 'ok'); };
    var fail = function () {
      // 클립보드 권한이 없을 때: 임시 textarea 로 대체
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', 'readonly');
        ta.style.position = 'fixed';
        ta.style.top = '-1000px';
        document.body.appendChild(ta);
        ta.select();
        var ok = document.execCommand && document.execCommand('copy');
        document.body.removeChild(ta);
        if (ok) { done(); return; }
      } catch (e) {}
      setStatus('복사가 막혔습니다. ‘생성된 HTML 코드 보기’를 펼쳐 직접 선택해 복사해 주세요.', 'error');
      toast('복사 권한이 없습니다. 코드를 직접 선택해 복사해 주세요.');
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(fail);
    } else {
      fail();
    }
  }

  function bindTable() {
    if (els.applyPaste) {
      els.applyPaste.addEventListener('click', function () {
        if (!els.pasteBox) return;
        applyPasteText(els.pasteBox.value);
      });
    }
    if (els.clearPaste) {
      els.clearPaste.addEventListener('click', function () {
        if (els.pasteBox) { els.pasteBox.value = ''; els.pasteBox.focus(); }
        setStatus('');
      });
    }
    if (els.pasteBox) {
      els.pasteBox.addEventListener('paste', function (ev) {
        var cd = ev.clipboardData;
        if (!cd) return;
        var text = cd.getData('text/plain') || '';
        var html = cd.getData('text/html') || '';
        // 탭이 없고 HTML 표가 있으면 표 구조를 그대로 읽는다(엑셀·구글시트·웹 표).
        if (text.indexOf('\t') === -1 && html) {
          var grid = parseHtmlTable(html);
          if (grid && grid.length) {
            ev.preventDefault();
            els.pasteBox.value = text;
            applyParsedGrid(grid, 'html');
            return;
          }
        }
        if (text) {
          ev.preventDefault();
          els.pasteBox.value = text;
          applyPasteText(text);
        }
      });
    }

    function structural(id, fn, message) {
      var btn = els[id];
      if (!btn) return;
      btn.addEventListener('click', function () {
        state.table.grid = fn(state.table.grid);
        if (state.table.highlightCol >= state.table.grid[0].length) state.table.highlightCol = -1;
        renderTableAll();
        saveState();
        setStatus(message, 'ok');
      });
    }
    structural('addRow', function (g) { return Core.addRow(g); }, '행을 아래에 추가했습니다.');
    structural('delRow', function (g) { return Core.removeRow(g, g.length - 1); }, '마지막 행을 삭제했습니다. (최소 2행 유지)');
    structural('addCol', function (g) { return Core.addCol(g); }, '오른쪽에 열을 추가했습니다.');
    structural('delCol', function (g) { return Core.removeCol(g, g[0].length - 1); }, '마지막 열을 삭제했습니다. (최소 2열 유지)');

    if (els.gridEditor) {
      els.gridEditor.addEventListener('input', function (ev) {
        var input = ev.target;
        if (!input || !input.classList || !input.classList.contains('cell-input')) return;
        var r = parseInt(input.getAttribute('data-r'), 10);
        var c = parseInt(input.getAttribute('data-c'), 10);
        if (isNaN(r) || isNaN(c) || !state.table.grid[r]) return;
        state.table.grid[r][c] = input.value;
        renderPreview();
        saveState();
      });
      els.gridEditor.addEventListener('click', function (ev) {
        var btn = ev.target;
        if (!btn || !btn.getAttribute) return;
        var delCol = btn.getAttribute('data-del-col');
        var delRow = btn.getAttribute('data-del-row');
        if (delCol !== null) {
          var ci = parseInt(delCol, 10);
          state.table.grid = Core.removeCol(state.table.grid, ci);
          if (state.table.highlightCol === ci) state.table.highlightCol = -1;
          else if (state.table.highlightCol > ci) state.table.highlightCol -= 1;
          renderTableAll(); saveState();
          setStatus('열을 삭제했습니다. (최소 2열 유지)', 'ok');
        } else if (delRow !== null) {
          var ri = parseInt(delRow, 10);
          state.table.grid = Core.removeRow(state.table.grid, ri);
          renderTableAll(); saveState();
          setStatus('행을 삭제했습니다. (최소 2행 유지)', 'ok');
        }
      });
    }

    $$('[data-theme]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.table.theme = btn.getAttribute('data-theme');
        $$('[data-theme]').forEach(function (b) {
          var on = b.getAttribute('data-theme') === state.table.theme;
          b.classList.toggle('is-on', on);
          b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        renderPreview();
        saveState();
      });
    });

    if (els.hlCol) {
      els.hlCol.addEventListener('change', function () {
        state.table.highlightCol = parseInt(this.value, 10);
        if (isNaN(state.table.highlightCol)) state.table.highlightCol = -1;
        renderPreview();
        saveState();
      });
    }
    if (els.tblCaption) {
      els.tblCaption.addEventListener('input', function () {
        state.table.caption = this.value;
        renderPreview();
        saveState();
      });
    }
    [['optNumeric', 'numericAlign'], ['optZebra', 'zebra'], ['optFirstCol', 'firstColBold']].forEach(function (pair) {
      var el = els[pair[0]];
      if (!el) return;
      el.addEventListener('change', function () {
        state.table[pair[1]] = el.checked;
        renderPreview();
        saveState();
      });
    });

    $$('[data-view]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.table.view = btn.getAttribute('data-view');
        renderPreview();
        saveState();
      });
    });

    if (els.copyHtml) {
      els.copyHtml.addEventListener('click', function () {
        copyText(Core.buildTableHTML(state.table), 'HTML을 복사했습니다. 티스토리 HTML 모드에 붙여넣으세요.');
      });
    }
    if (els.copyMd) {
      els.copyMd.addEventListener('click', function () {
        copyText(Core.buildMarkdown(state.table), '마크다운 표를 복사했습니다.');
      });
    }
  }

  function syncTableInputs() {
    $$('[data-theme]').forEach(function (b) {
      var on = b.getAttribute('data-theme') === state.table.theme;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if (els.tblCaption) els.tblCaption.value = state.table.caption;
    if (els.optNumeric) els.optNumeric.checked = !!state.table.numericAlign;
    if (els.optZebra) els.optZebra.checked = state.table.zebra !== false;
    if (els.optFirstCol) els.optFirstCol.checked = state.table.firstColBold !== false;
  }

  /* =======================================================================
     시작
     ======================================================================= */
  function boot() {
    els = {
      themeToggle: $('#themeToggle'),
      themeIcon: $('#themeIcon'),
      toast: $('#toast'),
      tbBadge: $('#tbBadge'),
      formThumb: $('#formThumb'),
      tbTitle: $('#tbTitle'),
      tbSub: $('#tbSub'),
      tbBrand: $('#tbBrand'),
      titleHint: $('#titleHint'),
      thumbMeta: $('#thumbMeta'),
      dlPng: $('#dlPng'),
      dlJpg: $('#dlJpg'),
      fillSample: $('#fillSample'),
      pasteBox: $('#pasteBox'),
      applyPaste: $('#applyPaste'),
      clearPaste: $('#clearPaste'),
      gridEditor: $('#gridEditor'),
      gridSize: $('#gridSize'),
      hlCol: $('#hlCol'),
      tblCaption: $('#tblCaption'),
      optNumeric: $('#optNumeric'),
      optZebra: $('#optZebra'),
      optFirstCol: $('#optFirstCol'),
      htmlOut: $('#htmlOut'),
      tablePreview: $('#tablePreview'),
      tableDevice: $('#tableDevice'),
      deviceLabel: $('#deviceLabel'),
      tableStatus: $('#tableStatus'),
      copyHtml: $('#copyHtml'),
      copyMd: $('#copyMd'),
      addRow: $('#addRow'),
      delRow: $('#delRow'),
      addCol: $('#addCol'),
      delCol: $('#delCol'),
      thumbCanvas: $('#thumbCanvas')
    };

    initTheme();
    loadState();

    canvas = els.thumbCanvas;
    if (canvas && canvas.getContext) {
      ctx = canvas.getContext('2d');
    }

    syncThumbInputs();
    syncThumbButtons();
    syncTableInputs();
    bindThumb();
    bindTable();
    renderTableAll();

    if (els.themeToggle) {
      els.themeToggle.addEventListener('click', function () {
        var cur = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        applyTheme(cur);
        try { window.localStorage && window.localStorage.setItem('pipe3.theme', cur); } catch (e) {}
      });
    }

    $$('.tab').forEach(function (tab) {
      tab.addEventListener('click', function () { switchTab(tab.getAttribute('data-tab')); });
      tab.addEventListener('keydown', function (ev) {
        if (ev.key !== 'ArrowRight' && ev.key !== 'ArrowLeft') return;
        ev.preventDefault();
        var next = tab.getAttribute('data-tab') === '1' ? '2' : '1';
        switchTab(next, true);
      });
    });

    $$('[data-goto]').forEach(function (a) {
      a.addEventListener('click', function (ev) {
        ev.preventDefault();
        switchTab(a.getAttribute('data-goto'));
        var panel = $('#panel-' + a.getAttribute('data-goto'));
        if (panel && panel.scrollIntoView) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });

    var hash = String(location.hash || '');
    if (hash === '#tab2') switchTab('2');
    else switchTab('1');

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () { drawThumb(); }).catch(function () {});
    }

    // 캔버스가 처음엔 숨김 상태일 수 있으므로 한 번 더 그린다.
    drawThumb();

    window.addEventListener('resize', function () {
      // 캔버스는 CSS로 줄이므로 다시 그릴 필요가 없고, 폰트 로딩 후만 보정한다.
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
