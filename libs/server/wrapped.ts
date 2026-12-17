
export function topN<T>(items: T[], n = 1): { key: T; count: number }[] {
  const counts = new Map<T, number>();
  for (const item of items) counts.set(item, (counts.get(item) ?? 0) + 1);
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([key, count]) => ({ key, count }));
}

export function rankEntries<T>(entries: { key: T; count: number }[]): { key: T; count: number; rank: number }[] {
  const sorted = [...entries].sort((a, b) => b.count - a.count);
  let rank = 0;
  return sorted.map((e, i) => {
    if (i === 0 || sorted[i - 1].count !== e.count) rank = i + 1;
    return { ...e, rank };
  });
}

export function topPercent(mine: number, all: number[], minPopulation = 10): number | null {
  if (mine <= 0 || all.length < minPopulation) return null;
  const rank = 1 + all.filter((v) => v > mine).length;
  const percent = Math.ceil(rank / all.length * 100);
  return percent <= 50 ? percent : null;
}

export function countPerio(perio: string): number {
  return perio.split(',').filter((p) => p.trim() !== '').length;
}

// 목록 안에서 이름이 겹치는 학생에게만 학번을 붙인다 (학번이 없는 선생님은 이름 그대로)
export function labelNames(users: { id: number; name: string; grade: number | null; class: number | null; number: number | null }[]): Map<number, string> {
  return new Map(users.map((u) => {
    const duplicated = users.some((o) => o.id !== u.id && o.name === u.name);
    return [u.id, duplicated && u.grade && u.class && u.number ? `${u.name} (${u.grade}${u.class}${String(u.number).padStart(2, '0')})` : u.name];
  }));
}
