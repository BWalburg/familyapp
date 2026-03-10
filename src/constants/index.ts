export const SCHOOL_TASKS = ["Nachbereitung", "Vorbereitung", "Chat Fragen", "Hausaufgaben"];
export const SCHOOL_DAYS = [0, 1, 2, 3, 4];
export const DAY_NAMES = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
export const DAY_NAMES_FULL = [
  "Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag",
];

export const AREA_DAILY_TASKS: Record<string, string[]> = {
  küche: ["Spülmaschine", "Tisch aufräumen", "Abfall"],
  bad: [],
  allgemein: ["Saugroboter / saugen"],
};

export const AREAS: Record<string, { id: string; label: string; emoji: string; color: string; bg: string; tasks: string[] }> = {
  küche: {
    id: "küche",
    label: "Küche",
    emoji: "🍽️",
    color: "#22c55e",
    bg: "#052e16",
    tasks: ["Kühlschrank", "Küche sauber machen"],
  },
  bad: {
    id: "bad",
    label: "Badezimmer",
    emoji: "🚿",
    color: "#3b82f6",
    bg: "#0c1a3a",
    tasks: ["Bad 1", "Bad 2", "WC", "Wäsche", "Hausflur", "Badezimmer sauber machen"],
  },
  allgemein: {
    id: "allgemein",
    label: "Allgemein",
    emoji: "🏠",
    color: "#a855f7",
    bg: "#1a0a2e",
    tasks: ["Kämmerchen", "Wohnzimmer", "Fensterbänke", "Tische", "Allgemein sauber machen"],
  },
  schule: {
    id: "schule",
    label: "Schule",
    emoji: "🎒",
    color: "#06b6d4",
    bg: "#00131a",
    tasks: SCHOOL_TASKS,
  },
  walburg: {
    id: "walburg",
    label: "Walburg Home",
    emoji: "🏘️",
    color: "#3b82f6",
    bg: "#0c1a3a",
    tasks: [],
  },
};

export const ROTATION = [
  { Veit: "küche", Judith: "bad", Miriam: "allgemein" },
  { Veit: "bad", Judith: "allgemein", Miriam: "küche" },
  { Veit: "allgemein", Judith: "küche", Miriam: "bad" },
];

export const USERS: Record<string, { id: string; name: string; role: string; color: string; avatar: string }> = {
  papa: { id: "papa", name: "Papa", role: "admin", color: "#f59e0b", avatar: "👨" },
  betty: { id: "betty", name: "Betty", role: "admin", color: "#ec4899", avatar: "👩" },
  veit: { id: "veit", name: "Veit", role: "child", color: "#06b6d4", avatar: "👦" },
  judith: { id: "judith", name: "Judith", role: "child", color: "#f97316", avatar: "👧" },
  miriam: { id: "miriam", name: "Miriam", role: "child", color: "#8b5cf6", avatar: "👧" },
};

export const USER_PINS: Record<string, string> = {
  papa: "1234",
  betty: "5678",
  veit: "1904",
  judith: "2222",
  miriam: "6767",
};
