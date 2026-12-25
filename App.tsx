import { useEffect, useRef, useState } from "react";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { createRoot } from "react-dom/client";
import "./index.css";

type Msg = { role: string; content: string };
type Row = { id: number; title?: string; done?: number; result?: string; key?: string; kind?: string; status?: string; payload?: Record<string, string>; action?: string; at?: string; due?: string; every?: number; active?: number; fired?: string };
const tabs = ["Dashboard", "Chat", "Tasks", "Reminders", "Automation", "Memory", "Documents", "Meetings", "Notes", "Approvals", "Activity", "Update", "Settings"];
const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

function Keys({ api }: { api: (p: string, m?: string, b?: object) => Promise<any> }) {
  const [set, setSet] = useState<Record<string, boolean>>({});
  const [vals, setVals] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState("");
  async function act(fn?: () => Promise<unknown>, done = "") {
    try { if (fn) await fn(); setSet(await api("keys")); setMsg(done); } catch (e) { setMsg((e as Error).message); }
  }
  useEffect(() => { act(); }, []);
  const names = { anthropic_key: "Anthropic API key", google_client_id: "Google client ID", google_client_secret: "Google client secret", elevenlabs_key: "ElevenLabs API key (voice)", github_token: "GitHub token", github_repo: "GitHub repository (owner/name)", ha_url: "Home Assistant URL (https)", ha_token: "Home Assistant token" };
  return <div className="flex flex-col gap-2 w-full">
    {Object.entries(names).map(([k, label]) => <form key={k} className="flex gap-2" onSubmit={e => {
      e.preventDefault(); act(async () => { await api("keys", "PUT", { name: k, value: vals[k] }); setVals({ ...vals, [k]: "" }); }, "Saved");
    }}>
      <input required type="password" autoComplete="off" aria-label={label} placeholder={label + (set[k] ? " (saved)" : "")} value={vals[k] ?? ""} onChange={e => setVals({ ...vals, [k]: e.target.value })} />
      <button>Save</button>
    </form>)}
    <button onClick={() => act(async () => { location.href = (await api("google/connect", "POST", { origin: location.origin })).url; })}>{set.google ? "Reconnect Google" : "Connect Google"}</button>
    <button onClick={() => confirm("Remove all saved keys?") && act(() => api("keys", "DELETE"), "Removed")}>Remove saved keys</button>
    <button onClick={() => act(async () => {
      if (!("PushManager" in window)) throw new Error("Not supported here. On iPhone, add JARVIS to the Home Screen first");
      if (await Notification.requestPermission() !== "granted") throw new Error("Notifications are blocked in your browser settings");
      await navigator.serviceWorker.register("/sw.js");
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: (await api("push")).key });
      await api("push", "POST", sub.toJSON());
    }, "Notifications are on")}>Turn on notifications</button>
    <p role="status">{msg}</p>
  </div>;
}

function Update({ api }: { api: (p: string, m?: string, b?: object) => Promise<any> }) {
  const [request, setRequest] = useState("");
  const [busy, setBusy] = useState(false);
  const [out, setOut] = useState<{ url?: string; summary?: string; error?: string }>({});
  return <form className="flex flex-col gap-3" onSubmit={async e => {
    e.preventDefault(); setBusy(true); setOut({});
    try { setOut(await api("update", "POST", { request })); } catch (x) { setOut({ error: (x as Error).message }); }
    setBusy(false);
  }}>
    <textarea required minLength={5} rows={4} className="bg-slate-900 p-2 rounded" aria-label="Change" placeholder="What should I change?" value={request} onChange={e => setRequest(e.target.value)} />
    <button disabled={busy}>{busy ? "Writing the change…" : "Propose change"}</button>
    {out.error && <p role="alert">{out.error}</p>}
    {out.url && <p>{out.summary} <a className="underline" href={out.url} target="_blank" rel="noreferrer">Review the pull request</a></p>}
  </form>;
}

