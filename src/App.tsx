import React, { useState, useEffect, useRef } from 'react';
import { Shield, ShieldAlert, Activity, Wifi, Terminal, Map as MapIcon, Power, AlertTriangle, Info, X, Expand, Shrink, Download, MapPin } from 'lucide-react';
import { format } from 'date-fns';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { motion, AnimatePresence } from 'motion/react';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface Connection {
  id: string;
  ip: string;
  port: number;
  protocol: string;
  status: "Allowed" | "Blocked" | "Monitored";
  threatLevel: "Low" | "Medium" | "High" | "Critical";
  country: string;
  city?: string;
  lat?: number;
  lng?: number;
  timestamp: number;
  targetService: string;
  threatDetails?: string;
}

export default function App() {
  const [connections, setConnections] = useState<Connection[]>([]);
  const [activeTab, setActiveTab] = useState<'live' | 'analytics' | 'setup' | 'admin'>('live');
  const [isSimulationRunning, setIsSimulationRunning] = useState(true);
  const [selectedConnection, setSelectedConnection] = useState<Connection | null>(null);
  const [expandedSection, setExpandedSection] = useState<'log' | 'analysis' | 'load' | null>(null);
  const [threatFilter, setThreatFilter] = useState<string>('All');
  const [alertMode, setAlertMode] = useState<boolean>(false);
  const [trackedIPs, setTrackedIPs] = useState<string[]>(() => {
    const saved = localStorage.getItem('trackedIPs');
    return saved ? JSON.parse(saved) : [];
  });
  const [trackIpInput, setTrackIpInput] = useState<string>('');

  useEffect(() => {
    localStorage.setItem('trackedIPs', JSON.stringify(trackedIPs));
  }, [trackedIPs]);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    
    async function fetchConnections() {
      try {
        const res = await fetch('/api/connections');
        if (res.ok) {
          const data = await res.json();
          setConnections(data);
        }
      } catch (err) {
        console.error("Failed to fetch connections", err);
      }
    }

    // Initial fetch
    fetchConnections();

    // Poll every 1 second
    interval = setInterval(fetchConnections, 1000);

    return () => clearInterval(interval);
  }, []);

  const totalConnections = connections.length;
  const criticalThreats = connections.filter(c => c.threatLevel === 'Critical');
  const blockedConnections = connections.filter(c => c.status === 'Blocked');

  const exportConnection = (conn: Connection) => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(conn, null, 2));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", `threat_report_${conn.ip}.json`);
    document.body.appendChild(downloadAnchorNode); // required for firefox
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  };

  // Generate chart data based on minute buckets
  const chartData = connections.reduce((acc: any[], curr) => {
    const timeStr = format(curr.timestamp, 'HH:mm:ss');
    const existing = acc.find(item => item.time === timeStr);
    if (existing) {
      existing.count += 1;
      if (curr.threatLevel === 'Critical' || curr.threatLevel === 'High') {
         existing.threats += 1;
      }
    } else {
      acc.push({
        time: timeStr,
        count: 1,
        threats: (curr.threatLevel === 'Critical' || curr.threatLevel === 'High') ? 1 : 0
      });
    }
    return acc;
  }, []).reverse().slice(-20);

  const toggleSimulation = async () => {
    try {
      const res = await fetch('/api/simulation/toggle');
      if (res.ok) {
        const data = await res.json();
        setIsSimulationRunning(data.running);
      }
    } catch {
      setIsSimulationRunning(!isSimulationRunning);
    }
  };

  return (
    <div className={cn("h-screen text-[#E0E6ED] font-sans selection:bg-[#00F5FF]/30 selection:text-[#00F5FF] flex flex-col p-4 border-4 overflow-hidden relative transition-colors duration-300", 
      alertMode ? "bg-[#250101] border-[#FF4444]" : "bg-[#0A0B0E] border-[#1E222B]"
    )}>
      {alertMode && (
        <div className="absolute inset-0 pointer-events-none z-[100] bg-[#FF4444]/10 animate-[pulse_1s_ease-in-out_infinite] mix-blend-overlay" />
      )}
      {/* Header */}
      <header className="flex items-center justify-between border-b border-[#2D333F] pb-4 mb-4 bg-transparent pt-2 px-2 z-10 sticky top-0">
        <div className="flex items-center gap-4">
          <div className="relative flex h-10 w-10 items-center justify-center rounded bg-[#00F5FF]/10 text-[#00F5FF] border border-[#00F5FF] shadow-[0_0_15px_rgba(0,245,255,0.3)]">
            <Shield className="h-5 w-5" />
            <motion.div 
              animate={{ opacity: [0.2, 1, 0.2] }} 
              transition={{ repeat: Infinity, duration: 2 }}
              className="absolute inset-0 rounded bg-[#00F5FF]/20"
            />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tighter text-[#F8FAFC]">
              NetGuardian <span className="text-[#00F5FF] opacity-50 text-xs ml-2">V4.2.0-STABLE</span>
            </h1>
            <p className="text-[10px] uppercase tracking-widest text-[#64748B]">Real-time Network Traffic & Intrusion Analysis</p>
          </div>
        </div>

        <div className="flex items-center gap-6">
          <div className="hidden sm:flex items-center gap-8 text-right font-mono">
            <div className="flex flex-col items-end">
              <span className="text-[10px] text-[#64748B] uppercase tracking-widest">Incoming Traffic</span>
              <span className="text-[#00F5FF] text-sm flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-[#00F5FF] animate-pulse" />
                {totalConnections.toLocaleString()}
              </span>
            </div>
            <div className="flex flex-col items-end">
              <span className="text-[10px] text-[#FF4444] uppercase tracking-widest">Blocked Threats</span>
              <span className="text-[#FF4444] text-sm flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-[#FF4444]" />
                {blockedConnections.length}
              </span>
            </div>
          </div>
          
          <button 
             onClick={toggleSimulation}
             className={cn(
               "flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-medium border transition-colors",
               isSimulationRunning 
                 ? "bg-[#1A1F26] border-[#2D333F] hover:bg-[#2D333F] text-[#64748B]"
                 : "bg-[#00F5FF]/10 border-[#00F5FF]/30 text-[#00F5FF] hover:bg-[#00F5FF]/20"
             )}
          >
            <Power className="h-3.5 w-3.5" />
            {isSimulationRunning ? "Pause Simulator" : "Resume Simulator"}
          </button>
        </div>
      </header>

      {/* Tabs */}
      <div className="px-2 mb-4 bg-transparent border-b border-[#2D333F]">
         <div className="flex space-x-6">
           {[
             { id: 'live', label: 'Live Traffic', icon: Activity },
             { id: 'analytics', label: 'Network Analytics', icon: Wifi },
             { id: 'setup', label: 'Setup Host Agent', icon: Terminal },
             { id: 'admin', label: 'Admin Console', icon: ShieldAlert }
           ].map(tab => (
             <button
               key={tab.id}
               onClick={() => setActiveTab(tab.id as any)}
               className={cn(
                 "flex items-center gap-2 pb-3 text-xs uppercase tracking-widest font-semibold transition-colors relative",
                 activeTab === tab.id ? "text-[#00F5FF]" : "text-[#64748B] hover:text-[#E0E6ED]"
               )}
             >
               <tab.icon className="h-4 w-4" />
               {tab.label}
               {activeTab === tab.id && (
                 <motion.div 
                   layoutId="activeTab" 
                   className="absolute bottom-[-1px] left-0 right-0 h-[2px] bg-[#00F5FF] shadow-[0_0_8px_rgba(0,245,255,0.8)]" 
                 />
               )}
             </button>
           ))}
         </div>
      </div>

      <main className="flex-1 h-full overflow-hidden flex flex-col gap-4">
        
        {/* Banner */}
        <div className="flex flex-shrink-0 items-start gap-3 rounded bg-[#1A1F26] border-l-2 border-[#00F5FF] p-3 mx-2">
          <Info className="h-4 w-4 shrink-0 mt-0.5 text-[#00F5FF]" />
          <div className="text-[11px] text-[#64748B]">
            <p className="font-semibold text-[#00F5FF] uppercase tracking-widest mb-1">Sandbox Environment Notice</p>
            <p className="opacity-80">
              Browsers and cloud sandboxes cannot natively capture local Wi-Fi packets. 
              This dashboard is currently visualizing <strong>simulated data</strong> generated by the backend. 
              To monitor your actual system, review the <button onClick={() => setActiveTab('setup')} className="underline hover:text-[#E0E6ED]">Setup Host Agent</button> tab to run a local daemon.
            </p>
          </div>
        </div>

        {activeTab === 'live' && (
          <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-0 mx-2 mb-2">
            {/* Main Log Table */}
            {(!expandedSection || expandedSection === 'log') && (
            <div className={cn("flex flex-col bg-[#11141B] border border-[#2D333F] rounded-lg overflow-hidden min-h-0", expandedSection === 'log' ? 'lg:col-span-12' : 'lg:col-span-8')}>
              <div className="p-4 border-b border-[#2D333F] bg-[#151921] flex justify-between items-center">
                <h2 className="text-xs font-bold tracking-widest text-[#64748B] uppercase flex items-center gap-2">
                  <Terminal className="h-4 w-4 text-[#00F5FF]" />
                  Incoming Traffic Log
                </h2>
                <div className="flex gap-2 items-center">
                  <span className="px-2 py-1 text-[9px] bg-[#00F5FF]/20 text-[#00F5FF] rounded">LIVE STREAM</span>
                  <select 
                    value={threatFilter} 
                    onChange={(e) => setThreatFilter(e.target.value)}
                    className="px-2 py-1 text-[9px] bg-[#1A1F26] text-[#64748B] rounded border border-[#2D333F] outline-none"
                  >
                    <option value="All">FILTER: ALL</option>
                    <option value="Low">FILTER: LOW</option>
                    <option value="Medium">FILTER: MEDIUM</option>
                    <option value="High">FILTER: HIGH</option>
                    <option value="Critical">FILTER: CRITICAL</option>
                  </select>
                  <button onClick={() => setExpandedSection(expandedSection === 'log' ? null : 'log')} className="ml-2 text-[#64748B] hover:text-[#00F5FF] transition-colors p-1 bg-[#1A1F26] border border-[#2D333F] rounded">
                    {expandedSection === 'log' ? <Shrink className="h-3 w-3" /> : <Expand className="h-3 w-3" />}
                  </button>
                </div>
              </div>
              <div className="flex-1 overflow-auto p-2 font-mono text-[11px] bg-[#0A0B0E]">
                <table className="w-full text-left border-collapse border-spacing-y-2">
                  <thead className="sticky top-0 bg-[#0A0B0E] text-[#64748B] z-10 border-b border-[#2D333F]">
                    <tr>
                      <th className="px-4 py-3 font-medium">Timestamp</th>
                      <th className="px-4 py-3 font-medium">Remote IP</th>
                      <th className="px-4 py-3 font-medium">Target Service</th>
                      <th className="px-4 py-3 font-medium">Country</th>
                      <th className="px-4 py-3 font-medium">Threat Level</th>
                      <th className="px-4 py-3 font-medium">Signature / Details</th>
                      <th className="px-4 py-3 font-medium text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    <AnimatePresence initial={false}>
                      {connections
                        .filter(c => threatFilter === 'All' || c.threatLevel === threatFilter)
                        .slice(0, 100)
                        .map((conn) => {
                          const isTracked = trackedIPs.includes(conn.ip);
                          return (
                        <motion.tr 
                          key={conn.id}
                          onClick={() => setSelectedConnection(conn)}
                          initial={{ opacity: 0, backgroundColor: 'rgba(0, 245, 255, 0.2)' }}
                          animate={{ opacity: 1, backgroundColor: 'transparent' }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: 0.5 }}
                          className={cn(
                            "group hover:bg-[#1A1F26] transition-colors cursor-pointer",
                            isTracked ? "bg-[#FF00FF]/10 text-[#FF00FF] border-l-[3px] border-[#FF00FF]" :
                            conn.threatLevel === 'Critical' ? "bg-[#FF4444]/10 text-[#FF4444] border-l-[3px] border-[#FF4444]" : 
                            conn.threatLevel === 'High' ? "bg-[#FFB800]/10 text-[#FFB800] border-l-[3px] border-[#FFB800]" :
                            "border-b border-[#1A1F26] border-l-[3px] border-transparent"
                          )}
                        >
                          <td className="px-4 py-2 whitespace-nowrap opacity-50">{format(new Date(conn.timestamp), 'HH:mm:ss.SSS')}</td>
                          <td className={cn("px-4 py-2 whitespace-nowrap transition-colors", 
                            isTracked ? "text-[#FF00FF] font-bold" :
                            conn.threatLevel === 'Critical' ? "underline font-bold" : "text-[#E0E6ED] group-hover:text-[#00F5FF]"
                          )}>
                            {conn.ip} {isTracked && <span className="ml-2 text-[9px] uppercase bg-[#FF00FF] text-white px-1 rounded">Tracked</span>}
                          </td>
                          <td className="px-4 py-2 whitespace-nowrap">
                            <span className={cn(conn.threatLevel === 'Critical' ? "" : "text-[#00F5FF]")}>{conn.targetService}</span> <span className="opacity-50">:{conn.port}</span>
                          </td>
                          <td className="px-4 py-2 whitespace-nowrap">{conn.country}</td>
                          <td className="px-4 py-2 whitespace-nowrap">
                            <span className={cn(
                              "uppercase font-bold tracking-wider",
                              conn.threatLevel === 'Critical' || conn.threatLevel === 'High' ? "" : "text-[#64748B]"
                            )}>
                              {conn.threatLevel}
                            </span>
                          </td>
                          <td className="px-4 py-2 whitespace-nowrap text-[#64748B] max-w-[150px] md:max-w-[200px] truncate" title={conn.threatDetails || 'Normal traffic'}>
                            {conn.threatDetails || 'Normal traffic'}
                          </td>
                          <td className="px-4 py-2 whitespace-nowrap text-right">
                            <span className={cn(
                              "uppercase px-2 rounded-sm",
                              conn.status === 'Allowed' ? "text-green-400" :
                              conn.status === 'Blocked' ? "bg-[#FF4444] text-[#0A0B0E] font-bold" : "text-[#FFB800]"
                            )}>
                              {conn.status}
                            </span>
                          </td>
                        </motion.tr>
                      )})}
                    </AnimatePresence>
                  </tbody>
                </table>
              </div>
            </div>
            )}

            {/* Sidebar Alerts */}
            {(!expandedSection || expandedSection !== 'log') && (
            <div className={cn("flex flex-col gap-4 min-h-0", expandedSection ? 'lg:col-span-12' : 'lg:col-span-4')}>
              
              {(!expandedSection || expandedSection === 'analysis') && (
              <div className="bg-[#11141B] border border-[#2D333F] p-4 rounded-lg flex-1 overflow-auto">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-[11px] font-semibold text-[#64748B] uppercase tracking-widest">Detection Analysis</h3>
                  <button onClick={() => setExpandedSection(expandedSection === 'analysis' ? null : 'analysis')} className="text-[#64748B] hover:text-[#00F5FF] transition-colors p-1 bg-[#1A1F26] border border-[#2D333F] rounded">
                    {expandedSection === 'analysis' ? <Shrink className="h-3 w-3" /> : <Expand className="h-3 w-3" />}
                  </button>
                </div>
                <div className="space-y-6">
                  <div className="relative pb-4 border-b border-[#2D333F]">
                    <p className="text-[10px] text-[#64748B] mb-1 uppercase flex items-center gap-1"><ShieldAlert className="h-3 w-3 text-[#FF4444]"/> Critical Threats Trapped</p>
                    <p className="text-sm font-semibold text-[#E0E6ED]">{criticalThreats.length} signatures identified</p>
                  </div>
                  <div className="relative pb-4 border-b border-[#2D333F]">
                     <p className="text-[10px] text-[#64748B] mb-1 uppercase flex items-center gap-1"><AlertTriangle className="h-3 w-3 text-[#FFB800]"/> Network Warnings</p>
                     <p className="text-sm font-semibold text-[#E0E6ED]">External sweeping detected on WAN.</p>
                  </div>
                  <div className="relative pb-4 border-b border-[#2D333F]">
                    <p className="text-[10px] text-[#64748B] mb-1 uppercase">Risk Score</p>
                    <div className="flex items-center gap-4">
                      <div className="flex-1 h-2 bg-[#1A1F26] rounded-full overflow-hidden">
                        <div className="w-4/5 h-full bg-[#FF4444]"></div>
                      </div>
                      <span className="font-mono text-sm text-[#FF4444]">88%</span>
                    </div>
                  </div>
                  <div className="mt-8 pt-4">
                    <button className="w-full py-3 bg-[#FF4444] text-[#0A0B0E] font-bold text-xs uppercase tracking-widest rounded hover:bg-white transition-colors">
                      Terminate All Foreign Connections
                    </button>
                  </div>
                </div>
              </div>
              )}

              {(!expandedSection || expandedSection === 'load') && (
              <div className="bg-[#11141B] border border-[#2D333F] p-4 rounded-lg flex-1 flex flex-col min-h-0">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-[11px] font-semibold text-[#64748B] uppercase tracking-widest">Network Load</h3>
                  <button onClick={() => setExpandedSection(expandedSection === 'load' ? null : 'load')} className="text-[#64748B] hover:text-[#00F5FF] transition-colors p-1 bg-[#1A1F26] border border-[#2D333F] rounded">
                    {expandedSection === 'load' ? <Shrink className="h-3 w-3" /> : <Expand className="h-3 w-3" />}
                  </button>
                </div>
                <div className="flex-1 w-full min-h-[150px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData}>
                      <defs>
                        <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#00F5FF" stopOpacity={0.3}/>
                          <stop offset="95%" stopColor="#00F5FF" stopOpacity={0}/>
                        </linearGradient>
                         <linearGradient id="colorThreats" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#FF4444" stopOpacity={0.3}/>
                          <stop offset="95%" stopColor="#FF4444" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <YAxis hide domain={['auto', 'auto']} />
                      <Tooltip 
                        contentStyle={{ backgroundColor: '#1A1F26', borderColor: '#2D333F', fontSize: '11px', fontFamily: 'monospace' }}
                        itemStyle={{ color: '#E0E6ED' }}
                      />
                      <Area type="monotone" dataKey="count" stroke="#00F5FF" fillOpacity={1} fill="url(#colorCount)" strokeWidth={2} />
                      <Area type="monotone" dataKey="threats" stroke="#FF4444" fillOpacity={1} fill="url(#colorThreats)" strokeWidth={2} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
              )}
            </div>
            )}
          </div>
        )}

        {activeTab === 'analytics' && (
          <div className="flex-1 bg-[#11141B] rounded-lg border border-[#2D333F] p-8 mx-2 mb-2 flex items-center justify-center">
            <div className="text-center max-w-md">
              <MapIcon className="h-12 w-12 text-[#2D333F] mx-auto mb-4" />
              <h2 className="text-lg font-medium text-[#F8FAFC] mb-2">Aggregated View & Maps</h2>
              <p className="text-sm text-[#64748B] mb-6">World map tracking, threat source geolocation, and detailed protocol analytics are available when connecting the production host agent.</p>
              <button 
                onClick={() => setActiveTab('setup')}
                className="bg-[#1A1F26] text-[#64748B] border border-[#2D333F] px-4 py-2 rounded font-medium text-xs uppercase tracking-widest hover:text-[#E0E6ED] transition"
              >
                Connect Real Agent
              </button>
            </div>
          </div>
        )}

        {activeTab === 'setup' && (
          <div className="flex-1 bg-[#11141B] rounded-lg border border-[#2D333F] p-8 mx-2 mb-2 overflow-y-auto">
            <div className="max-w-3xl mx-auto">
              <h2 className="text-xl font-bold text-[#F8FAFC] tracking-tighter mb-2">HOST AGENT SETUP</h2>
              <p className="text-[#64748B] text-sm mb-8 max-w-xl">
                To stream your real local ports and network interfaces into this dashboard, you need to run a lightweight daemon on your machine.
              </p>

              <div className="space-y-8">
                <section>
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-[#E0E6ED] uppercase tracking-widest mb-4 border-b border-[#2D333F] pb-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded bg-[#1A1F26] text-[10px] border border-[#2D333F]">01</span>
                    Windows (PowerShell)
                  </h3>
                  <p className="text-sm text-[#64748B] mb-3">Copy and run this script in PowerShell to forward your live Netstat connections.</p>
                  <div className="relative group">
                    <pre className="bg-[#0A0B0E] border border-[#2D333F] rounded-md p-4 text-xs font-mono text-[#00F5FF]/80 overflow-x-auto">
                      <code>{`$dashboardUrl = window.location.origin
while ($true) {
  $conns = Get-NetTCPConnection -State Established,Listen -ErrorAction SilentlyContinue | Select-Object LocalPort, RemoteAddress, State -First 10
  foreach ($c in $conns) {
    if ($c.RemoteAddress -ne "0.0.0.0" -and $c.RemoteAddress -ne "::") {
      $body = @{ ip = $c.RemoteAddress; port = $c.LocalPort; protocol = "TCP"; info = $c.State } | ConvertTo-Json
      Invoke-RestMethod -Uri "$dashboardUrl/api/connections" -Method Post -Body $body -ContentType "application/json" -ErrorAction SilentlyContinue
    }
  }
  Start-Sleep -Seconds 5
}`}</code>
                    </pre>
                  </div>
                </section>

                <section>
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-[#E0E6ED] uppercase tracking-widest mb-4 border-b border-[#2D333F] pb-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded bg-[#1A1F26] text-[10px] border border-[#2D333F]">02</span>
                    macOS / Linux (Python)
                  </h3>
                  <p className="text-sm text-[#64748B] mb-3">Save this as `agent.py` and run it with `python3 agent.py`.</p>
                  <pre className="bg-[#0A0B0E] border border-[#2D333F] rounded-md p-4 text-xs font-mono text-[#E0E6ED] overflow-x-auto">
                    <code>{`import os, time, json, requests

DASHBOARD_URL = "http://localhost:3000/api/connections"

while True:
    lines = os.popen("netstat -an | grep ESTABLISHED | head -n 10").readlines()
    for line in lines:
        parts = line.split()
        if len(parts) >= 5:
            remote = parts[4].split(':')
            ip = remote[0]
            port = remote[1] if len(remote) > 1 else '80'
            try:
                requests.post(DASHBOARD_URL, json={
                    "ip": ip, "port": int(port), "protocol": parts[0].upper(),
                    "status": "Monitored", "threatLevel": "Low", "country": "Local",
                    "targetService": "Unknown"
                })
            except: pass
    time.sleep(5)`}</code>
                  </pre>
                </section>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'admin' && (
          <div className="flex-1 bg-[#11141B] rounded-lg border border-[#2D333F] p-8 mx-2 mb-2 overflow-y-auto">
            <div className="max-w-3xl mx-auto space-y-8">
              <div>
                <h2 className="text-xl font-bold text-[#F8FAFC] tracking-tighter mb-2">RESTRICTED: ADMIN CONSOLE</h2>
                <p className="text-[#64748B] text-sm">
                  Superuser access granted. Manage security parameters and threat tracking.
                </p>
              </div>

              <div className="bg-[#0A0B0E] p-6 rounded-lg border border-[#2D333F]">
                <h3 className="text-sm font-semibold text-[#E0E6ED] uppercase tracking-widest mb-4 flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4" /> Global Systems
                </h3>
                <div className="flex flex-col gap-4">
                  <div className="flex items-center justify-between p-4 bg-[#11141B] rounded border border-[#2D333F]">
                     <div>
                       <p className="text-sm font-bold text-[#E0E6ED] uppercase tracking-widest text-[#FF4444]">Emergency Alert Mode</p>
                       <p className="text-xs text-[#64748B] mt-1">Triggers facility-wide lockdown visual indicators.</p>
                     </div>
                     <button 
                       onClick={() => setAlertMode(!alertMode)}
                       className={cn("px-4 py-2 font-bold text-xs uppercase tracking-widest rounded transition-colors", 
                         alertMode ? "bg-[#FF4444] text-[#0A0B0E] hover:bg-white" : "bg-[#1A1F26] text-[#64748B] border border-[#2D333F] hover:text-[#E0E6ED]"
                       )}
                     >
                       {alertMode ? "Disable Alert" : "Engage Alert"}
                     </button>
                  </div>

                  <div className="flex items-center justify-between p-4 bg-[#11141B] rounded border border-[#2D333F]">
                     <div>
                       <p className="text-sm font-bold text-[#E0E6ED] uppercase tracking-widest">Flush Memory Logs</p>
                       <p className="text-xs text-[#64748B] mt-1">Clears all short-term connection memory from the server.</p>
                     </div>
                     <button 
                       onClick={async () => {
                         if (confirm("Are you sure you want to delete all connection logs? This cannot be undone.")) {
                           await fetch('/api/connections', { method: 'DELETE' });
                           setConnections([]);
                         }
                       }}
                       className="px-4 py-2 font-bold text-xs uppercase tracking-widest rounded transition-colors bg-[#1A1F26] text-[#64748B] border border-[#2D333F] hover:text-[#FF4444] hover:border-[#FF4444]/50"
                     >
                       Clear Logs
                     </button>
                  </div>
                </div>
              </div>

              <div className="bg-[#0A0B0E] p-6 rounded-lg border border-[#2D333F]">
                <h3 className="text-sm font-semibold text-[#E0E6ED] uppercase tracking-widest mb-4 flex items-center gap-2">
                  <MapPin className="h-4 w-4" /> Protocol IP Tracking
                </h3>
                <form 
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (trackIpInput && !trackedIPs.includes(trackIpInput)) {
                      setTrackedIPs([...trackedIPs, trackIpInput]);
                      setTrackIpInput('');
                    }
                  }} 
                  className="flex gap-2 mb-4"
                >
                  <input 
                    type="text" 
                    value={trackIpInput}
                    onChange={(e) => setTrackIpInput(e.target.value)}
                    placeholder="Enter IPv4 Address..."
                    className="flex-1 bg-[#11141B] rounded border border-[#2D333F] px-4 py-2 text-sm text-[#E0E6ED] outline-none focus:border-[#00F5FF] font-mono"
                  />
                  <button type="submit" className="bg-[#00F5FF]/10 text-[#00F5FF] border border-[#00F5FF]/30 px-4 py-2 rounded text-xs uppercase tracking-widest font-bold hover:bg-[#00F5FF]/20 transition-colors">
                    Track IP
                  </button>
                </form>

                <div className="space-y-2">
                  {trackedIPs.length === 0 ? (
                    <p className="text-xs text-[#64748B] italic">No IPs currently tracked.</p>
                  ) : (
                    trackedIPs.map(ip => (
                      <div key={ip} className="flex items-center justify-between p-3 bg-[#11141B] rounded border border-[#FF00FF]/30">
                        <span className="font-mono text-sm text-[#FF00FF]">{ip}</span>
                        <button 
                          onClick={() => setTrackedIPs(trackedIPs.filter(t => t !== ip))}
                          className="text-[#64748B] hover:text-[#FF4444]"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>

            </div>
          </div>
        )}

        {/* Footer Status Bar */}
        <footer className="mx-2 mb-2 p-3 bg-[#11141B] border border-[#2D333F] rounded flex items-center justify-between font-mono text-[10px] text-[#64748B] z-10">
          <div className="flex gap-6">
            <span>CPU: {Math.floor(Math.random() * 20 + 10)}%</span>
            <span>MEM: {Math.floor(Math.random() * 4 + 1)}.{Math.floor(Math.random() * 9)}GB</span>
            <span>DISK: 44%</span>
          </div>
          <div className="flex gap-4 items-center">
            <span>VPN TUNNEL ACTIVE: US-EAST-01</span>
            <div className="w-3 h-3 rounded-full bg-[#00F5FF] shadow-[0_0_8px_rgba(0,245,255,0.8)]"></div>
          </div>
        </footer>
      </main>

      <AnimatePresence>
        {selectedConnection && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
            onClick={() => setSelectedConnection(null)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-[#0A0B0E] border border-[#2D333F] rounded-lg shadow-2xl p-6 w-full max-w-lg flex flex-col gap-6"
            >
              <div className="flex justify-between items-start border-b border-[#2D333F] pb-4">
                <div>
                  <h2 className="text-xl font-bold tracking-tighter text-[#F8FAFC]">Connection Inspection</h2>
                  <p className="text-[10px] text-[#00F5FF] uppercase tracking-widest mt-1">ID: {selectedConnection.id}</p>
                </div>
                <button 
                  onClick={() => setSelectedConnection(null)}
                  className="text-[#64748B] hover:text-[#E0E6ED] transition"
                >
                   <X className="h-5 w-5" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col gap-1 p-3 bg-[#11141B] border border-[#2D333F] rounded">
                  <span className="text-[10px] text-[#64748B] uppercase tracking-widest">Remote IP</span>
                  <span className="font-mono text-sm text-[#E0E6ED]">{selectedConnection.ip}</span>
                </div>
                <div className="flex flex-col gap-1 p-3 bg-[#11141B] border border-[#2D333F] rounded">
                  <span className="text-[10px] text-[#64748B] uppercase tracking-widest">Target Port / Service</span>
                  <span className="font-mono text-sm text-[#E0E6ED]">{selectedConnection.port} ({selectedConnection.targetService})</span>
                </div>
                <div className="flex flex-col gap-1 p-3 bg-[#11141B] border border-[#2D333F] rounded col-span-2">
                  <span className="text-[10px] text-[#64748B] uppercase tracking-widest flex items-center gap-1"><MapPin className="h-3 w-3"/> Geolocation</span>
                  <span className="font-mono text-sm text-[#E0E6ED]">
                    {selectedConnection.city ? `${selectedConnection.city}, ${selectedConnection.country}` : selectedConnection.country} 
                    {selectedConnection.lat && selectedConnection.lng && (
                      <span className="text-[#64748B] ml-2 text-xs">Lat: {selectedConnection.lat}, Lng: {selectedConnection.lng}</span>
                    )}
                  </span>
                </div>
              </div>

              <div className={cn("flex flex-col gap-2 p-4 border-l-4 rounded bg-[#1A1F26]", 
                selectedConnection.threatLevel === 'Critical' ? "border-[#FF4444]" : 
                selectedConnection.threatLevel === 'High' ? "border-[#FFB800]" : 
                "border-[#00F5FF]")}>
                 <span className="text-[10px] text-[#64748B] uppercase tracking-widest">Threat Analysis</span>
                 {selectedConnection.threatLevel === 'Low' || !selectedConnection.threatDetails || selectedConnection.threatDetails === 'Normal traffic' ? (
                   <span className="text-sm text-[#00F5FF]">No specific threat detected. Standard connection pattern.</span>
                 ) : (
                   <>
                     <span className={cn("text-sm font-bold", 
                       selectedConnection.threatLevel === 'Critical' ? "text-[#FF4444]" : "text-[#FFB800]"
                     )}>{selectedConnection.threatDetails}</span>
                     <span className="text-[11px] text-[#E0E6ED]">Severity: <span className={cn(
                       "uppercase font-bold tracking-wider",
                       selectedConnection.threatLevel === 'Critical' ? "text-[#FF4444]" : "text-[#FFB800]"
                     )}>{selectedConnection.threatLevel}</span></span>
                   </>
                 )}
              </div>

              <div className="mt-2 flex justify-between items-center border-t border-[#2D333F] pt-4">
                <button 
                  onClick={() => {
                    if (!trackedIPs.includes(selectedConnection.ip)) {
                      setTrackedIPs([...trackedIPs, selectedConnection.ip]);
                    } else {
                      setTrackedIPs(trackedIPs.filter(ip => ip !== selectedConnection.ip));
                    }
                  }}
                  className={cn("flex items-center gap-2 px-4 py-2 rounded text-xs uppercase tracking-widest font-bold transition-colors", 
                    trackedIPs.includes(selectedConnection.ip) 
                      ? "bg-[#FF00FF]/20 text-[#FF00FF] hover:bg-[#FF00FF]/30" 
                      : "bg-[#1A1F26] text-[#64748B] hover:text-[#E0E6ED] border border-[#2D333F]"
                  )}
                >
                  <MapPin className="h-4 w-4" /> {trackedIPs.includes(selectedConnection.ip) ? "Untrack IP" : "Track IP"}
                </button>

                <button 
                  onClick={() => exportConnection(selectedConnection)}
                  className="flex items-center gap-2 bg-[#1A1F26] text-[#00F5FF] border border-[#00F5FF]/30 px-4 py-2 rounded text-xs uppercase tracking-widest font-bold hover:bg-[#00F5FF]/10 transition-colors"
                >
                  <Download className="h-4 w-4" /> Export Report
                </button>
              </div>

            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
