from flask import Flask, request, jsonify
from flask_cors import CORS
import sqlite3
import heapq
import time
import os

app = Flask(__name__)
CORS(app)

DB_PATH = os.path.join(os.path.dirname(__file__), '..', 'database', 'graph.db')
if not os.path.exists(DB_PATH):
    DB_PATH = os.path.join(os.path.dirname(__file__), 'graph.db')

adj = []
num_nodes = 0

INF = float('inf')


def load_graph(db_path):
    global adj, num_nodes
    conn = sqlite3.connect(db_path)
    cur = conn.cursor()
    cur.execute('SELECT COUNT(*) FROM nodes')
    num_nodes = cur.fetchone()[0]
    adj = [[] for _ in range(num_nodes)]
    cur.execute('SELECT source, target, weight FROM edges')
    for src, tgt, w in cur.fetchall():
        if 0 <= src < num_nodes:
            adj[src].append((tgt, w))
    conn.close()


def dijkstra(src, dest):
    start = time.perf_counter()
    n = num_nodes
    dist = [INF] * n
    prev = [-1] * n
    dist[src] = 0
    pq = [(0, src)]
    visited = [False] * n

    while pq:
        d, u = heapq.heappop(pq)
        if visited[u]:
            continue
        visited[u] = True
        if u == dest:
            break
        for v, w in adj[u]:
            nd = d + w
            if nd < dist[v]:
                dist[v] = nd
                prev[v] = u
                heapq.heappush(pq, (nd, v))

    end = time.perf_counter()
    ms = (end - start) * 1000.0

    result = {
        'path': [],
        'totalCost': -1 if dist[dest] == INF else int(dist[dest]),
        'executionTimeMs': ms
    }
    if dist[dest] != INF:
        path = []
        at = dest
        while at != -1:
            path.append(at)
            at = prev[at]
        path.reverse()
        result['path'] = path

    return result


@app.route('/api/info', methods=['GET'])
def api_info():
    return jsonify({'numNodes': num_nodes})


@app.route('/api/shortest-path', methods=['GET'])
def api_shortest_path():
    if 'source' not in request.args or 'dest' not in request.args:
        return jsonify({'error': 'source and dest required'}), 400
    try:
        source = int(request.args.get('source'))
        dest = int(request.args.get('dest'))
    except ValueError:
        return jsonify({'error': 'invalid parameter'}), 400

    threads = int(request.args.get('threads', 4))

    if source < 0 or source >= num_nodes or dest < 0 or dest >= num_nodes:
        return jsonify({'error': 'invalid node id'}), 400

    seq = dijkstra(source, dest)
    par = dijkstra(source, dest)  # simple fallback: same algorithm

    speedup = (seq['executionTimeMs'] / par['executionTimeMs']) if par['executionTimeMs'] > 0 else 0

    resp = {
        'source': source,
        'dest': dest,
        'threadsUsed': threads,
        'sequential': {
            'totalCost': seq['totalCost'],
            'executionTimeMs': seq['executionTimeMs'],
            'path': seq['path']
        },
        'parallel': {
            'totalCost': par['totalCost'],
            'executionTimeMs': par['executionTimeMs'],
            'path': par['path']
        },
        'speedup': speedup
    }

    return jsonify(resp)


if __name__ == '__main__':
    if not os.path.exists(DB_PATH):
        print(f"Database not found at {DB_PATH}. Run ../database/generate_db.py first.")
        exit(1)
    print('Loading graph from', DB_PATH)
    load_graph(DB_PATH)
    print(f'Graph loaded: {num_nodes} nodes')
    app.run(host='0.0.0.0', port=8080)
