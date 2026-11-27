(function () {
  'use strict';

  // ---------- pipeline animation (visual only) ----------
  var STAGES = 5;
  var RUN_MS = 7000;   // one trip along the rail
  var PAUSE_MS = 1200; // hold on "Live" before looping
  var rail = document.getElementById('rail');
  var stations = Array.prototype.slice.call(rail.querySelectorAll('li'));
  var courier = document.getElementById('courier');
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Station centres sit at 10%, 30%, 50%, 70%, 90% of the rail width.
  function render(progress) {
    var active = Math.min(STAGES - 1, Math.floor(progress * STAGES));
    stations.forEach(function (li, i) {
      li.classList.toggle('done', i < active || progress >= 1);
      li.classList.toggle('active', i === active && progress < 1);
    });
    courier.style.left = (10 + progress * 80) + '%';
  }

  function animate(ts, startTs) {
    var start = startTs === undefined ? ts : startTs;
    var cycle = RUN_MS + PAUSE_MS;
    var p = ((ts - start) % cycle) / RUN_MS;
    render(Math.min(p, 1));
    requestAnimationFrame(function (next) { animate(next, start); });
  }

  if (reduceMotion) {
    render(1);
  } else {
    requestAnimationFrame(function (ts) { animate(ts); });
  }

  // ---------- real data ----------
  var pill = document.getElementById('pill');
  var MAX_SAMPLES = 40;
  var samples = []; // { ms: number|null }

  function setPill(kind, text) {
    pill.className = 'pill ' + kind;
    pill.textContent = text;
  }

  function setText(id, text) {
    document.getElementById(id).textContent = text;
  }

  function formatDate(iso) {
    var t = Date.parse(iso);
    return isNaN(t) ? '–' : new Date(t).toLocaleString();
  }

  function loadStatus() {
    return fetch('/api/status', { cache: 'no-store' })
      .then(function (res) { return res.json(); })
      .then(function (data) {
        setText('version', (data.version || 'dev').slice(0, 7));
        setText('built', formatDate(data.buildTime));
        setText('uptime', data.uptime || '–');
        if (data.db && data.db.status === 'ok') {
          setText('db', 'OK · ' + data.db.latencyMs + ' ms');
          setText('visits', Number(data.visits).toLocaleString());
        } else {
          setText('db', 'Down');
        }
      })
      .catch(function () {
        setText('db', 'unknown');
      });
  }

  // Heartbeat: time a request to /health from the visitor's browser.
  function ping() {
    var t0 = performance.now();
    return fetch('/health', { cache: 'no-store' })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        var ms = Math.round(performance.now() - t0);
        record({ ms: ms });
        setPill('live', 'Live · ' + ms + ' ms');
      })
      .catch(function () {
        record({ ms: null });
        setPill('down', 'Unreachable');
      });
  }

  function record(sample) {
    samples.push(sample);
    if (samples.length > MAX_SAMPLES) samples.shift();
    drawChart();
    updateStats();
  }

  function updateStats() {
    var ok = samples.filter(function (s) { return s.ms !== null; });
    var failed = samples.length - ok.length;
    var last = samples[samples.length - 1];
    var avg = ok.length
      ? Math.round(ok.reduce(function (sum, s) { return sum + s.ms; }, 0) / ok.length)
      : null;
    setText('s-last', last && last.ms !== null ? last.ms + ' ms' : 'down');
    setText('s-avg', avg === null ? '–' : avg + ' ms');
    setText('s-count', String(samples.length));
    setText('s-fail', String(failed));
  }

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var W = 600, H = 120, PAD = 10;

  function drawChart() {
    var svg = document.getElementById('spark');
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    if (!samples.length) return;

    var values = samples.map(function (s) { return s.ms; }).filter(function (v) { return v !== null; });
    var top = Math.max(100, Math.max.apply(null, values.concat([0])));
    var step = samples.length > 1 ? (W - 2 * PAD) / (MAX_SAMPLES - 1) : 0;
    var offset = W - PAD - step * (samples.length - 1); // newest sample sits on the right

    var points = [];
    samples.forEach(function (s, i) {
      var x = offset + i * step;
      if (s.ms === null) {
        var dot = document.createElementNS(SVG_NS, 'circle');
        dot.setAttribute('cx', x);
        dot.setAttribute('cy', H - PAD);
        dot.setAttribute('r', 4);
        dot.setAttribute('fill', '#ff5c6c');
        svg.appendChild(dot);
      } else {
        var y = H - PAD - (s.ms / top) * (H - 2 * PAD);
        points.push(x.toFixed(1) + ',' + y.toFixed(1));
      }
    });

    if (points.length > 1) {
      var line = document.createElementNS(SVG_NS, 'polyline');
      line.setAttribute('points', points.join(' '));
      line.setAttribute('fill', 'none');
      line.setAttribute('stroke', '#3ddc97');
      line.setAttribute('stroke-width', '2.5');
      line.setAttribute('stroke-linejoin', 'round');
      line.setAttribute('vector-effect', 'non-scaling-stroke');
      svg.appendChild(line);
    }
  }

  loadStatus();
  ping();
  setInterval(ping, 15000);
})();