function Meetings({ token }: { token: string }) {
  const [project, setProject] = useState("");
  const [list, setList] = useState<{ id: number; title: string }[]>([]);
  const [out, setOut] = useState("");
  const [busy, setBusy] = useState(false);
  async function call(path: string, body?: FormData) {
    const r = await fetch("/api/" + path, { method: body ? "POST" : "GET", body, headers: { Authorization: "Bearer " + token } });
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).detail ?? "Request failed");
    return r.json();
  }
  const load = () => call("docs").then(d => setList(d.filter((x: any) => x.title.includes(" / meeting ")))).catch(e => setOut(e.message));
  useEffect(() => { load(); }, [token]);
  async function add(file?: File) {
    if (!file) return;
    const body = new FormData(); body.append("project", project); body.append("file", file);
    setBusy(true); setOut("");
    try { setOut((await call("meetings", body)).summary); load(); } catch (e) { setOut((e as Error).message); }
    setBusy(false);
  }
  return <div className="flex flex-col gap-3">
    <input list="projects" placeholder="Project name" value={project} onChange={e => setProject(e.target.value)} />
    <datalist id="projects">{[...new Set(list.map(x => x.title.split(" / ")[0]))].map(p => <option key={p} value={p} />)}</datalist>
    <label>Recording or transcript <input type="file" accept="audio/*,video/*,.txt,.md" disabled={!project.trim() || busy} onChange={e => { add(e.target.files?.[0]); e.target.value = ""; }} /></label>
    <p role="status" className="whitespace-pre-wrap">{busy ? "Working on the meeting…" : out}</p>
    {list.filter(x => x.title.startsWith(project)).map(x => <button key={x.id} onClick={() => call("docs/" + x.id).then(d => setOut(d.body)).catch(e => setOut(e.message))}>{x.title}</button>)}
  </div>;
}

function Watches({ api }: { api: (p: string, m?: string, b?: object) => Promise<any> }) {
  const [list, setList] = useState<{ id: number; title: string; query: string; result?: string }[]>([]);
  const [v, setV] = useState({ query: "", title: "" });
  const [msg, setMsg] = useState("");
  async function act(fn?: () => Promise<unknown>) {
    try { if (fn) await fn(); setList(await api("watches")); setMsg(""); } catch (e) { setMsg((e as Error).message); }
  }
  useEffect(() => { act(); }, []);
  return <form className="flex flex-col gap-2 mt-6" onSubmit={e => { e.preventDefault(); act(async () => { await api("watches", "POST", v); setV({ query: "", title: "" }); }); }}>
    <h2>When an email arrives</h2>
    <input required minLength={3} placeholder="Match, e.g. from:boss@example.com" value={v.query} onChange={e => setV({ ...v, query: e.target.value })} />
    <input required minLength={3} placeholder="Then, e.g. summarise it" value={v.title} onChange={e => setV({ ...v, title: e.target.value })} />
    <button>Add email trigger</button>
    <p role="status">{msg}</p>
    {list.map(w => <div key={w.id} className="whitespace-pre-wrap">{w.query}: {w.title}{w.result && <p className="text-cyan-300">{w.result}</p>}
      <button type="button" onClick={() => confirm("Delete this trigger?") && act(() => api("watches/" + w.id, "DELETE"))}>Delete</button></div>)}
  </form>;
}

