import { useState, useRef, useEffect } from "react";
import { useAppData } from "./src/hooks/useAppData";

// ── CONSTANTS ────────────────────────────────────────────────────────────────

const SCHOOL_TASKS = ["Nachbereitung", "Vorbereitung", "Chat Fragen", "Hausaufgaben"];
const SCHOOL_DAYS = [0, 1, 2, 3, 4];
const DAY_NAMES = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
const DAY_NAMES_FULL = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];

const AREA_DAILY_TASKS = {
  küche:     ["Spülmaschine", "Tisch aufräumen", "Abfall"],
  bad:       [],
  allgemein: ["Saugroboter / saugen"],
};

const AREAS = {
  küche:     { id: "küche",     label: "Küche",        emoji: "🍽️", color: "#22c55e", bg: "#052e16", tasks: ["Kühlschrank", "Küche sauber machen"] },
  bad:       { id: "bad",       label: "Badezimmer",   emoji: "🚿", color: "#3b82f6", bg: "#0c1a3a", tasks: ["Bad 1", "Bad 2", "WC", "Wäsche", "Hausflur", "Badezimmer sauber machen"] },
  allgemein: { id: "allgemein", label: "Allgemein",    emoji: "🏠", color: "#a855f7", bg: "#1a0a2e", tasks: ["Kämmerchen", "Wohnzimmer", "Fensterbänke", "Tische", "Allgemein sauber machen"] },
  schule:    { id: "schule",    label: "Schule",       emoji: "🎒", color: "#06b6d4", bg: "#00131a", tasks: SCHOOL_TASKS },
  walburg:   { id: "walburg",   label: "Walburg Home", emoji: "🏘️", color: "#3b82f6", bg: "#0c1a3a", tasks: [] },
};

const ROTATION = [
  { Veit: "küche",     Judith: "bad",       Miriam: "allgemein" },
  { Veit: "bad",       Judith: "allgemein", Miriam: "küche"     },
  { Veit: "allgemein", Judith: "küche",     Miriam: "bad"       },
];

const USERS = {
  papa:   { id: "papa",   name: "Papa",   role: "admin", color: "#f59e0b", avatar: "👨" },
  betty:  { id: "betty",  name: "Betty",  role: "admin", color: "#ec4899", avatar: "👩" },
  veit:   { id: "veit",   name: "Veit",   role: "child", color: "#06b6d4", avatar: "👦" },
  judith: { id: "judith", name: "Judith", role: "child", color: "#f97316", avatar: "👧" },
  miriam: { id: "miriam", name: "Miriam", role: "child", color: "#8b5cf6", avatar: "👧" },
};

// ── GAMIFICATION ─────────────────────────────────────────────────────────────

const LEVELS = [
  { level: 1, name: "Einsteiger",    minXP: 0,    emoji: "🌱", color: "#6b7280" },
  { level: 2, name: "Helfer",        minXP: 50,   emoji: "⭐", color: "#f59e0b" },
  { level: 3, name: "Profi",         minXP: 150,  emoji: "🔥", color: "#f97316" },
  { level: 4, name: "Champion",      minXP: 350,  emoji: "💎", color: "#06b6d4" },
  { level: 5, name: "Haushaltsheld", minXP: 700,  emoji: "👑", color: "#a855f7" },
];

function getLevelInfo(xp) {
  let current = LEVELS[0];
  let next = LEVELS[1];
  for (let i = LEVELS.length - 1; i >= 0; i--) {
    if (xp >= LEVELS[i].minXP) { current = LEVELS[i]; next = LEVELS[i + 1] || null; break; }
  }
  const progress = next ? Math.round(((xp - current.minXP) / (next.minXP - current.minXP)) * 100) : 100;
  return { current, next, progress, xp };
}

function getXPForTask(task) {
  if (task.area === "schule") return 5;
  if (task.type === "daily") return 8;
  if (task.priority === "high") return 20;
  return 12;
}


// ── PINS ─────────────────────────────────────────────────────────────────────
// Change these to your desired PINs
const USER_PINS = {
  papa:   "1234",
  betty:  "5678",
  veit:   "1904",
  judith: "2222",
  miriam: "6767",
};
// ── HELPERS ──────────────────────────────────────────────────────────────────

function getWeekNumber(date = new Date()) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + 4 - (d.getDay() || 7));
  const yearStart = new Date(d.getFullYear(), 0, 1);
  return Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
}

// Rotation period: Wed–Tue. Shift date back 2 days so Wednesday counts as
// the first day of a new rotation period (same as if Mon were shifted to Wed).
function getRotationPeriodNumber(date = new Date()) {
  const d = new Date(date);
  // Subtract 2 days: Wed→Mon, Thu→Tue, …, Tue→Sun → then calc ISO week
  d.setDate(d.getDate() - 2);
  return getWeekNumber(d);
}

function getCurrentRotationIndex(startWeek = 1) {
  return ((getRotationPeriodNumber() - startWeek) % 3 + 3) % 3;
}

// Returns the Wednesday that started the current rotation period
function getRotationPeriodStart() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const dow = today.getDay(); // 0=Sun,1=Mon,2=Tue,3=Wed,4=Thu,5=Fri,6=Sat
  // Days since last Wednesday
  const daysSinceWed = (dow + 7 - 3) % 7; // 3=Wed
  const wed = new Date(today);
  wed.setDate(today.getDate() - daysSinceWed);
  return wed;
}

// Returns the Tuesday that ends the current rotation period
function getRotationPeriodEnd() {
  const start = getRotationPeriodStart();
  const tue = new Date(start);
  tue.setDate(start.getDate() + 6); // Wed + 6 = Tue
  return tue;
}

function todayStr() { return new Date().toISOString().split("T")[0]; }
function dateStr(d) { return d.toISOString().split("T")[0]; }

// Week = Wed–Tue rotation period. Returns all 7 days starting from Wednesday.
function getWeekDates() {
  const start = getRotationPeriodStart();
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return d;
  });
}

// End of rotation period = Tuesday
function getWeekEnd() {
  return dateStr(getRotationPeriodEnd());
}

function buildAllTasks(rotIdx) {
  const tasks = [];
  const weekDates = getWeekDates();
  const sunday = getWeekEnd();
  const children = ["veit", "judith", "miriam"];
  const rot = ROTATION[rotIdx];

  children.forEach(childId => {
    const childName = USERS[childId].name;
    const areaId = rot[childName];
    const area = AREAS[areaId];
    const dailyTaskNames = AREA_DAILY_TASKS[areaId] || [];
    area.tasks.filter(t => !dailyTaskNames.includes(t)).forEach((taskName, i) => {
      tasks.push({ id: `weekly-${childId}-${areaId}-${i}`, title: taskName, area: areaId, type: "weekly", assignee: childId, due: sunday, status: "open", photo: null, photoUrl: null, priority: taskName.includes("sauber") ? "high" : "medium", submittedAt: null, rejectedReason: null });
    });
  });

  weekDates.forEach((date, dayIdx) => {
    const ds = dateStr(date);
    const dow = date.getDay();
    children.forEach(childId => {
      const childName = USERS[childId].name;
      const areaId = rot[childName];
      const dailyForArea = AREA_DAILY_TASKS[areaId] || [];
      dailyForArea.forEach((taskName, ti) => {
        tasks.push({ id: `daily-${childId}-${areaId}-${dayIdx}-${ti}`, title: taskName, area: areaId, type: "daily", assignee: childId, due: ds, dayOfWeek: dow, status: "open", photo: null, photoUrl: null, priority: "medium", submittedAt: null, rejectedReason: null });
      });
    });
  });

  weekDates.forEach((date, dayIdx) => {
    const dow = date.getDay();
    if (!SCHOOL_DAYS.includes(dow)) return;
    const ds = dateStr(date);
    SCHOOL_TASKS.forEach((taskName, ti) => {
      children.forEach(childId => {
        tasks.push({ id: `school-${childId}-${dayIdx}-${ti}`, title: taskName, area: "schule", type: "school", assignee: childId, due: ds, dayOfWeek: dow, status: "open", photo: null, photoUrl: null, priority: "high", submittedAt: null, rejectedReason: null });
      });
    });
  });

  return tasks;
}

const rotIdx0 = getCurrentRotationIndex(1);
const initialTasks = buildAllTasks(rotIdx0);
if (initialTasks[0]) { initialTasks[0].status = "submitted"; initialTasks[0].photo = "📷"; }
if (initialTasks[1]) { initialTasks[1].status = "approved";  initialTasks[1].photo = "📷"; }
if (initialTasks[4]) { initialTasks[4].status = "inprogress"; }

// Initial gamification state
const initialGameState = {
  veit:   { xp: 85,  streak: 4, lastActive: todayStr() },
  judith: { xp: 210, streak: 7, lastActive: todayStr() },
  miriam: { xp: 42,  streak: 2, lastActive: todayStr() },
};


// ── SPECIAL TASK TIMER ─────────────────────────────────────────────────────────

const SPECIAL_LIMIT_MS = 3 * 60 * 60 * 1000; // default fallback

function getTimerDisplay(createdAt, timeLimitHours) {
  if (!createdAt || !timeLimitHours) return null;
  var limitMs = timeLimitHours * 60 * 60 * 1000;
  var elapsed = Date.now() - createdAt;
  var remaining = limitMs - elapsed;
  if (remaining <= 0) return { text: "Abgelaufen!", sub: "", urgency: "expired", pct: 0 };
  var pct = Math.round((remaining / limitMs) * 100);
  var urgency = remaining <= 10 * 60000 ? "urgent" : remaining <= 30 * 60000 ? "warn" : "ok";
  var text, sub;
  if (remaining > 30 * 60000) {
    var halfHours = Math.ceil(remaining / (30 * 60000));
    var hours = Math.floor((halfHours * 30) / 60);
    var mins = (halfHours * 30) % 60;
    text = hours > 0 ? (mins > 0 ? hours + "h " + mins + "min" : hours + "h") : mins + "min";
    sub = "verbleibend";
  } else if (remaining > 10 * 60000) {
    var tenMins = Math.ceil(remaining / (10 * 60000));
    text = (tenMins * 10) + " min";
    sub = "verbleibend";
  } else {
    var totalMin = Math.ceil(remaining / 60000);
    text = totalMin + " min";
    sub = totalMin <= 3 ? "EILE!" : "verbleibend";
  }
  return { text: text, sub: sub, urgency: urgency, pct: pct };
}

var URGENCY_COLORS = {
  ok:      { fg: "#4ade80", bg: "rgba(34,197,94,0.12)",  border: "rgba(34,197,94,0.3)" },
  warn:    { fg: "#fbbf24", bg: "rgba(251,191,36,0.12)", border: "rgba(251,191,36,0.3)" },
  urgent:  { fg: "#f97316", bg: "rgba(249,115,22,0.15)", border: "rgba(249,115,22,0.4)" },
  expired: { fg: "#f87171", bg: "rgba(239,68,68,0.12)",  border: "rgba(239,68,68,0.3)" },
};

// ── CSS ───────────────────────────────────────────────────────────────────────

