// drivers.json(컬럼 방향)을 행 배열로 풀고, 화면에 쓰는 계산을 모아 둔다.

export type Driver = {
  idx: number;
  pid: number;
  coupon: string;
  expiration: string;
  destination: string;
  passanger: string;
  weather: string;
  temperature: number;
  time: string;
  distance: number;
  direction_same: number;
  gender: string;
  age: string;
  has_children: number;
  match_freq: string;
  regular: number; // baseline B(단골 규칙)가 보내는 사람이면 1
  score: number; // 모델 점수(수락 확률)
  y: number; // 실제 응답: 1 = 받겠다
};

export type Meta = {
  source: "oof" | "test";
  label: string;
  generated: string;
  rows: number;
  people: number;
  model: string;
  baseline_b: string;
};

type Payload = {
  meta: Meta;
  categories: Record<string, string[]>;
  columns: Record<string, number[]>;
};

export async function loadDrivers(): Promise<{ meta: Meta; drivers: Driver[] }> {
  const res = await fetch("/data/drivers.json");
  if (!res.ok) throw new Error(`데이터를 불러오지 못했습니다 (${res.status})`);
  const p: Payload = await res.json();
  const n = p.meta.rows;
  const names = Object.keys(p.columns);
  const drivers: Driver[] = [];
  for (let i = 0; i < n; i++) {
    const row: Record<string, string | number> = { idx: i };
    for (const c of names) {
      const v = p.columns[c][i];
      row[c] = p.categories[c] ? p.categories[c][v] : v;
    }
    drivers.push(row as unknown as Driver);
  }
  return { meta: p.meta, drivers };
}

/** 점수 높은 순(동점은 원래 순서). */
export function rankByScore(rows: Driver[]): Driver[] {
  return [...rows].sort((a, b) => b.score - a.score || a.idx - b.idx);
}

export type Summary = {
  total: number;
  acceptRate: number; // baseline A(전부 발송)의 정밀도 = 수락률
  sent: number;
  sentAccepted: number;
  regularSent: number; // baseline B가 보내는 수
  regularAccepted: number;
  modelAtRegular: number; // 모델이 baseline B와 같은 수를 보냈을 때 수락 수
};

export function summarize(ranked: Driver[], sendCount: number): Summary {
  const total = ranked.length;
  const accepted = ranked.reduce((s, d) => s + d.y, 0);
  const regular = ranked.filter((d) => d.regular === 1);
  const regularAccepted = regular.reduce((s, d) => s + d.y, 0);
  const acceptedTop = (k: number) => ranked.slice(0, k).reduce((s, d) => s + d.y, 0);
  return {
    total,
    acceptRate: total ? accepted / total : 0,
    sent: sendCount,
    sentAccepted: acceptedTop(sendCount),
    regularSent: regular.length,
    regularAccepted,
    modelAtRegular: acceptedTop(regular.length),
  };
}

/** 발송 비율(1~100%)마다 모델 정밀도. */
export function precisionCurve(ranked: Driver[]): { rate: number; precision: number }[] {
  const out: { rate: number; precision: number }[] = [];
  let acc = 0;
  let next = 1;
  ranked.forEach((d, i) => {
    acc += d.y;
    const k = i + 1;
    while (next <= 100 && Math.round((ranked.length * next) / 100) <= k) {
      if (Math.round((ranked.length * next) / 100) === k) out.push({ rate: next, precision: acc / k });
      next++;
    }
  });
  return out;
}

// ---- 화면 표시용 한국어 이름 ----
export const COUPONS = [
  { key: "Coffee House", label: "커피숍" },
  { key: "Restaurant(<20)", label: "저가 식당", note: "1인 $20 미만" },
  { key: "Carry out & Take away", label: "테이크아웃" },
  { key: "Bar", label: "바" },
  { key: "Restaurant(20-50)", label: "중가 식당", note: "1인 $20~50" },
] as const;

export const KO: Record<string, Record<string, string>> = {
  destination: { Home: "집으로", Work: "출근길", "No Urgent Place": "급한 일 없음" },
  passanger: { Alone: "혼자", "Friend(s)": "친구와", "Kid(s)": "아이와", Partner: "연인·배우자와" },
  weather: { Sunny: "맑음", Rainy: "비", Snowy: "눈" },
  match_freq: {
    never: "안 감",
    less1: "월 1회 미만",
    "1~3": "월 1~3회",
    "4~8": "월 4~8회",
    gt8: "월 8회 초과",
    unknown: "응답 없음",
  },
  age: {
    below21: "21세 미만",
    "21": "21~25세",
    "26": "26~30세",
    "31": "31~35세",
    "36": "36~40세",
    "41": "41~45세",
    "46": "46~49세",
    "50plus": "50세 이상",
  },
  gender: { Female: "여성", Male: "남성" },
};

export const DISTANCE = ["15분 미만", "15~25분", "25분 이상"];

export const ko = (field: string, v: string) => KO[field]?.[v] ?? v;
export const toC = (f: number) => Math.round(((f - 32) * 5) / 9);
export const pct = (x: number, d = 1) => `${(x * 100).toFixed(d)}%`;
