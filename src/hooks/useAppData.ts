import { useState, useEffect, useCallback } from "react";
import { hasSupabase } from "../lib/supabase";
import { getCurrentRotationIndex } from "../lib/helpers";
import { buildAllTasks } from "../lib/buildTasks";
import { todayStr } from "../lib/dateUtils";
import {
  fetchTasks,
  upsertTasks,
  subscribeTasks,
  fetchSpecialTasks,
  upsertSpecialTask,
  deleteSpecialTask as deleteSpecialTaskApi,
  subscribeSpecialTasks,
  fetchGameState,
  upsertGameState,
  subscribeGameState,
  fetchWalburgEntries,
  insertWalburgEntry as insertWalburgEntryApi,
  deleteWalburgEntry as deleteWalburgEntryApi,
  subscribeWalburgEntries,
} from "../services/supabaseData";
import type { Task, SpecialTask, GameStateItem, WalburgEntry, RotationScores } from "../types";

const defaultGameState: Record<string, GameStateItem> = {
  veit: { xp: 85, streak: 4, lastActive: todayStr() },
  judith: { xp: 210, streak: 7, lastActive: todayStr() },
  miriam: { xp: 42, streak: 2, lastActive: todayStr() },
};

const defaultRotationScores: RotationScores = {
  0: { veit: { xp: 0, tasks: 0, special: 0, streak: 0 }, judith: { xp: 0, tasks: 0, special: 0, streak: 0 }, miriam: { xp: 0, tasks: 0, special: 0, streak: 0 } },
  1: { veit: { xp: 0, tasks: 0, special: 0, streak: 0 }, judith: { xp: 0, tasks: 0, special: 0, streak: 0 }, miriam: { xp: 0, tasks: 0, special: 0, streak: 0 } },
  2: { veit: { xp: 0, tasks: 0, special: 0, streak: 0 }, judith: { xp: 0, tasks: 0, special: 0, streak: 0 }, miriam: { xp: 0, tasks: 0, special: 0, streak: 0 } },
};

export function useAppData(rotStartWeek: number) {
  const rotIdx = getCurrentRotationIndex(rotStartWeek);

  const [tasks, setTasksState] = useState<Task[]>(() => {
    const built = buildAllTasks(rotIdx);
    built[0] && (built[0].status = "submitted");
    built[0] && (built[0].photo = "📷");
    built[1] && (built[1].status = "approved");
    built[1] && (built[1].photo = "📷");
    built[4] && (built[4].status = "inprogress");
    return built;
  });

  const [specialTasks, setSpecialTasksState] = useState<SpecialTask[]>([]);
  const [gameState, setGameStateState] = useState<Record<string, GameStateItem>>(defaultGameState);
  const [walburgEntries, setWalburgEntriesState] = useState<WalburgEntry[]>([]);
  const [rotationScores, setRotationScoresState] = useState<RotationScores>(defaultRotationScores);
  const [loading, setLoading] = useState(hasSupabase);

  useEffect(() => {
    if (!hasSupabase) return;
    let cancelled = false;
    (async () => {
      const [t, st, gs, we] = await Promise.all([
        fetchTasks(rotIdx),
        fetchSpecialTasks(),
        fetchGameState(),
        fetchWalburgEntries(),
      ]);
      if (cancelled) return;
      if (t.length > 0) {
        setTasksState(t);
      } else {
        const built = buildAllTasks(rotIdx);
        setTasksState(built);
        await upsertTasks(built, rotIdx);
      }
      setSpecialTasksState(st);
      setGameStateState(gs);
      setWalburgEntriesState(we);
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [rotIdx]);

  useEffect(() => {
    if (!hasSupabase) return;
    const unsub = subscribeTasks(rotIdx, (t) => setTasksState(t));
    return unsub;
  }, [rotIdx]);

  useEffect(() => {
    if (!hasSupabase) return;
    const unsub = subscribeSpecialTasks((st) => setSpecialTasksState(st));
    return unsub;
  }, []);

  useEffect(() => {
    if (!hasSupabase) return;
    const unsub = subscribeGameState(async () => {
      const gs = await fetchGameState();
      setGameStateState(gs);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!hasSupabase) return;
    const unsub = subscribeWalburgEntries(async () => {
      const we = await fetchWalburgEntries();
      setWalburgEntriesState(we);
    });
    return unsub;
  }, []);

  const setTasks = useCallback((updater: Task[] | ((prev: Task[]) => Task[])) => {
    setTasksState((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      const toPersist = next.filter((t) => ["weekly", "daily", "school"].includes(t.type));
      if (hasSupabase && toPersist.length > 0) upsertTasks(toPersist, rotIdx);
      return next;
    });
  }, [rotIdx]);

  const setSpecialTasks = useCallback((updater: SpecialTask[] | ((prev: SpecialTask[]) => SpecialTask[])) => {
    setSpecialTasksState((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      return next;
    });
  }, []);

  const updateSpecialTask = useCallback(async (t: SpecialTask) => {
    setSpecialTasksState((prev) => prev.map((x) => (x.id === t.id ? t : x)));
    if (hasSupabase) await upsertSpecialTask(t);
  }, []);

  const deleteSpecialTask = useCallback(async (id: string) => {
    setSpecialTasksState((prev) => prev.filter((x) => x.id !== id));
    if (hasSupabase) await deleteSpecialTaskApi(id);
  }, []);

  const setGameState = useCallback((updater: Record<string, GameStateItem> | ((prev: Record<string, GameStateItem>) => Record<string, GameStateItem>)) => {
    setGameStateState((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      if (hasSupabase) {
        Object.entries(next).forEach(([userId, gs]) => upsertGameState(userId, gs));
      }
      return next;
    });
  }, []);

  const addWalburgEntry = useCallback((e: WalburgEntry) => {
    setWalburgEntriesState((prev) => [e, ...prev]);
    if (hasSupabase) insertWalburgEntryApi(e);
  }, []);

  const removeWalburgEntry = useCallback((id: string | number) => {
    setWalburgEntriesState((prev) => prev.filter((x) => x.id !== id));
    if (hasSupabase) deleteWalburgEntryApi(id);
  }, []);

  return {
    tasks,
    setTasks,
    specialTasks,
    setSpecialTasks,
    updateSpecialTask,
    deleteSpecialTask,
    gameState,
    setGameState,
    walburgEntries,
    addWalburgEntry,
    removeWalburgEntry,
    rotationScores,
    setRotationScores: setRotationScoresState,
    loading,
    rotIdx,
  };
}