const css = `
  @import url('https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700;800;900&display=swap');
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  :root { --bg:#0a0a0f; --surface:#13131a; --surface2:#1c1c28; --border:rgba(255,255,255,0.08); --text:#f0f0f5; --muted:#6b6b82; --radius:16px; --shadow:0 4px 24px rgba(0,0,0,0.4); }
  body { font-family:'Nunito',sans-serif; background:var(--bg); color:var(--text); min-height:100vh; }
  .app { max-width:480px; margin:0 auto; min-height:100vh; background:var(--bg); position:relative; }

  .login-screen { min-height:100vh; display:flex; flex-direction:column; align-items:center; justify-content:center; padding:24px; background:radial-gradient(ellipse at 50% 0%,#0c1e3a 0%,#0a0a0f 70%); }
  .login-title { font-size:2.4rem; font-weight:900; text-align:center; margin-bottom:8px; background:linear-gradient(135deg,#60a5fa 0%,#2563eb 100%); -webkit-background-clip:text; -webkit-text-fill-color:transparent; }
  .login-sub { color:#3b82f6; font-weight:700; text-align:center; margin-bottom:40px; font-size:1.1rem; }
  .user-btn { padding:20px 16px; border-radius:16px; border:1.5px solid rgba(255,255,255,0.08); background:#13131a; cursor:pointer; transition:all 0.2s; text-align:center; font-family:'Nunito',sans-serif; color:#f0f0f5; }
  .user-btn:hover { transform:translateY(-2px); box-shadow:0 8px 32px rgba(0,0,0,0.3); }

  .top-bar { display:flex; align-items:center; justify-content:space-between; padding:14px 20px; background:var(--surface); border-bottom:1px solid var(--border); position:sticky; top:0; z-index:100; }
  .logout-btn { background:none; border:1px solid var(--border); color:var(--muted); padding:6px 14px; border-radius:20px; cursor:pointer; font-size:0.8rem; font-family:inherit; }
  .logout-btn:hover { border-color:#ef4444; color:#ef4444; }
  .bottom-nav { position:fixed; bottom:0; left:50%; transform:translateX(-50%); width:100%; max-width:480px; background:var(--surface); border-top:1px solid var(--border); display:flex; padding:8px 0 20px; z-index:100; }
  .nav-item { flex:1; display:flex; flex-direction:column; align-items:center; gap:3px; cursor:pointer; padding:6px 0; border:none; background:none; color:var(--muted); font-family:inherit; transition:color 0.2s; }
  .nav-item.active { color:var(--accent,#a78bfa); }
  .nav-item .nav-icon { font-size:1.3rem; }
  .nav-item .nav-label { font-size:0.6rem; font-weight:700; letter-spacing:0.5px; }

  .page { padding:20px 20px 100px; }
  .page-title { font-size:1.5rem; font-weight:900; margin-bottom:4px; }
  .page-sub { color:var(--muted); font-size:0.85rem; margin-bottom:20px; }
  .section-title { font-weight:800; font-size:0.75rem; letter-spacing:1px; text-transform:uppercase; color:var(--muted); margin-bottom:10px; margin-top:4px; }

  .week-banner { border-radius:var(--radius); padding:18px 20px; margin-bottom:14px; position:relative; overflow:hidden; }
  .week-banner-label { font-size:0.7rem; font-weight:700; letter-spacing:1px; text-transform:uppercase; opacity:0.7; margin-bottom:2px; }
  .week-banner-area { font-size:1.4rem; font-weight:900; }
  .week-banner-emoji { font-size:2.2rem; position:absolute; right:18px; top:50%; transform:translateY(-50%); }

  .progress-card { background:var(--surface); border-radius:var(--radius); padding:14px 18px; margin-bottom:14px; border:1px solid var(--border); }
  .progress-header { display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; }
  .progress-bar { height:8px; background:rgba(255,255,255,0.08); border-radius:99px; overflow:hidden; }
  .progress-fill { height:100%; border-radius:99px; transition:width 0.5s ease; }

  .day-tabs { display:flex; gap:6px; overflow-x:auto; margin-bottom:14px; padding-bottom:2px; scrollbar-width:none; }
  .day-tabs::-webkit-scrollbar { display:none; }
  .day-tab { flex-shrink:0; padding:7px 12px; border-radius:10px; border:1.5px solid var(--border); background:var(--surface); cursor:pointer; font-family:inherit; color:var(--muted); font-size:0.76rem; font-weight:700; transition:all 0.15s; text-align:center; }
  .day-tab.active { color:var(--accent,#a78bfa); border-color:var(--accent,#a78bfa); background:rgba(167,139,250,0.08); }
  .day-tab.today::after { content:'•'; display:block; font-size:0.8rem; line-height:0.5; color:var(--accent,#a78bfa); margin-top:2px; }

  .area-group { margin-bottom:18px; }
  .area-header { display:flex; align-items:center; gap:8px; margin-bottom:10px; padding:10px 14px; border-radius:12px; }
  .area-header-title { font-weight:800; font-size:0.88rem; }
  .area-header-count { font-size:0.74rem; margin-left:auto; font-weight:700; opacity:0.75; }

  .task-card { background:var(--surface); border:1px solid var(--border); border-radius:var(--radius); padding:13px 15px; margin-bottom:8px; cursor:pointer; transition:all 0.15s; }
  .task-card:hover { transform:translateY(-1px); box-shadow:var(--shadow); }
  .task-card.status-approved { border-color:rgba(34,197,94,0.3); background:rgba(34,197,94,0.04); }
  .task-card.status-submitted { border-color:rgba(251,191,36,0.3); background:rgba(251,191,36,0.04); }
  .task-card.status-rejected { border-color:rgba(239,68,68,0.3); background:rgba(239,68,68,0.04); }
  .task-header { display:flex; justify-content:space-between; align-items:flex-start; gap:8px; margin-bottom:6px; }
  .task-title { font-weight:700; font-size:0.88rem; flex:1; }
  .status-badge { padding:3px 9px; border-radius:99px; font-size:0.66rem; font-weight:700; white-space:nowrap; flex-shrink:0; }
  .badge-open { background:rgba(255,255,255,0.06); color:var(--muted); }
  .badge-inprogress { background:rgba(251,191,36,0.12); color:#fbbf24; }
  .badge-submitted { background:rgba(59,130,246,0.12); color:#60a5fa; }
  .badge-approved { background:rgba(34,197,94,0.12); color:#4ade80; }
  .badge-rejected { background:rgba(239,68,68,0.12); color:#f87171; }
  .task-meta { display:flex; gap:7px; align-items:center; flex-wrap:wrap; }
  .task-area-tag { font-size:0.67rem; font-weight:700; padding:2px 8px; border-radius:6px; }

  /* School checkbox task */
  .school-task-row { background:var(--surface); border:1px solid var(--border); border-radius:14px; padding:14px 16px; margin-bottom:8px; display:flex; align-items:center; gap:12px; transition:all 0.15s; }
  .school-task-row.done { border-color:rgba(34,197,94,0.3); background:rgba(34,197,94,0.04); }
  .checkbox { width:26px; height:26px; border-radius:8px; border:2px solid var(--border); display:flex; align-items:center; justify-content:center; cursor:pointer; flex-shrink:0; transition:all 0.15s; }
  .checkbox.checked { background:#22c55e; border-color:#22c55e; }
  .school-task-label { font-weight:700; font-size:0.9rem; flex:1; }
  .school-task-label.done { text-decoration:line-through; color:var(--muted); }
  .xp-badge { font-size:0.65rem; font-weight:800; color:#fbbf24; background:rgba(251,191,36,0.12); padding:2px 7px; border-radius:6px; }

  /* Gamification */
  .level-card { border-radius:var(--radius); padding:18px; margin-bottom:16px; position:relative; overflow:hidden; }
  .streak-badge { display:inline-flex; align-items:center; gap:5px; padding:6px 12px; border-radius:99px; font-weight:800; font-size:0.85rem; }
  .xp-bar { height:10px; background:rgba(255,255,255,0.08); border-radius:99px; overflow:hidden; margin-top:8px; }
  .xp-fill { height:100%; border-radius:99px; transition:width 0.6s ease; }
  @keyframes levelUp { 0%{transform:scale(1)} 50%{transform:scale(1.08)} 100%{transform:scale(1)} }
  .level-up-anim { animation:levelUp 0.5s ease; }
  @keyframes popIn { 0%{transform:scale(0.5);opacity:0} 80%{transform:scale(1.1)} 100%{transform:scale(1);opacity:1} }
  .pop-in { animation:popIn 0.4s ease forwards; }

  /* Modal */
  .modal-overlay { position:fixed; inset:0; background:rgba(0,0,0,0.75); z-index:200; display:flex; align-items:flex-end; }
  .modal { background:var(--surface); border-radius:24px 24px 0 0; padding:22px 20px 40px; width:100%; max-width:480px; margin:0 auto; animation:slideUp 0.25s ease; }
  @keyframes slideUp { from{transform:translateY(100%)} to{transform:translateY(0)} }
  .modal-handle { width:40px; height:4px; background:rgba(255,255,255,0.12); border-radius:2px; margin:0 auto 18px; }

  /* Camera upload */
  .camera-btn { width:100%; padding:18px; border-radius:var(--radius); border:2px dashed rgba(255,255,255,0.15); background:var(--surface2); cursor:pointer; font-family:inherit; color:var(--text); transition:all 0.2s; text-align:center; margin-bottom:10px; }
  .camera-btn:hover { border-color:var(--accent,#a78bfa); background:rgba(167,139,250,0.06); }
  .camera-btn.has-photo { border-color:#22c55e; border-style:solid; background:rgba(34,197,94,0.06); }
  .photo-thumb { width:100%; border-radius:12px; max-height:200px; object-fit:cover; margin-bottom:10px; }
  .btn { width:100%; padding:14px; border-radius:var(--radius); border:none; font-family:inherit; font-weight:800; font-size:0.95rem; cursor:pointer; transition:all 0.2s; }
  .btn-primary { background:linear-gradient(135deg,var(--accent,#a78bfa),#7c3aed); color:white; }
  .btn-primary:disabled { opacity:0.35; cursor:not-allowed; }
  .btn-danger { background:rgba(239,68,68,0.12); color:#f87171; border:1px solid rgba(239,68,68,0.25); margin-top:8px; }
  .btn-success { background:rgba(34,197,94,0.12); color:#4ade80; border:1px solid rgba(34,197,94,0.25); }
  .action-row { display:grid; grid-template-columns:1fr 1fr; gap:8px; }
  .btn-sm { padding:10px; font-size:0.84rem; }
  .photo-preview { background:var(--surface2); border-radius:10px; overflow:hidden; margin-bottom:12px; max-height:220px; display:flex; align-items:center; justify-content:center; }
  .reject-input { width:100%; background:var(--surface2); border:1px solid var(--border); border-radius:12px; padding:10px 14px; color:var(--text); font-family:inherit; font-size:0.88rem; margin-top:8px; resize:none; }

  .child-card { background:var(--surface); border:1px solid var(--border); border-radius:var(--radius); padding:16px; margin-bottom:12px; }
  .child-stats { display:grid; grid-template-columns:repeat(3,1fr); gap:8px; }
  .stat-box { background:var(--surface2); border-radius:10px; padding:10px; text-align:center; }
  .stat-num { font-size:1.3rem; font-weight:900; }
  .stat-label { font-size:0.6rem; color:var(--muted); font-weight:700; letter-spacing:0.5px; text-transform:uppercase; }

  .notif-toast { position:fixed; top:76px; left:50%; transform:translateX(-50%); background:var(--surface2); border:1px solid var(--border); border-radius:12px; padding:11px 20px; font-size:0.84rem; font-weight:700; z-index:500; box-shadow:var(--shadow); animation:fadeInOut 3s ease forwards; white-space:nowrap; }
  @keyframes fadeInOut { 0%{opacity:0;transform:translateX(-50%) translateY(-8px)} 12%{opacity:1;transform:translateX(-50%) translateY(0)} 75%{opacity:1} 100%{opacity:0} }

  .empty-state { text-align:center; padding:32px 20px; color:var(--muted); }
  .week-chip { display:inline-flex; align-items:center; gap:6px; background:rgba(167,139,250,0.1); border:1px solid rgba(167,139,250,0.3); padding:4px 12px; border-radius:99px; font-size:0.74rem; font-weight:700; color:#a78bfa; margin-bottom:14px; }
  .rotation-grid { display:grid; grid-template-columns:repeat(3,1fr); gap:8px; margin-bottom:14px; }
  .rotation-cell { background:var(--surface); border:1px solid var(--border); border-radius:12px; padding:12px 8px; text-align:center; }
  .rotation-cell.active { box-shadow:0 0 16px rgba(167,139,250,0.18); }
`;

// ── APP ───────────────────────────────────────────────────────────────────────

