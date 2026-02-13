import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import * as XLSX from "xlsx";

// ─── COLORS (dynamic) ───
const lightTheme = {
  bg: "#f4f5f7", surface: "#ffffff", accent: "#0fbe8a",
  accentLight: "rgba(15,190,138,0.08)", accentMid: "rgba(15,190,138,0.25)",
  red: "#ef4444", redLight: "rgba(239,68,68,0.07)",
  orange: "#f59e0b", orangeLight: "rgba(245,158,11,0.08)",
  text: "#111827", textMid: "#4b5563", textDim: "#9ca3af",
  border: "#e5e7eb", borderLight: "#f3f4f6",
};
const darkTheme = {
  bg: "#0f1117", surface: "#1a1d27", accent: "#0fbe8a",
  accentLight: "rgba(15,190,138,0.12)", accentMid: "rgba(15,190,138,0.3)",
  red: "#f87171", redLight: "rgba(248,113,113,0.1)",
  orange: "#fbbf24", orangeLight: "rgba(251,191,36,0.1)",
  text: "#f3f4f6", textMid: "#9ca3af", textDim: "#6b7280",
  border: "#2d3140", borderLight: "#232736",
};
let C = lightTheme;

const font = "'Plus Jakarta Sans', system-ui, sans-serif";
const mono = "'JetBrains Mono', 'SF Mono', monospace";

const fmtTime = (d) => d.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
const fmtTimeShort = (d) => d.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" });
const fmtDate = (d) => d.toLocaleDateString("es-MX", { weekday: "long", year: "numeric", month: "long", day: "numeric" });

// Title Case: JESUS ARREDONDO MAYORAL → Jesus Arredondo Mayoral
const titleCase = (str) =>
  str.toLowerCase().replace(/(?:^|\s)\S/g, (c) => c.toUpperCase());

// ─── AVENT BRAND ───
const brandGrad = "linear-gradient(135deg, #e8734a, #d4548a)";
const AventMark = ({ size = 11 }) => (
  <span style={{
    fontFamily: font, fontWeight: 800, fontSize: size, letterSpacing: 2,
    background: brandGrad, WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
    textTransform: "uppercase",
  }}>AVENT</span>
);

// ═══════════════════════════════════════
// COMPONENTS
// ═══════════════════════════════════════

function LiveClock({ size }) {
  const [now, setNow] = useState(new Date());
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(id); }, []);
  return (
    <div style={{ fontFamily: mono, color: C.accent, fontSize: size || 28, fontWeight: 700, letterSpacing: 1 }}>
      {fmtTime(now)}
    </div>
  );
}

