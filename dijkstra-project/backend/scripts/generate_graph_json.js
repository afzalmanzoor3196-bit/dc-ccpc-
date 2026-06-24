const fs = require('fs');
const path = require('path');

const NUM_NODES = 5000;
const EDGES_PER_NODE = 4; // ~20000 edges

const OUT_PATH = path.join(__dirname, '..', 'graph.json');

function generate() {
  const adj = Array.from({ length: NUM_NODES }, () => []);
  for (let i = 0; i < NUM_NODES; i++) {
    const j = (i + 1) % NUM_NODES;
    let w = Math.floor(Math.random() * 50) + 1;
    adj[i].push([j, w]);
    adj[j].push([i, w]);

    for (let k = 0; k < EDGES_PER_NODE - 1; k++) {
      const target = Math.floor(Math.random() * NUM_NODES);
      if (target !== i) {
        w = Math.floor(Math.random() * 100) + 1;
        adj[i].push([target, w]);
      }
    }
  }

  const out = { numNodes: NUM_NODES, adj };
  fs.writeFileSync(OUT_PATH, JSON.stringify(out));
  console.log('Generated graph.json at', OUT_PATH);
}

generate();
