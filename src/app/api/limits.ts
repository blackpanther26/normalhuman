// Rolling limits are local to one server instance. Discard inactive accounts.
export function createLimits(clock = Date.now) {
  const users = new Map<string, number[]>();
  let daily: number[] = [];
  let checks: number[] = [];
  function recent(entries: number[], now: number, windowMs = 60000) {
    return entries.filter((time) => now - time < windowMs);
  }
  return {
    verify() {
      const now = clock();
      checks = recent(checks, now);
      if (checks.length >= 60) return false;
      checks.push(now);
      return true;
    },
    generate(subject: string) {
      const now = clock();
      daily = recent(daily, now, 86400000);
      if (daily.length >= 40) return false;
      for (const [id, times] of users) {
        if (now - times[times.length - 1]! >= 60000) users.delete(id);
      }
      const calls = recent(users.get(subject) ?? [], now);
      if (calls.length >= 4) return false;
      users.set(subject, [...calls, now]);
      daily.push(now);
      return true;
    },
  };
}
