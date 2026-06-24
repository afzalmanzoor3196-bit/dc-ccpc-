import React, { useState, useEffect } from "react";

const API_BASE = "http://localhost:8080";

export default function App() {
  const [numNodes, setNumNodes] = useState(0);
  const [source, setSource] = useState(0);
  const [dest, setDest] = useState(100);
  const [threads, setThreads] = useState(4);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(`${API_BASE}/api/info`)
      .then((res) => res.json())
      .then((data) => setNumNodes(data.numNodes))
      .catch(() => setError("Could not connect to backend server."));
  }, []);

  const runDijkstra = async () => {
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const res = await fetch(
        `${API_BASE}/api/shortest-path?source=${source}&dest=${dest}&threads=${threads}`
      );
      if (!res.ok) throw new Error("Request failed");
      const data = await res.json();
      setResult(data);
    } catch (err) {
      setError("Failed to fetch shortest path. Is the backend running?");
    } finally {
      setLoading(false);
    }
  };

  // --- Chat state (persisted to localStorage) ---
  const [messages, setMessages] = useState([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("dijkstra_chat_messages");
      if (raw) setMessages(JSON.parse(raw));
    } catch (e) {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("dijkstra_chat_messages", JSON.stringify(messages));
    } catch (e) {
      // ignore
    }
  }, [messages]);

  const sendMessage = (text) => {
    if (!text || text.trim() === "") return;
    const msg = { id: Date.now(), text: text.trim(), time: new Date().toISOString() };
    setMessages((m) => [...m, msg]);
  };

  const clearMessages = () => setMessages([]);

  return (
    <div className="min-h-screen bg-gray-100 p-6">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold text-gray-800 mb-2">
          Parallel Dijkstra Visualizer (OpenMP)
        </h1>
        <p className="text-gray-500 mb-6">
          Graph loaded with <span className="font-semibold">{numNodes}</span> nodes
        </p>

        {/* Input Panel */}
        <div className="bg-white rounded-xl shadow p-6 mb-6 grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Source Node
            </label>
            <input
              type="number"
              min="0"
              max={numNodes - 1}
              value={source}
              onChange={(e) => setSource(Number(e.target.value))}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Destination Node
            </label>
            <input
              type="number"
              min="0"
              max={numNodes - 1}
              value={dest}
              onChange={(e) => setDest(Number(e.target.value))}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              OpenMP Threads
            </label>
            <select
              value={threads}
              onChange={(e) => setThreads(Number(e.target.value))}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {[1, 2, 4, 8, 16].map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end">
            <button
              onClick={runDijkstra}
              disabled={loading}
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 text-white font-semibold rounded-lg px-4 py-2 transition"
            >
              {loading ? "Running..." : "Run Dijkstra"}
            </button>
          </div>
        </div>

        {error && (
          <div className="bg-red-100 text-red-700 px-4 py-3 rounded-lg mb-6">
            {error}
          </div>
        )}

        {/* Results */}
        {result && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <ResultCard
              title="Sequential Execution"
              color="border-red-400"
              data={result.sequential}
            />
            <ResultCard
              title={`Parallel Execution (${result.threadsUsed} threads)`}
              color="border-green-500"
              data={result.parallel}
            />

            <div className="md:col-span-2 bg-white rounded-xl shadow p-6">
              <h2 className="text-xl font-bold text-gray-800 mb-3">
                Performance Comparison
              </h2>
              <div className="grid grid-cols-3 gap-4 text-center">
                <Stat label="Sequential Time" value={`${result.sequential.executionTimeMs.toFixed(3)} ms`} />
                <Stat label="Parallel Time" value={`${result.parallel.executionTimeMs.toFixed(3)} ms`} />
                <Stat
                  label="Speedup"
                  value={`${result.speedup.toFixed(2)}x`}
                  highlight
                />
              </div>

              <div className="mt-4 h-6 w-full bg-gray-200 rounded-full overflow-hidden flex">
                <div
                  className="bg-red-400 flex items-center justify-center text-xs text-white"
                  style={{
                    width: `${Math.min(
                      100,
                      (result.sequential.executionTimeMs /
                        (result.sequential.executionTimeMs + result.parallel.executionTimeMs)) *
                        100
                    )}%`,
                  }}
                >
                  Sequential
                </div>
                <div
                  className="bg-green-500 flex items-center justify-center text-xs text-white"
                  style={{
                    width: `${Math.min(
                      100,
                      (result.parallel.executionTimeMs /
                        (result.sequential.executionTimeMs + result.parallel.executionTimeMs)) *
                        100
                    )}%`,
                  }}
                >
                  Parallel
                </div>
              </div>
            </div>

              <div className="mt-6 md:col-span-2 bg-white rounded-xl shadow p-6">
                <h2 className="text-xl font-bold text-gray-800 mb-3">Graph Visualization</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <h3 className="text-sm font-semibold mb-2">Sequential Path</h3>
                    <GraphView path={result.sequential.path} />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold mb-2">Parallel Path</h3>
                    <GraphView path={result.parallel.path} />
                  </div>
                </div>
              </div>
              
              <div className="md:col-span-2 mt-6 bg-white rounded-xl shadow p-6">
                <h2 className="text-xl font-bold text-gray-800 mb-3">Chat</h2>
                <div className="flex flex-col md:flex-row gap-4">
                  <div className="flex-1">
                    <ChatBox messages={messages} onSend={sendMessage} onClear={clearMessages} />
                  </div>
                </div>
              </div>
          </div>
        )}
      </div>
    </div>
  );
}

