"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Driver, loadDrivers, rankByScore } from "@/lib/data";

// ---- 데모용 가게 (업종마다 한 곳) ----
const STORES = [
  { coupon: "Restaurant(<20)", name: "한끼분식", kind: "분식·간편식", emoji: "🍜", offer: "라면·김밥 세트 1,000원 할인" },
  { coupon: "Coffee House", name: "모퉁이커피", kind: "카페", emoji: "☕", offer: "아메리카노 사이즈 업 무료" },
  { coupon: "Carry out & Take away", name: "바로픽업 도시락", kind: "포장 전문", emoji: "🥡", offer: "도시락 포장 시 음료 증정" },
  { coupon: "Bar", name: "골목 바", kind: "바·주점", emoji: "🍸", offer: "첫 잔 하이볼 50% 할인" },
  { coupon: "Restaurant(20-50)", name: "오늘의 파스타", kind: "레스토랑", emoji: "🍝", offer: "2인 세트 디저트 무료" },
] as const;

// 보낼 범위: 근처 운전자 중 받을 가능성이 높은 순으로 몇 %에게 보낼지
const REACH = [
  { key: "few", label: "꼭 올 손님만", desc: "받을 가능성이 아주 높은 손님에게만", ratio: 0.2 },
  { key: "mid", label: "보통", desc: "가능성이 높은 손님 위주로", ratio: 0.4 },
  { key: "wide", label: "넓게", desc: "관심 있을 만한 손님까지", ratio: 0.7 },
] as const;

type Campaign = {
  id: number;
  store: string;
  offer: string;
  expiration: "2h" | "1d";
  sent: number;
  expected: number;
  accepted: number;
  at: string;
};