export default function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [rotStartWeek, setRotStartWeek] = useState(1);
  const appData = useAppData(rotStartWeek);
  const { tasks, setTasks, specialTasks, setSpecialTasks, gameState, setGameState, walburgEntries, addWalburgEntry, removeWalburgEntry, rotationScores, setRotationScores, deleteSpecialTask: deleteSpecialTaskApi, updateSpecialTask, loading } = appData;
  const [activeTab, setActiveTab] = useState("home");
  const [selectedTask, setSelectedTask] = useState(null);
  const [toast, setToast] = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const [levelUpAnim, setLevelUpAnim] = useState(null);
  const toastTimer = useRef(null);

  const rotIdx = appData.rotIdx;
  const isAdmin = currentUser?.role === "admin";

  function showToast(msg) {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3000);
  }

  function addXP(childId, amount, isSpecial) {
    setGameState(prev => {
      const cur = prev[childId];
      if (!cur) return prev;
      const oldLevel = getLevelInfo(cur.xp).current.level;
      const newXP = cur.xp + amount;
      const newLevel = getLevelInfo(newXP).current.level;
      const newStreak = cur.lastActive === todayStr() ? cur.streak : cur.streak + 1;
      if (newLevel > oldLevel) {
        setTimeout(() => setLevelUpAnim({ childId, level: newLevel }), 300);
        setTimeout(() => setLevelUpAnim(null), 3000);
      }
      return { ...prev, [childId]: { ...cur, xp: newXP, streak: newStreak, lastActive: todayStr() } };
    });
    // Also record in rotation scores
    const ri = getCurrentRotationIndex(rotStartWeek);
    setRotationScores(prev => {
      const slot = { ...prev[ri] };
      const child = { ...slot[childId] };
      child.xp = (child.xp || 0) + amount;
      child.tasks = (child.tasks || 0) + 1;
      if (isSpecial) child.special = (child.special || 0) + 1;
      const gs = gameState[childId];
      child.streak = gs ? (gs.lastActive === todayStr() ? gs.streak : gs.streak + 1) : 1;
      slot[childId] = child;
      return { ...prev, [ri]: slot };
    });
  }

  function submitTask(taskId, photoUrl) {
    if (!photoUrl) { showToast("📸 Bitte zuerst ein Foto aufnehmen!"); return; }
    const isSp = specialTasks.some(t => t.id === taskId);
    if (isSp) {
      const updated = specialTasks.map(t => t.id === taskId ? { ...t, status: "submitted", photo: "📷", photoUrl, submittedAt: new Date().toISOString() } : t);
      setSpecialTasks(updated);
      const t = updated.find(x => x.id === taskId);
      if (t) updateSpecialTask(t);
    } else {
      setTasks(prev => prev.map(t => t.id === taskId ? { ...t, status: "submitted", photo: "📷", photoUrl, submittedAt: new Date().toISOString() } : t));
    }
    setSelectedTask(null);
    showToast("✅ Aufgabe eingereicht!");
  }

  function checkSchoolTask(taskId, childId) {
    const task = tasks.find(t => t.id === taskId);
    if (!task || task.status === "approved") return;
    const xp = getXPForTask(task);
    setTasks(prev => prev.map(t => t.id === taskId ? { ...t, status: "approved" } : t));
    addXP(childId, xp, false);
    showToast("✅ Erledigt!");
  }

  function approveTask(taskId) {
    const task = tasks.find(t => t.id === taskId) || specialTasks.find(t => t.id === taskId);
    const xp = task && task.type === "special" ? 25 : getXPForTask(task);
    if (task && task.type === "special") {
      const updated = specialTasks.map(t => t.id === taskId ? { ...t, status: "approved" } : t);
      setSpecialTasks(updated);
      const t = updated.find(x => x.id === taskId);
      if (t) updateSpecialTask(t);
    } else {
      setTasks(prev => prev.map(t => t.id === taskId ? { ...t, status: "approved" } : t));
    }
    if (task) addXP(task.assignee, xp, task.type === "special");
    setSelectedTask(null);
    showToast("✅ Freigegeben! +" + xp + " XP");
  }

  function rejectTask(taskId) {
    const reason = rejectReason || "Bitte nochmal versuchen";
    const isSp = specialTasks.some(t => t.id === taskId);
    if (isSp) {
      const updated = specialTasks.map(t => t.id === taskId ? { ...t, status: "rejected", rejectedReason: reason } : t);
      setSpecialTasks(updated);
      const t = updated.find(x => x.id === taskId);
      if (t) updateSpecialTask(t);
    } else {
      setTasks(prev => prev.map(t => t.id === taskId ? { ...t, status: "rejected", rejectedReason: reason } : t));
    }
    setSelectedTask(null);
    setRejectReason("");
    showToast("❌ Aufgabe abgelehnt");
  }

  function addSpecialTask(title, areaId, assigneeId, timeLimitHours = 3) {
    const newTask = {
      id: "special-" + Date.now(),
      title, area: areaId, type: "special", assignee: assigneeId,
      due: getWeekEnd(), status: "open", photo: null, photoUrl: null,
      priority: "high", submittedAt: null, rejectedReason: null,
      createdBy: currentUser ? currentUser.name : "Admin",
      createdAt: timeLimitHours === 0 ? null : Date.now(),
      timeLimitHours: timeLimitHours === 0 ? null : timeLimitHours,
    };
    setSpecialTasks(prev => [newTask, ...prev]);
    updateSpecialTask(newTask);
    showToast("⭐ Spezialaufgabe erstellt!");
  }

  function deleteSpecialTask(taskId) {
    deleteSpecialTaskApi(taskId);
    showToast("🗑️ Gelöscht");
  }

  if (loading) return <div className="app" style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh", color: "#6b6b82" }}>Lade...</div>;
  if (!currentUser) return <LoginScreen onLogin={u => { setCurrentUser(u); setActiveTab("home"); }} specialTasks={specialTasks} />;

  const tabs = isAdmin
    ? [{ id: "home", icon: "📊", label: "Übersicht" }, { id: "review", icon: "🔍", label: "Prüfen" }, { id: "scores", icon: "🏅", label: "Wertung" }, { id: "walburg", icon: "🏘️", label: "Walburg" }]
    : [{ id: "home", icon: "📋", label: "Aufgaben" }, { id: "school", icon: "🎒", label: "Schule" }, { id: "walburg", icon: "🏘️", label: "Walburg" }, { id: "stats", icon: "🏆", label: "Rang" }];

  const myTasks = tasks.filter(t => t.assignee === currentUser.id);
  const myGame = gameState[currentUser.id];

  return (
    <>
      <style>{css}</style>
      <div className="app" style={{ "--accent": currentUser.color }}>
        {toast && <div className="notif-toast">{toast}</div>}

        {/* Level-up overlay */}
        {levelUpAnim && (
          <div style={{ position: "fixed", inset: 0, zIndex: 300, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(0,0,0,0.6)", flexDirection: "column", gap: 12 }}>
            <div className="pop-in" style={{ fontSize: "5rem" }}>{LEVELS.find(l => l.level === levelUpAnim.level)?.emoji}</div>
            <div className="pop-in" style={{ fontSize: "1.8rem", fontWeight: 900, color: LEVELS.find(l => l.level === levelUpAnim.level)?.color, textAlign: "center" }}>
              🎉
            </div>
          </div>
        )}

        <div className="top-bar">
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ width: 34, height: 34, borderRadius: "50%", background: currentUser.color + "22", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "1.2rem" }}>{currentUser.avatar}</div>
            <div>
              <div style={{ fontWeight: 800, lineHeight: 1.2 }}>{currentUser.name}</div>
              {myGame && (() => { const li = getLevelInfo(myGame.xp); return (
                <div style={{ fontSize: "0.68rem", color: li.current.color, fontWeight: 700 }}>{li.current.emoji}</div>
              );})()}
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            {myGame && <div className="streak-badge" style={{ background: "rgba(251,191,36,0.12)", color: "#fbbf24", fontSize: "0.75rem", padding: "4px 10px" }}>🔥 {myGame.streak}</div>}
            <button className="logout-btn" onClick={() => setCurrentUser(null)}>Abmelden</button>
          </div>
        </div>

        <div>
          {activeTab === "home" && (isAdmin
            ? <AdminHome tasks={tasks} rotIdx={rotIdx} gameState={gameState} specialTasks={specialTasks} onAddSpecial={addSpecialTask} onDeleteSpecial={deleteSpecialTask} onSelectSpecial={setSelectedTask} rotationScores={rotationScores} currentUser={currentUser} />
            : <ChildHome user={currentUser} tasks={myTasks} rotIdx={rotIdx} onSelect={setSelectedTask} game={myGame} specialTasks={specialTasks.filter(t => t.assignee === currentUser.id)} />)}
          {activeTab === "school" && !isAdmin && <SchoolPage user={currentUser} tasks={myTasks.filter(t => t.area === "schule")} onCheck={checkSchoolTask} game={myGame} />}
          {activeTab === "walburg" && <WalburgPage currentUser={currentUser} entries={walburgEntries} onAdd={addWalburgEntry} onDelete={removeWalburgEntry} isAdmin={isAdmin} />}
          {activeTab === "stats" && !isAdmin && <LevelPage user={currentUser} game={myGame} tasks={myTasks} />}
          {activeTab === "review"   && isAdmin && <ReviewPage tasks={tasks} specialTasks={specialTasks} onSelect={setSelectedTask} />}
          {activeTab === "scores"  && isAdmin && <RotationScorePage rotationScores={rotationScores} rotIdx={rotIdx} tasks={tasks} specialTasks={specialTasks} gameState={gameState} />}
          
        </div>

        <nav className="bottom-nav">
          {tabs.map(tab => (
            <button key={tab.id} className={`nav-item ${activeTab === tab.id ? "active" : ""}`} onClick={() => setActiveTab(tab.id)}>
              <span className="nav-icon">{tab.icon}</span>
              <span className="nav-label">{tab.label}</span>
            </button>
          ))}
        </nav>

        {selectedTask && (
          <TaskModal task={selectedTask} isAdmin={isAdmin} currentUser={currentUser}
            rejectReason={rejectReason} onRejectReasonChange={setRejectReason}
            onClose={() => { setSelectedTask(null); setRejectReason(""); }}
            onSubmit={submitTask} onApprove={approveTask} onReject={rejectTask} />
        )}
      </div>
    </>
  );
}

// ── LOGIN ─────────────────────────────────────────────────────────────────────

