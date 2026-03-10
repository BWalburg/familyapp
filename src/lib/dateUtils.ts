export function todayStr(): string {
  return new Date().toISOString().split("T")[0];
}

export function dateStr(d: Date): string {
  return d.toISOString().split("T")[0];
}
