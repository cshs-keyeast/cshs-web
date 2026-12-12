'use client';

import Button from "@components/button";
import { AnimatePresence, animate, motion, useReducedMotion } from "framer-motion";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { WRAPPED_ZOOM_KEY, ZoomLogos } from "@app/d/home/wrapped-banner";
import useSWR from "swr";

// Tailwind가 클래스를 빌드에 포함하도록 전체 문자열로 적어둠
const THEMES = {
  blue: { bg: 'from-white to-blue-100', num: 'text-blue-500', pill: 'bg-blue-500/10 text-blue-500' },
  sky: { bg: 'from-white to-sky-100', num: 'text-sky-500', pill: 'bg-sky-500/10 text-sky-500' },
  green: { bg: 'from-white to-emerald-100', num: 'text-emerald-500', pill: 'bg-emerald-500/10 text-emerald-500' },
  violet: { bg: 'from-white to-violet-100', num: 'text-violet-500', pill: 'bg-violet-500/10 text-violet-500' },
  pink: { bg: 'from-white to-pink-100', num: 'text-pink-500', pill: 'bg-pink-500/10 text-pink-500' },
  amber: { bg: 'from-white to-amber-100', num: 'text-amber-500', pill: 'bg-amber-500/10 text-amber-500' },
  gray: { bg: 'from-white to-gray-100', num: 'text-zinc-800', pill: 'bg-zinc-800/10 text-zinc-800' }
};

// 문자열 안의 모든 숫자를 from(기본 0)에서 실제 값까지 움직이며 표시
function CountUpText({ text, from = 0, delay = 0, numberClass = '' }: { text: string, from?: number, delay?: number, numberClass?: string }) {
  const reduce = useReducedMotion();
  const [progress, setProgress] = useState(reduce ? 1 : 0);
  useEffect(() => {
    if (reduce) return;
    const controls = animate(0, 1, { duration: 1, delay, ease: 'easeOut', onUpdate: setProgress });
    return () => controls.stop();
  }, [text, reduce]);
  return (
    <>
      <span aria-hidden="true" className="tabular-nums">
        {text.split(/(\d+)/).map((part, i) => /^\d+$/.test(part)
          ? <span key={i} className={numberClass}>{Math.round(from + (Number(part) - from) * progress)}</span>
          : part)}
      </span>
      <span className="sr-only">{text}</span>
    </>
  );
}

interface Row {
  lead?: string; // 순위 번호나 항목 이름
  name: string;
  value: string;
  isMe?: boolean; // TOP 10에 내가 들었을 때 강조
}

interface Card {
  label: string;
  big: string;
  sub?: string;
  badge?: number; // "상위 N%"
  rows?: Row[];
  tiles?: Row[]; // 한 줄에 하나씩 큰 칸 (요약 카드)
  compact?: boolean; // TOP 10처럼 행이 많은 카드
  me?: { rank: number; count: number }; // 내 순위
  theme: keyof typeof THEMES;
}

