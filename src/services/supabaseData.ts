import { supabase } from "../lib/supabase";
import type { Task, SpecialTask, GameStateItem, WalburgEntry, RotationScores } from "../types";

const defaultGameState: Record<string, GameStateItem> = {
  veit: { xp: 85, streak: 4, lastActive: new Date().toISOString().split("T")[0] },
  judith: { xp: 210, streak: 7, lastActive: new Date().toISOString().split("T")[0] },
  miriam: { xp: 42, streak: 2, lastActive: new Date().toISOString().split("T")[0] },
};

const defaultRotationScores: RotationScores = {
  0: {
    veit: { xp: 0, tasks: 0, special: 0, streak: 0 },
    judith: { xp: 0, tasks: 0, special: 0, streak: 0 },
    miriam: { xp: 0, tasks: 0, special: 0, streak: 0 },
  },
  1: {
    veit: { xp: 0, tasks: 0, special: 0, streak: 0 },
    judith: { xp: 0, tasks: 0, special: 0, streak: 0 },
    miriam: { xp: 0, tasks: 0, special: 0, streak: 0 },
  },
  2: {
    veit: { xp: 0, tasks: 0, special: 0, streak: 0 },
    judith: { xp: 0, tasks: 0, special: 0, streak: 0 },
    miriam: { xp: 0, tasks: 0, special: 0, streak: 0 },
  },
};

function taskToRow(t: Task) {
  return {
    id: t.id,
    title: t.title,
    area: t.area,
    type: t.type,
    assignee: t.assignee,
    due: t.due,
    day_of_week: t.dayOfWeek ?? null,
    status: t.status,
    photo: t.photo ?? null,
    photo_url: t.photoUrl ?? null,
    priority: t.priority ?? "medium",
    submitted_at: t.submittedAt ?? null,
    rejected_reason: t.rejectedReason ?? null,
  };
}

function rowToTask(r: Record<string, unknown>): Task {
  return {
    id: r.id as string,
    title: r.title as string,
    area: r.area as string,
    type: r.type as Task["type"],
    assignee: r.assignee as string,
    due: r.due as string,
    dayOfWeek: (r.day_of_week as number) ?? undefined,
    status: r.status as Task["status"],
    photo: (r.photo as string) ?? null,
    photoUrl: (r.photo_url as string) ?? null,
    priority: (r.priority as string) ?? "medium",
    submittedAt: (r.submitted_at as string) ?? null,
    rejectedReason: (r.rejected_reason as string) ?? null,
  };
}

export async function fetchTasks(rotIdx: number): Promise<Task[]> {
  if (!supabase) return [];
  const { data } = await supabase
    .from("tasks")
    .select("*")
    .eq("rot_idx", rotIdx)
    .order("created_at", { ascending: true });
  if (!data) return [];
  return data.map((r) => rowToTask(r));
}

export async function upsertTasks(tasks: Task[], rotIdx: number): Promise<void> {
  if (!supabase) return;
  const rows = tasks.map((t) => ({ ...taskToRow(t), rot_idx: rotIdx }));
  await supabase.from("tasks").upsert(rows, { onConflict: "id" });
}

export function subscribeTasks(rotIdx: number, cb: (tasks: Task[]) => void) {
  if (!supabase) return () => {};
  const ch = supabase
    .channel("tasks")
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "tasks", filter: `rot_idx=eq.${rotIdx}` },
      async () => {
        const tasks = await fetchTasks(rotIdx);
        cb(tasks);
      }
    )
    .subscribe();
  return () => {
    supabase.removeChannel(ch);
  };
}

export async function fetchSpecialTasks(): Promise<SpecialTask[]> {
  if (!supabase) return [];
  const { data } = await supabase
    .from("special_tasks")
    .select("*")
    .order("created_at", { ascending: false });
  if (!data) return [];
  return data.map((r) => ({
    ...rowToTask({ ...r, type: "special" }),
    type: "special" as const,
    createdBy: r.created_by as string,
    createdAt: r.created_at_ms as number,
    timeLimitHours: r.time_limit_hours as number,
    submittedAt: r.submitted_at as string,
    rejectedReason: r.rejected_reason as string,
  }));
}

function specialToRow(t: SpecialTask) {
  return {
    id: t.id,
    title: t.title,
    area: t.area,
    assignee: t.assignee,
    due: t.due,
    status: t.status,
    photo_url: t.photoUrl ?? null,
    created_by: t.createdBy ?? null,
    created_at_ms: t.createdAt ?? null,
    time_limit_hours: t.timeLimitHours ?? null,
    submitted_at: t.submittedAt ?? null,
    rejected_reason: t.rejectedReason ?? null,
  };
}

