#pragma once
#include <vector>
#include <string>

struct Edge {
    int target;
    int weight;
};

struct DijkstraResult {
    std::vector<int> path;
    long totalCost;
    double executionTimeMs;
};

class Graph {
public:
    int numNodes;
    std::vector<std::vector<Edge>> adj;

    Graph(int n);
    void addEdge(int u, int v, int w);

    DijkstraResult sequentialDijkstra(int src, int dest);
    DijkstraResult parallelDijkstra(int src, int dest, int numThreads);
};
