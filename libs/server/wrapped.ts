// 연말정산(한 해 돌아보기) 집계용 순수 함수 모음

// 많이 나온 순서대로 상위 n개
export function topN<T>(items: T[], n = 1): { key: T; count: number }[] {
  const counts = new Map<T, number>();
  for (const item of items) counts.set(item, (counts.get(item) ?? 0) + 1);
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([key, count]) => ({ key, count }));
}

// 많은 순으로 정렬하고 순위를 매김 (동점은 같은 순위: 1, 2, 2, 4)
export function rankEntries<T>(entries: { key: T; count: number }[]): { key: T; count: number; rank: number }[] {
  const sorted = [...entries].sort((a, b) => b.count - a.count);
  let rank = 0;
  return sorted.map((e, i) => {
    if (i === 0 || sorted[i - 1].count !== e.count) rank = i + 1;
    return { ...e, rank };
  });
}

// 상위 몇 %인지 (동점은 같은 순위). 상위 50% 밖이거나 비교 대상이 적으면 null
export function topPercent(mine: number, all: number[], minPopulation = 10): number | null {
  if (mine <= 0 || all.length < minPopulation) return null;
  const rank = 1 + all.filter((v) => v > mine).length;
  const percent = Math.ceil(rank / all.length * 100);
  return percent <= 50 ? percent : null;
}

// perio는 "1,2,3" 형식
export function countPerio(perio: string): number {
  return perio.split(',').filter((p) => p.trim() !== '').length;
}