export async function upsertSpecialTask(t: SpecialTask): Promise<void> {
  if (!supabase) return;
  await supabase.from("special_tasks").upsert(specialToRow(t), { onConflict: "id" });
}

export async function deleteSpecialTask(id: string): Promise<void> {
  if (!supabase) return;
  await supabase.from("special_tasks").delete().eq("id", id);
}

export function subscribeSpecialTasks(cb: (tasks: SpecialTask[]) => void) {
  if (!supabase) return () => {};
  const ch = supabase
    .channel("special_tasks")
    .on("postgres_changes", { event: "*", schema: "public", table: "special_tasks" }, async () => {
      const tasks = await fetchSpecialTasks();
      cb(tasks);
    })
    .subscribe();
  return () => supabase.removeChannel(ch);
}

export async function fetchGameState(): Promise<Record<string, GameStateItem>> {
  if (!supabase) return defaultGameState;
  const { data } = await supabase.from("game_state").select("*");
  if (!data || data.length === 0) return defaultGameState;
  const out: Record<string, GameStateItem> = { ...defaultGameState };
  for (const r of data) {
    out[r.user_id as string] = {
      xp: (r.xp as number) ?? 0,
      streak: (r.streak as number) ?? 0,
      lastActive: (r.last_active as string) ?? new Date().toISOString().split("T")[0],
    };
  }
  return out;
}

export async function upsertGameState(userId: string, gs: GameStateItem): Promise<void> {
  if (!supabase) return;
  await supabase
    .from("game_state")
    .upsert(
      { user_id: userId, xp: gs.xp, streak: gs.streak, last_active: gs.lastActive },
      { onConflict: "user_id" }
    );
}

export function subscribeGameState(cb: () => void) {
  if (!supabase) return () => {};
  const ch = supabase
    .channel("game_state")
    .on("postgres_changes", { event: "*", schema: "public", table: "game_state" }, cb)
    .subscribe();
  return () => supabase.removeChannel(ch);
}

export async function fetchWalburgEntries(): Promise<WalburgEntry[]> {
  if (!supabase) return [];
  const { data } = await supabase
    .from("walburg_entries")
    .select("*")
    .order("created_at_ts", { ascending: false });
  if (!data) return [];
  return data.map((r) => ({
    id: r.id,
    text: r.text,
    category: r.category,
    author: r.author,
    authorColor: r.author_color ?? "#60a5fa",
    authorAvatar: r.author_avatar ?? "👤",
    createdAt: r.created_at ?? "",
  }));
}

export async function insertWalburgEntry(e: WalburgEntry): Promise<void> {
  if (!supabase) return;
  await supabase.from("walburg_entries").insert({
    id: String(e.id),
    text: e.text,
    category: e.category,
    author: e.author,
    author_color: e.authorColor,
    author_avatar: e.authorAvatar,
    created_at: e.createdAt,
  });
}

export async function deleteWalburgEntry(id: string | number): Promise<void> {
  if (!supabase) return;
  await supabase.from("walburg_entries").delete().eq("id", String(id));
}

export function subscribeWalburgEntries(cb: () => void) {
  if (!supabase) return () => {};
  const ch = supabase
    .channel("walburg_entries")
    .on("postgres_changes", { event: "*", schema: "public", table: "walburg_entries" }, cb)
    .subscribe();
  return () => supabase.removeChannel(ch);
}

export async function fetchRotationScores(): Promise<RotationScores> {
  if (!supabase) return defaultRotationScores;
  const { data } = await supabase.from("rotation_scores").select("*");
  const out = { ...defaultRotationScores };
  if (data) {
    for (const r of data) {
      const ri = r.rot_idx as number;
      const uid = r.user_id as string;
      if (!out[ri]) out[ri] = { veit: { xp: 0, tasks: 0, special: 0, streak: 0 }, judith: { xp: 0, tasks: 0, special: 0, streak: 0 }, miriam: { xp: 0, tasks: 0, special: 0, streak: 0 } };
      out[ri][uid] = {
        xp: (r.xp as number) ?? 0,
        tasks: (r.tasks as number) ?? 0,
        special: (r.special as number) ?? 0,
        streak: (r.streak as number) ?? 0,
      };
    }
  }
  return out;
}
