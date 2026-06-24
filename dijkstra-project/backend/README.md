# Backend Setup Instructions

## 1. Download Required Dependencies

Place these files in this `backend/` folder (download manually, NOT included here):

| File | Source |
|---|---|
| `httplib.h` | https://github.com/yhirose/cpp-httplib (raw httplib.h) |
| `json.hpp` | https://github.com/nlohmann/json (single_include/nlohmann/json.hpp) |
| `sqlite3.h` + `sqlite3.c` | https://www.sqlite.org/download.html (sqlite-amalgamation zip) |

## 2. Generate the Database

From the `database/` folder:
```bash
cd ../database
python generate_db.py
```

This creates `graph.db`. Copy it into the `backend/` folder:
```bash
cp graph.db ../backend/
```

## 3. Compile (Terminal in VS Code, inside backend/ folder)

### Linux / Mac:
```bash
g++ -std=c++17 -fopenmp -O2 main.cpp dijkstra.cpp sqlite3.c -o server -lpthread
./server
```

### Windows (MinGW / MSYS2):
```bash
g++ -std=c++17 -fopenmp -O2 main.cpp dijkstra.cpp sqlite3.c -o server.exe -lpthread -lws2_32
server.exe
```

Or press `Ctrl+Shift+B` in VS Code (uses `.vscode/tasks.json`).

## 4. Expected Output
```
Graph loaded: 5000 nodes
Server running on http://localhost:8080
```

## API Endpoints

- `GET /api/info` → returns `{ "numNodes": 5000 }`
- `GET /api/shortest-path?source=0&dest=4999&threads=4` → returns sequential vs parallel results