function buildCards(d: any): Card[] {
  const a = d.activity;
  const isStudent = d.me.type !== 1; // 졸업생(10)도 학생 문구
  const cards: Card[] = [
    { label: `${d.year}년 연말정산`, big: `${d.me.name}님의 한 해`, sub: '올해 전자 활승에 남긴 기록을 돌아봐요', theme: 'blue' },
    {
      label: isStudent ? '올해 승인된 활승' : '올해 승인한 활승',
      big: `${a.count}건`,
      sub: a.perio > 0 ? `시간으로 치면 총 ${a.perio}교시예요` : '내년엔 더 많이 남겨봐요',
      badge: d.rank?.activity ?? undefined,
      theme: 'sky'
    }
  ];
  if (a.topPlace) cards.push({
    label: '가장 많이 간 곳',
    big: a.topPlace.key,
    badge: d.rank?.place ?? undefined,
    rows: a.topPlaces.map((p: any, i: number) => ({ lead: `${i + 1}`, name: p.key, value: `${p.count}번` })),
    theme: 'green'
  });
  if (a.topPeople.length > 0) cards.push({
    label: isStudent ? '가장 많이 함께한 친구' : '가장 자주 만난 학생',
    big: a.topPeople[0].key,
    sub: a.friendCount > 0 ? `서로 다른 친구 ${a.friendCount}명과 활동했어요` : undefined,
    badge: d.rank?.friends ?? undefined,
    rows: a.topPeople.map((p: any, i: number) => ({ lead: `${i + 1}`, name: p.key, value: `${p.count}번` })),
    theme: 'pink'
  });
  if (d.petition.written > 0 || d.petition.supported > 0) cards.push({
    label: '청원',
    big: `작성 ${d.petition.written} · 동의 ${d.petition.supported}`,
    sub: '학교를 바꾸는 데 목소리를 보탰어요',
    theme: 'amber'
  });
  cards.push({
    label: `${d.year}년 우리 학교`,
    big: `활동 승인 ${d.school.count}건`,
    rows: [
      d.school.topPlace && { name: '가장 인기 있던 곳', value: d.school.topPlace.key },
      d.school.topDate && { name: '가장 붐빈 날', value: `${Number(d.school.topDate.key.slice(4, 6))}월 ${Number(d.school.topDate.key.slice(6, 8))}일` },
      ...d.school.topPetitions.map((p: any, i: number) => ({ lead: `청원 ${i + 1}위`, name: p.title, value: `${p.supports}명` }))
    ].filter(Boolean),
    theme: 'gray'
  });
  const boards = [
    { title: '가장 많은 활승 신청', board: d.school.applyBoard, theme: 'violet' as const },
    { title: '가장 많은 활승 승인', board: d.school.approveBoard, theme: 'blue' as const }
  ];
  for (const { title, board, theme } of boards) {
    if (!board || board.top.length === 0) continue;
    cards.push({
      label: `${d.year}년 우리 학교`,
      big: title,
      compact: true,
      rows: board.top.map((e: any) => ({ lead: `${e.rank}`, name: e.name, value: `${e.count}건`, isMe: e.isMe })),
      me: board.me ?? undefined,
      theme
    });
  }
  // 마지막 장: 앞에서 본 내 기록 중 앞의 4개를 큰 칸으로
  const summary: Row[] = ([
    { name: isStudent ? '승인된 활승' : '승인한 활승', value: `${a.count}건` },
    a.perio > 0 && { name: '활동 시간', value: `${a.perio}교시` },
    a.topPlace && { name: '가장 많이 간 곳', value: `${a.topPlace.key}` },
    a.topPeople.length > 0 && { name: isStudent ? '가장 많이 함께한 친구' : '가장 자주 만난 학생', value: a.topPeople[0].key },
    a.friendCount > 0 && { name: '함께한 친구', value: `${a.friendCount}명` },
    (d.petition.written > 0 || d.petition.supported > 0) && { name: '청원', value: `작성 ${d.petition.written} · 동의 ${d.petition.supported}` }
  ].filter(Boolean) as Row[]).slice(0, 4);
  cards.push({
    label: `${d.year}년 요약`,
    big: '올해도 수고했어요',
    tiles: summary,
    theme: 'blue'
  });
  return cards;
}

const fadeUp = (delay: number) => ({
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.5, delay, ease: 'easeOut' }
});

const EASE = [0.32, 0.72, 0, 1] as const; // 빠르게 출발해 부드럽게 멈춤
const OPENING_MS = 1500; // 데이터가 빨리 와도 오프닝을 이만큼은 보여줌
const ZOOM_S = 0.55; // 홈 배너에서 넘어왔을 때 화면 전체 → 카드로 줄어드는 시간
const ZOOM_HOLD = 0.6; // 줄어들기 전에 꽉 찬 화면(로고)을 보여주는 시간

// 카드 넘김: dir 1이면 오른쪽에서 들어오고 왼쪽으로 빠짐, -1이면 반대
const slide = {
  enter: (dir: number) => ({ x: dir > 0 ? '100%' : '-100%' }),
  center: { x: 0 },
  exit: (dir: number) => ({ x: dir > 0 ? '-100%' : '100%' })
};

