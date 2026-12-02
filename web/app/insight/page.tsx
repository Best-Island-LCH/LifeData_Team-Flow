import Link from "next/link";
import Simulator from "@/components/Simulator";

const REPO = "https://github.com/Best-Island-LCH/LifeData_Team-Flow";

export const metadata = { title: "손님 고르는 방법 · 플로우 쿠폰" };

export default function Insight() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <Link href="/" className="text-sm text-[var(--text-2)] hover:underline">← 사장님 화면으로</Link>
      <header className="mb-8 mt-4">
        <p className="text-sm font-semibold text-[var(--model)]">어떻게 손님을 고르나요? · 분석 화면</p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-[var(--text-1)] sm:text-3xl">
          받을 운전자에게만, 쿠폰 알림을 보내세요
        </h1>
        <p className="mt-3 max-w-3xl text-[var(--text-1)] leading-relaxed">
          사장님은 업종과 유효 시간만 고르면 됩니다. 모델이 운전자의 상황(목적지·동승자·날씨·시간·거리)과 평소 방문 습관을 보고
          쿠폰을 받을 가능성이 높은 순서로 줄을 세워, 위에서부터 알림을 보냅니다.
          아래 숫자는 같은 수의 알림을 <b>단골에게만 보내는 규칙</b>과 비교한 결과입니다.
        </p>
        <DataBadge />
      </header>

      <Simulator />

      <footer className="mt-12 space-y-2 border-t border-[var(--grid)] pt-6 text-xs leading-relaxed text-[var(--text-2)]">
        <p>
          <b>읽는 법.</b> &quot;받겠다&quot;는 실제 사용 기록이 아니라 설문 응답(수락 의향)입니다. 정밀도 = 알림을 보낸 사람 중 받겠다고 한 비율.
          모델은 랜덤포레스트(상호작용 컬럼 없이 109개 컬럼)입니다.
        </p>
        <p>
          데이터: UCI Machine Learning Repository,{" "}
          <a className="underline" href="https://archive.ics.uci.edu/dataset/603/in+vehicle+coupon+recommendation">
            In-Vehicle Coupon Recommendation
          </a>{" "}
          (CC BY 4.0). 분석 과정과 실험 결과는{" "}
          <a className="underline" href={REPO}>GitHub 저장소</a>에 있습니다.
        </p>
      </footer>
    </main>
  );
}

function DataBadge() {
  return (
    <p className="mt-4 inline-block rounded-lg bg-[var(--surface-2)] px-3 py-2 text-xs text-[var(--text-2)]">
      임시 데이터: 학습용 453명의 교차검증 결과(각 운전자를 그 사람을 학습에 쓰지 않은 모델이 예측). 최종 평가 후 평가용 114명으로 바뀝니다.
    </p>
  );
}