// ─── ARRIVAL TREND (smooth area) ───
function ArrivalTrend({ checkins }) {
  const data = useMemo(() => {
    const valid = checkins.filter(c => !c.isDuplicate);
    if (valid.length === 0) return [];
    const buckets = {};
    valid.forEach(c => {
      const d = c.time;
      const min = Math.floor(d.getMinutes() / 5) * 5;
      const key = `${String(d.getHours()).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
      buckets[key] = (buckets[key] || 0) + 1;
    });
    return Object.entries(buckets).sort(([a],[b]) => a.localeCompare(b)).map(([t, v]) => ({ time: t, inflow: v }));
  }, [checkins]);

  return (
    <div style={{ height: "100%" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
        <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: 1.5, color: C.textMid, textTransform: "uppercase" }}>
          Tendencia de Llegadas
        </span>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <span style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 10, color: C.textDim }}>
            <span style={{ width: 8, height: 8, borderRadius: "50%", background: C.accent, display: "inline-block" }} /> Flujo
          </span>
        </div>
      </div>
      {data.length === 0 ? (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: 120, color: C.textDim, fontSize: 13 }}>
          Esperando registros...
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={130}>
          <AreaChart data={data} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
            <defs>
              <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={C.accent} stopOpacity={0.2} />
                <stop offset="100%" stopColor={C.accent} stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <XAxis dataKey="time" tick={{ fontSize: 10, fill: C.textDim }} axisLine={false} tickLine={false} />
            <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: C.textDim }} axisLine={false} tickLine={false} />
            <Tooltip
              contentStyle={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 8, fontSize: 12, fontFamily: font }}
              formatter={(v) => [`${v}`, "Llegadas"]}
            />
            <Area type="monotone" dataKey="inflow" stroke={C.accent} strokeWidth={2.5} fill="url(#areaGrad)" />
          </AreaChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}

// ─── MOVEMENT STREAM ITEM ───
function StreamItem({ entry, isNew, onDelete }) {
  const isDup = entry.isDuplicate;
  const [hover, setHover] = useState(false);
  const [confirming, setConfirming] = useState(false);

  if (confirming) {
    return (
      <div style={{
        display: "flex", alignItems: "center", gap: 8,
        padding: "10px 16px", borderRadius: 10, marginBottom: 6,
        background: C.redLight, border: `1px solid ${C.red}33`,
        animation: "slideIn 0.2s ease",
      }}>
        <div style={{ flex: 1, fontSize: 12, fontWeight: 600, color: C.red }}>
          ¿Eliminar a {entry.name}?
        </div>
        <button onMouseDown={(e) => { e.preventDefault(); onDelete(); }} style={{
          background: C.red, color: "#fff", border: "none", borderRadius: 6,
          padding: "6px 14px", fontSize: 11, fontWeight: 700, cursor: "pointer",
        }}>Sí, eliminar</button>
        <button onMouseDown={(e) => { e.preventDefault(); setConfirming(false); }} style={{
          background: C.surface, color: C.textDim, border: `1px solid ${C.border}`,
          borderRadius: 6, padding: "6px 12px", fontSize: 11, fontWeight: 600, cursor: "pointer",
        }}>No</button>
      </div>
    );
  }

  return (
    <div
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        display: "flex", alignItems: "center", gap: 12,
        padding: "12px 16px", borderRadius: 10, marginBottom: 6,
        background: isDup ? C.redLight : hover ? C.borderLight : "transparent",
        border: isDup ? `1px solid ${C.red}22` : `1px solid transparent`,
        animation: isNew ? "slideIn 0.3s ease" : "none",
        transition: "background 0.2s",
      }}>
      <div style={{
        width: 10, height: 10, borderRadius: "50%", flexShrink: 0,
        background: isDup ? C.red : C.accent,
      }} />
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: isDup ? C.red : C.text, letterSpacing: 0.3 }}>
          {entry.name}
        </div>
        <div style={{
          fontSize: 11, fontWeight: 600, marginTop: 2,
          color: isDup ? C.red : C.accent,
          textTransform: "uppercase", letterSpacing: 0.5,
        }}>
          {isDup ? "ENTRADA DUPLICADA - RECHAZADA" : "ENTRADA CONFIRMADA"}
        </div>
      </div>
      <div style={{ fontSize: 12, color: C.textDim, fontFamily: mono, flexShrink: 0 }}>
        {fmtTime(entry.time)}
      </div>
      {onDelete && hover && (
        <button
          onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); setConfirming(true); }}
          style={{
            background: C.redLight, border: `1px solid ${C.red}33`,
            cursor: "pointer", color: C.red,
            fontSize: 14, fontWeight: 600, padding: "4px 8px", borderRadius: 6,
            flexShrink: 0, lineHeight: 1,
          }}
          title="Eliminar registro"
        >✕</button>
      )}
    </div>
  );
}

// ═══════════════════════════════════════
// MAIN APP
// ═══════════════════════════════════════
export default function EmployeeCheckInV2() {
  const [screen, setScreen] = useState("upload"); // upload | scan | summary
  const [dark, setDark] = useState(false);
  const [eventTitle, setEventTitle] = useState("");
  const [employees, setEmployees] = useState([]);
  const [checkins, setCheckins] = useState([]);
  const [inputVal, setInputVal] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchRegistered, setSearchRegistered] = useState("");
  const [showFullHistory, setShowFullHistory] = useState(false);
  const [kioskMode, setKioskMode] = useState(false);
  const [lastAlert, setLastAlert] = useState(null);
  const [autoFocus, setAutoFocus] = useState(true);
  // Manual add prompt
  const [manualAdd, setManualAdd] = useState(null); // { raw, norm }
  const [manualName, setManualName] = useState("");
  const manualNameRef = useRef(null);
  const inputRef = useRef(null);
  const kioskInputRef = useRef(null);
  const fileInputRef = useRef(null);

  // Auto-focus (pause when manual add is active or disabled)
  useEffect(() => {
    if (screen === "scan" && autoFocus && !manualAdd) {
      const ref = kioskMode ? kioskInputRef : inputRef;
      const refocus = () => ref.current?.focus();
      refocus();
      const id = setInterval(refocus, 600);
      return () => clearInterval(id);
    }
  }, [screen, kioskMode, manualAdd, autoFocus]);

  // ─── PARSE EXCEL ───
  const handleFile = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const XL = XLSX;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const wb = XL.read(ev.target.result, { type: "array" });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const rows = XL.utils.sheet_to_json(ws, { defval: "" });
        if (rows.length === 0) { alert("Archivo vacío."); return; }
        const keys = Object.keys(rows[0]);
        const idKey = keys.find(k => /num|emp|id|no\b|código|badge/i.test(k)) || keys[0];
        const nameKey = keys.find(k => /nom|name|empleado/i.test(k) && k !== idKey) || keys[1];
        if (!nameKey) { alert("No se encontró columna de nombre."); return; }
        const parsed = rows
          .map(r => ({ id: String(r[idKey]).trim(), name: titleCase(String(r[nameKey]).trim()) }))
          .filter(r => r.id && r.name && r.id !== "undefined");
        if (parsed.length === 0) { alert("No se encontraron registros."); return; }
        setEmployees(parsed);
        setScreen("scan");
      } catch { alert("Error al leer el archivo."); }
    };
    reader.readAsArrayBuffer(file);
  };

  // ─── NORMALIZE ───
  const normalize = (raw) => {
    const t = raw.trim();
    if (t.length >= 7) return t.substring(1, 6).replace(/^0+/, "") || "0";
    return t.replace(/^0+/, "") || t;
  };

  // ─── PROCESS SCAN ───
  const processScan = useCallback((val) => {
    const raw = val.trim();
    if (!raw) return;
    const norm = normalize(raw);
    const emp = employees.find(e => e.id === norm);

    if (!emp) {
      // Show manual add prompt instead of just alert
      setManualAdd({ raw, norm });
      setManualName("");
      setLastAlert({ type: "unknown", raw, norm });
      setInputVal("");
      setTimeout(() => manualNameRef.current?.focus(), 100);
      return;
    }

    const alreadyIn = checkins.some(c => c.id === norm && !c.isDuplicate);
    const now = new Date();
    setCheckins(prev => [{ id: norm, name: emp.name, time: now, isDuplicate: alreadyIn, rawScan: raw }, ...prev]);

    if (alreadyIn) {
      setLastAlert({ type: "duplicate", name: emp.name, id: norm });
      setTimeout(() => setLastAlert(null), 4000);
    } else {
      setLastAlert(null);
    }
    setInputVal("");
  }, [employees, checkins]);

  // ─── MANUAL ADD ───
  const confirmManualAdd = () => {
    if (!manualAdd || !manualName.trim()) return;
    const name = titleCase(manualName.trim());
    const id = manualAdd.norm;
    // Add to employees list
    setEmployees(prev => [...prev, { id, name }]);
    // Auto check-in
    setCheckins(prev => [{ id, name, time: new Date(), isDuplicate: false, rawScan: manualAdd.raw, manual: true }, ...prev]);
    setLastAlert(null);
    setManualAdd(null);
    setManualName("");
  };

  const cancelManualAdd = () => {
    setManualAdd(null);
    setManualName("");
    setLastAlert(null);
  };

  // ─── DELETE CHECKIN (remove all entries for employee) ───
  const deleteCheckin = (entry) => {
    setCheckins(prev => prev.filter(c => c.id !== entry.id));
  };

  const handleKeyDown = (e) => { if (e.key === "Enter") { e.preventDefault(); processScan(inputVal); } };

  // ─── COMPUTED ───
  const uniqueIds = [...new Set(checkins.filter(c => !c.isDuplicate).map(c => c.id))];
  const presentCount = uniqueIds.length;
  const pendingCount = employees.length - presentCount;
  const presentSet = new Set(uniqueIds);
  const pct = employees.length > 0 ? Math.round((presentCount / employees.length) * 100) : 0;

  const lastSuccess = checkins.find(c => !c.isDuplicate) || null;

  // Pendientes (no registrados)
  const pendingList = employees.filter(e => !presentSet.has(e.id));

  // ─── EXPORT ───
  const exportReport = async () => {
    const XL = XLSX;
    const data = employees.map(emp => {
      const recs = checkins.filter(c => c.id === emp.id);
      const first = recs.filter(r => !r.isDuplicate).pop();
      return {
        "No. Empleado": emp.id, "Nombre": emp.name,
        "Presente": presentSet.has(emp.id) ? "SÍ" : "NO",
        "Hora Registro": first ? fmtTime(first.time) : "—",
        "Duplicados": recs.filter(r => r.isDuplicate).length,
      };
    });
    const title = eventTitle || "Control de Asistencia";
    const dateStr = fmtDate(new Date());
    const hdr = [
      { "No. Empleado": title },
      { "No. Empleado": `Fecha: ${dateStr}` },
      { "No. Empleado": `Total: ${employees.length} | Presentes: ${presentCount} | Pendientes: ${pendingCount}` },
      {},
    ];
    const ws = XL.utils.json_to_sheet([...hdr, ...data]);
    ws["!cols"] = [{ wch: 15 }, { wch: 30 }, { wch: 10 }, { wch: 15 }, { wch: 14 }];
    const wb = XL.utils.book_new();
    XL.utils.book_append_sheet(wb, ws, "Asistencia");
    const safe = title.replace(/[^a-zA-Z0-9áéíóúñÁÉÍÓÚÑ ]/g, "").substring(0, 30).trim();
    XL.writeFile(wb, `${safe}_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const handleReset = () => {
    if (window.confirm("¿Reiniciar todo?")) {
      setScreen("upload"); setEventTitle(""); setEmployees([]); setCheckins([]);
      setInputVal(""); setSearchQuery(""); setSearchRegistered("");
      setShowFullHistory(false); setKioskMode(false); setLastAlert(null);
      setManualAdd(null); setManualName("");
    }
  };

  // ─── DYNAMIC THEME ───
  C = dark ? darkTheme : lightTheme;

  // ─── STYLES ───
  const css = `
    @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');
    * { box-sizing: border-box; margin: 0; padding: 0; }
    @keyframes slideIn { from { opacity:0; transform:translateY(-8px); } to { opacity:1; transform:translateY(0); } }
    @keyframes fadeUp { from { opacity:0; transform:translateY(16px); } to { opacity:1; transform:translateY(0); } }
    @keyframes popIn { 0% { transform:scale(0.9); opacity:0; } 60% { transform:scale(1.02); } 100% { transform:scale(1); opacity:1; } }
    input:focus { outline: none; }
    ::-webkit-scrollbar { width: 5px; }
    ::-webkit-scrollbar-track { background: transparent; }
    ::-webkit-scrollbar-thumb { background: #d1d5db; border-radius: 3px; }
  `;

  const card = { background: C.surface, border: `1px solid ${C.border}`, borderRadius: 14, padding: 20 };

  // ═════════════════════ UPLOAD SCREEN ═════════════════════
  if (screen === "upload") {
    return (
      <div style={{ minHeight: "100vh", background: C.bg, color: C.text, fontFamily: font, display: "flex", alignItems: "center", justifyContent: "center", padding: 30, position: "relative" }}>
        <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 3, background: brandGrad }} />
        <style>{css}</style>
        <div style={{ textAlign: "center", maxWidth: 480, animation: "fadeUp 0.5s ease" }}>
          {/* Avent brand header */}
          <div style={{
            width: 72, height: 72, borderRadius: 18, display: "flex", alignItems: "center", justifyContent: "center",
            margin: "0 auto 20px", background: brandGrad, boxShadow: "0 8px 24px rgba(232,115,74,0.25)",
          }}>
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round">
              <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2" />
              <rect x="9" y="3" width="6" height="4" rx="1" />
              <path d="M9 14l2 2 4-4" />
            </svg>
          </div>
          <AventMark size={14} />
          <h1 style={{ fontSize: 24, fontWeight: 800, marginTop: 6, marginBottom: 6 }}>Control de Asistencia</h1>
          <p style={{ color: C.textDim, fontSize: 14, marginBottom: 28, lineHeight: 1.6 }}>
            Carga la lista de empleados para iniciar el registro.
          </p>
          <div style={{ marginBottom: 20, textAlign: "left" }}>
            <label style={{ fontSize: 11, fontWeight: 700, color: C.accent, letterSpacing: 1, display: "block", marginBottom: 6, textTransform: "uppercase" }}>
              Título del evento
            </label>
            <input value={eventTitle} onChange={(e) => setEventTitle(e.target.value)}
              placeholder="Ej: Evento 10 de Mayo, Capacitación..."
              style={{ width: "100%", background: "#fff", border: `1px solid ${C.border}`, borderRadius: 10, padding: "12px 14px", color: C.text, fontSize: 14, fontFamily: font }} />
          </div>
          <input ref={fileInputRef} type="file" accept=".xlsx,.xls,.csv" onChange={handleFile} style={{ display: "none" }} />
          <button onClick={() => fileInputRef.current?.click()} style={{
            background: C.accent, color: "#fff", border: "none", borderRadius: 10, padding: "14px 36px",
            fontSize: 15, fontWeight: 700, cursor: "pointer", boxShadow: `0 4px 16px ${C.accentMid}`,
          }}>📁 Seleccionar Archivo Excel</button>

          <div style={{ marginTop: 32, padding: 16, background: C.surface, borderRadius: 10, border: `1px solid ${C.border}`, textAlign: "left" }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: C.accent, marginBottom: 8, letterSpacing: 1 }}>FORMATO ESPERADO</div>
            <div style={{ fontFamily: mono, fontSize: 12, color: C.textDim, lineHeight: 2 }}>
              <div style={{ display: "flex", gap: 24, borderBottom: `1px solid ${C.border}`, paddingBottom: 4, marginBottom: 4 }}>
                <span style={{ color: C.text, fontWeight: 600, minWidth: 110 }}>No. Empleado</span>
                <span style={{ color: C.text, fontWeight: 600 }}>Nombre</span>
              </div>
              <div style={{ display: "flex", gap: 24 }}><span style={{ minWidth: 110 }}>10245</span><span>Juan Pérez López</span></div>
              <div style={{ display: "flex", gap: 24 }}><span style={{ minWidth: 110 }}>10312</span><span>María García Ruiz</span></div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ═════════════════════ SUMMARY / REPORT PREVIEW ═════════════════════
  if (screen === "summary") {
    const validCheckins = checkins.filter(c => !c.isDuplicate);
    const dupTotal = checkins.filter(c => c.isDuplicate).length;
    const manualTotal = checkins.filter(c => c.manual).length;

    // Hora pico (5-min bucket with most arrivals)
    const buckets = {};
    validCheckins.forEach(c => {
      const d = c.time;
      const key = `${String(d.getHours()).padStart(2,"0")}:${String(Math.floor(d.getMinutes()/5)*5).padStart(2,"0")}`;
      buckets[key] = (buckets[key] || 0) + 1;
    });
    const peakEntry = Object.entries(buckets).sort((a,b) => b[1] - a[1])[0];
    const peakTime = peakEntry ? peakEntry[0] : "—";
    const peakCount = peakEntry ? peakEntry[1] : 0;

    // First and last registration
    const firstReg = validCheckins.length > 0 ? validCheckins[validCheckins.length - 1] : null;
    const lastReg = validCheckins.length > 0 ? validCheckins[0] : null;

    // Duration
    const durationMs = firstReg && lastReg ? lastReg.time - firstReg.time : 0;
    const durationMin = Math.round(durationMs / 60000);

    // Average time between registrations
    const avgMs = validCheckins.length > 1 ? durationMs / (validCheckins.length - 1) : 0;
    const avgSec = Math.round(avgMs / 1000);

    // Sparkline data (arrivals per minute for mini chart)
    const sparkData = (() => {
      const mins = {};
      validCheckins.forEach(c => {
        const key = Math.floor(c.time.getTime() / 60000);
        mins[key] = (mins[key] || 0) + 1;
      });
      return Object.entries(mins).sort(([a],[b]) => a - b).map(([,v]) => v);
    })();

    const Sparkline = ({ data, color, w = 80, h = 24 }) => {
      if (data.length < 2) return null;
      const max = Math.max(...data);
      const pts = data.map((v, i) => `${(i / (data.length - 1)) * w},${h - (v / max) * h}`).join(" ");
      return (
        <svg width={w} height={h} style={{ display: "block" }}>
          <polyline points={pts} fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    };

    // Cumulative sparkline
    const cumulativeData = (() => {
      let acc = 0;
      return sparkData.map(v => { acc += v; return acc; });
    })();

    const stat = (label, value, color, spark) => (
      <div style={{
        display: "flex", justifyContent: "space-between", alignItems: "center",
        padding: "10px 14px", borderBottom: `1px solid ${C.borderLight}`,
      }}>
        <span style={{ fontSize: 12, color: C.textDim, fontWeight: 500 }}>{label}</span>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {spark && <Sparkline data={spark} color={color || C.accent} />}
          <span style={{ fontSize: 16, fontWeight: 700, color: color || C.text, fontFamily: mono, minWidth: 50, textAlign: "right" }}>{value}</span>
        </div>
      </div>
    );

    return (
      <div style={{ minHeight: "100vh", background: C.bg, color: C.text, fontFamily: font, padding: "24px 28px" }}>
        <style>{css}</style>

        {/* Header */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
          <div>
            <div style={{ fontSize: 11, color: C.textDim, fontWeight: 600, textTransform: "uppercase", letterSpacing: 1 }}>Resumen del Evento</div>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span style={{ fontSize: 22, fontWeight: 800 }}>{eventTitle || "Control de Asistencia"}</span>
              <AventMark size={10} />
            </div>
            <div style={{ fontSize: 13, color: C.textDim, marginTop: 2, textTransform: "capitalize" }}>{fmtDate(new Date())}</div>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button onMouseDown={(e) => { e.preventDefault(); exportReport(); }} style={{
              background: C.accent, color: "#fff", border: "none", borderRadius: 8,
              padding: "8px 16px", fontSize: 12, fontWeight: 700, cursor: "pointer",
            }}>📥 Descargar Excel</button>
            <button onMouseDown={(e) => { e.preventDefault(); setScreen("scan"); }} style={{
              background: C.surface, border: `1px solid ${C.border}`, borderRadius: 8,
              padding: "8px 16px", fontSize: 12, fontWeight: 600, color: C.textMid, cursor: "pointer",
            }}>← Volver</button>
          </div>
        </div>

        {/* Compact two-column stats */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 20 }}>
          {/* Left: Key metrics */}
          <div style={{ ...card, padding: 0, overflow: "hidden" }}>
            <div style={{ padding: "12px 14px 0", fontSize: 11, fontWeight: 700, letterSpacing: 1.2, color: C.textMid, textTransform: "uppercase" }}>Métricas</div>
            {stat("Asistencia", `${pct}%`, C.accent, cumulativeData)}
            {stat("Presentes", presentCount, C.accent)}
            {stat("Pendientes", pendingCount, C.orange)}
            {stat("Duplicados", dupTotal, dupTotal > 0 ? C.red : C.textDim)}
            {stat("Total Escaneos", checkins.length, C.textMid)}
          </div>

          {/* Right: Timing */}
          <div style={{ ...card, padding: 0, overflow: "hidden" }}>
            <div style={{ padding: "12px 14px 0", fontSize: 11, fontWeight: 700, letterSpacing: 1.2, color: C.textMid, textTransform: "uppercase" }}>Tiempos</div>
            {stat("Hora Pico", peakTime, C.accent, sparkData)}
            {stat("Registros en pico", peakCount, C.textMid)}
            {stat("Duración", `${durationMin} min`, C.textMid)}
            {stat("Vel. Promedio", avgSec > 0 ? `${avgSec}s/reg` : "—", C.textMid)}
            {firstReg && stat("Primer registro", fmtTimeShort(firstReg.time), C.textMid)}
            {lastReg && stat("Último registro", fmtTimeShort(lastReg.time), C.textMid)}
          </div>
        </div>

        {/* Employee table preview */}
        <div style={{ ...card, marginBottom: 20 }}>
          <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: 1.5, color: C.textMid, textTransform: "uppercase", marginBottom: 14 }}>
            Vista Previa del Reporte
          </div>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr style={{ borderBottom: `2px solid ${C.border}` }}>
                  {["#", "Nombre", "Estado", "Hora", "Duplicados"].map(h => (
                    <th key={h} style={{ textAlign: "left", padding: "8px 12px", fontWeight: 700, color: C.textMid, fontSize: 11, textTransform: "uppercase", letterSpacing: 1 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {employees.map(emp => {
                  const recs = checkins.filter(c => c.id === emp.id);
                  const firstIn = recs.filter(r => !r.isDuplicate).pop();
                  const isPresent = presentSet.has(emp.id);
                  const dups = recs.filter(r => r.isDuplicate).length;
                  return (
                    <tr key={emp.id} style={{ borderBottom: `1px solid ${C.borderLight}` }}>
                      <td style={{ padding: "8px 12px", fontFamily: mono, color: C.textDim }}>{emp.id}</td>
                      <td style={{ padding: "8px 12px", fontWeight: 500 }}>{emp.name}</td>
                      <td style={{ padding: "8px 12px" }}>
                        <span style={{
                          display: "inline-block", padding: "2px 10px", borderRadius: 20, fontSize: 11, fontWeight: 700,
                          background: isPresent ? C.accentLight : C.orangeLight,
                          color: isPresent ? C.accent : C.orange,
                        }}>{isPresent ? "Presente" : "Pendiente"}</span>
                      </td>
                      <td style={{ padding: "8px 12px", fontFamily: mono, color: C.textDim }}>{firstIn ? fmtTime(firstIn.time) : "—"}</td>
                      <td style={{ padding: "8px 12px", fontFamily: mono, color: dups > 0 ? C.red : C.textDim }}>{dups}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // ═════════════════════ KIOSK MODE ═════════════════════
  if (kioskMode) {
    return (
      <div style={{ minHeight: "100vh", background: C.bg, color: C.text, fontFamily: font, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 40, position: "relative" }}>
        <style>{css}</style>
        <button onClick={() => setKioskMode(false)} style={{ position: "absolute", top: 16, right: 20, background: C.surface, border: `1px solid ${C.border}`, borderRadius: 8, padding: "8px 16px", fontSize: 11, fontWeight: 600, color: C.textDim, cursor: "pointer" }}>✕ Salir</button>

        <h1 style={{ fontSize: 28, fontWeight: 800, marginBottom: 4, textTransform: "uppercase", letterSpacing: 1 }}>
          {eventTitle || "Control de Asistencia"} <span style={{ color: C.accent }}>●</span>
        </h1>
        <LiveClock size={42} />

        <div style={{ display: "flex", gap: 20, margin: "24px 0", fontSize: 14 }}>
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: 11, color: C.textDim, fontWeight: 600, textTransform: "uppercase", letterSpacing: 1 }}>Capacidad</div>
            <div style={{ fontFamily: mono, fontWeight: 800, fontSize: 40 }}>
              <span style={{ color: C.text }}>{presentCount}</span>
              <span style={{ color: C.textDim, fontSize: 20 }}> /{employees.length}</span>
            </div>
          </div>
          <div style={{ width: 1, background: C.border }} />
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: 11, color: C.orange, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1 }}>Pendientes</div>
            <div style={{ fontFamily: mono, fontWeight: 800, fontSize: 40, color: C.orange }}>{pendingCount}</div>
          </div>
        </div>

        {/* Last result big */}
        {lastSuccess && (
          <div key={lastSuccess.time.getTime()} style={{ textAlign: "center", margin: "16px 0 28px", animation: "popIn 0.4s ease" }}>
            <div style={{ width: 56, height: 56, borderRadius: "50%", background: C.accentLight, border: `2px solid ${C.accent}`, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 12px" }}>
              <span style={{ fontSize: 28 }}>✓</span>
            </div>
            <div style={{ fontSize: 36, fontWeight: 800, letterSpacing: 0.5 }}>{lastSuccess.name}</div>
            <div style={{ fontFamily: mono, fontSize: 16, color: C.textDim, marginTop: 4 }}>
              UID: {lastSuccess.id} &nbsp; <span style={{ color: C.accent, fontWeight: 700 }}>REGISTRADO A LAS {fmtTime(lastSuccess.time)}</span>
            </div>
          </div>
        )}

        {/* Alert */}
        {lastAlert && !manualAdd && (
          <div style={{
            background: lastAlert.type === "duplicate" ? C.redLight : C.orangeLight,
            border: `1.5px solid ${lastAlert.type === "duplicate" ? C.red : C.orange}`,
            borderRadius: 10, padding: "14px 24px", marginBottom: 16, maxWidth: 600, width: "100%",
            color: lastAlert.type === "duplicate" ? C.red : C.orange,
            fontSize: 16, fontWeight: 700, textAlign: "center", animation: "slideIn 0.3s ease",
          }}>
            {lastAlert.type === "duplicate"
              ? `⚠ DUPLICADO — ${lastAlert.name} (#${lastAlert.id})`
              : `❓ NO ENCONTRADO — "${lastAlert.raw}" → "${lastAlert.norm}"`}
          </div>
        )}

        {/* Manual add in kiosk */}
        {manualAdd && (
          <div style={{
            background: C.orangeLight, border: `1.5px solid ${C.orange}`,
            borderRadius: 12, padding: "16px 20px", marginBottom: 16, maxWidth: 600, width: "100%",
            animation: "slideIn 0.3s ease",
          }}>
            <div style={{ fontSize: 16, fontWeight: 700, color: C.orange, marginBottom: 8, textAlign: "center" }}>
              #{manualAdd.norm} no encontrado
            </div>
            <div style={{ fontSize: 14, color: C.textMid, marginBottom: 12, textAlign: "center" }}>
              Escribe el nombre para agregar manualmente
            </div>
            <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
              <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 8, padding: "12px 14px", fontFamily: mono, fontSize: 16, fontWeight: 600, color: C.text, minWidth: 80, textAlign: "center" }}>
                #{manualAdd.norm}
              </div>
              <input value={manualName} onChange={(e) => setManualName(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); confirmManualAdd(); } }}
                placeholder="Nombre completo..."
                style={{ flex: 1, background: C.surface, border: `1px solid ${C.border}`, borderRadius: 8, padding: "12px 14px", color: C.text, fontSize: 16, fontFamily: font }} />
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={confirmManualAdd} disabled={!manualName.trim()} style={{
                flex: 1, background: manualName.trim() ? C.accent : C.border, color: "#fff", border: "none",
                borderRadius: 8, padding: "10px", fontSize: 13, fontWeight: 700, cursor: manualName.trim() ? "pointer" : "default",
              }}>✓ Agregar y Registrar</button>
              <button onClick={cancelManualAdd} style={{
                background: C.surface, color: C.textDim, border: `1px solid ${C.border}`,
                borderRadius: 8, padding: "10px 16px", fontSize: 13, fontWeight: 600, cursor: "pointer",
              }}>Cancelar</button>
            </div>
          </div>
        )}

        {/* Input */}
        <div style={{ ...card, width: "100%", maxWidth: 550, textAlign: "center" }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: C.accent, marginBottom: 8, letterSpacing: 1.5, textTransform: "uppercase" }}>Escaneo</div>
          <input ref={kioskInputRef} value={inputVal} onChange={(e) => setInputVal(e.target.value)} onKeyDown={handleKeyDown}
            placeholder="Esperando entrada ..."
            style={{ width: "100%", background: C.bg, border: `1.5px solid ${C.border}`, borderRadius: 10, padding: "16px", color: C.text, fontSize: 20, fontFamily: mono, fontWeight: 600, textAlign: "center" }} />
        </div>

      </div>
    );
  }

  // ═════════════════════ MAIN DASHBOARD ═════════════════════
  const visibleStream = showFullHistory ? checkins : checkins.slice(0, 6);

  return (
    <div style={{ minHeight: "100vh", background: C.bg, color: C.text, fontFamily: font, padding: "16px 20px" }}>
      <style>{css}</style>

      {/* ── TOP BAR ── */}
      <div style={{
        display: "flex", justifyContent: "space-between", alignItems: "center",
        marginBottom: 20, background: C.surface, borderRadius: 14,
        border: `1px solid ${C.border}`, padding: "14px 20px",
      }}>
        {/* Left: title */}
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ position: "relative", width: 40, height: 40 }}>
            <svg width="40" height="40" viewBox="0 0 40 40">
              <circle cx="20" cy="20" r="17" fill="none" stroke={C.border} strokeWidth="3" />
              <circle cx="20" cy="20" r="17" fill="none" stroke={C.accent} strokeWidth="3"
                strokeDasharray={`${2 * Math.PI * 17}`}
                strokeDashoffset={`${2 * Math.PI * 17 * (1 - pct / 100)}`}
                strokeLinecap="round"
                transform="rotate(-90 20 20)"
                style={{ transition: "stroke-dashoffset 0.5s ease" }}
              />
            </svg>
            <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 800, fontFamily: mono, color: C.text }}>
              {pct}%
            </div>
          </div>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ fontSize: 16, fontWeight: 800, letterSpacing: -0.2 }}>
                {eventTitle || "Control de Asistencia"}
              </span>
              <AventMark size={9} />
            </div>
            <div style={{ fontSize: 11, color: C.textDim, marginTop: 1 }}>
              <span style={{ color: C.accent, fontWeight: 700 }}>{presentCount}</span> de {employees.length} registrados · <span style={{ color: C.orange, fontWeight: 600 }}>{pendingCount} pendientes</span>
            </div>
          </div>
        </div>

        {/* Right: actions */}
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <button onMouseDown={(e) => { e.preventDefault(); setScreen("summary"); }} style={{
            background: C.accent, color: "#fff", border: "none", borderRadius: 8,
            padding: "7px 14px", fontSize: 11, fontWeight: 700, cursor: "pointer",
          }}>📊 Resumen</button>
          <button onMouseDown={(e) => { e.preventDefault(); handleReset(); }} style={{
            background: "transparent", color: C.textDim, border: `1px solid ${C.border}`,
            borderRadius: 8, padding: "7px 10px", fontSize: 11, fontWeight: 600, cursor: "pointer",
          }}>🔄</button>
          <button onMouseDown={(e) => { e.preventDefault(); setDark(d => !d); }} style={{
            background: C.surface, border: `1px solid ${C.border}`, borderRadius: 8,
            padding: "7px 10px", fontSize: 14, cursor: "pointer", lineHeight: 1,
          }}>{dark ? "☀️" : "🌙"}</button>
          <LiveClock size={22} />
          <button onMouseDown={(e) => { e.preventDefault(); setKioskMode(true); }} style={{
            background: C.bg, border: `1px solid ${C.border}`, borderRadius: 8,
            padding: "7px 12px", fontSize: 11, fontWeight: 600, color: C.textMid, cursor: "pointer",
          }}>🖥️ Kiosco</button>
        </div>
      </div>

      {/* ── ALERT ── */}
      {lastAlert && !manualAdd && (
        <div style={{
          background: lastAlert.type === "duplicate" ? C.redLight : C.orangeLight,
          border: `1.5px solid ${lastAlert.type === "duplicate" ? C.red : C.orange}`,
          borderRadius: 10, padding: "12px 18px", marginBottom: 14,
          color: lastAlert.type === "duplicate" ? C.red : C.orange,
          fontSize: 14, fontWeight: 700, animation: "slideIn 0.3s ease",
        }}>
          {lastAlert.type === "duplicate"
            ? `⚠ DUPLICADO — ${lastAlert.name} (#${lastAlert.id}) ya fue registrado`
            : `❓ NO ENCONTRADO — Escaneado: "${lastAlert.raw}" → Normalizado: "${lastAlert.norm}"`}
        </div>
      )}

      {/* ── MANUAL ADD PROMPT ── */}
      {manualAdd && (
        <div style={{
          background: C.orangeLight, border: `1.5px solid ${C.orange}`,
          borderRadius: 12, padding: "16px 20px", marginBottom: 14,
          animation: "slideIn 0.3s ease",
        }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: C.orange, marginBottom: 10 }}>
            ❓ #{manualAdd.norm} no se encontró en la lista
          </div>
          <div style={{ fontSize: 13, color: C.textMid, marginBottom: 12 }}>
            ¿Deseas agregar esta entrada manualmente? Confirma el número y escribe el nombre del empleado.
          </div>
          <div style={{ display: "flex", gap: 8, marginBottom: 10, alignItems: "center" }}>
            <div style={{
              background: C.surface, border: `1px solid ${C.border}`, borderRadius: 8,
              padding: "10px 14px", fontFamily: mono, fontSize: 14, fontWeight: 600,
              color: C.text, minWidth: 80, textAlign: "center",
            }}>
              #{manualAdd.norm}
            </div>
            <input
              ref={manualNameRef}
              value={manualName}
              onChange={(e) => setManualName(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); confirmManualAdd(); } }}
              placeholder="Nombre completo del empleado..."
              style={{
                flex: 1, background: C.surface, border: `1px solid ${C.border}`, borderRadius: 8,
                padding: "10px 14px", color: C.text, fontSize: 14, fontFamily: font,
              }}
            />
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={confirmManualAdd} disabled={!manualName.trim()} style={{
              flex: 1, background: manualName.trim() ? C.accent : C.border, color: "#fff", border: "none",
              borderRadius: 8, padding: "10px", fontSize: 12, fontWeight: 700, cursor: manualName.trim() ? "pointer" : "default",
              textTransform: "uppercase", letterSpacing: 1, opacity: manualName.trim() ? 1 : 0.5,
            }}>✓ Agregar y Registrar</button>
            <button onClick={cancelManualAdd} style={{
              background: C.surface, color: C.textDim, border: `1px solid ${C.border}`,
              borderRadius: 8, padding: "10px 16px", fontSize: 12, fontWeight: 600, cursor: "pointer",
            }}>Cancelar</button>
          </div>
        </div>
      )}

      {/* ── MAIN GRID ── */}
      <div style={{ display: "grid", gridTemplateColumns: "380px 1fr", gap: 16, marginBottom: 16 }}>

        {/* ─ LEFT COLUMN ─ */}
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>

          {/* Active Scan Module */}
          <div style={card}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: 1.5, color: C.textMid, textTransform: "uppercase" }}>
                Escaneo
              </div>
              <button onMouseDown={(e) => { e.preventDefault(); setAutoFocus(f => !f); }} style={{
                background: autoFocus ? C.accentLight : C.bg,
                border: `1px solid ${autoFocus ? C.accent + "44" : C.border}`,
                borderRadius: 6, padding: "3px 8px", fontSize: 10, fontWeight: 600,
                color: autoFocus ? C.accent : C.textDim, cursor: "pointer",
                display: "flex", alignItems: "center", gap: 4,
              }}>
                <span style={{
                  width: 6, height: 6, borderRadius: "50%",
                  background: autoFocus ? C.accent : C.textDim,
                  display: "inline-block",
                }} />
                Auto-focus {autoFocus ? "ON" : "OFF"}
              </button>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
              <span style={{ fontSize: 20, opacity: 0.4 }}>⌨️</span>
              <input ref={inputRef} value={inputVal} onChange={(e) => setInputVal(e.target.value)} onKeyDown={handleKeyDown}
                placeholder="Esperando entrada ..."
                style={{
                  flex: 1, background: C.bg, border: `1.5px solid ${C.border}`, borderRadius: 10,
                  padding: "13px 14px", color: C.text, fontSize: 16, fontFamily: mono, fontWeight: 500,
                }} />
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={() => processScan(inputVal)} style={{
                flex: 1, background: C.accent, color: "#fff", border: "none", borderRadius: 8,
                padding: "10px", fontSize: 12, fontWeight: 700, cursor: "pointer", textTransform: "uppercase", letterSpacing: 1,
              }}>Registro Manual</button>
            </div>
            {/* Último registro inline */}
            {lastSuccess && (
              <div key={lastSuccess.time.getTime()} style={{
                marginTop: 12, padding: "12px", background: C.accentLight,
                borderRadius: 8, borderLeft: `3px solid ${C.accent}`,
                animation: "popIn 0.3s ease",
              }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <div style={{ width: 32, height: 32, borderRadius: "50%", background: C.surface, border: `2px solid ${C.accent}`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    <span style={{ color: C.accent, fontSize: 16, fontWeight: 700 }}>✓</span>
                  </div>
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 700 }}>{lastSuccess.name}</div>
                    <div style={{ fontFamily: mono, fontSize: 11, color: C.textDim }}>
                      #{lastSuccess.id} · {fmtTime(lastSuccess.time)}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Por Registrar (pendientes) */}
          <div style={card}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10 }}>
              <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: 1.5, color: C.orange, textTransform: "uppercase" }}>Por Registrar</span>
              <span style={{ fontSize: 11, color: C.textDim }}>{pendingCount} pendientes</span>
            </div>
            <input value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="🔍 Buscar pendiente..."
              style={{ width: "100%", background: C.bg, border: `1px solid ${C.border}`, borderRadius: 8, padding: "9px 12px", color: C.text, fontSize: 12, marginBottom: 8 }} />
            <div style={{ maxHeight: 170, overflowY: "auto" }}>
              {pendingList
                .filter(emp => searchQuery === "" ||
                  emp.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                  emp.id.includes(searchQuery))
                .slice(0, 20)
                .map(emp => (
                <div key={emp.id} style={{
                  display: "flex", justifyContent: "space-between", alignItems: "center",
                  padding: "8px 10px", borderBottom: `1px solid ${C.borderLight}`,
                }}>
                  <span style={{ fontSize: 13, fontWeight: 500 }}>{emp.name}</span>
                  <span style={{ fontSize: 11, color: C.textDim, fontFamily: mono }}>#{emp.id}</span>
                </div>
              ))}
              {pendingList.length === 0 && (
                <div style={{ color: C.accent, fontSize: 13, fontWeight: 600, textAlign: "center", padding: 16 }}>
                  ✓ Todos presentes
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ─ RIGHT COLUMN ─ */}
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>

          {/* Arrival Trend */}
          <div style={card}>
            <ArrivalTrend checkins={checkins} />
          </div>

          {/* Actividad en Tiempo Real */}
          <div style={{ ...card, flex: 1, display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
              <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: 1.5, color: C.textMid, textTransform: "uppercase" }}>
                Actividad en Tiempo Real
              </span>
              <span style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 11, color: C.accent, fontWeight: 600 }}>
                <span style={{ width: 6, height: 6, borderRadius: "50%", background: C.accent, display: "inline-block", animation: "pulse 2s infinite" }} />
                LIVE
              </span>
            </div>
            <input value={searchRegistered} onChange={(e) => setSearchRegistered(e.target.value)}
              placeholder="🔍 Buscar en registros..."
              style={{ width: "100%", background: C.bg, border: `1px solid ${C.border}`, borderRadius: 8, padding: "9px 12px", color: C.text, fontSize: 12, marginBottom: 10 }} />
            <div style={{ flex: 1, overflowY: "auto", maxHeight: 360 }}>
              {checkins.length === 0 ? (
                <div style={{ textAlign: "center", color: C.textDim, padding: 40, fontSize: 13 }}>
                  Esperando actividad...
                </div>
              ) : (
                (searchRegistered
                  ? checkins.filter(c =>
                      c.name.toLowerCase().includes(searchRegistered.toLowerCase()) ||
                      c.id.includes(searchRegistered))
                  : visibleStream
                ).map((c, i) => <StreamItem key={`${c.id}-${c.time.getTime()}`} entry={c} isNew={!searchRegistered && i === 0} onDelete={() => deleteCheckin(c)} />)
              )}
            </div>
            {!searchRegistered && checkins.length > 6 && (
              <button onClick={() => setShowFullHistory(!showFullHistory)} style={{
                marginTop: 10, background: "transparent", border: "none",
                color: C.textDim, fontSize: 12, fontWeight: 600, cursor: "pointer",
                textTransform: "uppercase", letterSpacing: 1, padding: "8px 0",
              }}>
                {showFullHistory ? "▲ Ver menos" : "▼ Ver historial completo"}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
