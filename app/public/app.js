function setText(id, text) {
  document.getElementById(id).textContent = text;
}

function setBadge(kind, text) {
  document.getElementById('badge').className = 'badge ' + kind;
  setText('badge-text', text);
}

async function load() {
  try {
    const res = await fetch('/api/status', { cache: 'no-store' });
    const data = await res.json();
    setText('version', (data.version || 'dev').slice(0, 7));
    const built = Date.parse(data.buildTime);
    setText('built', isNaN(built) ? '–' : new Date(built).toLocaleString());
    setText('uptime', data.uptime || '–');
    if (data.db && data.db.status === 'ok') {
      setText('db', 'OK · ' + data.db.latencyMs + ' ms');
      setText('visits', Number(data.visits).toLocaleString());
      setBadge('ok', 'All systems live');
    } else {
      setText('db', 'Down');
      setBadge('bad', 'Database issue');
    }
  } catch (err) {
    setBadge('bad', 'Cannot reach server');
  }
}

load();
