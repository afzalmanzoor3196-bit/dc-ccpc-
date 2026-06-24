const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, '..', '..', 'database', 'graph.db');
const OUT_PATH = path.join(__dirname, '..', 'graph.json');

if (!fs.existsSync(DB_PATH)) {
  console.error('Database not found at', DB_PATH);
  process.exit(1);
}

const db = new Database(DB_PATH, { readonly: true });
const numNodes = db.prepare('SELECT COUNT(*) as c FROM nodes').get().c;
const rows = db.prepare('SELECT source, target, weight FROM edges').all();

const adj = Array.from({ length: numNodes }, () => []);
for (const r of rows) {
  const s = r.source;
  if (s >= 0 && s < numNodes) adj[s].push([r.target, r.weight]);
}

const out = { numNodes, adj };
fs.writeFileSync(OUT_PATH, JSON.stringify(out));
console.log('Exported graph to', OUT_PATH);
