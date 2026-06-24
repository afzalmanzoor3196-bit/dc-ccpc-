const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());

const DB_FILE = path.join(__dirname, '..', 'database', 'graph.db');
let graph = null;
let numNodes = 0;

function loadFromSqlite(dbFile) {
  // Simple CSV-like loader using sqlite3 CLI isn't reliable on Windows here,
  // so we'll parse the database by reading a pre-generated JSON file if present.
  const jsonFile = path.join(__dirname, 'graph.json');
  if (fs.existsSync(jsonFile)) {
    const data = JSON.parse(fs.readFileSync(jsonFile, 'utf8'));
    numNodes = data.numNodes;
    graph = data.adj;
    return true;
  }
  return false;
}

function generateFromDatabaseFallback() {
  // If sqlite3 is not available, look for database/graph.db and try to extract
  // edges via sqlite3 package — but to avoid native deps here, we'll fail cleanly.
  return false;
}

function loadGraph() {
  if (loadFromSqlite(DB_FILE)) return true;
  if (generateFromDatabaseFallback()) return true;
  return false;
}

function dijkstra(src, dest) {
  const INF = Number.POSITIVE_INFINITY;
  const dist = new Array(numNodes).fill(INF);
  const prev = new Array(numNodes).fill(-1);
  const visited = new Array(numNodes).fill(false);
  dist[src] = 0;

  // Min-heap using simple array (inefficient but okay for small tests)
  const pq = [{node: src, dist: 0}];
  while (pq.length) {
    pq.sort((a,b)=>a.dist-b.dist);
    const cur = pq.shift();
    const u = cur.node;
    if (visited[u]) continue;
    visited[u] = true;
    if (u === dest) break;
    const neighbors = graph[u] || [];
    for (const [v,w] of neighbors) {
      const nd = dist[u] + w;
      if (nd < dist[v]) {
        dist[v] = nd;
        prev[v] = u;
        pq.push({node: v, dist: nd});
      }
    }
  }

  const path = [];
  if (dist[dest] === INF) return { path: [], totalCost: -1, executionTimeMs: 0 };
  for (let at = dest; at !== -1; at = prev[at]) path.push(at);
  path.reverse();
  return { path, totalCost: dist[dest], executionTimeMs: 0 };
}

app.get('/api/info', (req, res) => {
  if (!graph) return res.status(500).json({ error: 'graph not loaded' });
  res.json({ numNodes });
});

app.get('/api/shortest-path', (req, res) => {
  if (!graph) return res.status(500).json({ error: 'graph not loaded' });
  const source = parseInt(req.query.source);
  const dest = parseInt(req.query.dest);
  if (isNaN(source) || isNaN(dest)) return res.status(400).json({ error: 'invalid params' });
  if (source < 0 || source >= numNodes || dest < 0 || dest >= numNodes) return res.status(400).json({ error: 'invalid node id' });

  const seq = dijkstra(source, dest);
  const par = dijkstra(source, dest);

  res.json({ source, dest, threadsUsed: 1, sequential: seq, parallel: par, speedup: 1 });
});

if (!loadGraph()) {
  console.error('No graph found. Please run ../database/generate_db.py or provide backend/graph.json');
  process.exit(1);
}

app.listen(8080, () => {
  console.log('Server running on http://localhost:8080');
});