function ResultCard({ title, color, data }) {
  return (
    <div className={`bg-white rounded-xl shadow p-6 border-l-4 ${color}`}>
      <h3 className="text-lg font-bold text-gray-800 mb-2">{title}</h3>
      <p className="text-gray-600">
        <span className="font-semibold">Total Cost:</span>{" "}
        {data.totalCost === -1 ? "No path found" : data.totalCost}
      </p>
      <p className="text-gray-600">
        <span className="font-semibold">Execution Time:</span>{" "}
        {data.executionTimeMs.toFixed(4)} ms
      </p>
      <div className="mt-2">
        <span className="font-semibold text-gray-700">Path:</span>
        <div className="max-h-32 overflow-y-auto mt-1 bg-gray-50 rounded p-2 text-sm text-gray-600 break-words">
          {data.path.length > 0 ? data.path.join(" → ") : "—"}
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, highlight }) {
  return (
    <div className={`p-4 rounded-lg ${highlight ? "bg-blue-50" : "bg-gray-50"}`}>
      <div className="text-sm text-gray-500">{label}</div>
      <div
        className={`text-2xl font-bold ${
          highlight ? "text-blue-600" : "text-gray-800"
        }`}
      >
        {value}
      </div>
    </div>
  );
}

function GraphView({ path }) {
  if (!path || path.length === 0) {
    return <div className="text-sm text-gray-600">No path to display</div>;
  }

  const maxDisplay = 200;
  const displayPath = path.slice(0, maxDisplay);
  const omitted = path.length - displayPath.length;
  const spacing = 80;
  const radius = 18;
  const width = Math.max(600, displayPath.length * spacing + 40);
  const height = 140;

  return (
    <div>
      {omitted > 0 && (
        <div className="text-xs text-gray-500 mb-2">
          Showing first {displayPath.length} nodes of {path.length} (omitted {omitted})
        </div>
      )}
      <div className="overflow-x-auto">
        <svg width={width} height={height} className="block">
          {displayPath.map((node, i) => {
            const cx = 20 + i * spacing;
            const cy = 50;
            return (
              <g key={`${node}-${i}`}>
                {i > 0 && (
                  <line
                    x1={cx - spacing}
                    y1={cy}
                    x2={cx}
                    y2={cy}
                    stroke="#e5e7eb"
                    strokeWidth="2"
                  />
                )}
                <circle cx={cx} cy={cy} r={radius} fill="#3b82f6" />
                <text x={cx} y={cy + 5} fontSize="12" fill="#fff" textAnchor="middle" fontWeight="bold">
                  {node}
                </text>
                <text x={cx} y={cy + 40} fontSize="12" fill="#374151" textAnchor="middle">
                  {node}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

function ChatBox({ messages, onSend, onClear }) {
  const [text, setText] = useState("");

  const submit = (e) => {
    e.preventDefault();
    onSend(text);
    setText("");
  };

  return (
    <div className="flex flex-col h-64">
      <div className="flex-1 overflow-y-auto p-3 bg-gray-50 rounded">
        {messages.length === 0 ? (
          <div className="text-sm text-gray-500">No messages yet. Use chat for notes.</div>
        ) : (
          messages.map((m) => (
            <div key={m.id} className="mb-2">
              <div className="text-xs text-gray-400">{new Date(m.time).toLocaleString()}</div>
              <div className="inline-block bg-blue-50 text-gray-800 rounded px-3 py-1 mt-1">{m.text}</div>
            </div>
          ))
        )}
      </div>
      <form onSubmit={submit} className="mt-3 flex gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Type a message..."
          className="flex-1 border border-gray-300 rounded px-3 py-2 focus:outline-none"
        />
        <button type="submit" className="bg-blue-600 text-white px-4 py-2 rounded">Send</button>
        <button type="button" onClick={onClear} className="bg-red-100 text-red-700 px-3 py-2 rounded">Clear</button>
      </form>
    </div>
  );
}
