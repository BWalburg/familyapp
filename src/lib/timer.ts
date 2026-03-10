export function getTimerDisplay(createdAt: number, timeLimitHours: number) {
  if (!createdAt || !timeLimitHours) return null;
  const limitMs = timeLimitHours * 60 * 60 * 1000;
  const elapsed = Date.now() - createdAt;
  const remaining = limitMs - elapsed;
  if (remaining <= 0)
    return { text: "Abgelaufen!", sub: "", urgency: "expired" as const, pct: 0 };
  const pct = Math.round((remaining / limitMs) * 100);
  const urgency =
    remaining <= 10 * 60000 ? "urgent" : remaining <= 30 * 60000 ? "warn" : "ok";
  let text: string;
  let sub: string;
  if (remaining > 30 * 60000) {
    const halfHours = Math.ceil(remaining / (30 * 60000));
    const hours = Math.floor((halfHours * 30) / 60);
    const mins = (halfHours * 30) % 60;
    text =
      hours > 0 ? (mins > 0 ? `${hours}h ${mins}min` : `${hours}h`) : `${mins}min`;
    sub = "verbleibend";
  } else if (remaining > 10 * 60000) {
    const tenMins = Math.ceil(remaining / (10 * 60000));
    text = `${tenMins * 10} min`;
    sub = "verbleibend";
  } else {
    const totalMin = Math.ceil(remaining / 60000);
    text = `${totalMin} min`;
    sub = totalMin <= 3 ? "EILE!" : "verbleibend";
  }
  return { text, sub, urgency, pct };
}

export const URGENCY_COLORS = {
  ok: { fg: "#4ade80", bg: "rgba(34,197,94,0.12)", border: "rgba(34,197,94,0.3)" },
  warn: { fg: "#fbbf24", bg: "rgba(251,191,36,0.12)", border: "rgba(251,191,36,0.3)" },
  urgent: { fg: "#f97316", bg: "rgba(249,115,22,0.15)", border: "rgba(249,115,22,0.4)" },
  expired: { fg: "#f87171", bg: "rgba(239,68,68,0.12)", border: "rgba(239,68,68,0.3)" },
};