export default function OwnerApp() {
  const [drivers, setDrivers] = useState<Driver[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [storeIdx, setStoreIdx] = useState(0);
  const store = STORES[storeIdx];
  const [offer, setOffer] = useState<string>(STORES[0].offer);
  const [expiration, setExpiration] = useState<"2h" | "1d">("2h");
  const [reach, setReach] = useState<(typeof REACH)[number]["key"]>("mid");
  const [history, setHistory] = useState<Campaign[]>([]);
  const [justSent, setJustSent] = useState<Campaign | null>(null);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    loadDrivers().then((d) => setDrivers(d.drivers)).catch((e) => setError(String(e.message ?? e)));
  }, []);

  useEffect(() => { setOffer(store.offer); setJustSent(null); }, [store]);

  const pool = useMemo(
    () => (drivers ? rankByScore(drivers.filter((d) => d.coupon === store.coupon && d.expiration === expiration)) : []),
    [drivers, store, expiration],
  );
  const ratio = REACH.find((r) => r.key === reach)!.ratio;
  const targets = useMemo(() => pool.slice(0, Math.round(pool.length * ratio)), [pool, ratio]);
  const expected = Math.round(targets.reduce((s, d) => s + d.score, 0));
  const traits = useMemo(() => describe(targets), [targets]);

  if (error) return <Shell><p className="p-6">{error}</p></Shell>;
  if (!drivers) return <Shell><p className="p-6 text-[var(--text-2)]">불러오는 중…</p></Shell>;

  function send() {
    const c: Campaign = {
      id: Date.now(),
      store: store.name,
      offer,
      expiration,
      sent: targets.length,
      expected,
      accepted: targets.reduce((s, d) => s + d.y, 0),
      at: new Date().toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" }),
    };
    setHistory((h) => [c, ...h]);
    setJustSent(c);
    setConfirming(false);
  }

  return (
    <Shell>
      {/* 가게 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[var(--surface-2)] text-2xl" aria-hidden>{store.emoji}</span>
          <div>
            <p className="text-xs text-[var(--text-2)]">우리 가게</p>
            <p className="text-lg font-bold">{store.name} <span className="text-sm font-normal text-[var(--text-2)]">{store.kind}</span></p>
          </div>
        </div>
        <label className="flex items-center gap-2 text-xs text-[var(--text-2)]">
          데모 가게 바꾸기
          <select value={storeIdx} onChange={(e) => setStoreIdx(Number(e.target.value))}
            className="rounded-lg border border-[var(--grid)] bg-[var(--surface)] px-2 py-1.5 text-sm text-[var(--text-1)]">
            {STORES.map((s, i) => <option key={s.name} value={i}>{s.emoji} {s.name}</option>)}
          </select>
        </label>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
        {/* 쿠폰 만들기 */}
        <section className="rounded-3xl border border-[var(--grid)] bg-[var(--surface)] p-5 sm:p-7">
          <h2 className="text-xl font-bold">새 쿠폰 보내기</h2>
          <p className="mt-1 text-sm text-[var(--text-2)]">지금 가게 근처를 지나는 운전자 중, 들를 것 같은 손님에게만 알림이 가요.</p>

          <Field label="쿠폰 내용">
            <input value={offer} onChange={(e) => setOffer(e.target.value)} maxLength={40}
              className="w-full rounded-xl border border-[var(--grid)] bg-[var(--surface)] px-4 py-3 text-base outline-none focus:border-[var(--model)]" />
          </Field>

          <Field label="사용 기한">
            <div className="grid grid-cols-2 gap-2">
              {([["2h", "2시간 안에"], ["1d", "오늘 하루"]] as const).map(([k, l]) => (
                <Choice key={k} active={expiration === k} onClick={() => setExpiration(k)}>{l}</Choice>
              ))}
            </div>
          </Field>

          <Field label="누구에게 보낼까요?">
            <div className="grid gap-2 sm:grid-cols-3">
              {REACH.map((r) => (
                <Choice key={r.key} active={reach === r.key} onClick={() => setReach(r.key)}>
                  <span className="block font-semibold">{r.label}</span>
                  <span className="mt-0.5 block text-xs opacity-80">{r.desc}</span>
                </Choice>
              ))}
            </div>
          </Field>

          {/* 요약 */}
          <div className="mt-6 rounded-2xl bg-[var(--surface-2)] p-5">
            <p className="text-sm text-[var(--text-2)]">지금 근처를 지나는 운전자 {pool.length.toLocaleString()}명 중</p>
            <div className="mt-2 flex flex-wrap items-end gap-x-6 gap-y-2">
              <p><span className="text-3xl font-bold">{targets.length.toLocaleString()}명</span><span className="ml-1 text-[var(--text-2)]">에게 보내요</span></p>
              <p className="text-[var(--text-1)]">쿠폰을 받을 손님 <b className="text-xl">약 {expected.toLocaleString()}명</b></p>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {traits.map((t) => (
                <span key={t} className="rounded-full bg-[var(--surface)] px-3 py-1 text-xs text-[var(--text-1)]">{t}</span>
              ))}
            </div>
          </div>

          <button onClick={() => setConfirming(true)} disabled={!offer.trim() || targets.length === 0}
            className="mt-6 w-full rounded-2xl bg-[var(--model)] py-4 text-base font-bold text-white transition hover:opacity-90 disabled:opacity-40">
            {targets.length.toLocaleString()}명에게 쿠폰 보내기
          </button>
        </section>

        {/* 미리보기 + 내역 */}
        <aside className="space-y-6">
          <section>
            <h3 className="mb-3 text-sm font-semibold text-[var(--text-2)]">손님에게 이렇게 보여요</h3>
            <div className="rounded-[28px] border-8 border-[var(--text-1)] bg-gradient-to-b from-[#2b3a55] to-[#1b2435] p-4 pb-16">
              <p className="text-center text-xs text-white/70">차량 화면 · 지금</p>
              <div className="mt-4 rounded-2xl bg-white/95 p-3 text-[#191919] shadow">
                <div className="flex items-center gap-2 text-[11px] text-[#666]">
                  <span aria-hidden>{store.emoji}</span> 가는길 쿠폰 · 지금
                </div>
                <p className="mt-1 text-sm font-bold">가는 길에 {store.name} 들러요?</p>
                <p className="text-sm">{offer || "쿠폰 내용을 입력해 주세요"}</p>
                <p className="mt-1 text-[11px] text-[#666]">{expiration === "2h" ? "2시간 안에 사용" : "오늘 하루 사용"} · 가게까지 안내</p>
              </div>
            </div>
          </section>

          <section>
            <h3 className="mb-3 text-sm font-semibold text-[var(--text-2)]">보낸 쿠폰</h3>
            {history.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-[var(--grid)] p-5 text-sm text-[var(--text-2)]">
                아직 보낸 쿠폰이 없어요.
              </p>
            ) : (
              <ul className="space-y-3">
                {history.map((c) => (
                  <li key={c.id} className={`rounded-2xl border bg-[var(--surface)] p-4 ${justSent?.id === c.id ? "border-[var(--model)]" : "border-[var(--grid)]"}`}>
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold">{c.offer}</p>
                      <span className="shrink-0 text-xs text-[var(--text-2)]">{c.at}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-[var(--text-2)]">{c.store} · {c.expiration === "2h" ? "2시간" : "오늘 하루"}</p>
                    <div className="mt-3 grid grid-cols-2 gap-2 text-center">
                      <div className="rounded-xl bg-[var(--surface-2)] py-2">
                        <p className="text-xs text-[var(--text-2)]">보냄</p>
                        <p className="font-bold">{c.sent.toLocaleString()}명</p>
                      </div>
                      <div className="rounded-xl bg-[var(--surface-2)] py-2">
                        <p className="text-xs text-[var(--text-2)]">쿠폰 받음</p>
                        <p className="font-bold text-[var(--model)]">{c.accepted.toLocaleString()}명</p>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>

      {/* 확인 창 */}
      {confirming && (
        <div className="fixed inset-0 z-10 grid place-items-center bg-black/40 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-sm rounded-3xl bg-[var(--surface)] p-6">
            <p className="text-lg font-bold">쿠폰을 보낼까요?</p>
            <p className="mt-2 text-sm text-[var(--text-1)]">
              <b>{offer}</b><br />
              {expiration === "2h" ? "2시간 안에 사용" : "오늘 하루 사용"} · {targets.length.toLocaleString()}명에게 보내요.
            </p>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button onClick={() => setConfirming(false)} className="rounded-xl border border-[var(--grid)] py-3 text-sm">취소</button>
              <button onClick={send} className="rounded-xl bg-[var(--model)] py-3 text-sm font-bold text-white">보내기</button>
            </div>
          </div>
        </div>
      )}
      {justSent && (
        <div className="fixed inset-x-0 bottom-4 z-10 mx-auto w-fit max-w-[90vw] rounded-full bg-[var(--text-1)] px-5 py-3 text-sm text-[var(--surface)] shadow-lg" role="status">
          {justSent.sent.toLocaleString()}명에게 보냈어요 · {justSent.accepted.toLocaleString()}명이 쿠폰을 받았어요
          <button onClick={() => setJustSent(null)} className="ml-3 opacity-70" aria-label="닫기">✕</button>
        </div>
      )}
    </Shell>
  );
}

/** 보낼 손님들의 특징을 짧은 태그로. */
function describe(t: Driver[]): string[] {
  if (!t.length) return [];
  const share = (f: (d: Driver) => boolean) => Math.round((t.filter(f).length / t.length) * 100);
  const out = [`단골 손님 ${share((d) => d.regular === 1)}%`, `15분 거리 안 ${share((d) => d.distance === 0)}%`];
  const top = (field: "passanger" | "destination") => {
    const c = new Map<string, number>();
    t.forEach((d) => c.set(d[field], (c.get(d[field]) ?? 0) + 1));
    return [...c.entries()].sort((a, b) => b[1] - a[1])[0][0];
  };
  const P: Record<string, string> = { Alone: "혼자 운전 중", "Friend(s)": "친구와 이동 중", "Kid(s)": "아이와 이동 중", Partner: "연인·배우자와 이동 중" };
  const D: Record<string, string> = { Home: "집에 가는 길", Work: "출근길", "No Urgent Place": "급한 일 없이 이동 중" };
  out.push(`주로 ${P[top("passanger")]}`, `주로 ${D[top("destination")]}`);
  return out;
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <nav className="border-b border-[var(--grid)] bg-[var(--surface)]">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <p className="font-bold"><span className="text-[var(--model)]">가는길</span> 쿠폰 <span className="ml-1 rounded bg-[var(--surface-2)] px-1.5 py-0.5 text-[10px] font-normal text-[var(--text-2)]">사장님</span></p>
          <Link href="/insight" className="text-sm text-[var(--text-2)] hover:underline">어떻게 손님을 고르나요?</Link>
        </div>
      </nav>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">{children}</main>
      <footer className="mx-auto max-w-6xl px-4 pb-10 text-xs text-[var(--text-2)] sm:px-6">
        데모 서비스입니다. 실제 알림은 보내지 않으며, 손님 반응은 공개 설문 데이터(UCI In-Vehicle Coupon Recommendation, CC BY 4.0)로 재현합니다.
      </footer>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mt-6">
      <p className="mb-2 text-sm font-semibold">{label}</p>
      {children}
    </div>
  );
}

function Choice({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} aria-pressed={active}
      className={`rounded-xl border px-4 py-3 text-left text-sm transition ${active
        ? "border-[var(--model)] bg-[var(--model)]/10 text-[var(--text-1)] ring-1 ring-[var(--model)]"
        : "border-[var(--grid)] text-[var(--text-1)] hover:border-[var(--text-2)]"}`}>
      {children}
    </button>
  );
}
