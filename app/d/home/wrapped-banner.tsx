'use client';

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { useEffect, useState, type MouseEvent } from "react";
import { createPortal } from "react-dom";
import { preload, useSWRConfig } from "swr";

// 2026학년도 종업식(나이스 학사일정 기준). 종업식 날짜가 바뀌면 여기를 수정하세요
const CLOSING_CEREMONY = '20261229';

const BANNER_CLASS = "bg-gradient-to-br from-blue-500 to-violet-500";
export const WRAPPED_ZOOM_KEY = 'wrapped-zoom';

export function ZoomLogos({ visible, delay = 0, onShown }: { visible: boolean, delay?: number, onShown?: () => void }) {
  return (
    <motion.div
      className="fixed inset-0 pointer-events-none flex flex-col items-center justify-center text-white"
      initial={{ opacity: visible ? 0 : 1, scale: visible ? 0.95 : 1 }}
      animate={{ opacity: visible ? 1 : 0, scale: 1 }}
      transition={{ duration: 0.35, delay, ease: 'easeOut' }}
      onAnimationComplete={onShown}
    >
      <div className="flex items-center space-x-5">
        <Image src="/images/school/cshs-white.png" width={80} height={80} alt="창원과학고등학교" priority />
        <div className="text-2xl font-bold text-white/60" aria-hidden="true">×</div>
        <div className="w-20 h-20 rounded-2xl bg-white p-3 shadow-lg">
          <Image src="/images/logo.png" width={56} height={56} alt="전자 활동 승인서" className="w-full h-full object-contain" priority />
        </div>
      </div>
      <div className="mt-6 text-base font-bold text-white/80">창원과학고등학교 전자 활동 승인서</div>
    </motion.div>
  );
}

export default function WrappedBanner() {
  const [show, setShow] = useState(false);
  const [zoomFrom, setZoomFrom] = useState<DOMRect | null>(null);
  const reduce = useReducedMotion();
  const router = useRouter();
  const { fetcher } = useSWRConfig();

  useEffect(() => {
    const c = CLOSING_CEREMONY;
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Seoul' }).replaceAll('-', '');
    const shift = (o: number) => new Date(Date.UTC(+c.slice(0, 4), +c.slice(4, 6) - 1, +c.slice(6, 8) + o)).toISOString().slice(0, 10).replaceAll('-', '');
    setShow(today >= shift(-1) && today <= shift(1));
  }, []);

  const open = (e: MouseEvent<HTMLAnchorElement>) => {
    if (reduce || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    if (fetcher) preload('/api/wrapped', fetcher);
    router.prefetch('/d/wrapped');
    setZoomFrom(e.currentTarget.getBoundingClientRect());
  };

  if (!show) return null;
  return (
    <>
      <Link href='/d/wrapped' onClick={open} className={`block mb-8 rounded-3xl ${BANNER_CLASS} px-6 py-8 md:px-10 md:py-12 text-white transition-all hover:brightness-110 active:scale-[0.99]`}>
        <div className="text-base md:text-lg font-bold text-white/80">올해의 활승을 돌아봐요</div>
        <div className="mt-2 text-3xl md:text-5xl font-bold break-keep">{CLOSING_CEREMONY.slice(0, 4)} RECAP</div>
        <div className="mt-6 inline-flex items-center rounded-xl bg-white/20 px-4 py-2 font-bold">지금 보러 가기 →</div>
      </Link>
      <div className="hidden" aria-hidden="true">
        <Image src="/images/school/cshs-white.png" width={80} height={80} alt="" priority />
        <Image src="/images/logo.png" width={56} height={56} alt="" priority />
      </div>
      {zoomFrom && createPortal(
        <motion.div
          className={`fixed z-[100] ${BANNER_CLASS}`}
          initial={{ top: zoomFrom.top, left: zoomFrom.left, width: zoomFrom.width, height: zoomFrom.height, borderRadius: 24 }}
          animate={{ top: 0, left: 0, width: window.innerWidth, height: window.innerHeight, borderRadius: 0 }}
          transition={{ duration: 0.5, ease: [0.32, 0.72, 0, 1] }}
        >
          <ZoomLogos visible delay={0.3} onShown={() => {
            sessionStorage.setItem(WRAPPED_ZOOM_KEY, '1');
            router.push('/d/wrapped');
          }}/>
        </motion.div>,
        document.body
      )}
    </>
  );
}