export default function Wrapped() {
  const { data, error } = useSWR('/api/wrapped');
  const reduce = useReducedMotion();
  const [[index, dir], setPage] = useState([0, 1]);
  const [openingDone, setOpeningDone] = useState(false);
  // 홈 배너에서 화면 전체로 커진 채 넘어왔으면, 그 화면을 카드 자리로 줄이며 이어받음
  const [zooming, setZooming] = useState(() => typeof window !== 'undefined' && sessionStorage.getItem(WRAPPED_ZOOM_KEY) === '1');
  const [zoomTo, setZoomTo] = useState<DOMRect | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const delay = zooming && !reduce ? ZOOM_HOLD + ZOOM_S : 0; // 줄어드는 동안엔 오프닝 글자를 기다리게 함
  const cards = data?.success ? buildCards(data) : [];
  const last = cards.length - 1;
  // 연속 탭에도 밀리지 않게 현재 위치에서 계산
  const go = (to: (cur: number) => number) => setPage(([cur]) => { const i = Math.min(Math.max(to(cur), 0), last); return [i, i >= cur ? 1 : -1]; });

  useLayoutEffect(() => {
    sessionStorage.removeItem(WRAPPED_ZOOM_KEY);
    if (zooming && reduce) setZooming(false);
    else if (zooming && boxRef.current) setZoomTo(boxRef.current.getBoundingClientRect());
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setOpeningDone(true), reduce ? 0 : OPENING_MS + delay * 1000);
    return () => clearTimeout(t);
  }, [reduce]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') setPage(([i]) => [Math.min(i + 1, last), 1]);
      if (e.key === 'ArrowLeft') setPage(([i]) => [Math.max(i - 1, 0), -1]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [last]);

  if (error || data?.success === false) {
    return <div className="text-lightgray-200 text-center my-20">연말정산을 불러오지 못했어요</div>;
  }
  // 로그인 리다이렉트 중에는 fetcher가 문자열을 돌려주므로 카드가 비어 있을 수 있음
  const ready = openingDone && cards.length > 0;
  const card = cards[index];
  const theme = card && THEMES[card.theme];
  return (
    <div className="mx-auto max-w-[420px] pb-24 md:pb-0">
      <div className="flex space-x-1 mb-3" aria-hidden="true">
        {(ready ? cards : [0]).map((_, i) => (
          <div key={i} className={`h-1 flex-1 rounded-full transition-all ${ready && i <= index ? 'bg-zinc-800' : 'bg-gray-200'}`}></div>
        ))}
      </div>
      {zooming && createPortal(
        <motion.div
          className="fixed z-[100] bg-gradient-to-br from-blue-500 to-violet-500"
          initial={{ top: 0, left: 0, width: window.innerWidth, height: window.innerHeight, borderRadius: 0 }}
          animate={zoomTo ? { top: zoomTo.top, left: zoomTo.left, width: zoomTo.width, height: zoomTo.height, borderRadius: 24 } : undefined}
          transition={{ duration: ZOOM_S, delay: ZOOM_HOLD, ease: EASE }}
          onAnimationComplete={() => zoomTo && setZooming(false)}
        >
          <ZoomLogos visible={false} delay={ZOOM_HOLD - 0.15}/>
        </motion.div>,
        document.body
      )}
      <div ref={boxRef} className="relative aspect-[9/14] rounded-3xl overflow-hidden select-none border border-lightgray-100">
        <AnimatePresence initial={false}>
          {!ready && (
            <motion.div
              key="opening"
              exit={reduce ? { opacity: 0 } : { y: '-100%' }}
              transition={{ duration: 0.7, ease: EASE }}
              className="absolute inset-0 z-10 bg-gradient-to-br from-blue-500 to-violet-500 p-8 flex flex-col justify-center text-white"
            >
              <motion.div initial={reduce ? false : { opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay, ease: EASE }} className="text-7xl font-bold tabular-nums">
                {new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Seoul' }).slice(0, 4)}
              </motion.div>
              <motion.div initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: delay + 0.4, ease: EASE }} className="mt-4 text-xl font-bold text-white/80 break-keep">
                {data?.me?.name ? `${data.me.name}님의 한 해를` : '올해의 기록을'} 정리하고 있어요
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
        <AnimatePresence initial={false} custom={dir}>
        {/* key로 카드마다 새로 마운트해서 숫자·페이드 애니메이션을 다시 시작 */}
        {ready && <motion.div
          key={index}
          custom={dir}
          variants={reduce ? undefined : slide}
          initial={reduce ? { opacity: 0 } : 'enter'}
          animate={reduce ? { opacity: 1 } : 'center'}
          exit={reduce ? { opacity: 0 } : 'exit'}
          transition={{ duration: 0.45, ease: EASE }}
          className={`absolute inset-0 bg-gradient-to-br ${theme.bg} ${card.compact ? 'p-6' : 'p-8'} flex flex-col justify-center`}
          aria-live="polite"
        >
          <div className="text-base font-bold text-lightgray-300">{card.label}</div>
          {/\d/.test(card.big)
            ? <div className="text-4xl font-bold mt-2 break-keep text-zinc-800"><CountUpText text={card.big} numberClass={theme.num}/></div>
            : <motion.div {...fadeUp(0)} className={`${card.compact ? 'text-2xl' : 'text-4xl'} font-bold mt-2 break-keep text-zinc-800`}>{card.big}</motion.div>}
          {card.sub && <div className="mt-3 text-base text-lightgray-300 break-keep"><CountUpText text={card.sub}/></div>}
          {card.tiles && (
            <div className="mt-6 space-y-3">
              {card.tiles.map((t, i) => (
                <motion.div key={i} {...fadeUp(0.3 + i * 0.1)} className="rounded-2xl bg-white/70 px-5 py-4 flex items-center justify-between space-x-3">
                  <div className="text-base text-lightgray-300 break-keep">{t.name}</div>
                  <div className="text-2xl font-bold text-zinc-800 truncate"><CountUpText text={t.value} numberClass={theme.num} delay={0.3 + i * 0.1}/></div>
                </motion.div>
              ))}
            </div>
          )}
          {card.rows && card.rows.length > 0 && (
            <div className={`${card.compact ? 'mt-4' : 'mt-6'} rounded-2xl bg-white/70 px-4 py-1`}>
              {card.rows.map((row, i) => {
                // 순위 목록은 1위(동점 포함), 그 밖의 목록은 첫 행을 강조
                const strong = row.isMe || (card.theme !== 'gray' && !!row.lead && (card.compact ? row.lead === '1' : i === 0));
                return (
                  <motion.div key={i} {...fadeUp(card.compact ? 0.2 + i * 0.05 : 0.3 + i * 0.1)} className={`flex items-center justify-between border-b border-lightgray-100 last:border-0 space-x-3 ${card.compact ? 'py-1.5 text-sm' : 'py-3'} ${row.isMe ? `-mx-2 px-2 rounded-lg border-transparent font-bold ${theme.pill}` : ''}`}>
                    <div className="flex items-center space-x-3 min-w-0">
                      {row.lead && <div className={`text-sm font-bold shrink-0 tabular-nums ${card.compact ? 'w-5' : ''} ${strong ? theme.num : 'text-lightgray-200'}`}>{row.lead}</div>}
                      <div className={`truncate text-zinc-800 ${strong ? 'font-bold' : ''}`}>{row.name}</div>
                    </div>
                    <div className="text-lightgray-300 shrink-0"><CountUpText text={row.value}/></div>
                  </motion.div>
                );
              })}
            </div>
          )}
          {card.me && <motion.div {...fadeUp(0.8)} className={`mt-3 flex items-center justify-between rounded-xl px-4 py-2 text-sm font-bold ${theme.pill}`}>
            <div>내 순위 {card.me.rank}위</div>
            <div><CountUpText text={`${card.me.count}건`} delay={0.8}/></div>
          </motion.div>}
          {card.badge && <motion.div {...fadeUp(0.8)} className={`mt-6 self-start rounded-lg px-3 py-1 text-base font-bold ${theme.pill}`}>
            상위 <CountUpText text={`${card.badge}%`} from={100} delay={0.8}/>
          </motion.div>}
          {index === 0 && <motion.div {...fadeUp(1)} className="absolute bottom-8 left-0 right-0 text-center text-sm text-lightgray-200">
            탭해서 넘기기
          </motion.div>}
        </motion.div>}
        </AnimatePresence>
        {/* 탭 영역: 왼쪽 1/3 이전, 나머지 다음 */}
        {ready && <>
          <button aria-label="이전 카드" onClick={() => go((c) => c - 1)} className="absolute inset-y-0 left-0 w-1/3"></button>
          <button aria-label="다음 카드" onClick={() => go((c) => c + 1)} className="absolute inset-y-0 right-0 w-2/3"></button>
        </>}
      </div>
      {ready && index === last && <div className="mt-3"><Button color="lightblue" fn={() => go(() => 0)}>처음부터 다시 보기</Button></div>}
    </div>
  );
}
