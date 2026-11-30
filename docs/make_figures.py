"""README 실험 결과 차트. 저장소 루트에서 실행: python docs/make_figures.py  (results/*.csv -> docs/figures/*.png)
   Model_Comparison.ipynb까지 실행해 results/ 파일이 있어야 한다. 한글 글꼴은 Windows의 맑은 고딕을 쓴다."""
from pathlib import Path
import numpy as np
import pandas as pd
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib import font_manager

font_manager.fontManager.addfont("C:/Windows/Fonts/malgun.ttf")
font_manager.fontManager.addfont("C:/Windows/Fonts/malgunbd.ttf")
plt.rcParams.update({
    "font.family": "Malgun Gothic", "axes.unicode_minus": False,
    "font.size": 11, "axes.edgecolor": "#cccccc", "axes.linewidth": 0.8,
    "axes.labelcolor": "#666666", "xtick.color": "#666666", "ytick.color": "#666666",
    "axes.spines.top": False, "axes.spines.right": False,
    "axes.grid": True, "grid.color": "#ececec", "grid.linewidth": 0.8,
    "axes.axisbelow": True, "figure.dpi": 100, "savefig.dpi": 200,
    "savefig.bbox": "tight", "savefig.facecolor": "#ffffff",
})
TXT, TXT2 = "#191919", "#666666"
C = {"랜덤포레스트": "#257de0", "로지스틱 회귀": "#f47230", "의사결정나무": "#00b894",
     "baseline A": "#c4c4c4", "baseline B": "#7a7a7a"}
OUT = Path("docs/figures"); OUT.mkdir(parents=True, exist_ok=True)
R = Path("results")
enc = "utf-8-sig"
base = pd.read_csv(R / "baseline_results.csv", encoding=enc)
base_c = pd.read_csv(R / "baseline_by_coupon.csv", encoding=enc)
dflt = pd.read_csv(R / "model_results.csv", encoding=enc)
tuned = pd.read_csv(R / "tuned_results.csv", encoding=enc)
shop = pd.read_csv(R / "tuned_by_coupon.csv", encoding=enc).set_index("쿠폰")
MET = "같은 발송량 정밀도"
MODELS = ["의사결정나무", "로지스틱 회귀", "랜덤포레스트"]
COUPON_KO = {"Bar": "바", "Carry out & Take away": "테이크아웃", "Coffee House": "커피숍",
             "Restaurant(20-50)": "중가 식당", "Restaurant(<20)": "저가 식당"}

def title(ax, t, sub=None):
    ax.set_title(t, loc="left", fontsize=14, fontweight="bold", color=TXT, pad=24 if sub else 10)
    if sub:
        ax.text(0, 1.02, sub, transform=ax.transAxes, fontsize=10.5, color=TXT2, va="bottom")

# ---------- 1. 전체 결과 ----------
bA = base[base.baseline.str.startswith("baseline A")]["정밀도"]
bB = base[base.baseline.str.startswith("baseline B")]["정밀도"]
rows = [("baseline A 전부 발송", bA, C["baseline A"]), ("baseline B 단골 규칙", bB, C["baseline B"])]
for m in MODELS:
    v = tuned[(tuned.모델 == m) & (tuned.입력 == "상호작용 없음")][MET]
    rows.append((f"{m} (조정)", v, C[m]))
fig, ax = plt.subplots(figsize=(9, 4.2))
for i, (name, v, col) in enumerate(rows):
    m, lo, hi = v.mean() * 100, v.min() * 100, v.max() * 100
    ax.barh(i, m, height=0.56, color=col, edgecolor="white", linewidth=2)
    ax.plot([lo, hi], [i, i], color=TXT, lw=1.2, alpha=.55)
    for x in (lo, hi):
        ax.plot([x, x], [i - .12, i + .12], color=TXT, lw=1.2, alpha=.55)
    ax.text(hi + 0.6, i, f"{m:.1f}%", va="center", fontsize=11.5, color=TXT,
            fontweight="bold" if name.startswith("랜덤") else "normal")
ax.axvline(bB.mean() * 100, color=C["baseline B"], ls=(0, (4, 3)), lw=1.2)
ax.text(bB.mean() * 100 + 0.3, 1.5, "← 넘어야 할 선 68.3% (baseline B)", color=TXT2, fontsize=9.5, va="center")
ax.set_yticks(range(len(rows)), [r[0] for r in rows], color=TXT)
ax.invert_yaxis(); ax.set_xlim(50, 82); ax.grid(axis="y", visible=False)
ax.set_xlabel("같은 발송량 정밀도 (%)  ·  막대 = 5조각 평균, 가는 선 = 조각별 최소~최대")
title(ax, "같은 양을 보냈을 때, 랜덤포레스트가 가장 많이 수락을 얻는다",
      "알림 수를 baseline B와 같게(56.6%) 맞추고 정밀도 비교 · baseline A·B는 각자 발송한 양 기준")
fig.savefig(OUT / "1_overview.png"); plt.close(fig)

# ---------- 2. 조각별 ----------
fig, ax = plt.subplots(figsize=(9, 4.4))
folds = np.arange(5)
for m in MODELS:
    v = tuned[(tuned.모델 == m) & (tuned.입력 == "상호작용 없음")].sort_values("조각")[MET].values * 100
    ax.plot(folds, v, color=C[m], lw=2, marker="o", ms=8, mec="white", mew=2, label=m)
    ax.text(4.12, v[-1], m, color=TXT, va="center", fontsize=10.5)
