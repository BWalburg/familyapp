export const LEVELS = [
  { level: 1, name: "Einsteiger", minXP: 0, emoji: "🌱", color: "#6b7280" },
  { level: 2, name: "Helfer", minXP: 50, emoji: "⭐", color: "#f59e0b" },
  { level: 3, name: "Profi", minXP: 150, emoji: "🔥", color: "#f97316" },
  { level: 4, name: "Champion", minXP: 350, emoji: "💎", color: "#06b6d4" },
  { level: 5, name: "Haushaltsheld", minXP: 700, emoji: "👑", color: "#a855f7" },
];

export function getLevelInfo(xp: number) {
  let current = LEVELS[0];
  let next = LEVELS[1];
  for (let i = LEVELS.length - 1; i >= 0; i--) {
    if (xp >= LEVELS[i].minXP) {
      current = LEVELS[i];
      next = LEVELS[i + 1] || null;
      break;
    }
  }
  const progress = next
    ? Math.round(((xp - current.minXP) / (next.minXP - current.minXP)) * 100)
    : 100;
  return { current, next, progress, xp };
}

export function getXPForTask(task: { area?: string; type?: string; priority?: string }): number {
  if (task.area === "schule") return 5;
  if (task.type === "daily") return 8;
  if (task.priority === "high") return 20;
  return 12;
}