function LoginScreen({ onLogin, specialTasks = [] }) {
  const [selectedUser, setSelectedUser] = useState(null);
  const [pin, setPin] = useState("");
  const [shake, setShake] = useState(false);
  const [error, setError] = useState("");

  // Count open (not yet approved/rejected) special tasks per user
  const openSpecialCount = (userId) =>
    specialTasks.filter(t => t.assignee === userId && !["approved","rejected"].includes(t.status)).length;

  function handleSelectUser(user) {
    setSelectedUser(user);
    setPin("");
    setError("");
  }

  function handleDigit(d) {
    if (pin.length >= 4) return;
    const next = pin + d;
    setPin(next);
    if (next.length === 4) {
      setTimeout(() => checkPin(next), 100);
    }
  }

  function checkPin(entered) {
    const correct = USER_PINS[selectedUser.id];
    if (entered === correct) {
      onLogin(selectedUser);
    } else {
      setShake(true);
      setError("Falscher PIN – bitte nochmal");
      setPin("");
      setTimeout(() => setShake(false), 500);
    }
  }

  function handleDelete() {
    setPin(p => p.slice(0, -1));
    setError("");
  }

  const loginCss = `
    @import url('https://fonts.googleapis.com/css2?family=Nunito:wght@700;800;900&display=swap');
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Nunito', sans-serif; background: #060a14; }
    .ls-wrap {
      min-height: 100vh; display: flex; flex-direction: column; align-items: center;
      justify-content: flex-start; padding: 0 0 40px;
      background: linear-gradient(160deg, #060d1f 0%, #0a0a0f 60%);
      overflow: hidden; position: relative;
    }
    .ls-hero {
      width: 100%; padding: 52px 24px 36px;
      background: linear-gradient(160deg, #0d2050 0%, #091328 60%, transparent 100%);
      text-align: center; position: relative; margin-bottom: 8px;
    }
    .ls-hero::after {
      content: ''; position: absolute; bottom: -1px; left: 0; right: 0; height: 40px;
      background: linear-gradient(to bottom, transparent, #0a0a0f);
    }
    .ls-house { font-size: 4rem; margin-bottom: 12px; display: block;
      filter: drop-shadow(0 0 24px rgba(59,130,246,0.5)); animation: floatHouse 3s ease-in-out infinite; }
    @keyframes floatHouse { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-6px)} }
    .ls-title {
      font-size: 2.6rem; font-weight: 900; letter-spacing: -1px;
      background: linear-gradient(135deg, #93c5fd 0%, #3b82f6 50%, #1d4ed8 100%);
      -webkit-background-clip: text; -webkit-text-fill-color: transparent; margin-bottom: 6px;
    }
    .ls-subtitle { color: #60a5fa; font-weight: 700; font-size: 1rem; opacity: 0.85; margin-bottom: 4px; }
    .ls-tagline { color: #334155; font-size: 0.78rem; font-weight: 700; letter-spacing: 2px; text-transform: uppercase; }
    .orb { position: absolute; border-radius: 50%; filter: blur(60px); pointer-events: none; }
    .orb1 { width: 200px; height: 200px; background: rgba(59,130,246,0.18); top: -40px; right: -40px; }
    .orb2 { width: 150px; height: 150px; background: rgba(139,92,246,0.12); top: 60px; left: -30px; }
    .ls-section { width: 100%; max-width: 400px; padding: 0 20px; }
    .ls-section-label { font-size: 0.68rem; font-weight: 800; letter-spacing: 2px; text-transform: uppercase; color: #334155; margin-bottom: 12px; padding-left: 2px; }
    .ls-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 10px; }
    .ls-card {
      padding: 20px 12px 16px; border-radius: 18px; border: 1.5px solid rgba(255,255,255,0.06);
      background: #0f1520; cursor: pointer; text-align: center; font-family: 'Nunito', sans-serif;
      color: #f0f0f5; transition: all 0.2s; position: relative; overflow: hidden;
    }
    .ls-card::before { content: ''; position: absolute; inset: 0; border-radius: 17px; opacity: 0; background: radial-gradient(circle at 50% 0%, var(--c) 0%, transparent 70%); transition: opacity 0.2s; }
    .ls-card:hover { transform: translateY(-3px); box-shadow: 0 8px 30px rgba(0,0,0,0.4); }
    .ls-card:hover::before { opacity: 0.15; }
    .ls-card:active { transform: scale(0.97); }
    .ls-avatar { font-size: 2.6rem; margin-bottom: 10px; display: block; filter: drop-shadow(0 2px 8px rgba(0,0,0,0.4)); }
    .ls-name { font-weight: 900; font-size: 1.05rem; margin-bottom: 4px; }
    .ls-role { font-size: 0.68rem; font-weight: 700; letter-spacing: 0.5px; background: rgba(255,255,255,0.06); padding: 3px 8px; border-radius: 20px; display: inline-block; color: #6b7280; }
    .ls-single { display: flex; justify-content: center; }
    .ls-single .ls-card { width: calc(50% - 5px); }
    .ls-footer { margin-top: 28px; text-align: center; font-size: 0.68rem; color: #1e293b; font-weight: 700; letter-spacing: 1px; }
    /* PIN screen */
    .pin-screen { width: 100%; max-width: 360px; padding: 0 20px; display: flex; flex-direction: column; align-items: center; }
    .pin-user-chip { display: flex; align-items: center; gap: 12px; padding: 14px 20px; border-radius: 16px; margin-bottom: 28px; width: 100%; }
    .pin-dots { display: flex; gap: 14px; margin-bottom: 10px; }
    .pin-dot { width: 16px; height: 16px; border-radius: 50%; border: 2px solid rgba(255,255,255,0.2); transition: all 0.15s; }
    .pin-dot.filled { border-color: var(--pc); background: var(--pc); box-shadow: 0 0 12px var(--pc); }
    .pin-error { font-size: 0.8rem; font-weight: 700; color: #f87171; height: 20px; margin-bottom: 24px; text-align: center; }
    @keyframes shake { 0%,100%{transform:translateX(0)} 20%,60%{transform:translateX(-8px)} 40%,80%{transform:translateX(8px)} }
    .pin-dots.shake { animation: shake 0.4s ease; }
    .pin-pad { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; width: 100%; }
    .pin-btn {
      aspect-ratio: 1; border-radius: 50%; border: 1.5px solid rgba(255,255,255,0.08);
      background: #0f1520; color: #f0f0f5; font-family: 'Nunito', sans-serif;
      font-size: 1.5rem; font-weight: 800; cursor: pointer; transition: all 0.1s;
      display: flex; align-items: center; justify-content: center;
    }
    .pin-btn:hover { background: #1a2535; border-color: rgba(255,255,255,0.18); }
    .pin-btn:active { transform: scale(0.92); background: #243048; }
    .pin-btn.del { font-size: 1.2rem; }
    .pin-btn.empty { background: transparent; border-color: transparent; cursor: default; pointer-events: none; }
    .pin-back { background: none; border: none; color: #4b6080; font-family: 'Nunito', sans-serif;
      font-size: 0.85rem; font-weight: 700; cursor: pointer; margin-top: 24px; padding: 8px 16px; border-radius: 10px; }
    .pin-back:hover { color: #93c5fd; }
    .ls-task-badge {
      position: absolute; top: 8px; right: 8px;
      background: #ef4444; color: white;
      font-size: 0.65rem; font-weight: 900;
      width: 20px; height: 20px; border-radius: 50%;
      display: flex; align-items: center; justify-content: center;
      box-shadow: 0 0 8px rgba(239,68,68,0.6);
      animation: badgePulse 2s ease-in-out infinite;
    }
    @keyframes badgePulse { 0%,100%{transform:scale(1)} 50%{transform:scale(1.15)} }
  `;

  const admins = Object.values(USERS).filter(u => u.role === "admin");
  const kids = Object.values(USERS).filter(u => u.role === "child");

  if (selectedUser) {
    return (
      <>
        <style>{loginCss}</style>
        <div className="ls-wrap" style={{ justifyContent: "center" }}>
          <div className="orb orb1" style={{ position: "fixed" }} />
          <div className="orb orb2" style={{ position: "fixed" }} />
          <div className="pin-screen">
            {/* User chip */}
            <div className="pin-user-chip" style={{ background: selectedUser.color + "18", border: `1.5px solid ${selectedUser.color}44` }}>
              <span style={{ fontSize: "2rem" }}>{selectedUser.avatar}</span>
              <div>
                <div style={{ fontWeight: 900, fontSize: "1.1rem", color: selectedUser.color }}>{selectedUser.name}</div>
                <div style={{ fontSize: "0.72rem", color: "#6b7280" }}>PIN eingeben</div>
              </div>
            </div>

            {/* Dots */}
            <div className={`pin-dots ${shake ? "shake" : ""}`} style={{ "--pc": selectedUser.color }}>
              {[0,1,2,3].map(i => (
                <div key={i} className={`pin-dot ${i < pin.length ? "filled" : ""}`} style={{ "--pc": selectedUser.color }} />
              ))}
            </div>
            <div className="pin-error">{error}</div>

            {/* Numpad */}
            <div className="pin-pad">
              {[1,2,3,4,5,6,7,8,9].map(d => (
                <button key={d} className="pin-btn" onClick={() => handleDigit(String(d))}>{d}</button>
              ))}
              <button className="pin-btn empty" />
              <button className="pin-btn" onClick={() => handleDigit("0")}>0</button>
              <button className="pin-btn del" onClick={handleDelete}>⌫</button>
            </div>

            <button className="pin-back" onClick={() => setSelectedUser(null)}>← Andere Person wählen</button>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <style>{loginCss}</style>
      <div className="ls-wrap">
        <div className="ls-hero">
          <div className="orb orb1" />
          <div className="orb orb2" />
          <span className="ls-house">🏡</span>
          <div className="ls-title">Walburg Home</div>
          <div className="ls-subtitle">Wer bist du heute?</div>
          <div className="ls-tagline">Familienorganisation</div>
        </div>

        <div className="ls-section">
          <div className="ls-section-label">Eltern</div>
          <div className="ls-grid">
            {admins.map(user => (
              <button key={user.id} className="ls-card" style={{ "--c": user.color, borderColor: user.color + "44" }} onClick={() => handleSelectUser(user)}>
                {openSpecialCount(user.id) > 0 && <div className="ls-task-badge">⭐</div>}
                <span className="ls-avatar">{user.avatar}</span>
                <div className="ls-name" style={{ color: user.color }}>{user.name}</div>
                <div className="ls-role">👑 Admin</div>
              </button>
            ))}
          </div>

          <div className="ls-section-label" style={{ marginTop: 20 }}>Kinder</div>
          <div className="ls-grid">
            {kids.slice(0, 2).map(user => (
              <button key={user.id} className="ls-card" style={{ "--c": user.color, borderColor: user.color + "44" }} onClick={() => handleSelectUser(user)}>
                {openSpecialCount(user.id) > 0 && <div className="ls-task-badge">⭐</div>}
                <span className="ls-avatar">{user.avatar}</span>
                <div className="ls-name" style={{ color: user.color }}>{user.name}</div>
                <div className="ls-role">⭐ Kind</div>
              </button>
            ))}
          </div>
          {kids.slice(2).length > 0 && (
            <div className="ls-single">
              {kids.slice(2).map(user => (
                <button key={user.id} className="ls-card" style={{ "--c": user.color, borderColor: user.color + "44" }} onClick={() => handleSelectUser(user)}>
                  {openSpecialCount(user.id) > 0 && <div className="ls-task-badge">⭐</div>}
                  <span className="ls-avatar">{user.avatar}</span>
                  <div className="ls-name" style={{ color: user.color }}>{user.name}</div>
                  <div className="ls-role">⭐ Kind</div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="ls-footer">WALBURG · {new Date().getFullYear()}</div>
      </div>
    </>
  );
}

// ── CHILD HOME ────────────────────────────────────────────────────────────────

function ChildHome({ user, tasks, rotIdx, onSelect, game, specialTasks = [] }) {
  const today = todayStr();
  const weekDates = getWeekDates();
  const [selectedDay, setSelectedDay] = useState(today);

  const myAreaId = ROTATION[rotIdx][user.name];
  const myArea = AREAS[myAreaId];
  const weeklyTasks = tasks.filter(t => t.type === "weekly");
  const dailyTasks = tasks.filter(t => t.type === "daily" && t.due === selectedDay);
  const hasDailyTasks = (AREA_DAILY_TASKS[myAreaId] || []).length > 0;
  const allDone = tasks.filter(t => t.status === "approved").length;
  const pct = tasks.length ? Math.round((allDone / tasks.length) * 100) : 0;
  const li = game ? getLevelInfo(game.xp) : null;

  return (
    <div className="page">
      <div className="week-chip">📅 Mi–Di · Zyklus {rotIdx + 1}/3</div>
      <div className="page-title">Hey {user.name}! 👋</div>

      {/* Level + Streak mini card */}
      {game && li && (
        <div style={{ display: "flex", gap: 10, marginBottom: 14 }}>
          <div style={{ flex: 1, background: li.current.color + "18", border: `1px solid ${li.current.color}40`, borderRadius: 14, padding: "12px 14px" }}>
            <div style={{ fontSize: "1.4rem", marginBottom: 4 }}>{li.current.emoji}</div>
            <div className="xp-bar">
              <div className="xp-fill" style={{ width: li.progress + "%", background: li.current.color }} />
            </div>
          </div>
          <div style={{ background: "rgba(251,191,36,0.1)", border: "1px solid rgba(251,191,36,0.3)", borderRadius: 14, padding: "12px 16px", textAlign: "center", minWidth: 70 }}>
            <div style={{ fontSize: "1.6rem" }}>🔥</div>
            <div style={{ fontWeight: 900, color: "#fbbf24", fontSize: "1.3rem", lineHeight: 1 }}>{game.streak}</div>
          </div>
        </div>
      )}

      <div className="week-banner" style={{ background: `linear-gradient(135deg,${myArea.bg},${myArea.color}22)`, border: `1px solid ${myArea.color}44` }}>
        <div className="week-banner-label">Dein Wochenbereich</div>
        <div className="week-banner-area" style={{ color: myArea.color }}>{myArea.label}</div>
        <div className="week-banner-emoji">{myArea.emoji}</div>
      </div>

      <div className="progress-card">
        <div className="progress-header">
          <span style={{ fontWeight: 700, fontSize: "0.88rem" }}>Gesamtfortschritt</span>
          <span style={{ fontSize: "0.8rem", color: "#6b6b82" }}>{allDone} / {tasks.length} freigegeben</span>
        </div>
        <div className="progress-bar">
          <div className="progress-fill" style={{ width: pct + "%", background: pct === 100 ? "#22c55e" : user.color }} />
        </div>
      </div>

      <div className="area-group">
        <div className="area-header" style={{ background: myArea.color + "14", border: `1px solid ${myArea.color}30` }}>
          <span>{myArea.emoji}</span>
          <span className="area-header-title" style={{ color: myArea.color }}>{myArea.label} – Wochenaufgaben</span>
          <span className="area-header-count" style={{ color: myArea.color }}>{weeklyTasks.filter(t => t.status === "approved").length}/{weeklyTasks.length} ✓</span>
        </div>
        {weeklyTasks.length === 0 ? <div className="empty-state" style={{ padding: 16 }}>Keine Aufgaben</div>
          : weeklyTasks.map(t => <TaskCard key={t.id} task={t} onSelect={onSelect} />)}
      </div>

      {hasDailyTasks && (
        <div className="area-group">
          <div className="area-header" style={{ background: myArea.color + "14", border: `1px solid ${myArea.color}30` }}>
            <span>🔁</span>
            <span className="area-header-title" style={{ color: myArea.color }}>{myArea.label} – Tägliche Aufgaben</span>
            <span className="area-header-count" style={{ color: myArea.color }}>
              {tasks.filter(t => t.type === "daily" && t.status === "approved").length}/{tasks.filter(t => t.type === "daily").length} ✓
            </span>
          </div>
          <div className="day-tabs">
            {weekDates.map(d => {
              const ds = dateStr(d);
              const isToday = ds === today;
              return (
                <button key={ds} className={`day-tab ${selectedDay === ds ? "active" : ""} ${isToday ? "today" : ""}`} onClick={() => setSelectedDay(ds)}>
                  <div>{DAY_NAMES[d.getDay()]}</div>
                  <div style={{ fontSize: "0.6rem", opacity: 0.65, marginTop: 1 }}>{d.getDate()}.{d.getMonth()+1}.</div>
                </button>
              );
            })}
          </div>
          {dailyTasks.length === 0
            ? <div className="empty-state" style={{ padding: 16 }}>Keine Aufgaben für diesen Tag</div>
            : dailyTasks.map(t => <TaskCard key={t.id} task={t} onSelect={onSelect} />)}
        </div>
      )}

      {specialTasks.length > 0 && (
        <div className="area-group">
          <div className="area-header" style={{ background: "rgba(251,191,36,0.1)", border: "1px solid rgba(251,191,36,0.4)" }}>
            <span>⭐</span>
            <span className="area-header-title" style={{ color: "#fbbf24" }}>Spezialaufgaben</span>
            <span className="area-header-count" style={{ color: "#fbbf24" }}>
              {specialTasks.filter(t => t.status === "approved").length}/{specialTasks.length} ✓
            </span>
          </div>
          {specialTasks.map(t => <TaskCard key={t.id} task={t} onSelect={onSelect} />)}
        </div>
      )}
    </div>
  );
}

// ── SCHOOL PAGE (checkbox-based, no photo) ────────────────────────────────────

function SchoolPage({ user, tasks, onCheck, game }) {
  const today = todayStr();
  const todayDow = new Date().getDay();

  // Get school days sorted Sun→Mon→Tue→Wed→Thu (Sunday = 0 first)
  const schoolDayOrder = [0, 1, 2, 3, 4]; // Sun, Mon, Tue, Wed, Thu
  const allDates = getWeekDates();
  const schoolDates = schoolDayOrder
    .map(dow => allDates.find(d => d.getDay() === dow))
    .filter(Boolean);

  const defaultDay = SCHOOL_DAYS.includes(todayDow) ? today : dateStr(schoolDates[0] || new Date());
  const [selectedDay, setSelectedDay] = useState(defaultDay);

  const dayTasks = tasks.filter(t => t.due === selectedDay);
  const doneCount = dayTasks.filter(t => t.status === "approved").length;
  const pct = dayTasks.length ? Math.round((doneCount / dayTasks.length) * 100) : 0;
  const allSchoolDone = tasks.filter(t => t.status === "approved").length;

  return (
    <div className="page">
      <div className="week-chip">🎒 Schule · {allSchoolDone}/{tasks.length} ✓</div>
      <div className="page-title">Schulaufgaben</div>
      <div className="page-sub">Täglich: Sonntag – Donnerstag · Einfach abhaken!</div>

      <div className="day-tabs">
        {schoolDates.map(d => {
          const ds = dateStr(d);
          const isToday = ds === today;
          const isSunday = d.getDay() === 0;
          const dayTasks2 = tasks.filter(t => t.due === ds);
          const dayDone = dayTasks2.filter(t => t.status === "approved").length;
          const allChecked = dayTasks2.length > 0 && dayDone === dayTasks2.length;
          const isSelected = selectedDay === ds;

          // Color logic: gold if all done, red if Sunday, normal otherwise
          const tabColor = allChecked ? "#f59e0b" : isSunday ? "#ef4444" : undefined;
          const tabBg = allChecked
            ? (isSelected ? "rgba(245,158,11,0.2)" : "rgba(245,158,11,0.08)")
            : isSunday
              ? (isSelected ? "rgba(239,68,68,0.18)" : "rgba(239,68,68,0.07)")
              : undefined;

          return (
            <button key={ds}
              className={`day-tab ${isSelected ? "active" : ""} ${isToday ? "today" : ""}`}
              style={{
                ...(tabColor ? { color: tabColor, borderColor: tabColor + "66" } : {}),
                ...(tabBg ? { background: tabBg } : {}),
              }}
              onClick={() => setSelectedDay(ds)}>
              <div style={{ fontWeight: 800 }}>{DAY_NAMES_FULL[d.getDay()]}</div>
              <div style={{ fontSize: "0.6rem", marginTop: 1, opacity: allChecked ? 1 : 0.65 }}>
                {allChecked ? "🏆" : `${dayDone}/${dayTasks2.length}`}
              </div>
            </button>
          );
        })}
      </div>

      {dayTasks.length > 0 && (
        <div className="progress-card">
          <div className="progress-header">
            <span style={{ fontWeight: 700, fontSize: "0.88rem" }}>{DAY_NAMES_FULL[new Date(selectedDay + "T12:00:00").getDay()]}</span>
            <span style={{ fontSize: "0.8rem", color: "#6b6b82" }}>{doneCount}/{dayTasks.length} erledigt</span>
          </div>
          <div className="progress-bar">
            <div className="progress-fill" style={{ width: pct + "%", background: pct === 100 ? "#f59e0b" : "#06b6d4" }} />
          </div>
        </div>
      )}

      {dayTasks.length === 0
        ? <div className="empty-state"><div style={{ fontSize: "2.5rem", marginBottom: 10 }}>📚</div><div>Kein Schultag</div></div>
        : dayTasks.map(t => {
          const isDone = t.status === "approved";
          return (
            <div key={t.id}
              className={`school-task-row ${isDone ? "done" : ""}`}
              onClick={() => !isDone && onCheck(t.id, user.id)}
              style={{ cursor: isDone ? "default" : "pointer", opacity: 1 }}>
              <div className={`checkbox ${isDone ? "checked" : ""}`}
                style={isDone ? { background: "#f59e0b", borderColor: "#f59e0b" } : {}}>
                {isDone && <span style={{ color: "white", fontSize: "0.9rem" }}>✓</span>}
              </div>
              <span className={`school-task-label ${isDone ? "done" : ""}`}
                style={isDone ? { color: "#f59e0b", textDecoration: "line-through" } : {}}>
                {t.title}
              </span>
              {isDone && <span style={{ fontSize: "0.75rem" }}>🏆</span>}
            </div>
          );
        })
      }
    </div>
  );
}

// ── LEVEL PAGE ─────────────────────────────────────────────────────────────────

function LevelPage({ user, game, tasks }) {
  if (!game) return null;
  const li = getLevelInfo(game.xp);

  return (
    <div className="page">
      <div className="week-chip">🏆 Dein Rang</div>
      <div className="page-title">Hey {user.name}!</div>

      {/* Level card — emoji + bar only */}
      <div className="level-card" style={{ background: `linear-gradient(135deg,${li.current.color}22,${li.current.color}08)`, border: `1px solid ${li.current.color}44`, marginBottom: 16, textAlign: "center", padding: 24 }}>
        <div style={{ fontSize: "5rem", marginBottom: 12 }}>{li.current.emoji}</div>
        <div className="xp-bar" style={{ height: 14, borderRadius: 99 }}>
          <div className="xp-fill" style={{ width: li.progress + "%", background: `linear-gradient(90deg,${li.current.color},${li.current.color}aa)` }} />
        </div>
        {!li.next && <div style={{ textAlign: "center", marginTop: 12, fontSize: "1.5rem" }}>🎉</div>}
      </div>

      {/* Streak — number only, no label */}
      <div style={{ background: "rgba(251,191,36,0.08)", border: "1px solid rgba(251,191,36,0.3)", borderRadius: 16, padding: 18, marginBottom: 16, display: "flex", alignItems: "center", justifyContent: "center", gap: 16 }}>
        <div style={{ fontSize: "3rem" }}>🔥</div>
        <div style={{ fontSize: "3rem", fontWeight: 900, color: "#fbbf24", lineHeight: 1 }}>{game.streak}</div>
      </div>

      {/* All levels — emoji + progress indicator only */}
      <div style={{ background: "#13131a", borderRadius: 16, padding: 18, border: "1px solid rgba(255,255,255,0.06)" }}>
        {LEVELS.map(lvl => {
          const isCurrentLevel = lvl.level === li.current.level;
          const isUnlocked = game.xp >= lvl.minXP;
          return (
            <div key={lvl.level} style={{ display: "flex", alignItems: "center", gap: 14, padding: "10px 0", borderBottom: "1px solid rgba(255,255,255,0.04)", opacity: isUnlocked ? 1 : 0.3 }}>
              <div style={{ fontSize: "1.8rem" }}>{lvl.emoji}</div>
              <div style={{ flex: 1 }}>
                <div style={{ height: 6, background: "rgba(255,255,255,0.08)", borderRadius: 99, overflow: "hidden" }}>
                  <div style={{ height: "100%", width: isUnlocked ? (isCurrentLevel ? li.progress + "%" : "100%") : "0%", background: lvl.color, borderRadius: 99 }} />
                </div>
              </div>
              {isCurrentLevel && <div style={{ fontSize: "1rem" }}>👈</div>}
              {isUnlocked && !isCurrentLevel && <div style={{ color: "#4ade80", fontSize: "1rem" }}>✓</div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── TASK CARD ─────────────────────────────────────────────────────────────────

function TaskCard({ task, onSelect }) {
  const area = AREAS[task.area];
  const labels = { open: "Offen", inprogress: "In Bearbeitung", submitted: "Eingereicht", approved: "✓ Freigegeben", rejected: "Abgelehnt" };
  const badges = { open: "badge-open", inprogress: "badge-inprogress", submitted: "badge-submitted", approved: "badge-approved", rejected: "badge-rejected" };
  const dayLabel = (task.type === "daily" || task.type === "school")
    ? DAY_NAMES_FULL[new Date(task.due + "T12:00:00").getDay()]
    : `bis ${task.due}`;
  return (
    <div className={`task-card status-${task.status}`} onClick={() => onSelect(task)}>
      <div className="task-header">
        <div className="task-title">{task.title}</div>
        <span className={`status-badge ${badges[task.status]}`}>{labels[task.status]}</span>
      </div>
      <div className="task-meta">
        <span className="task-area-tag" style={{ background: area.color + "20", color: area.color }}>{area.emoji} {area.label}</span>
        {task.priority === "high" && task.status === "open" && <span style={{ fontSize: "0.66rem", color: "#ef4444", fontWeight: 700 }}>🔴 Wichtig</span>}
      </div>
      {task.status === "rejected" && task.rejectedReason && (
        <div style={{ marginTop: 8, fontSize: "0.75rem", color: "#f87171", background: "rgba(239,68,68,0.07)", borderRadius: 8, padding: "5px 10px" }}>💬 {task.rejectedReason}</div>
      )}
      {task.type === "special" && task.createdAt && !["approved","rejected"].includes(task.status) && (
        <div style={{ marginTop: 8 }}><SpecialTimerBadge createdAt={task.createdAt} timeLimitHours={task.timeLimitHours} /></div>
      )}
    </div>
  );
}

// ── DONE PAGE ─────────────────────────────────────────────────────────────────

function DonePage({ tasks, onSelect }) {
  const done = tasks.filter(t => ["approved","submitted"].includes(t.status));
  const byArea = {};
  done.forEach(t => { if (!byArea[t.area]) byArea[t.area] = []; byArea[t.area].push(t); });
  return (
    <div className="page">
      <div className="page-title">Erledigt ✅</div>
      <div className="page-sub">{done.length} Aufgaben abgeschlossen</div>
      {done.length === 0
        ? <div className="empty-state"><div style={{ fontSize: "2.5rem", marginBottom: 8 }}>📭</div><div>Noch nichts erledigt</div></div>
        : Object.entries(byArea).map(([areaId, areaTasks]) => {
          const area = AREAS[areaId];
          return (
            <div key={areaId} className="area-group">
              <div className="area-header" style={{ background: area.color + "14", border: `1px solid ${area.color}28` }}>
                <span>{area.emoji}</span>
                <span className="area-header-title" style={{ color: area.color }}>{area.label}</span>
                <span className="area-header-count" style={{ color: area.color }}>{areaTasks.length}</span>
              </div>
              {areaTasks.map(t => <TaskCard key={t.id} task={t} onSelect={onSelect} />)}
            </div>
          );
        })
      }
    </div>
  );
}

// ── ADMIN HOME ────────────────────────────────────────────────────────────────

function AdminHome({ tasks, rotIdx, gameState, specialTasks = [], onAddSpecial, onDeleteSpecial, onSelectSpecial, rotationScores, currentUser }) {
  const children = ["veit", "judith", "miriam"];
  const pending = tasks.filter(t => t.status === "submitted");

  // Betty's own special tasks (assigned to her)
  const mySpecialTasks = currentUser?.id === "betty"
    ? specialTasks.filter(t => t.assignee === "betty")
    : [];

  return (
    <div className="page">
      <div className="week-chip">📅 Mi–Di · Zyklus {rotIdx + 1}/3</div>
      <div className="page-title">Eltern-Übersicht</div>
      <div className="page-sub">Alle Kinder auf einen Blick</div>

      {/* Betty's own special tasks */}
      {mySpecialTasks.length > 0 && (
        <div style={{ background: "rgba(236,72,153,0.08)", border: "1.5px solid rgba(236,72,153,0.35)", borderRadius: 16, padding: 16, marginBottom: 18 }}>
          <div style={{ fontWeight: 800, fontSize: "0.88rem", color: "#ec4899", marginBottom: 12, display: "flex", alignItems: "center", gap: 8 }}>
            <span>⭐</span> Meine Spezialaufgaben
          </div>
          {mySpecialTasks.map(t => <TaskCard key={t.id} task={t} onSelect={onSelectSpecial} />)}
        </div>
      )}

      {pending.length > 0 && (
        <div style={{ background: "rgba(251,191,36,0.07)", border: "1px solid rgba(251,191,36,0.3)", borderRadius: 14, padding: "12px 16px", marginBottom: 18, display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ fontSize: "1.3rem" }}>🔔</span>
          <div>
            <div style={{ fontWeight: 700, fontSize: "0.88rem" }}>{pending.length} Aufgabe{pending.length !== 1 ? "n" : ""} zur Freigabe</div>
            <div style={{ fontSize: "0.74rem", color: "#6b6b82" }}>Tab „Prüfen" öffnen</div>
          </div>
        </div>
      )}

      <SpecialTaskAdmin specialTasks={specialTasks} rotIdx={rotIdx} onAdd={onAddSpecial} onDelete={onDeleteSpecial} onSelect={onSelectSpecial} />

      {children.map(childId => {
        const user = USERS[childId];
        const ct = tasks.filter(t => t.assignee === childId);
        const areaId = ROTATION[rotIdx][user.name];
        const area = AREAS[areaId];
        const approved = ct.filter(t => t.status === "approved").length;
        const submitted = ct.filter(t => t.status === "submitted").length;
        const open = ct.filter(t => ["open","inprogress"].includes(t.status)).length;
        const pct = ct.length ? Math.round((approved / ct.length) * 100) : 0;
        const gs = gameState[childId];
        const li = gs ? getLevelInfo(gs.xp) : null;

        return (
          <div key={childId} className="child-card">
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 10 }}>
              <div style={{ width: 42, height: 42, borderRadius: "50%", background: user.color + "22", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "1.4rem" }}>{user.avatar}</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 800, color: user.color }}>{user.name}</div>
                <div style={{ fontSize: "0.72rem", color: "#6b6b82" }}>{area.emoji} {area.label}</div>
              </div>
              {li && (
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontWeight: 800, color: li.current.color, fontSize: "0.82rem" }}>{li.current.emoji} Lv.{li.current.level}</div>
                  {gs && <div style={{ fontSize: "0.65rem", color: "#fbbf24" }}>🔥 {gs.streak} · {gs.xp} XP</div>}
                </div>
              )}
              <div style={{ fontWeight: 900, fontSize: "1.1rem", color: pct === 100 ? "#22c55e" : user.color }}>{pct}%</div>
            </div>
            <div className="progress-bar" style={{ marginBottom: 12 }}>
              <div className="progress-fill" style={{ width: pct + "%", background: user.color }} />
            </div>
            <div className="child-stats">
              <div className="stat-box"><div className="stat-num" style={{ color: "#6b7280" }}>{open}</div><div className="stat-label">Offen</div></div>
              <div className="stat-box"><div className="stat-num" style={{ color: "#fbbf24" }}>{submitted}</div><div className="stat-label">Eingereicht</div></div>
              <div className="stat-box"><div className="stat-num" style={{ color: "#4ade80" }}>{approved}</div><div className="stat-label">Freigegeben</div></div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ── SPECIAL TIMER BADGE ─────────────────────────────────────────────────────
function SpecialTimerBadge({ createdAt, timeLimitHours, compact }) {
  var [now, setNow] = useState(Date.now());
  useEffect(() => {
    var iv = setInterval(() => setNow(Date.now()), 10000);
    return () => clearInterval(iv);
  }, []);
  if (!createdAt || !timeLimitHours) return null;
  var td = getTimerDisplay(createdAt, timeLimitHours);
  if (!td) return null;
  var col = URGENCY_COLORS[td.urgency];
  if (compact) {
    return (
      <span style={{ fontSize: '0.7rem', fontWeight: 800, color: col.fg, background: col.bg, border: '1px solid ' + col.border, padding: '2px 8px', borderRadius: 8, whiteSpace: 'nowrap' }}>
        {td.urgency === 'expired' ? '⌛ Abgelaufen' : '⏱ ' + td.text}
      </span>
    );
  }
  return (
    <div style={{ background: col.bg, border: '1px solid ' + col.border, borderRadius: 12, padding: '8px 12px', marginBottom: 8 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
        <span style={{ fontSize: '0.72rem', fontWeight: 700, color: col.fg }}>
          {td.urgency === 'expired' ? '⌛ Zeitlimit abgelaufen' : td.urgency === 'urgent' ? '🔴 Beeile dich! ' + td.text : td.urgency === 'warn' ? '⚠️ ' + td.text : '⏱ ' + td.text}
        </span>
        <span style={{ fontSize: '0.65rem', color: '#6b6b82' }}>{td.sub}</span>
      </div>
      <div style={{ height: 5, background: 'rgba(255,255,255,0.08)', borderRadius: 99, overflow: 'hidden' }}>
        <div style={{ height: '100%', width: td.pct + '%', background: col.fg, borderRadius: 99, transition: 'width 10s linear' }} />
      </div>
    </div>
  );
}

// ── SPECIAL TASK ADMIN COMPONENT ────────────────────────────────────────────────

function SpecialTaskAdmin({ specialTasks, rotIdx, onAdd, onDelete, onSelect }) {
  const [isOpen, setIsOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [areaId, setAreaId] = useState('küche');
  const [assignee, setAssignee] = useState('veit');
  const [timeLimit, setTimeLimit] = useState(3);
  const children = ['veit', 'judith', 'miriam', 'betty'];
  const mainAreas = ['küche', 'bad', 'allgemein'];
  const areaOptions = { 'küche': AREAS['küche'], bad: AREAS.bad, allgemein: AREAS.allgemein };
  const timeLimitOptions = [
    { value: 3,    label: '⏱ 3 Stunden' },
    { value: 6,    label: '⏱ 6 Stunden' },
    { value: 9,    label: '⏱ 9 Stunden' },
    { value: 0,    label: '∞ Kein Zeitlimit' },
  ];

  // Map child to their current area this week (only applies to the 3 kids)
  const childArea = (childId) => {
    const name = USERS[childId]?.name;
    return ROTATION[rotIdx]?.[name];
  };

  function handleCreate() {
    if (!title.trim()) return;
    // Only auto-assign area→child if current assignee is NOT Betty
    const finalAssignee = assignee === 'betty'
      ? 'betty'
      : (['veit','judith','miriam'].find(id => childArea(id) === areaId) || assignee);
    onAdd(title.trim(), areaId, finalAssignee, timeLimit);
    setTitle('');
    setIsOpen(false);
  }

  const pending = specialTasks.filter(t => ['open','inprogress','submitted'].includes(t.status));
  const done = specialTasks.filter(t => t.status === 'approved');

  return (
    <div style={{ marginBottom: 20 }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: '1.2rem' }}>⭐</span>
          <div>
            <div style={{ fontWeight: 800, fontSize: '0.95rem', color: '#fbbf24' }}>Spezialaufgaben</div>
            <div style={{ fontSize: '0.7rem', color: '#6b6b82' }}>{done.length}/{specialTasks.length} erledigt · nur Admins</div>
          </div>
        </div>
        <button onClick={() => setIsOpen(!isOpen)}
          style={{ background: isOpen ? 'rgba(251,191,36,0.15)' : 'rgba(251,191,36,0.08)', border: '1.5px solid rgba(251,191,36,0.4)', color: '#fbbf24', fontFamily: 'inherit', fontWeight: 800, fontSize: '0.82rem', padding: '7px 14px', borderRadius: 10, cursor: 'pointer' }}>
          {isOpen ? '✕ Abbrechen' : '+ Neue Aufgabe'}
        </button>
      </div>

      {/* Create form */}
      {isOpen && (
        <div style={{ background: 'rgba(251,191,36,0.06)', border: '1.5px solid rgba(251,191,36,0.3)', borderRadius: 16, padding: 16, marginBottom: 14 }}>
          <div style={{ fontWeight: 800, fontSize: '0.75rem', color: '#fbbf24', letterSpacing: 1, textTransform: 'uppercase', marginBottom: 12 }}>Neue Spezialaufgabe</div>

          <input value={title} onChange={e => setTitle(e.target.value)}
            placeholder="Aufgabentitel eingeben..."
            style={{ width: '100%', background: '#1c1c28', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 10, padding: '10px 14px', color: '#f0f0f5', fontFamily: 'inherit', fontSize: '0.9rem', marginBottom: 10 }} />

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 8 }}>
            <div>
              <div style={{ fontSize: '0.68rem', fontWeight: 700, color: '#6b6b82', marginBottom: 4, textTransform: 'uppercase' }}>Bereich</div>
              <select value={areaId} onChange={e => { setAreaId(e.target.value); if (assignee !== 'betty') { const c2 = ['veit','judith','miriam'].find(id => childArea(id) === e.target.value); if (c2) setAssignee(c2); } }}
                style={{ width: '100%', background: '#1c1c28', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 8, padding: '8px 10px', color: '#f0f0f5', fontFamily: 'inherit', fontSize: '0.85rem' }}>
                {Object.values(areaOptions).map(a => <option key={a.id} value={a.id}>{a.emoji} {a.label}</option>)}
              </select>
            </div>
            <div>
              <div style={{ fontSize: '0.68rem', fontWeight: 700, color: '#6b6b82', marginBottom: 4, textTransform: 'uppercase' }}>Person</div>
              <select value={assignee} onChange={e => setAssignee(e.target.value)}
                style={{ width: '100%', background: '#1c1c28', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 8, padding: '8px 10px', color: '#f0f0f5', fontFamily: 'inherit', fontSize: '0.85rem' }}>
                {children.map(id => <option key={id} value={id}>{USERS[id].avatar} {USERS[id].name}</option>)}
              </select>
            </div>
          </div>

          <div style={{ marginBottom: 12 }}>
            <div style={{ fontSize: '0.68rem', fontWeight: 700, color: '#6b6b82', marginBottom: 4, textTransform: 'uppercase' }}>Zeitlimit</div>
            <select value={timeLimit} onChange={e => setTimeLimit(Number(e.target.value))}
              style={{ width: '100%', background: '#1c1c28', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 8, padding: '8px 10px', color: '#f0f0f5', fontFamily: 'inherit', fontSize: '0.85rem' }}>
              {timeLimitOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>

          <button onClick={handleCreate} disabled={!title.trim()}
            style={{ width: '100%', padding: '13px', borderRadius: 12, border: 'none', background: title.trim() ? 'linear-gradient(135deg,#f59e0b,#d97706)' : 'rgba(255,255,255,0.05)', color: title.trim() ? '#000' : '#6b6b82', fontFamily: 'inherit', fontWeight: 800, fontSize: '0.92rem', cursor: title.trim() ? 'pointer' : 'not-allowed' }}>
            ⭐ Spezialaufgabe erstellen
          </button>
        </div>
      )}

      {/* Existing special tasks */}
      {specialTasks.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '20px 0', color: '#6b6b82', fontSize: '0.84rem' }}>
          Noch keine Spezialaufgaben — erstelle die erste!
        </div>
      ) : specialTasks.map(task => {
        const child = USERS[task.assignee];
        const area = AREAS[task.area];
        const statusColors = { open: '#6b7280', submitted: '#60a5fa', approved: '#4ade80', rejected: '#f87171' };
        const statusLabels = { open: 'Offen', submitted: 'Eingereicht', approved: '✓ Freigegeben', rejected: 'Abgelehnt' };
        return (
          <div key={task.id} style={{ background: '#13131a', border: '1px solid rgba(251,191,36,0.25)', borderRadius: 14, padding: 14, marginBottom: 8, display: 'flex', alignItems: 'center', gap: 12 }}
            onClick={() => task.status === 'submitted' && onSelect(task)}>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 700, fontSize: '0.9rem', color: '#fbbf24', marginBottom: 3 }}>⭐ {task.title}</div>
              <div style={{ fontSize: '0.72rem', color: '#6b6b82', display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <span>{area.emoji} {area.label}</span>
                <span>{child.avatar} {child.name}</span>
                <span style={{ color: statusColors[task.status], fontWeight: 700 }}>{statusLabels[task.status] || task.status}</span>
                {task.createdBy && <span>von {task.createdBy}</span>}
              </div>
              {task.createdAt && !['approved','rejected'].includes(task.status) && (
                <div style={{ marginTop: 6 }}><SpecialTimerBadge createdAt={task.createdAt} timeLimitHours={task.timeLimitHours} /></div>
              )}
            </div>
            {!['approved'].includes(task.status) && (
              <button onClick={e => { e.stopPropagation(); onDelete(task.id); }}
                style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.25)', color: '#f87171', padding: '5px 10px', borderRadius: 8, cursor: 'pointer', fontFamily: 'inherit', fontSize: '0.75rem', fontWeight: 700 }}>
                ✕
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ── ROTATION SCORE PAGE ──────────────────────────────────────────────────────

function RotationScorePage({ rotationScores, rotIdx, tasks, specialTasks, gameState }) {
  const children = ['veit', 'judith', 'miriam'];
  const [viewWeek, setViewWeek] = useState(rotIdx);

  // Calculate live stats from current tasks for active rotation week
  function getLiveStats(childId, ri) {
    if (ri !== rotIdx) {
      // Historical: use stored rotationScores
      const s = rotationScores[ri][childId] || {};
      return { xp: s.xp || 0, approved: s.tasks || 0, special: s.special || 0, streak: s.streak || 0, total: s.tasks || 0 };
    }
    // Current week: compute live
    const ct = tasks.filter(t => t.assignee === childId);
    const sp = specialTasks.filter(t => t.assignee === childId);
    const approved = ct.filter(t => t.status === 'approved').length;
    const spApproved = sp.filter(t => t.status === 'approved').length;
    const total = ct.length + sp.length;
    const gs = gameState[childId];
    // XP: sum from rotationScores for current ri + live accumulated
    const stored = rotationScores[ri][childId] || {};
    return {
      xp: stored.xp || 0,
      approved: approved + spApproved,
      special: spApproved,
      streak: gs ? gs.streak : 0,
      total: total,
    };
  }

  // Get sorted ranking for a given week
  function getRanking(ri) {
    return children
      .map(id => ({ id, user: USERS[id], stats: getLiveStats(id, ri) }))
      .sort((a, b) => (b.stats.xp !== a.stats.xp ? b.stats.xp - a.stats.xp : b.stats.approved - a.stats.approved));
  }

  // Overall 3-week total
  function getOverallRanking() {
    return children.map(id => {
      const totals = [0,1,2].reduce((acc, ri) => {
        const s = getLiveStats(id, ri);
        return { xp: acc.xp + s.xp, approved: acc.approved + s.approved, special: acc.special + s.special };
      }, { xp: 0, approved: 0, special: 0 });
      return { id, user: USERS[id], totals };
    }).sort((a, b) => b.totals.xp !== a.totals.xp ? b.totals.xp - a.totals.xp : b.totals.approved - a.totals.approved);
  }

  const medals = ['🥇', '🥈', '🥉'];
  const overallRanking = getOverallRanking();
  const weekRanking = getRanking(viewWeek);

  // Max XP for bar scaling
  const maxXPOverall = Math.max(1, ...overallRanking.map(r => r.totals.xp));
  const maxXPWeek = Math.max(1, ...weekRanking.map(r => r.stats.xp));

  return (
    <div className="page">
      <div className="week-chip">🏅 3-Wochen Rotation</div>
      <div className="page-title">Gesamtwertung</div>
      <div style={{ color: '#6b6b82', fontSize: '0.85rem', marginBottom: 20 }}>Zyklus {rotIdx + 1}/3 läuft gerade</div>

      {/* Overall podium */}
      <div style={{ background: 'linear-gradient(135deg,#1a1a2e,#16213e)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 20, padding: 20, marginBottom: 20 }}>
        <div style={{ fontSize: '0.72rem', fontWeight: 800, letterSpacing: 1.5, textTransform: 'uppercase', color: '#6b6b82', marginBottom: 16 }}>Gesamt – 3 Wochen</div>

        {/* Podium visual */}
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 8, marginBottom: 20, height: 130 }}>
          {[overallRanking[1], overallRanking[0], overallRanking[2]].filter(Boolean).map((r, i) => {
            const heights = [80, 130, 60];
            const pos = i === 1 ? 0 : i === 0 ? 1 : 2; // reorder for 2nd-1st-3rd
            const medal = i === 1 ? '🥇' : i === 0 ? '🥈' : '🥉';
            const h = heights[i];
            return (
              <div key={r.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                <div style={{ fontSize: '1.8rem' }}>{r.user.avatar}</div>
                <div style={{ fontSize: '0.8rem', fontWeight: 800, color: r.user.color }}>{r.user.name}</div>
                <div style={{ width: 72, height: h, background: r.user.color + '33', border: '2px solid ' + r.user.color + '66', borderRadius: '12px 12px 0 0', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-start', paddingTop: 8, gap: 2 }}>
                  <div style={{ fontSize: '1.2rem' }}>{medal}</div>
                  <div style={{ fontSize: '0.7rem', fontWeight: 800, color: r.user.color }}>{r.totals.approved}</div>
                  <div style={{ fontSize: '0.6rem', color: '#6b6b82' }}>Aufg.</div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Detailed scores */}
        {overallRanking.map((r, i) => {
          const barW = Math.round((r.totals.xp / maxXPOverall) * 100);
          return (
            <div key={r.id} style={{ marginBottom: i < overallRanking.length - 1 ? 12 : 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 5 }}>
                <div style={{ fontSize: '1.1rem', minWidth: 22 }}>{medals[i]}</div>
                <div style={{ fontSize: '1.1rem' }}>{r.user.avatar}</div>
                <div style={{ flex: 1, fontWeight: 800, color: r.user.color }}>{r.user.name}</div>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                  {r.totals.special > 0 && <span style={{ fontSize: '0.68rem', background: 'rgba(251,191,36,0.12)', color: '#fbbf24', padding: '2px 6px', borderRadius: 6, fontWeight: 700 }}>⭐ {r.totals.special}</span>}
                  <span style={{ fontSize: '0.75rem', color: '#6b6b82' }}>{r.totals.approved} Aufg.</span>
                </div>
              </div>
              <div style={{ height: 8, background: 'rgba(255,255,255,0.06)', borderRadius: 99, overflow: 'hidden' }}>
                <div style={{ height: '100%', width: barW + '%', background: 'linear-gradient(90deg,' + r.user.color + ',' + r.user.color + 'aa)', borderRadius: 99, transition: 'width 0.6s ease' }} />
              </div>
            </div>
          );
        })}
      </div>

      {/* Per-week breakdown */}
      <div style={{ fontWeight: 800, fontSize: '0.75rem', letterSpacing: 1, textTransform: 'uppercase', color: '#6b6b82', marginBottom: 10 }}>Woche für Woche</div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
        {[0,1,2].map(wi => (
          <button key={wi} onClick={() => setViewWeek(wi)}
            style={{ flex: 1, padding: '8px 0', borderRadius: 12, border: '1.5px solid ' + (viewWeek === wi ? '#a78bfa' : 'rgba(255,255,255,0.08)'), background: viewWeek === wi ? 'rgba(167,139,250,0.1)' : '#13131a', color: viewWeek === wi ? '#a78bfa' : '#6b6b82', fontFamily: 'inherit', fontWeight: 800, fontSize: '0.8rem', cursor: 'pointer' }}>
            Wo. {wi + 1}{wi === rotIdx ? ' 🔄' : ''}
          </button>
        ))}
      </div>

      <div style={{ background: '#13131a', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 16, padding: 16 }}>
        {weekRanking.map((r, i) => {
          const area = AREAS[ROTATION[viewWeek][r.user.name]];
          const pct = r.stats.total > 0 ? Math.round((r.stats.approved / r.stats.total) * 100) : 0;
          const barW = Math.round((r.stats.xp / maxXPWeek) * 100);
          return (
            <div key={r.id} style={{ marginBottom: i < weekRanking.length - 1 ? 18 : 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                <div style={{ fontSize: '1.1rem' }}>{medals[i]}</div>
                <div style={{ fontSize: '1.2rem' }}>{r.user.avatar}</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 800, color: r.user.color, fontSize: '0.95rem' }}>{r.user.name}</div>
                  <div style={{ fontSize: '0.7rem', color: '#6b6b82' }}>{area.emoji} {area.label}</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontWeight: 900, color: r.user.color, fontSize: '1.1rem' }}>{pct}%</div>
                  <div style={{ fontSize: '0.65rem', color: '#6b6b82' }}>{r.stats.approved}/{r.stats.total}</div>
                </div>
              </div>
              <div style={{ height: 8, background: 'rgba(255,255,255,0.06)', borderRadius: 99, overflow: 'hidden', marginBottom: 6 }}>
                <div style={{ height: '100%', width: pct + '%', background: r.user.color, borderRadius: 99, transition: 'width 0.5s ease' }} />
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {r.stats.streak > 0 && (
                  <span style={{ fontSize: '0.7rem', background: 'rgba(251,191,36,0.1)', color: '#fbbf24', padding: '2px 8px', borderRadius: 6, fontWeight: 700 }}>🔥 {r.stats.streak} Tage</span>
                )}
                {r.stats.special > 0 && (
                  <span style={{ fontSize: '0.7rem', background: 'rgba(251,191,36,0.1)', color: '#fbbf24', padding: '2px 8px', borderRadius: 6, fontWeight: 700 }}>⭐ {r.stats.special} Spezial</span>
                )}
                {viewWeek === rotIdx && (
                  <span style={{ fontSize: '0.7rem', background: 'rgba(167,139,250,0.1)', color: '#a78bfa', padding: '2px 8px', borderRadius: 6, fontWeight: 700 }}>🔄 läuft</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── REVIEW PAGE ───────────────────────────────────────────────────────────────

function ReviewPage({ tasks, specialTasks = [], onSelect }) {
  const pending = [...tasks, ...specialTasks].filter(t => t.status === "submitted");
  return (
    <div className="page">
      <div className="page-title">Aufgaben prüfen 🔍</div>
      <div className="page-sub">{pending.length} warten auf Freigabe</div>
      {pending.length === 0
        ? <div className="empty-state"><div style={{ fontSize: "2.5rem", marginBottom: 10 }}>🎉</div><div style={{ fontWeight: 700 }}>Alles freigegeben!</div></div>
        : pending.map(task => {
          const child = USERS[task.assignee];
          const area = AREAS[task.area];
          const dayLabel = (task.type === "daily" || task.type === "school") ? DAY_NAMES_FULL[new Date(task.due + "T12:00:00").getDay()] : `bis ${task.due}`;
          return (
            <div key={task.id} onClick={() => onSelect(task)} style={{ background: "#13131a", border: "1px solid rgba(251,191,36,0.3)", borderRadius: 16, padding: 16, marginBottom: 10, cursor: "pointer" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ fontSize: "1.1rem" }}>{child.avatar}</span>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: "0.9rem" }}>{task.title}</div>
                    <div style={{ fontSize: "0.72rem", color: "#6b6b82" }}>{child.name} · {area.emoji} {area.label} · {dayLabel}</div>
                  </div>
                </div>
                <span className="status-badge badge-submitted">Eingereicht</span>
              </div>
              {task.photoUrl
                ? <img src={task.photoUrl} style={{ width: "100%", borderRadius: 10, maxHeight: 200, objectFit: "cover" }} alt="Aufgabenfoto" />
                : <div style={{ background: "#1c1c28", borderRadius: 10, padding: "14px", textAlign: "center", fontSize: "2.5rem" }}>📷</div>
              }
              <div style={{ fontSize: "0.72rem", color: "#6b6b82", textAlign: "center", marginTop: 8 }}>Tippen zum Prüfen</div>
            </div>
          );
        })
      }
    </div>
  );
}

// ── ROTATION PAGE ─────────────────────────────────────────────────────────────

function RotationPage({ rotIdx, rotStartWeek, onChangeStart }) {
  const periodStart = getRotationPeriodStart();
  const periodEnd = getRotationPeriodEnd();
  const fmt = d => `${d.getDate()}.${d.getMonth()+1}.`;

  return (
    <div className="page">
      <div className="page-title">Rotation 🔄</div>
      <div className="page-sub">3-Wochen-Zyklus · Wechsel jeden Dienstag</div>

      <div style={{ background: "rgba(167,139,250,0.08)", border: "1px solid rgba(167,139,250,0.25)", borderRadius: 14, padding: "12px 16px", marginBottom: 20, fontSize: "0.82rem", color: "#a78bfa", fontWeight: 700 }}>
        📅 Aktuelle Periode: Mi {fmt(periodStart)} – Di {fmt(periodEnd)} · Zyklus {rotIdx + 1}/3
      </div>

      <div style={{ marginBottom: 20 }}>
        <div className="section-title">Startwoche konfigurieren</div>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <input type="number" min={1} max={52} value={rotStartWeek} onChange={e => onChangeStart(Number(e.target.value))}
            style={{ background: "#1c1c28", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 10, padding: "9px 14px", color: "#f0f0f5", fontFamily: "inherit", fontSize: "1rem", width: 80 }} />
          <span style={{ fontSize: "0.84rem", color: "#6b6b82" }}>Periode-Nr.: <strong style={{ color: "#f0f0f5" }}>{getRotationPeriodNumber()}</strong></span>
        </div>
      </div>

      {[0, 1, 2].map(wIdx => (
        <div key={wIdx} style={{ marginBottom: 16 }}>
          <div className="section-title" style={{ color: wIdx === rotIdx ? "#a78bfa" : undefined }}>
            {wIdx === rotIdx ? "▶ " : ""}Woche {wIdx + 1}{wIdx === rotIdx ? " (Aktuelle · Mi–Di)" : " (Mi–Di)"}
          </div>
          <div className="rotation-grid">
            {Object.entries(ROTATION[wIdx]).map(([name, areaId]) => {
              const area = AREAS[areaId];
              const user = USERS[name.toLowerCase()];
              return (
                <div key={name} className={`rotation-cell ${wIdx === rotIdx ? "active" : ""}`} style={wIdx === rotIdx ? { borderColor: user.color + "88" } : {}}>
                  <div style={{ fontSize: "1.3rem" }}>{user.avatar}</div>
                  <div style={{ fontSize: "0.72rem", fontWeight: 800, color: user.color }}>{name}</div>
                  <div style={{ fontSize: "0.63rem", color: "#6b6b82" }}>{area.emoji} {area.label}</div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

// ── WALBURG HOME PAGE ─────────────────────────────────────────────────────────

function WalburgPage({ currentUser, entries, onAdd, onDelete, isAdmin }) {
  const [text, setText] = useState("");
  const [category, setCategory] = useState("📌 Notiz");
  const categories = ["📌 Notiz", "🛒 Einkauf", "🔧 Erledigen", "💬 Nachricht", "🎉 Ereignis"];

  function handleAdd() {
    if (!text.trim()) return;
    onAdd({ id: Date.now(), text: text.trim(), category, author: currentUser.name, authorColor: currentUser.color, authorAvatar: currentUser.avatar, createdAt: new Date().toLocaleString("de-DE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) });
    setText("");
  }

  return (
    <div className="page">
      <div style={{ display: "inline-flex", alignItems: "center", gap: 6, background: "rgba(59,130,246,0.12)", border: "1px solid rgba(59,130,246,0.35)", padding: "4px 12px", borderRadius: 99, fontSize: "0.74rem", fontWeight: 700, color: "#60a5fa", marginBottom: 14 }}>🏘️ Für alle</div>
      <div className="page-title" style={{ color: "#60a5fa" }}>Walburg Home</div>
      <div className="page-sub">Alle können hier Einträge hinterlassen</div>

      <div style={{ background: "#13131a", border: "1px solid rgba(59,130,246,0.3)", borderRadius: 16, padding: 16, marginBottom: 20 }}>
        <div style={{ fontWeight: 800, fontSize: "0.8rem", color: "#60a5fa", marginBottom: 10, letterSpacing: 1, textTransform: "uppercase" }}>Neuer Eintrag</div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
          {categories.map(cat => (
            <button key={cat} onClick={() => setCategory(cat)}
              style={{ padding: "5px 10px", borderRadius: 8, border: `1.5px solid ${category === cat ? "#3b82f6" : "rgba(255,255,255,0.08)"}`, background: category === cat ? "rgba(59,130,246,0.15)" : "#1c1c28", color: category === cat ? "#60a5fa" : "#6b6b82", fontFamily: "inherit", fontSize: "0.75rem", fontWeight: 700, cursor: "pointer", transition: "all 0.15s" }}>
              {cat}
            </button>
          ))}
        </div>
        <textarea value={text} onChange={e => setText(e.target.value)} placeholder="Was möchtest du eintragen?" rows={3}
          style={{ width: "100%", background: "#1c1c28", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 12, padding: "10px 14px", color: "#f0f0f5", fontFamily: "inherit", fontSize: "0.88rem", resize: "none", marginBottom: 10 }} />
        <button onClick={handleAdd} disabled={!text.trim()}
          style={{ width: "100%", padding: "13px", borderRadius: 12, border: "none", background: text.trim() ? "linear-gradient(135deg,#3b82f6,#1d4ed8)" : "rgba(255,255,255,0.05)", color: text.trim() ? "white" : "#6b6b82", fontFamily: "inherit", fontWeight: 800, fontSize: "0.92rem", cursor: text.trim() ? "pointer" : "not-allowed" }}>
          ➕ Eintragen
        </button>
      </div>

      {entries.length === 0
        ? <div className="empty-state"><div style={{ fontSize: "2.5rem", marginBottom: 10 }}>🏘️</div><div style={{ fontWeight: 700 }}>Noch keine Einträge</div></div>
        : entries.map(entry => (
          <div key={entry.id} style={{ background: "#13131a", border: "1px solid rgba(59,130,246,0.2)", borderRadius: 16, padding: 16, marginBottom: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ fontSize: "1.1rem" }}>{entry.authorAvatar}</span>
                <div>
                  <span style={{ fontWeight: 800, fontSize: "0.85rem", color: entry.authorColor }}>{entry.author}</span>
                  <span style={{ fontSize: "0.7rem", color: "#6b6b82", marginLeft: 6 }}>{entry.createdAt}</span>
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ fontSize: "0.72rem", fontWeight: 700, padding: "3px 8px", borderRadius: 8, background: "rgba(59,130,246,0.12)", color: "#60a5fa" }}>{entry.category}</span>
                {(isAdmin || entry.author === currentUser.name) && (
                  <button onClick={() => onDelete(entry.id)} style={{ background: "none", border: "none", color: "#6b6b82", cursor: "pointer", fontSize: "0.9rem" }}>✕</button>
                )}
              </div>
            </div>
            <div style={{ fontSize: "0.9rem", lineHeight: 1.5, color: "#e0e0ea" }}>{entry.text}</div>
          </div>
        ))
      }
    </div>
  );
}

// ── TASK MODAL (with real camera upload for household tasks) ──────────────────

function TaskModal({ task, isAdmin, currentUser, rejectReason, onRejectReasonChange, onClose, onSubmit, onApprove, onReject }) {
  const [photoUrl, setPhotoUrl] = useState(task.photoUrl || null);
  const fileInputRef = useRef(null);
  const area = AREAS[task.area];
  const child = USERS[task.assignee];
  const isBettyOwnTask = isAdmin && task.type === "special" && task.assignee === currentUser.id;
  const canSubmit = (!isAdmin || isBettyOwnTask) && task.assignee === currentUser.id && !["approved","submitted"].includes(task.status);
  const dayLabel = (task.type === "daily" || task.type === "school")
    ? DAY_NAMES_FULL[new Date(task.due + "T12:00:00").getDay()]
    : `bis ${task.due}`;

  function handleFileChange(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => setPhotoUrl(ev.target.result);
    reader.readAsDataURL(file);
  }

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-handle" />
        <div style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 4 }}>
          <div style={{ width: 42, height: 42, borderRadius: 12, background: area.color + "20", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "1.4rem", flexShrink: 0 }}>{area.emoji}</div>
          <div>
            <div style={{ fontWeight: 800, fontSize: "1.05rem" }}>{task.title}</div>
            <div style={{ fontSize: "0.74rem", color: "#6b6b82" }}>{area.label} · {child.avatar} {child.name} · 📅 {dayLabel}</div>
          </div>
          <span style={{ marginLeft: "auto", fontSize: "0.7rem", fontWeight: 800, color: "#fbbf24", background: "rgba(251,191,36,0.1)", padding: "3px 8px", borderRadius: 6 }}>+{getXPForTask(task)} XP</span>
        </div>

        <div style={{ height: 1, background: "rgba(255,255,255,0.05)", margin: "14px 0" }} />

        {canSubmit && (
          <>
            {/* Hidden file input — triggers camera on mobile */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFileChange}
              style={{ display: "none" }}
            />

            {photoUrl
              ? <img src={photoUrl} className="photo-thumb" alt="Aufgabenfoto" />
              : null
            }

            <button
              className={`camera-btn ${photoUrl ? "has-photo" : ""}`}
              onClick={() => fileInputRef.current?.click()}
            >
              <div style={{ fontSize: "2rem", marginBottom: 6 }}>{photoUrl ? "✅" : "📷"}</div>
              <div style={{ fontWeight: 700, fontSize: "0.9rem" }}>{photoUrl ? "Foto aufgenommen – neu aufnehmen?" : "Kamera öffnen & Foto aufnehmen"}</div>
              <div style={{ fontSize: "0.74rem", color: "#6b6b82", marginTop: 3 }}>Tippe hier um die Kamera zu starten</div>
            </button>

            <button className="btn btn-primary" disabled={!photoUrl} onClick={() => onSubmit(task.id, photoUrl)}>
              {photoUrl ? "📤 Aufgabe einreichen" : "📷 Zuerst Foto aufnehmen"}
            </button>
          </>
        )}

        {!isAdmin && task.status === "submitted" && (
          <div style={{ textAlign: "center", padding: "22px 0" }}>
            <div style={{ fontSize: "3rem", marginBottom: 8 }}>⏳</div>
            <div style={{ fontWeight: 700 }}>Warte auf Freigabe</div>
            <div style={{ fontSize: "0.8rem", color: "#6b6b82", marginTop: 4 }}>Papa oder Betty prüfen dein Foto</div>
          </div>
        )}

        {task.status === "approved" && (
          <div style={{ textAlign: "center", padding: "22px 0" }}>
            <div style={{ fontSize: "3rem", marginBottom: 8 }}>🎉</div>
            <div style={{ fontWeight: 700, color: "#4ade80" }}>Freigegeben! +{getXPForTask(task)} XP!</div>
          </div>
        )}

        {isAdmin && task.status === "submitted" && (
          <>
            {task.photoUrl
              ? <div className="photo-preview"><img src={task.photoUrl} style={{ width: "100%", maxHeight: 220, objectFit: "cover" }} alt="Aufgabenfoto" /></div>
              : <div className="photo-preview" style={{ fontSize: "3rem", padding: 24 }}>📷</div>
            }
            <div style={{ marginBottom: 10, fontWeight: 700, fontSize: "0.85rem" }}>Foto von {child.name} · {task.title}</div>
            <div className="action-row">
              <button className="btn btn-success btn-sm" onClick={() => onApprove(task.id)}>✅ Freigeben</button>
              <button className="btn btn-danger btn-sm" onClick={() => onReject(task.id)}>❌ Ablehnen</button>
            </div>
            <textarea className="reject-input" rows={2} placeholder="Ablehnungsgrund (optional)..." value={rejectReason} onChange={e => onRejectReasonChange(e.target.value)} />
          </>
        )}

        <button onClick={onClose} style={{ width: "100%", marginTop: 12, padding: "12px", background: "none", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 12, color: "#6b6b82", cursor: "pointer", fontFamily: "inherit", fontWeight: 700 }}>
          Schließen
        </button>
      </div>
    </div>
  );
}