rate = (base[base.baseline.str.startswith("baseline A")].sort_values("조각")["정확도"].values * 100)
ax.set_xticks(folds, [f"조각 {k}\n(수락률 {r:.1f}%)" for k, r in zip(folds, rate)])
ax.set_xlim(-0.3, 4.9); ax.set_ylabel("같은 발송량 정밀도 (%)"); ax.grid(axis="x", visible=False)
ax.set_ylim(68, 78)
title(ax, "다섯 조각 모두에서 랜덤포레스트가 1위다",
      "조각마다 점수가 함께 오르내린다(4~6%p) · 로지스틱과 나무는 조각마다 순위가 바뀐다 · 조정한 설정, 109개 컬럼")
fig.savefig(OUT / "2_folds.png"); plt.close(fig)

# ---------- 3. 상호작용 효과 ----------
def effect(df):
    out = {}
    for m in MODELS:
        a = df[(df.모델 == m) & (df.입력 == "확정+실험 후보")].sort_values("조각")[MET].values
        b = df[(df.모델 == m) & (df.입력 == "상호작용 없음")].sort_values("조각")[MET].values
        d = (a - b) * 100
        out[m] = (d.mean(), int((d > 0).sum()))
    return out
e0, e1 = effect(dflt), effect(tuned)
fig, ax = plt.subplots(figsize=(9, 4.2))
x = np.arange(len(MODELS)); w = 0.34
for j, (lab, e, col) in enumerate([("기본 설정", e0, "#9fc4ee"), ("조정 후", e1, "#257de0")]):
    vals = [e[m][0] for m in MODELS]
    ax.bar(x + (j - .5) * w, vals, width=w - 0.03, color=col, label=lab, edgecolor="white", linewidth=2)
    for xi, m in zip(x, MODELS):
        v, wins = e[m]
        ax.text(xi + (j - .5) * w, v + (0.04 if v >= 0 else -0.04), f"{v:+.2f}%p\n({wins}/5)",
                ha="center", va="bottom" if v >= 0 else "top", fontsize=9.5, color=TXT)
ax.axhline(0, color="#999999", lw=1)
ax.set_xticks(x, MODELS, color=TXT); ax.set_ylim(-0.75, 1.15); ax.grid(axis="x", visible=False)
ax.set_ylabel("상호작용 컬럼을 넣었을 때 변화 (%p)")
ax.legend(frameon=False, loc="upper right")
title(ax, "상호작용 컬럼의 효과는 조정 후 사라졌다",
      "'확정+실험 후보'(154개 컬럼) - '상호작용 없음'(109개 컬럼) · 괄호 = 5조각 중 이긴 수")
fig.savefig(OUT / "3_interaction.png"); plt.close(fig)

# ---------- 4. baseline 업종별 ----------
order = ["Bar", "Coffee House", "Restaurant(20-50)", "Restaurant(<20)", "Carry out & Take away"]
fig, ax = plt.subplots(figsize=(9, 4.2))
x = np.arange(len(order)); w = 0.36
for j, (key, lab) in enumerate([("baseline A", "baseline A 전부 발송"), ("baseline B", "baseline B 단골 규칙")]):
    sub = base_c[base_c.baseline.str.startswith(key)].set_index("쿠폰").loc[order, "정확도(%)"]
    ax.bar(x + (j - .5) * w, sub.values, width=w - 0.03, color=C[key], label=lab, edgecolor="white", linewidth=2)
    for xi, v in zip(x, sub.values):
        ax.text(xi + (j - .5) * w, v + 0.8, f"{v:.1f}", ha="center", fontsize=9.5, color=TXT)
ax.set_xticks(x, [COUPON_KO[c] for c in order], color=TXT); ax.set_ylim(0, 85)
ax.set_ylabel("정확도 (%)"); ax.grid(axis="x", visible=False); ax.legend(frameon=False, loc="upper left", ncol=2)
title(ax, "업종마다 잘 맞는 규칙이 다르다",
      "바·커피숍·중가 식당은 단골 규칙이, 저가 식당·테이크아웃은 전부 발송이 더 정확하다")
fig.savefig(OUT / "4_baseline_coupon.png"); plt.close(fig)

# ---------- 5. 사장님 입장 ----------
order5 = ["Bar", "Coffee House", "Restaurant(20-50)", "Restaurant(<20)", "Carry out & Take away"]
series = [("baseline B 단골 규칙", shop.loc[order5, "baseline B 정밀도"], C["baseline B"]),
          ("로지스틱 회귀", shop.loc[order5, "로지스틱 회귀 | 상호작용 없음"], C["로지스틱 회귀"]),
          ("랜덤포레스트", shop.loc[order5, "랜덤포레스트 | 상호작용 없음"], C["랜덤포레스트"])]
fig, ax = plt.subplots(figsize=(9.5, 4.4))
x = np.arange(len(order5)); w = 0.27
for j, (lab, v, col) in enumerate(series):
    ax.bar(x + (j - 1) * w, v.values, width=w - 0.03, color=col, label=lab, edgecolor="white", linewidth=2)
    for xi, val in zip(x, v.values):
        ax.text(xi + (j - 1) * w, val + 0.7, f"{val:.1f}", ha="center", fontsize=9, color=TXT)
rates = shop.loc[order5, "baseline B 발송률"].values
ax.set_xticks(x, [f"{COUPON_KO[c]}\n(발송 {r:.0f}%)" for c, r in zip(order5, rates)], color=TXT)
ax.set_ylim(40, 85); ax.set_ylabel("정밀도 (%)"); ax.grid(axis="x", visible=False)
ax.legend(frameon=False, loc="upper left", ncol=3)
title(ax, "사장님 입장(업종 고정)에서도 랜덤포레스트가 단골 규칙보다 낫다",
      "업종마다 baseline B와 같은 수의 알림을 보냈을 때 · 중가 식당만 로지스틱이 더 높다")
fig.savefig(OUT / "5_by_coupon.png"); plt.close(fig)
print("saved", sorted(p.name for p in OUT.glob("*.png")))
