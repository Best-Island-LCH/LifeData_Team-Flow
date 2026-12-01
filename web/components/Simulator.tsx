"use client";

import { useEffect, useMemo, useState } from "react";
import PrecisionCurve from "./PrecisionCurve";
import {
  COUPONS, DISTANCE, Driver, Meta, ko, loadDrivers, pct, precisionCurve, rankByScore, summarize, toC,
} from "@/lib/data";

const PAGE = 24;

export default function Simulator() {
  const [data, setData] = useState<{ meta: Meta; drivers: Driver[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [coupon, setCoupon] = useState<string>("Restaurant(<20)"); // 처음 화면: 단골 규칙 대비 이득이 가장 큰 조합
  const [expiration, setExpiration] = useState<"2h" | "1d">("2h");
  const [rate, setRate] = useState<number | null>(null); // null = 단골 규칙과 같은 양
  const [onlySent, setOnlySent] = useState(true);
  const [shown, setShown] = useState(PAGE);

  useEffect(() => {
    loadDrivers().then(setData).catch((e) => setError(String(e.message ?? e)));
  }, []);

  const ranked = useMemo(
    () => (data ? rankByScore(data.drivers.filter((d) => d.coupon === coupon && d.expiration === expiration)) : []),
    [data, coupon, expiration],
  );
  const regularRate = ranked.length ? ranked.filter((d) => d.regular).length / ranked.length : 0;
  const regularCount = ranked.filter((d) => d.regular).length;
  const ratePct = rate ?? Math.max(1, Math.round(regularRate * 100));
  // 처음 값(rate === null)은 단골 규칙과 정확히 같은 수를 보낸다(비율 반올림 오차 없이)
  const sendCount = rate === null ? regularCount : Math.round((ranked.length * ratePct) / 100);
  const s = useMemo(() => summarize(ranked, sendCount), [ranked, sendCount]);
  const curve = useMemo(() => precisionCurve(ranked), [ranked]);

  useEffect(() => { setRate(null); setShown(PAGE); }, [coupon, expiration]);

  if (error) return <p className="p-6 text-[var(--text-1)]">{error}</p>;
  if (!data) return <p className="p-6 text-[var(--text-2)]">데이터를 불러오는 중…</p>;

  const couponInfo = COUPONS.find((c) => c.key === coupon)!;
  const gain = s.modelAtRegular - s.regularAccepted;
  const list = (onlySent ? ranked.slice(0, sendCount) : ranked).slice(0, shown);
  const listTotal = onlySent ? sendCount : ranked.length;

  return (
    <div className="min-w-0 space-y-6">
      {/* ---- 조건 ---- */}
      <section className="rounded-2xl border border-[var(--grid)] bg-[var(--surface)] p-5 sm:p-6">
        <h2 className="text-sm font-semibold text-[var(--text-2)]">1. 쿠폰 조건 정하기</h2>
        <div className="mt-4 space-y-5">
          <div>
            <p className="mb-2 text-sm text-[var(--text-1)]">우리 가게 업종</p>
            <div className="flex flex-wrap gap-2">
              {COUPONS.map((c) => (
                <button key={c.key} onClick={() => setCoupon(c.key)} aria-pressed={coupon === c.key}
                  className={`rounded-full border px-4 py-2 text-sm transition ${coupon === c.key
                    ? "border-[var(--model)] bg-[var(--model)] text-white"
                    : "border-[var(--grid)] text-[var(--text-1)] hover:border-[var(--text-2)]"}`}>
                  {c.label}
                  {"note" in c && <span className="ml-1 text-xs opacity-75">({c.note})</span>}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 text-sm text-[var(--text-1)]">쿠폰 유효 시간</p>
            <div className="inline-flex rounded-full border border-[var(--grid)] p-1">
              {(["2h", "1d"] as const).map((e) => (
                <button key={e} onClick={() => setExpiration(e)} aria-pressed={expiration === e}
                  className={`rounded-full px-4 py-1.5 text-sm ${expiration === e
                    ? "bg-[var(--text-1)] text-[var(--surface)]" : "text-[var(--text-1)]"}`}>
                  {e === "2h" ? "2시간" : "하루"}
                </button>
              ))}
            </div>
          </div>
          <div>
            <div className="mb-2 flex items-baseline justify-between gap-2">
              <label htmlFor="rate" className="text-sm text-[var(--text-1)]">
                몇 명에게 보낼까요? <span className="font-semibold">{ratePct}%</span>
                <span className="text-[var(--text-2)]"> ({sendCount.toLocaleString()} / {ranked.length.toLocaleString()}명)</span>
              </label>
              {rate !== null && (
                <button onClick={() => setRate(null)} className="text-xs text-[var(--model)] underline">
                  단골 규칙과 같은 양으로
                </button>
              )}
            </div>
            <input id="rate" type="range" min={5} max={100} value={ratePct}
              onChange={(e) => setRate(Number(e.target.value))} className="w-full accent-[var(--model)]" />
            <p className="mt-1 text-xs text-[var(--text-2)]">
              처음 값은 단골 규칙이 보내는 양({pct(regularRate, 0)})과 같습니다. 줄이면 확실한 사람에게만 보냅니다.
            </p>
          </div>
        </div>
      </section>

      {/* ---- 결과 숫자 ---- */}
      <section>
        <h2 className="mb-3 text-sm font-semibold text-[var(--text-2)]">2. 결과</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <Stat title="모델이 보낸 알림" value={`${s.sent.toLocaleString()}통`}
            sub={`${couponInfo.label} · ${expiration === "2h" ? "2시간" : "하루"} 쿠폰을 볼 운전자 ${s.total.toLocaleString()}명 중`} />
          <Stat title="그중 받겠다고 한 사람" value={`${s.sentAccepted.toLocaleString()}명`}
            sub={`정밀도 ${s.sent ? pct(s.sentAccepted / s.sent) : "-"} · 전부 보내면 ${pct(s.acceptRate)}`} highlight />
          <Stat title="단골 규칙과 같은 수를 보내면"
            value={`${gain >= 0 ? "+" : ""}${gain}명`}
            sub={`단골 규칙 ${s.regularSent}통 → ${s.regularAccepted}명 (${pct(s.regularSent ? s.regularAccepted / s.regularSent : 0)}) · 모델 ${s.modelAtRegular}명 (${pct(s.regularSent ? s.modelAtRegular / s.regularSent : 0)})`} />
        </div>
      </section>

      {/* ---- 곡선 ---- */}
      <section className="rounded-2xl border border-[var(--grid)] bg-[var(--surface)] p-5 sm:p-6">
        <h2 className="text-sm font-semibold text-[var(--text-2)]">3. 적게 보낼수록 정밀도는 오르지만, 받을 손님을 놓칩니다</h2>
        <p className="mt-1 text-sm text-[var(--text-1)]">
          곡선 위에 마우스를 올리면 그 발송 비율의 정밀도를 볼 수 있습니다. 같은 발송 비율에서 회색 점(단골 규칙)보다 파란 곡선이 위에 있으면 모델이 더 정확합니다.
        </p>
        <div className="mt-4">
          <PrecisionCurve curve={curve} current={ratePct} regularRate={regularRate}
            regularPrecision={s.regularSent ? s.regularAccepted / s.regularSent : 0} acceptRate={s.acceptRate} />
        </div>
      </section>

      {/* ---- 운전자 목록 ---- */}
      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[var(--text-2)]">4. 누구에게 보냈나 (점수 높은 순)</h2>
          <label className="flex items-center gap-2 text-sm text-[var(--text-1)]">
            <input type="checkbox" checked={onlySent} onChange={(e) => { setOnlySent(e.target.checked); setShown(PAGE); }} />
            발송 대상만 보기
          </label>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((d, i) => <DriverCard key={d.idx} d={d} rank={i + 1} sent={i < sendCount} />)}
        </ul>
        {shown < listTotal && (
          <div className="mt-4 text-center">
            <button onClick={() => setShown(shown + PAGE)}
              className="rounded-full border border-[var(--grid)] px-5 py-2 text-sm text-[var(--text-1)] hover:border-[var(--text-2)]">
              더 보기 ({shown} / {listTotal.toLocaleString()})
            </button>
          </div>
        )}
      </section>
    </div>
  );
}

function Stat({ title, value, sub, highlight }: { title: string; value: string; sub: string; highlight?: boolean }) {
  return (
    <div className={`rounded-2xl border p-5 ${highlight ? "border-[var(--model)]" : "border-[var(--grid)]"} bg-[var(--surface)]`}>
      <p className="text-sm text-[var(--text-2)]">{title}</p>
      <p className="mt-1 text-3xl font-bold tracking-tight text-[var(--text-1)]">{value}</p>
      <p className="mt-2 text-xs leading-relaxed text-[var(--text-2)]">{sub}</p>
    </div>
  );
}

function DriverCard({ d, rank, sent }: { d: Driver; rank: number; sent: boolean }) {
  return (
    <li className={`min-w-0 break-words rounded-xl border p-4 ${sent ? "border-[var(--model)]/50 bg-[var(--surface)]" : "border-[var(--grid)] bg-[var(--surface-2)] opacity-80"}`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs text-[var(--text-2)]">#{rank} · 운전자 {d.pid}</p>
          <p className="text-sm font-semibold text-[var(--text-1)]">
            {ko("gender", d.gender)} · {ko("age", d.age)}{d.has_children ? " · 자녀 있음" : ""}
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs text-[var(--text-2)]">수락 점수</p>
          <p className="text-lg font-bold text-[var(--text-1)]">{Math.round(d.score * 100)}</p>
        </div>
      </div>
      <div className="mt-2 h-1.5 w-full rounded-full bg-[var(--grid)]">
        <div className="h-1.5 rounded-full bg-[var(--model)]" style={{ width: `${d.score * 100}%` }} />
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
        <Chip>{ko("destination", d.destination)}</Chip>
        <Chip>{ko("passanger", d.passanger)}</Chip>
        <Chip>{ko("weather", d.weather)} {toC(d.temperature)}°C</Chip>
        <Chip>{d.time}</Chip>
        <Chip>가게까지 {DISTANCE[d.distance]}</Chip>
        <Chip>{d.direction_same ? "가는 방향" : "반대 방향"}</Chip>
      </div>
      <p className="mt-3 text-xs text-[var(--text-1)]">
        이 업종 방문: <b>{ko("match_freq", d.match_freq)}</b>
        {d.regular ? <span className="ml-1 rounded bg-[var(--base-b)]/15 px-1.5 py-0.5 text-[var(--text-1)]">단골</span> : null}
      </p>
      <div className="mt-3 flex items-center justify-between border-t border-[var(--grid)] pt-2 text-xs">
        <span className={sent ? "font-semibold text-[var(--model)]" : "text-[var(--text-2)]"}>
          {sent ? "알림 보냄" : "보내지 않음"}
        </span>
        <span className="text-[var(--text-1)]">실제 응답: {d.y ? "✓ 받겠다" : "✕ 안 받겠다"}</span>
      </div>
    </li>
  );
}

function Chip({ children }: { children: React.ReactNode }) {
  return <span className="rounded-md bg-[var(--surface-2)] px-2 py-0.5 text-[var(--text-1)]">{children}</span>;
}
