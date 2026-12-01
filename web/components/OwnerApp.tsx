"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Driver, loadDrivers, rankByScore } from "@/lib/data";

// ---- 데모용 가게 (업종마다 한 곳) ----
const STORES = [
  { coupon: "Restaurant(<20)", name: "한끼분식", kind: "분식·간편식", emoji: "🍜", offer: "라면·김밥 세트 1,000원 할인" },
  { coupon: "Coffee House", name: "모퉁이커피", kind: "카페", emoji: "☕", offer: "아메리카노 사이즈 업 무료" },
  { coupon: "Carry out & Take away", name: "바로픽업 도시락", kind: "포장 전문", emoji: "🥡", offer: "도시락 포장 시 음료 증정" },
  { coupon: "Bar", name: "골목 바", kind: "바·주점", emoji: "🍸", offer: "첫 잔 하이볼 50% 할인" },
  { coupon: "Restaurant(20-50)", name: "오늘의 파스타", kind: "레스토랑", emoji: "🍝", offer: "2인 세트 디저트 무료" },
] as const;
type Store = (typeof STORES)[number];

// 보낼 범위: 근처 운전자 중 받을 가능성이 높은 순으로 몇 %에게 보낼지
const REACH = [
  { key: "few", label: "꼭 올 손님만", desc: "받을 가능성이 아주 높은 손님에게만", ratio: 0.2 },
  { key: "mid", label: "보통", desc: "가능성이 높은 손님 위주로", ratio: 0.4 },
  { key: "wide", label: "넓게", desc: "관심 있을 만한 손님까지", ratio: 0.7 },
] as const;
type ReachKey = (typeof REACH)[number]["key"];

type Step = "home" | "compose" | "audience" | "review" | "done";
const WIZARD: { key: Step; label: string }[] = [
  { key: "compose", label: "쿠폰 만들기" },
  { key: "audience", label: "받을 손님" },
  { key: "review", label: "확인하고 보내기" },
];

