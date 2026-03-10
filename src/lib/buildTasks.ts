import { AREAS, AREA_DAILY_TASKS, ROTATION, SCHOOL_DAYS, SCHOOL_TASKS, USERS } from "../constants";
import { getWeekDates, getWeekEnd } from "./helpers";
import { dateStr } from "./dateUtils";
import type { Task } from "../types";

export function buildAllTasks(rotIdx: number): Task[] {
  const tasks: Task[] = [];
  const weekDates = getWeekDates();
  const sunday = getWeekEnd();
  const children = ["veit", "judith", "miriam"];
  const rot = ROTATION[rotIdx];

  children.forEach((childId) => {
    const childName = USERS[childId].name;
    const areaId = rot[childName as keyof typeof rot];
    const area = AREAS[areaId];
    const dailyTaskNames = AREA_DAILY_TASKS[areaId] || [];
    area.tasks
      .filter((t) => !dailyTaskNames.includes(t))
      .forEach((taskName, i) => {
        tasks.push({
          id: `weekly-${childId}-${areaId}-${i}`,
          title: taskName,
          area: areaId,
          type: "weekly",
          assignee: childId,
          due: sunday,
          status: "open",
          photo: null,
          photoUrl: null,
          priority: taskName.includes("sauber") ? "high" : "medium",
          submittedAt: null,
          rejectedReason: null,
        });
      });
  });

  weekDates.forEach((date, dayIdx) => {
    const ds = dateStr(date);
    const dow = date.getDay();
    children.forEach((childId) => {
      const childName = USERS[childId].name;
      const areaId = rot[childName as keyof typeof rot];
      const dailyForArea = AREA_DAILY_TASKS[areaId] || [];
      dailyForArea.forEach((taskName, ti) => {
        tasks.push({
          id: `daily-${childId}-${areaId}-${dayIdx}-${ti}`,
          title: taskName,
          area: areaId,
          type: "daily",
          assignee: childId,
          due: ds,
          dayOfWeek: dow,
          status: "open",
          photo: null,
          photoUrl: null,
          priority: "medium",
          submittedAt: null,
          rejectedReason: null,
        });
      });
    });
  });

  weekDates.forEach((date, dayIdx) => {
    const dow = date.getDay();
    if (!SCHOOL_DAYS.includes(dow)) return;
    const ds = dateStr(date);
    SCHOOL_TASKS.forEach((taskName, ti) => {
      children.forEach((childId) => {
        tasks.push({
          id: `school-${childId}-${dayIdx}-${ti}`,
          title: taskName,
          area: "schule",
          type: "school",
          assignee: childId,
          due: ds,
          dayOfWeek: dow,
          status: "open",
          photo: null,
          photoUrl: null,
          priority: "high",
          submittedAt: null,
          rejectedReason: null,
        });
      });
    });
  });

  return tasks;
}
