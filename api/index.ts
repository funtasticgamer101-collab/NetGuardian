import express from "express";

interface Connection {
  id: string;
  ip: string;
  port: number;
  protocol: string;
  status: "Allowed" | "Blocked" | "Monitored";
  threatLevel: "Low" | "Medium" | "High" | "Critical";
  country: string;
  city: string;
  lat: number;
  lng: number;
  timestamp: number;
  targetService: string;
  threatDetails?: string;
}

const connections: Connection[] = [];

// Helper to generate random IP
const randomIP = () => Array.from({ length: 4 }, () => Math.floor(Math.random() * 256)).join(".");
const randomString = (arr: string[]) => arr[Math.floor(Math.random() * arr.length)];
const generateId = () => Math.random().toString(36).substr(2, 9);

function generateSimulatedConnection(): Connection {
  const isThreat = Math.random() < 0.3;
  const threatLevel = isThreat 
    ? randomString(["Medium", "High", "Critical"]) 
    : "Low";
  
  const status = threatLevel === "Critical" || threatLevel === "High" ? "Blocked" : (isThreat ? "Monitored" : "Allowed");
  const portsAndServices = [
    { p: 80, s: "HTTP" },
    { p: 443, s: "HTTPS" },
    { p: 22, s: "SSH" },
    { p: 3389, s: "RDP" },
    { p: 21, s: "FTP" },
    { p: 53, s: "DNS" },
    { p: 3306, s: "MySQL" }
  ];
  
  const target = portsAndServices[Math.floor(Math.random() * portsAndServices.length)];
  const locations = [
    { country: "US", city: "New York", lat: 40.7128, lng: -74.0060 },
    { country: "CN", city: "Beijing", lat: 39.9042, lng: 116.4074 },
    { country: "RU", city: "Moscow", lat: 55.7558, lng: 37.6173 },
    { country: "DE", city: "Frankfurt", lat: 50.1109, lng: 8.6821 },
    { country: "BR", city: "São Paulo", lat: -23.5505, lng: -46.6333 },
    { country: "IN", city: "Mumbai", lat: 19.0760, lng: 72.8777 },
    { country: "KR", city: "Seoul", lat: 37.5665, lng: 126.9780 },
    { country: "NL", city: "Amsterdam", lat: 52.3676, lng: 4.9041 },
    { country: "JP", city: "Tokyo", lat: 35.6895, lng: 139.6917 },
    { country: "GB", city: "London", lat: 51.5074, lng: -0.1278 }
  ];
  const loc = locations[Math.floor(Math.random() * locations.length)];
  
  let threatDetails = "Normal traffic";
  if (isThreat) {
    if (target.p === 22) threatDetails = randomString(["SSH Brute Force", "CVE-2024-XXXX Exploit Attempt"]);
    else if (target.p === 3306) threatDetails = randomString(["SQL Injection Payload", "Unauthorized Admin Login"]);
    else if (target.p === 80 || target.p === 443) threatDetails = randomString(["Path Traversal Directory Escalation", "Cross-Site Scripting (XSS)", "DDoS SYN Flood"]);
    else if (target.p === 3389) threatDetails = "RDP Credential Stuffing";
    else threatDetails = "Suspicious packet sequence";
  }

  return {
    id: generateId(),
    ip: randomIP(),
    port: target.p,
    protocol: "TCP",
    status: status as any,
    threatLevel: threatLevel as any,
    country: loc.country,
    city: loc.city,
    lat: loc.lat,
    lng: loc.lng,
    timestamp: Date.now(),
    targetService: target.s,
    threatDetails
  };
}

// Generate some initial data
for(let i=0; i<50; i++) {
  connections.unshift({
    ...generateSimulatedConnection(),
    timestamp: Date.now() - Math.floor(Math.random() * 100000)
  });
}

const app = express();

app.use(express.json());

// API Routes
app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

app.get("/api/connections", (req, res) => {
  // on serverless, if memory is lost or requests are infrequent, generate some fake ones to keep the illusion
  if (connections.length < 10) {
    for(let i=0; i<15; i++) {
        connections.unshift({
        ...generateSimulatedConnection(),
        timestamp: Date.now() - Math.floor(Math.random() * 5000)
        });
    }
  }
  res.json(connections.slice(0, 500)); // Return last 500
});

app.post("/api/connections", (req, res) => {
  const data = req.body;
  connections.unshift({
    ...data,
    id: generateId(),
    timestamp: Date.now()
  });
  // keep memory in check
  if (connections.length > 2000) connections.length = 2000;
  res.json({ success: true, message: "Logged" });
});

app.delete("/api/connections", (req, res) => {
  connections.length = 0;
  res.json({ success: true, message: "Logs cleared" });
});

let isSimulationRunning = true;
app.get("/api/simulation/toggle", (req, res) => {
  isSimulationRunning = !isSimulationRunning;
  res.json({ running: isSimulationRunning });
});

// Warning: setInterval won't run continuously on a Vercel Serverless Function, 
// so the UI will poll /api/connections and receive the data generated above, 
// but we keep this here for the local environment setup.
setInterval(() => {
  if (isSimulationRunning) {
    connections.unshift(generateSimulatedConnection());
    if (connections.length > 2000) connections.pop();
  }
}, 2000);

export default app;
