#include "dijkstra.h"
#include <limits>
#include <algorithm>
#include <omp.h>
#include <chrono>

const long INF = std::numeric_limits<long>::max();

Graph::Graph(int n) : numNodes(n), adj(n) {}

void Graph::addEdge(int u, int v, int w) {
    if (u >= 0 && u < numNodes && v >= 0 && v < numNodes) {
        adj[u].push_back({v, w});
    }
}

// ---------------- SEQUENTIAL DIJKSTRA ----------------
DijkstraResult Graph::sequentialDijkstra(int src, int dest) {
    auto start = std::chrono::high_resolution_clock::now();

    std::vector<long> dist(numNodes, INF);
    std::vector<int> prev(numNodes, -1);
    std::vector<bool> visited(numNodes, false);

    dist[src] = 0;

    for (int iter = 0; iter < numNodes; iter++) {
        int u = -1;
        long best = INF;

        // Find min unvisited node (O(V))
        for (int i = 0; i < numNodes; i++) {
            if (!visited[i] && dist[i] < best) {
                best = dist[i];
                u = i;
            }
        }

        if (u == -1) break;
        visited[u] = true;
        if (u == dest) break;

        for (const auto& e : adj[u]) {
            if (!visited[e.target] && dist[u] != INF &&
                dist[u] + e.weight < dist[e.target]) {
                dist[e.target] = dist[u] + e.weight;
                prev[e.target] = u;
            }
        }
    }

    auto end = std::chrono::high_resolution_clock::now();
    double ms = std::chrono::duration<double, std::milli>(end - start).count();

    DijkstraResult result;
    result.totalCost = dist[dest];
    result.executionTimeMs = ms;

    if (dist[dest] != INF) {
        std::vector<int> path;
        for (int at = dest; at != -1; at = prev[at]) path.push_back(at);
        std::reverse(path.begin(), path.end());
        result.path = path;
    }

    return result;
}

// ---------------- PARALLEL DIJKSTRA (OpenMP) ----------------
// Parallelizes the "find minimum unvisited node" step and the
// "relax neighbors" step using #pragma omp parallel for.
DijkstraResult Graph::parallelDijkstra(int src, int dest, int numThreads) {
    auto start = std::chrono::high_resolution_clock::now();

    omp_set_num_threads(numThreads);

    std::vector<long> dist(numNodes, INF);
    std::vector<int> prev(numNodes, -1);
    std::vector<bool> visited(numNodes, false);

    dist[src] = 0;

    for (int iter = 0; iter < numNodes; iter++) {
        int u = -1;
        long best = INF;

        // Parallel min-finding using local minima + critical merge
        #pragma omp parallel
        {
            int localU = -1;
            long localBest = INF;

            #pragma omp for nowait
            for (int i = 0; i < numNodes; i++) {
                if (!visited[i] && dist[i] < localBest) {
                    localBest = dist[i];
                    localU = i;
                }
            }

            #pragma omp critical
            {
                if (localBest < best) {
                    best = localBest;
                    u = localU;
                }
            }
        }

        if (u == -1) break;
        visited[u] = true;
        if (u == dest) break;

        // Parallel relaxation of neighbors
        int degree = (int)adj[u].size();
        #pragma omp parallel for schedule(dynamic)
        for (int k = 0; k < degree; k++) {
            const Edge& e = adj[u][k];
            if (!visited[e.target] && dist[u] != INF) {
                long newDist = dist[u] + e.weight;
                #pragma omp critical
                {
                    if (newDist < dist[e.target]) {
                        dist[e.target] = newDist;
                        prev[e.target] = u;
                    }
                }
            }
        }
    }

    auto end = std::chrono::high_resolution_clock::now();
    double ms = std::chrono::duration<double, std::milli>(end - start).count();

    DijkstraResult result;
    result.totalCost = dist[dest];
    result.executionTimeMs = ms;

    if (dist[dest] != INF) {
        std::vector<int> path;
        for (int at = dest; at != -1; at = prev[at]) path.push_back(at);
        std::reverse(path.begin(), path.end());
        result.path = path;
    }

    return result;
}
