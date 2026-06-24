#include "httplib.h"
#include "json.hpp"
#include "dijkstra.h"
#include "sqlite3.h"
#include <iostream>
#include <climits>

using json = nlohmann::json;

Graph* loadGraphFromDB(const std::string& dbPath, int& numNodes) {
    sqlite3* db;
    if (sqlite3_open(dbPath.c_str(), &db) != SQLITE_OK) {
        std::cerr << "Cannot open DB: " << sqlite3_errmsg(db) << std::endl;
        exit(1);
    }

    // Get node count
    sqlite3_stmt* stmt;
    sqlite3_prepare_v2(db, "SELECT COUNT(*) FROM nodes", -1, &stmt, nullptr);
    sqlite3_step(stmt);
    numNodes = sqlite3_column_int(stmt, 0);
    sqlite3_finalize(stmt);

    Graph* g = new Graph(numNodes);

    sqlite3_prepare_v2(db, "SELECT source, target, weight FROM edges", -1, &stmt, nullptr);
    while (sqlite3_step(stmt) == SQLITE_ROW) {
        int src = sqlite3_column_int(stmt, 0);
        int tgt = sqlite3_column_int(stmt, 1);
        int w   = sqlite3_column_int(stmt, 2);
        g->addEdge(src, tgt, w);
    }
    sqlite3_finalize(stmt);
    sqlite3_close(db);

    return g;
}

int main() {
    int numNodes;
    Graph* graph = loadGraphFromDB("graph.db", numNodes);
    std::cout << "Graph loaded: " << numNodes << " nodes\n";

    httplib::Server svr;

    // Enable CORS for React frontend
    svr.set_default_headers({
        {"Access-Control-Allow-Origin", "*"},
        {"Access-Control-Allow-Methods", "GET, POST, OPTIONS"},
        {"Access-Control-Allow-Headers", "Content-Type"}
    });

    svr.Options(".*", [](const httplib::Request&, httplib::Response& res) {
        res.status = 200;
    });

    // GET /api/info -> graph metadata
    svr.Get("/api/info", [&](const httplib::Request&, httplib::Response& res) {
        json j;
        j["numNodes"] = numNodes;
        res.set_content(j.dump(), "application/json");
    });

    // GET /api/shortest-path?source=0&dest=4999&threads=4
    svr.Get("/api/shortest-path", [&](const httplib::Request& req, httplib::Response& res) {
        if (!req.has_param("source") || !req.has_param("dest")) {
            res.status = 400;
            res.set_content(R"({"error":"source and dest required"})", "application/json");
            return;
        }

        int source = std::stoi(req.get_param_value("source"));
        int dest   = std::stoi(req.get_param_value("dest"));
        int threads = req.has_param("threads") ? std::stoi(req.get_param_value("threads")) : 4;

        if (source < 0 || source >= numNodes || dest < 0 || dest >= numNodes) {
            res.status = 400;
            res.set_content(R"({"error":"invalid node id"})", "application/json");
            return;
        }

        DijkstraResult seq = graph->sequentialDijkstra(source, dest);
        DijkstraResult par = graph->parallelDijkstra(source, dest, threads);

        json j;
        j["source"] = source;
        j["dest"] = dest;
        j["threadsUsed"] = threads;

        j["sequential"]["totalCost"] = (seq.totalCost == LONG_MAX) ? -1 : seq.totalCost;
        j["sequential"]["executionTimeMs"] = seq.executionTimeMs;
        j["sequential"]["path"] = seq.path;

        j["parallel"]["totalCost"] = (par.totalCost == LONG_MAX) ? -1 : par.totalCost;
        j["parallel"]["executionTimeMs"] = par.executionTimeMs;
        j["parallel"]["path"] = par.path;

        double speedup = (par.executionTimeMs > 0)
            ? seq.executionTimeMs / par.executionTimeMs
            : 0;
        j["speedup"] = speedup;

        res.set_content(j.dump(), "application/json");
    });

    std::cout << "Server running on http://localhost:8080\n";
    svr.listen("0.0.0.0", 8080);

    delete graph;
    return 0;
}
