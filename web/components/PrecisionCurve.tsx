"use client";

import { useMemo, useState } from "react";

type Point = { rate: number; precision: number };

/**
 * 발송 비율별 모델 정밀도 곡선.
 * 세로 점선 = 지금 고른 발송 비율, 회색 점 = 단골 규칙(baseline B), 가로 점선 = 전부 발송(baseline A).
 * 마우스를 올리면 그 발송 비율의 정밀도를 보여 준다.
 */
export default function PrecisionCurve({
  curve,
  current,
  regularRate,
  regularPrecision,
  acceptRate,
}: {
  curve: Point[];
  current: number;
  regularRate: number;
  regularPrecision: number;
  acceptRate: number;
}) {
  const [hover, setHover] = useState<Point | null>(null);
  const W = 820, H = 260, L = 44, R = 12, T = 14, B = 34;
  const pw = W - L - R, ph = H - T - B;

  const lo = useMemo(() => {
    const m = Math.min(acceptRate, ...curve.filter((p) => p.rate >= 10).map((p) => p.precision));
    return Math.max(0, Math.floor(m * 10) / 10 - 0.05);
  }, [curve, acceptRate]);
  const hi = 1;
  const x = (r: number) => L + (r / 100) * pw;
  const y = (p: number) => T + (1 - (p - lo) / (hi - lo)) * ph;

  const shown = curve.filter((p) => p.rate >= 5);
  const path = shown.map((p, i) => `${i ? "L" : "M"}${x(p.rate).toFixed(1)},${y(p.precision).toFixed(1)}`).join("");
  const cur = curve.find((p) => p.rate === current);
  const ticksY = [];
  for (let v = Math.ceil(lo * 10) / 10; v <= hi + 1e-9; v += 0.1) ticksY.push(Math.round(v * 10) / 10);

  function onMove(e: React.PointerEvent<SVGRectElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const r = Math.round(((e.clientX - box.left) / box.width) * 100);
    setHover(curve.find((p) => p.rate === Math.min(100, Math.max(5, r))) ?? null);
  }

  return (
    <figure className="w-full min-w-0">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img"
        aria-label="발송 비율에 따른 모델 정밀도 곡선">
        {ticksY.map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className="stroke-[var(--grid)]" />
            <text x={L - 6} y={y(v) + 4} textAnchor="end" className="fill-[var(--text-2)] text-[11px]">
              {Math.round(v * 100)}%
            </text>
          </g>
        ))}
        {[0, 25, 50, 75, 100].map((r) => (
          <text key={r} x={x(r)} y={H - 14} textAnchor={r === 100 ? "end" : r === 0 ? "start" : "middle"}
            className="fill-[var(--text-2)] text-[11px]">
            {r}%
          </text>
        ))}
        <text x={L + pw / 2} y={H - 1} textAnchor="middle" className="fill-[var(--text-2)] text-[11px]">
          발송 비율 (점수 높은 순으로 보낸 비율)
        </text>

        {/* baseline A: 전부 발송 = 수락률 */}
        <line x1={L} x2={W - R} y1={y(acceptRate)} y2={y(acceptRate)}
          className="stroke-[var(--base-a)]" strokeDasharray="4 4" strokeWidth={1.5} />
        <text x={L + 6} y={y(acceptRate) - 6} textAnchor="start" className="fill-[var(--text-2)] text-[11px]">
          전부 발송 {Math.round(acceptRate * 1000) / 10}%
        </text>

        {/* 지금 고른 발송 비율 */}
        <line x1={x(current)} x2={x(current)} y1={T} y2={T + ph} className="stroke-[var(--text-2)]"
          strokeDasharray="2 3" />

        <path d={path} fill="none" className="stroke-[var(--model)]" strokeWidth={2} strokeLinejoin="round" />

        {/* baseline B */}
        <circle cx={x(regularRate * 100)} cy={y(regularPrecision)} r={6}
          className="fill-[var(--base-b)] stroke-[var(--surface)]" strokeWidth={2} />
        <text x={x(regularRate * 100) + 9} y={y(regularPrecision) + 16} className="fill-[var(--text-1)] text-[11px]">
          단골 규칙
        </text>

        {cur && (
          <circle cx={x(cur.rate)} cy={y(cur.precision)} r={6}
            className="fill-[var(--model)] stroke-[var(--surface)]" strokeWidth={2} />
        )}

        {hover && (
          <g pointerEvents="none">
            <line x1={x(hover.rate)} x2={x(hover.rate)} y1={T} y2={T + ph} className="stroke-[var(--text-2)]" />
            <circle cx={x(hover.rate)} cy={y(hover.precision)} r={4} className="fill-[var(--model)]" />
            <g transform={`translate(${Math.min(x(hover.rate) + 8, W - R - 128)},${T + 4})`}>
              <rect width={124} height={38} rx={6} className="fill-[var(--surface-2)] stroke-[var(--grid)]" />
              <text x={8} y={16} className="fill-[var(--text-2)] text-[11px]">발송 {hover.rate}%</text>
              <text x={8} y={31} className="fill-[var(--text-1)] text-[12px] font-semibold">
                모델 정밀도 {Math.round(hover.precision * 1000) / 10}%
              </text>
            </g>
          </g>
        )}
        <rect x={L} y={T} width={pw} height={ph} fill="transparent"
          onPointerMove={onMove} onPointerLeave={() => setHover(null)} />
      </svg>
      <figcaption className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--text-2)]">
        <span className="flex items-center gap-1.5"><i className="inline-block h-0.5 w-4 bg-[var(--model)]" />모델(랜덤포레스트)</span>
        <span className="flex items-center gap-1.5"><i className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--base-b)]" />단골 규칙 (baseline B)</span>
        <span className="flex items-center gap-1.5"><i className="inline-block h-0 w-4 border-t-2 border-dashed border-[var(--base-a)]" />전부 발송 (baseline A)</span>
      </figcaption>
    </figure>
  );
}