type Campaign = {
  id: number;
  store: string;
  emoji: string;
  offer: string;
  expiration: "2h" | "1d";
  sent: number;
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
  const [reach, setReach] = useState<ReachKey>("mid");
  const [history, setHistory] = useState<Campaign[]>([]);
  const [lastSent, setLastSent] = useState<Campaign | null>(null);
  const [step, setStep] = useState<Step>("home");

  useEffect(() => {
    loadDrivers().then((d) => setDrivers(d.drivers)).catch((e) => setError(String(e.message ?? e)));
  }, []);

  const lastSentRef = useLatest(lastSent);

  // 브라우저 뒤로 가기를 단계 단위로: 단계는 주소의 #(해시)로 기록한다.
  // history.state는 Next.js가 쓰므로 건드리지 않는다(바꾸면 뒤로 가기 때 페이지를 새로 고친다).
  // 완료 뒤 뒤로 가기로 작성 단계에 돌아오면 홈으로 보낸다(같은 쿠폰을 다시 보내지 않게).
  useEffect(() => {
    const STEPS: Step[] = ["home", "compose", "audience", "review", "done"];
    const read = (): Step => {
      const h = window.location.hash.slice(1) as Step;
      return STEPS.includes(h) ? h : "home";
    };
    if (window.location.hash) window.history.replaceState(window.history.state, "", window.location.pathname);
    const onHash = () => {
      const s = read();
      // 방금 보낸 뒤(새 쿠폰 시작 전)에는 작성 단계로 되돌아가지 않는다
      if (lastSentRef.current && (s === "compose" || s === "audience" || s === "review")) {
        window.history.replaceState(window.history.state, "", "#home");
        setStep("home");
      } else setStep(s);
      window.scrollTo({ top: 0 });
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [lastSentRef]);
  const go = useCallback((s: Step, replace = false) => {
    if (replace) window.history.replaceState(window.history.state, "", `#${s}`);
    else window.location.hash = s; // 기록이 하나 쌓이고 hashchange가 setStep을 부른다
    setStep(s);
    window.scrollTo({ top: 0 });
  }, []);

  const pool = useMemo(
    () => (drivers ? rankByScore(drivers.filter((d) => d.coupon === store.coupon && d.expiration === expiration)) : []),
    [drivers, store, expiration],
  );
  const ratioOf = (k: ReachKey) => REACH.find((r) => r.key === k)!.ratio;
  const targets = useMemo(() => pool.slice(0, Math.round(pool.length * ratioOf(reach))), [pool, reach]);
  const expected = Math.round(targets.reduce((s, d) => s + d.score, 0));

  if (error) return <Shell><p className="p-6">{error}</p></Shell>;
  if (!drivers) return <Shell><p className="p-6 text-[var(--text-2)]">불러오는 중…</p></Shell>;

  function startNew() {
    setLastSent(null);
    go("compose");
  }

  function send() {
    const c: Campaign = {
      id: Date.now(),
      store: store.name,
      emoji: store.emoji,
      offer,
      expiration,
      sent: targets.length,
      accepted: targets.reduce((s, d) => s + d.y, 0),
      at: new Date().toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" }),
    };
    setHistory((h) => [c, ...h]);
    setLastSent(c);
    go("done", true); // 확인 화면 기록을 완료 화면으로 바꿔, 뒤로 가기로 다시 보내지 않게
  }

  function changeStore(i: number) {
    setStoreIdx(i);
    setOffer(STORES[i].offer);
  }

  // ---------------- 화면 ----------------
  if (step === "done" && lastSent) {
    return (
      <Shell>
        <SentPage c={lastSent} onNew={startNew} onHome={() => go("home")} />
      </Shell>
    );
  }

  if (step === "home" || step === "done") {
    return (
      <Shell>
        <Home store={store} storeIdx={storeIdx} onStore={changeStore} history={history}
          highlight={lastSent?.id} onNew={startNew} />
      </Shell>
    );
  }

  const idx = WIZARD.findIndex((w) => w.key === step);
  return (
    <Shell>
      <div className="mx-auto max-w-2xl">
        <Stepper current={idx} onJump={(i) => i < idx && go(WIZARD[i].key)} />

        {step === "compose" && (
          <Panel title="어떤 쿠폰을 보낼까요?" sub={`${store.emoji} ${store.name}`}>
            <Field label="쿠폰 내용">
              <input value={offer} onChange={(e) => setOffer(e.target.value)} maxLength={40} autoFocus
                placeholder="예: 아메리카노 1,000원 할인"
                className="w-full rounded-xl border border-[var(--grid)] bg-[var(--surface)] px-4 py-3 text-base outline-none focus:border-[var(--model)]" />
              <p className="mt-1 text-right text-xs text-[var(--text-2)]">{offer.length} / 40</p>
            </Field>
            <Field label="사용 기한">
              <div className="grid grid-cols-2 gap-2">
                {([["2h", "2시간 안에", "지금 근처 손님을 바로 부를 때"], ["1d", "오늘 하루", "오늘 중 들르면 될 때"]] as const).map(([k, l, d]) => (
                  <Choice key={k} active={expiration === k} onClick={() => setExpiration(k)}>
                    <span className="block font-semibold">{l}</span>
                    <span className="mt-0.5 block text-xs opacity-80">{d}</span>
                  </Choice>
                ))}
              </div>
            </Field>
            <Field label="손님에게 이렇게 보여요">
              <NotificationPreview store={store} offer={offer} expiration={expiration} />
            </Field>
            <Nav onNext={() => go("audience")} nextDisabled={!offer.trim()} nextLabel="다음: 받을 손님 정하기" />
          </Panel>
        )}

        {step === "audience" && (
          <Panel title="누구에게 보낼까요?" sub={`지금 가게 근처를 지나는 운전자 ${pool.length.toLocaleString()}명 중에서 골라요`}>
            <div className="mt-6 grid gap-2">
              {REACH.map((r) => {
                const n = Math.round(pool.length * r.ratio);
                return (
                  <Choice key={r.key} active={reach === r.key} onClick={() => setReach(r.key)}>
                    <span className="flex items-center justify-between gap-3">
                      <span>
                        <span className="block font-semibold">{r.label}</span>
                        <span className="mt-0.5 block text-xs opacity-80">{r.desc}</span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="block text-lg font-bold">{n.toLocaleString()}명</span>
                      </span>
                    </span>
                  </Choice>
                );
              })}
            </div>
            <div className="mt-6 rounded-2xl bg-[var(--surface-2)] p-5">
              <p className="text-sm text-[var(--text-2)]">이런 손님에게 보내요</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {describe(targets).map((t) => (
                  <span key={t} className="rounded-full bg-[var(--surface)] px-3 py-1 text-xs text-[var(--text-1)]">{t}</span>
                ))}
              </div>
              <p className="mt-4 text-sm">쿠폰을 받을 손님 <b className="text-lg">약 {expected.toLocaleString()}명</b></p>
            </div>
            <Nav onBack={() => window.history.back()} onNext={() => go("review")} nextLabel="다음: 확인하기" />
          </Panel>
        )}

        {step === "review" && (
          <Panel title="이대로 보낼까요?" sub="보낸 뒤에는 취소할 수 없어요">
            <dl className="mt-6 divide-y divide-[var(--grid)] rounded-2xl border border-[var(--grid)]">
              <Row k="가게">{store.emoji} {store.name}</Row>
              <Row k="쿠폰" onEdit={() => go("compose")}>{offer}</Row>
              <Row k="사용 기한" onEdit={() => go("compose")}>{expiration === "2h" ? "보낸 뒤 2시간 안에" : "오늘 하루"}</Row>
              <Row k="받을 손님" onEdit={() => go("audience")}>
                {REACH.find((r) => r.key === reach)!.label} · <b>{targets.length.toLocaleString()}명</b>
              </Row>
              <Row k="예상">쿠폰을 받을 손님 약 {expected.toLocaleString()}명</Row>
            </dl>
            <div className="mt-6"><NotificationPreview store={store} offer={offer} expiration={expiration} /></div>
            <Nav onBack={() => window.history.back()} onNext={send}
              nextLabel={`${targets.length.toLocaleString()}명에게 쿠폰 보내기`} primary />
          </Panel>
        )}
      </div>
    </Shell>
  );
}

// ---------------- 홈 ----------------
function Home({ store, storeIdx, onStore, history, highlight, onNew }: {
  store: Store; storeIdx: number; onStore: (i: number) => void;
  history: Campaign[]; highlight?: number; onNew: () => void;
}) {
  const totalSent = history.reduce((s, c) => s + c.sent, 0);
  const totalAccepted = history.reduce((s, c) => s + c.accepted, 0);
  return (
    <div className="mx-auto max-w-2xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-[var(--surface)] text-3xl shadow-sm" aria-hidden>{store.emoji}</span>
          <div>
            <p className="text-xs text-[var(--text-2)]">안녕하세요, 사장님</p>
            <p className="text-xl font-bold">{store.name} <span className="text-sm font-normal text-[var(--text-2)]">{store.kind}</span></p>
          </div>
        </div>
        <label className="flex items-center gap-2 text-xs text-[var(--text-2)]">
          데모 가게 바꾸기
          <select value={storeIdx} onChange={(e) => onStore(Number(e.target.value))}
            className="rounded-lg border border-[var(--grid)] bg-[var(--surface)] px-2 py-1.5 text-sm text-[var(--text-1)]">
            {STORES.map((s, i) => <option key={s.name} value={i}>{s.emoji} {s.name}</option>)}
          </select>
        </label>
      </div>

      <button onClick={onNew}
        className="mt-6 flex w-full items-center justify-between rounded-3xl bg-[var(--model)] p-6 text-left text-white shadow-md transition hover:opacity-95">
        <span>
          <span className="block text-xl font-bold">새 쿠폰 보내기</span>
          <span className="mt-1 block text-sm opacity-90">가게 근처를 지나는 손님 중, 들를 것 같은 분께만 알림이 가요</span>
        </span>
        <span className="text-3xl" aria-hidden>→</span>
      </button>

      <section className="mt-8">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="font-bold">보낸 쿠폰</h2>
          {history.length > 0 && (
            <p className="text-xs text-[var(--text-2)]">오늘 {totalSent.toLocaleString()}명에게 보냄 · {totalAccepted.toLocaleString()}명이 받음</p>
          )}
        </div>
        {history.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-[var(--grid)] p-6 text-center text-sm text-[var(--text-2)]">
            아직 보낸 쿠폰이 없어요. 첫 쿠폰을 보내 보세요.
          </p>
        ) : (
          <ul className="space-y-3">
            {history.map((c) => (
              <li key={c.id} className={`rounded-2xl border bg-[var(--surface)] p-4 ${highlight === c.id ? "border-[var(--model)]" : "border-[var(--grid)]"}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span aria-hidden>{c.emoji}</span>
                    <p className="truncate text-sm font-semibold">{c.offer}</p>
                  </div>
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
    </div>
  );
}

// ---------------- 완료 ----------------
/** 발송 완료 화면. 쿠폰을 받은 손님 수가 0부터 차오른다. */
function SentPage({ c, onNew, onHome }: { c: Campaign; onNew: () => void; onHome: () => void }) {
  const [count, setCount] = useState(0);
  const finished = count >= c.accepted;

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) { setCount(c.accepted); return; }
    const start = performance.now() + 600, dur = 2200;
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.max(0, Math.min(1, (t - start) / dur));
      setCount(Math.round(c.accepted * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [c.accepted]);

  return (
    <div className="mx-auto max-w-xl py-6 text-center sm:py-12">
      <div className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-[var(--model)] text-white shadow-lg motion-safe:animate-[pop_.5s_ease-out]">
        <svg viewBox="0 0 24 24" className="h-10 w-10" fill="none" stroke="currentColor" strokeWidth={3}
          strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M5 12.5l4.5 4.5L19 7.5" className="motion-safe:animate-[draw_.5s_.25s_ease-out_both]"
            style={{ strokeDasharray: 24, strokeDashoffset: 0 }} />
        </svg>
      </div>

      <h1 className="mt-7 text-3xl font-bold tracking-tight sm:text-4xl">
        {c.sent.toLocaleString()}명에게<br className="sm:hidden" /> 쿠폰이 발송되었습니다!
      </h1>
      <p className="mt-3 text-[var(--text-2)]">가는 길에 {c.store}에 들를 것 같은 손님들에게 알림이 도착했어요.</p>

      <div className="relative mx-auto mt-8 max-w-sm overflow-hidden rounded-2xl border border-[var(--grid)] bg-[var(--surface)] text-left shadow-sm">
        <div className="flex items-center gap-3 p-5">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[var(--surface-2)] text-xl" aria-hidden>{c.emoji}</span>
          <div className="min-w-0">
            <p className="text-xs text-[var(--text-2)]">{c.store}</p>
            <p className="font-bold">{c.offer}</p>
          </div>
        </div>
        <div className="relative border-t border-dashed border-[var(--grid)] px-5 py-3 text-xs text-[var(--text-2)]">
          <span className="absolute -left-2 -top-2 h-4 w-4 rounded-full bg-[var(--bg)]" aria-hidden />
          <span className="absolute -right-2 -top-2 h-4 w-4 rounded-full bg-[var(--bg)]" aria-hidden />
          {c.expiration === "2h" ? "보낸 뒤 2시간 안에 사용" : "오늘 하루 사용"} · {c.at} 발송
        </div>
      </div>

      <div className="mx-auto mt-6 max-w-sm rounded-2xl bg-[var(--surface-2)] p-5" aria-live="polite">
        <p className="text-sm text-[var(--text-2)]">{finished ? "쿠폰을 받은 손님" : "손님들의 응답을 모으는 중…"}</p>
        <p className="mt-1 text-4xl font-bold tabular-nums text-[var(--model)]">{count.toLocaleString()}명</p>
        <p className="mt-1 text-xs text-[var(--text-2)]">보낸 {c.sent.toLocaleString()}명 중</p>
      </div>

      <div className="mx-auto mt-8 grid max-w-sm gap-2">
        <button onClick={onNew} className="rounded-2xl bg-[var(--model)] py-4 font-bold text-white hover:opacity-90">
          새 쿠폰 보내기
        </button>
        <button onClick={onHome} className="rounded-2xl border border-[var(--grid)] py-4 text-[var(--text-1)] hover:border-[var(--text-2)]">
          홈으로 · 보낸 쿠폰 보기
        </button>
      </div>
    </div>
  );
}

// ---------------- 작은 부품 ----------------
function Stepper({ current, onJump }: { current: number; onJump: (i: number) => void }) {
  return (
    <ol className="mb-6 flex items-center gap-2" aria-label="진행 단계">
      {WIZARD.map((w, i) => {
        const state = i < current ? "done" : i === current ? "now" : "todo";
        return (
          <li key={w.key} className="flex flex-1 items-center gap-2">
            <button onClick={() => onJump(i)} disabled={state !== "done"} aria-current={state === "now" ? "step" : undefined}
              className="flex min-w-0 items-center gap-2 text-left disabled:cursor-default">
              <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold ${state === "todo"
                ? "bg-[var(--surface-2)] text-[var(--text-2)]" : "bg-[var(--model)] text-white"}`}>
                {state === "done" ? "✓" : i + 1}
              </span>
              <span className={`hidden truncate text-sm sm:block ${state === "now" ? "font-semibold" : "text-[var(--text-2)]"}`}>{w.label}</span>
            </button>
            {i < WIZARD.length - 1 && <span className={`h-0.5 flex-1 rounded ${i < current ? "bg-[var(--model)]" : "bg-[var(--grid)]"}`} />}
          </li>
        );
      })}
    </ol>
  );
}

function Panel({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl border border-[var(--grid)] bg-[var(--surface)] p-5 sm:p-8">
      <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
      {sub && <p className="mt-1 text-sm text-[var(--text-2)]">{sub}</p>}
      {children}
    </section>
  );
}

function Nav({ onBack, onNext, nextLabel, nextDisabled, primary }: {
  onBack?: () => void; onNext: () => void; nextLabel: string; nextDisabled?: boolean; primary?: boolean;
}) {
  return (
    <div className={`mt-8 grid gap-2 ${onBack ? "grid-cols-[auto_1fr]" : ""}`}>
      {onBack && (
        <button onClick={onBack} className="rounded-2xl border border-[var(--grid)] px-5 py-4 text-sm hover:border-[var(--text-2)]">이전</button>
      )}
      <button onClick={onNext} disabled={nextDisabled}
        className={`rounded-2xl py-4 font-bold text-white transition hover:opacity-90 disabled:opacity-40 ${primary ? "bg-[var(--model)] text-lg" : "bg-[var(--text-1)] text-[var(--surface)]"}`}>
        {nextLabel}
      </button>
    </div>
  );
}

function Row({ k, children, onEdit }: { k: string; children: React.ReactNode; onEdit?: () => void }) {
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3">
      <dt className="shrink-0 text-sm text-[var(--text-2)]">{k}</dt>
      <dd className="flex min-w-0 items-center gap-3 text-right text-sm">
        <span className="min-w-0">{children}</span>
        {onEdit && <button onClick={onEdit} className="shrink-0 text-xs text-[var(--model)] underline">수정</button>}
      </dd>
    </div>
  );
}

function NotificationPreview({ store, offer, expiration }: { store: Store; offer: string; expiration: "2h" | "1d" }) {
  return (
    <div className="rounded-[28px] border-8 border-[var(--text-1)] bg-gradient-to-b from-[#2b3a55] to-[#1b2435] p-4 pb-10">
      <p className="text-center text-xs text-white/70">차량 화면 · 지금</p>
      <div className="mx-auto mt-4 max-w-sm rounded-2xl bg-white/95 p-3 text-[#191919] shadow">
        <div className="flex items-center gap-2 text-[11px] text-[#666]">
          <span aria-hidden>{store.emoji}</span> 가는길 쿠폰 · 지금
        </div>
        <p className="mt-1 text-sm font-bold">가는 길에 {store.name} 들러요?</p>
        <p className="text-sm">{offer || "쿠폰 내용을 입력해 주세요"}</p>
        <p className="mt-1 text-[11px] text-[#666]">{expiration === "2h" ? "2시간 안에 사용" : "오늘 하루 사용"} · 가게까지 안내</p>
      </div>
    </div>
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

/** 이벤트 핸들러 안에서 최신 값을 읽기 위한 ref. */
function useLatest<T>(v: T) {
  const [ref] = useState(() => ({ current: v }));
  ref.current = v;
  return ref;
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
      className={`w-full rounded-xl border px-4 py-3 text-left text-sm transition ${active
        ? "border-[var(--model)] bg-[var(--model)]/10 text-[var(--text-1)] ring-1 ring-[var(--model)]"
        : "border-[var(--grid)] text-[var(--text-1)] hover:border-[var(--text-2)]"}`}>
      {children}
    </button>
  );
}