function App() {
  const [tab, setTab] = useState("Dashboard");
  const [token, setToken] = useState("");
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [data, setData] = useState<Row[]>([]);
  const [input, setInput] = useState("");
  const [state, setState] = useState("idle");
  const [mic, setMic] = useState(false);
  const [due, setDue] = useState("");
  const [every, setEvery] = useState(0);
  const seen = useRef(new Set<string>());
  const [follow, setFollow] = useState(false);
  const [wake, setWake] = useState(true);
  const [note, setNote] = useState("");
  const [agent, setAgent] = useState("Auto");
  const [login, setLogin] = useState({ email: "", password: "" });
  const sb = useRef<SupabaseClient | null>(null);
  useEffect(() => {
    fetch("/api/config").then(r => r.json()).then(c => {
      sb.current = createClient(c.url, c.key);
      sb.current.auth.onAuthStateChange((_, s) => setToken(s?.access_token ?? ""));
    }).catch(() => setNote("Cannot reach the backend"));
  }, []);
  const [link, setLink] = useState<{ open: string; label: string } | null>(null);
  const sock = useRef<WebSocket | null>(null);
  const heard = useRef<(s: string) => void>(() => {});

  async function api(path: string, method = "GET", body?: object) {
    const r = await fetch("/api/" + path, { method, body: body && JSON.stringify(body),
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" } });
    if (!r.ok) throw new Error(r.status === 401 ? "Sign in under Settings" : "Request failed. Is the backend running?");
    return r.json();
  }
  const source = tab === "Notes" ? "notes" : tab === "Approvals" ? "actions" : tab === "Automation" ? "workflows" : tab === "Documents" ? "docs" : tab === "Reminders" ? "reminders" : tab === "Memory" ? "memory" : tab === "Activity" ? "audit" : "tasks";
  async function run(path?: string, method?: string, body?: object) {
    setNote("Loading…");
    try {
      if (path) await api(path, method, body);
      setData(await api(source)); setMsgs(await api("messages"));
      setNote(path ? "Saved" : "");
    } catch (e) { setNote((e as Error).message); }
  }
  useEffect(() => { setData([]); run(); }, [tab, token]);

  useEffect(() => {
    if (!token) return;
    const timer = setInterval(async () => {
      try {
        for (const r of await api("reminders") as Row[]) {
          const key = r.id + " " + r.fired;
          if (!r.fired || seen.current.has(key) || Date.now() - Date.parse(r.fired) > 120000) continue;
          seen.current.add(key);
          setNote("Reminder: " + r.title);
          speak("Reminder: " + r.title);
        }
      } catch { /* retried on the next tick */ }
    }, 20000);
    return () => clearInterval(timer);
  }, [token]);

  async function upload(file?: File) {
    if (!file) return;
    setNote("Uploading…");
    const body = new FormData(); body.append("file", file);
    try {
      const r = await fetch("/api/docs", { method: "POST", body, headers: { Authorization: "Bearer " + token } });
      if (!r.ok) throw new Error((await r.json()).detail);
      setData(await api("docs")); setNote("Uploaded");
    } catch (e) { setNote("Upload failed: " + (e as Error).message); }
  }

  const audio = useRef(new Audio());
  const orb = useRef<HTMLDivElement>(null);
  async function pulse(blob: Blob, mine: number) {  // read levels from a copy, so playback is untouched
    const ctx = new AudioContext();
    const buf = await ctx.decodeAudioData(await blob.arrayBuffer());
    ctx.close();
    const wave = buf.getChannelData(0);
    const frame = () => {
      if (mine !== turn.current || audio.current.ended) { if (orb.current) orb.current.style.boxShadow = ""; return; }
      const i = Math.floor(audio.current.currentTime * buf.sampleRate);
      const part = wave.subarray(i, i + 2048);
      const level = Math.sqrt(part.reduce((s, v) => s + v * v, 0) / (part.length || 1));
      if (orb.current) orb.current.style.boxShadow = `0 0 ${30 + level * 300}px ${level * 60}px #22d3ee99`;
      requestAnimationFrame(frame);
    };
    frame();
  }
  const turn = useRef(0);
  function hush() { turn.current++; audio.current.pause(); speechSynthesis.cancel(); }
  async function speak(text: string) {
    hush(); const mine = turn.current; setState("speaking");
    const done = () => { if (mine === turn.current) setState("idle"); };
    try {
      const r = await fetch("/api/speak", { method: "POST", body: JSON.stringify({ text }),
        headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" } });
      if (!r.ok) throw new Error();
      const blob = await r.blob();
      if (mine !== turn.current) return;
      audio.current.src = URL.createObjectURL(blob); audio.current.onended = done;
      await audio.current.play();
      pulse(blob, mine).catch(() => {});
    } catch {
      if (mine !== turn.current) return;
      const u = new SpeechSynthesisUtterance(text); u.onend = done; speechSynthesis.speak(u);
    }
  }
  function stop() { sock.current?.close(); hush(); setState("idle"); }
  function send(text: string) {
    if (!text.trim()) return;
    stop(); setLink(null); setInput(""); setTab("Chat"); setState("thinking"); setNote("");
    setMsgs(m => [...m, { role: "user", content: text }, { role: "assistant", content: "" }]);
    const ws = new WebSocket(location.origin.replace("http", "ws") + "/ws");
    sock.current = ws;
    let reply = "";
    ws.onopen = () => ws.send(JSON.stringify({ token, agent, text, now: new Date().toString() }));
    ws.onerror = () => { setNote("Cannot reach the backend"); setState("idle"); };
    ws.onmessage = e => {
      if (sock.current !== ws) return;
      const d = JSON.parse(e.data);
      if (d.status) setNote(d.status);
      if (d.open) setLink(d);
      if (d.done) setNote("");
      if (d.error) { setNote(d.error); setState("idle"); }
      if (d.delta) { reply += d.delta; setMsgs(m => [...m.slice(0, -1), { role: "assistant", content: reply }]); }
      if (d.done) {
        speak(reply.split("\n\nSources:")[0]);
      }
    };
  }
  heard.current = said => {
    const m = said.match(/\b(?:hey )?jarvis\b[,.!?]?\s*(.*)/i);
    if ((wake || state === "speaking") && !m) return; // avoids JARVIS hearing itself
    const cmd = (m ? m[1] : said).trim();
    if (cmd.toLowerCase() === "stop") stop(); else send(cmd);
  };
  useEffect(() => {
    if (!mic) return;
    const r = new SR(); let on = true;
    const glow = (v: string) => { if (orb.current) orb.current.style.boxShadow = v; };
    r.onspeechstart = () => glow("0 0 80px 25px #22d3eecc");
    r.onspeechend = () => glow("");
    r.continuous = true; r.lang = "en-US";
    r.onresult = (e: any) => heard.current(e.results[e.results.length - 1][0].transcript.trim());
    r.onerror = (e: any) => { if (e.error !== "no-speech") { setNote("Microphone: " + e.error); setMic(false); } };
    r.onend = () => on && r.start();
    r.start();
    return () => { on = false; r.abort(); };
  }, [mic]);

  useEffect(() => { if (SR && location.search.includes("listen=1")) { setWake(false); setMic(true); } }, []);
  useEffect(() => {  // second microphone stream, so it is opt-in
    if (!mic || !follow) return;
    let live = true, frame = 0, stream: MediaStream | undefined, ctx: AudioContext | undefined;
    navigator.mediaDevices.getUserMedia({ audio: true }).then(s => {
      if (!live) return s.getTracks().forEach(t => t.stop());
      stream = s; ctx = new AudioContext();
      const meter = ctx.createAnalyser(); ctx.createMediaStreamSource(s).connect(meter);
      const wave = new Float32Array(meter.fftSize);
      const draw = () => {
        meter.getFloatTimeDomainData(wave);
        const level = Math.sqrt(wave.reduce((n, x) => n + x * x, 0) / wave.length);
        if (orb.current) orb.current.style.boxShadow = `0 0 ${30 + level * 300}px ${level * 80}px #22d3ee99`;
        frame = requestAnimationFrame(draw);
      };
      draw();
    }).catch(() => setNote("Could not read the microphone level"));
    return () => { live = false; cancelAnimationFrame(frame); stream?.getTracks().forEach(t => t.stop()); ctx?.close(); if (orb.current) orb.current.style.boxShadow = ""; };
  }, [mic, follow]);
  const shown = state === "idle" && mic ? "listening" : state;
  return (
    <div className="max-w-3xl mx-auto p-4">
      <nav className="flex flex-wrap gap-2 mb-6">
        {tabs.map(t => <button key={t} className={t === tab ? "on" : ""} onClick={() => setTab(t)}>{t}</button>)}
      </nav>
      <p role="status" className="text-cyan-300 min-h-6">{note}</p>
      {(tab === "Dashboard" || tab === "Chat") && <div className="flex flex-col items-center gap-3 my-4">
        <div ref={orb} className={"orb " + shown} onClick={stop} title="Tap to interrupt" />
        <span>{shown}</span>
        <button className={mic ? "on" : ""} disabled={!SR} onClick={() => setMic(!mic)}>
          {!SR ? "Voice not supported in this browser" : mic ? "Turn microphone off" : "Turn microphone on"}</button>
      </div>}
      {tab === "Dashboard" && <p className="text-center">
        {data.filter(t => !t.done).length} open tasks. <button onClick={() => send("Give me today's top news with sources")}>Brief me</button></p>}
      {tab === "Chat" && <select className="bg-slate-900 p-2" aria-label="Agent" value={agent} onChange={e => setAgent(e.target.value)}>
        {["Auto", "General", "Research", "Email", "Coding", "Productivity", "Automation", "Knowledge"].map(n => <option key={n}>{n}</option>)}
      </select>}
      {tab === "Chat" && link && <a className="block underline text-cyan-300 my-2" href={link.open} target="_blank" rel="noreferrer">Open {link.label}</a>}
      {tab === "Chat" && msgs.map((m, i) => <p key={i} className={"whitespace-pre-wrap break-words my-3 " + (m.role === "user" ? "text-cyan-300 text-right" : "")}>{m.content}</p>)}
      {(tab === "Tasks" || tab === "Memory" || tab === "Notes") && data.map(x => <div key={x.id} className="flex gap-2 items-center my-2">
        {tab === "Tasks" && <input type="checkbox" className="!flex-none" checked={!!x.done} onChange={() => run("tasks/" + x.id, "PUT", { title: x.title, done: !x.done })} />}
        <span className="flex-1">{x.title}</span>
        {tab === "Tasks" && <button onClick={() => { const t = prompt("Edit task", x.title); if (t) run("tasks/" + x.id, "PUT", { title: t, done: !!x.done }); }}>Edit</button>}
        <button onClick={() => confirm("Delete this item?") && run(source + "/" + x.id, "DELETE")}>Delete</button>
      </div>)}
      {(tab === "Reminders" || tab === "Automation") && <>
        {data.map(x => <div key={x.id} className="flex gap-2 items-center my-2">
          <span className="flex-1">{x.title}: {x.active ? new Date(x.due!).toLocaleString() : "finished"}{x.every ? `, every ${x.every} min` : ""}{x.result && <span className="block whitespace-pre-wrap text-cyan-300">{x.result}</span>}{x.key && <details><summary>Instant trigger</summary><span className="break-all">POST {location.origin}/api/trigger/{x.id} with header X-Trigger-Key: {x.key}</span></details>}</span>
          <button onClick={() => confirm("Delete this item?") && run(source + "/" + x.id, "DELETE")}>Delete</button>
        </div>)}
        <form className="flex flex-col gap-2 mt-4" onSubmit={e => {
          e.preventDefault();
          run(source, "POST", { title: input, due: new Date(due).toISOString(), every }); setInput("");
        }}>
          <input required value={input} onChange={e => setInput(e.target.value)} placeholder={tab === "Automation" ? "Task, e.g. if I have email from my boss, summarise it" : "Remind me to…"} />
          <input required type="datetime-local" aria-label="When" value={due} onChange={e => setDue(e.target.value)} />
          <select className="bg-slate-900 p-2" aria-label="Repeat" value={every} onChange={e => setEvery(Number(e.target.value))}>
            <option value={0}>Once</option><option value={60}>Hourly</option><option value={1440}>Every 24 hours</option><option value={10080}>Weekly</option>
          </select>
          <button>{tab === "Automation" ? "Add automation" : "Add reminder"}</button>
        </form>
      </>}
      {tab === "Documents" && <>
        <label className="block my-3">Add a PDF, image or text file (up to 5 MB) <input type="file" accept=".pdf,.txt,.md,.csv,.png,.jpg,.jpeg,.webp" onChange={e => { upload(e.target.files?.[0]); e.target.value = ""; }} /></label>
        {data.map(x => <div key={x.id} className="flex gap-2 items-center my-2">
          <span className="flex-1 break-all">{x.title}</span>
          <button onClick={() => confirm("Delete this document?") && run("docs/" + x.id, "DELETE")}>Delete</button>
        </div>)}
      </>}
      {tab === "Update" && <Update api={api} />}
      {tab === "Approvals" && data.map(x => <div key={x.id} className="border border-blue-900 rounded p-3 my-3">
        <p>{x.kind?.replace("_", " ")} ({x.status})</p>
        {Object.entries(x.payload ?? {}).map(([k, v]) => <p key={k} className="whitespace-pre-wrap break-all text-cyan-300">{k}: {v}</p>)}
        {x.result && <p>{x.result}</p>}
        {x.status === "pending" && <div className="flex gap-2 mt-2">
          <button onClick={() => run(`actions/${x.id}/approve`, "POST")}>Approve</button>
          <button onClick={() => run(`actions/${x.id}/reject`, "POST")}>Reject</button>
        </div>}
      </div>)}
      {tab === "Meetings" && <Meetings token={token} />}
      {tab === "Automation" && token && <Watches api={api} />}
      {tab === "Activity" && data.map(x => <p key={x.id}>{new Date(x.at!).toLocaleString()}: {x.action}</p>)}
      {["Chat", "Tasks", "Memory", "Notes"].includes(tab) && <form className="flex gap-2 mt-4" onSubmit={e => {
        e.preventDefault();
        if (tab === "Chat") send(input); else if (input.trim()) { run(source, "POST", { title: input }); setInput(""); }
      }}>
        <input value={input} onChange={e => setInput(e.target.value)} placeholder={tab === "Chat" ? "Ask JARVIS" : tab === "Tasks" ? "New task" : tab === "Notes" ? "New note" : "Fact JARVIS may remember"} />
        <button>{tab === "Chat" ? "Send" : "Add"}</button>
      </form>}
      {tab === "Settings" && <div className="flex flex-col gap-3 items-start">
        {token ? <button onClick={() => sb.current?.auth.signOut()}>Sign out</button> :
          <form className="flex flex-col gap-2 w-full" onSubmit={async e => {
            e.preventDefault();
            const r = await sb.current?.auth.signInWithPassword(login);
            setNote(r?.error ? r.error.message : "Signed in");
          }}>
            <input required type="email" placeholder="Email" value={login.email} onChange={e => setLogin({ ...login, email: e.target.value })} />
            <input required type="password" placeholder="Password" value={login.password} onChange={e => setLogin({ ...login, password: e.target.value })} />
            <button>Sign in</button>
          </form>}
        <label><input type="checkbox" checked={follow} onChange={() => setFollow(!follow)} /> Orb follows my volume (turn off if voice stops working)</label>
        <label><input type="checkbox" checked={wake} onChange={() => setWake(!wake)} /> Require "Hey Jarvis"</label>
        <button onClick={() => confirm("Clear all chat history?") && run("messages", "DELETE")}>Clear chat history</button>
        {token && <Keys key={token} api={api} />}
        <p>Computer control is not built yet.</p>
      </div>}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
