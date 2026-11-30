# 작업 현황 및 계획 인수인계 문서 (HANDOFF)

> 작성일: 2026-12-01 (최신화)  
> 목적: 다음 세션에서 AI가 이 파일과 `docs/interaction_experiment_report.md`만 읽고 현재 저장소 상태, 완료된 실험, 합의된 제약을 바로 파악해 이어서 작업할 수 있도록 정리한 문서입니다.

---

## 1. 현재 상황 요약

- **Git 상태**: `main` 브랜치, 원격 최신 커밋 `a53e645` (`README: 실험 결과 섹션 추가 (실험 1~4 설명, 차트 5개)`)
- **기존 팀장님 작업 반영 완료 (`b7fa3c7`, `8821a16`, `a53e645`)**:
  - `Baseline_Model.ipynb`, `Model_Comparison.ipynb`, `README.md`, `docs/make_figures.py`, `docs/figures/*.png` 업로드 완료
  - 선정 모델(현재): **랜덤포레스트** (`n_estimators=300, max_depth=20, max_features=0.3, min_samples_leaf=10`), **상호작용 없음(109개 컬럼)**, 5-fold `같은 발송량 정밀도` **74.1%** (`ROC-AUC 0.769`, baseline B **68.3%**, 발송 비율 **56.6%**)

### 현재 디렉토리 파일 현황
- **원격 반영(tracked)**:
  - `README.md`, `features.py`, `data-cleaning.ipynb`, `data_preprocessing.ipynb`, `Baseline_Model.ipynb`, `Model_Comparison.ipynb`, `docs/make_figures.py`, `docs/figures/*.png`, `data-v1.ipynb`, `고유값.txt`, `.gitignore` (`*.csv` 무시)
- **로컬 신규 작성(untracked)**:
  - `Interaction_Experiment.ipynb`: 팀장님 노트북을 수정하지 않고 상호작용 변수 넣은/뺀 5-fold 비교를 독립 재현·보충 실행한 노트북 (총 11셀, 코드 4셀 실행 출력 포함)
  - `docs/interaction_experiment_report.md`: 팀장님 전달용 상호작용 변수 실험 결과 보고서
  - `HANDOFF.md`: 본 인수인계 문서
- **로컬 데이터/미존재 항목**:
  - `prep/` 폴더: `group_train.csv` (`10,070행 × 111열`), `cv_folds.csv` (`10,070행 × 2열`, 행별 `profile_id` 100% 일치, 폴드별 수락률 `0: 54.7%`, `1: 55.0%`, `2: 54.5%`, `3: 56.7%`, `4: 59.0%`), `group_test.csv` (**절대 미개봉**), `random_train.csv`, `random_test.csv`, `coupon_cleaning.csv`, `in-vehicle-coupon-recommendation.csv`
  - `results/` 폴더: `.gitignore`(`*.csv`)로 커밋되지 않아 현재 로컬에 없음 (`Baseline_Model.ipynb` → `Model_Comparison.ipynb` 실행 시 재생성)
  - `data.md`: `README.md`에서 참조되나 현재 저장소에 없음

---

## 2. 완료된 작업: 상호작용 변수 실험 (`Interaction_Experiment.ipynb`)

팀장님 계획(`core`: 쿠폰×동승자·유효기간, `candidate`: 쿠폰×날씨·거리)에 대해 `Model_Comparison.ipynb`에서 빠져 있던 **조정 후 `확정(core)` vs `확정+실험 후보(core+candidate)`** 비교까지 포함해, **로지스틱 회귀**와 **랜덤포레스트**의 5-fold `같은 발송량 정밀도`(발송 비율 56.6%)를 검증했습니다.

### 조정 후(`GridSearchCV`, 5-fold ROC-AUC 기준) 넣은 버전 − 뺀 버전 비교
| 모델 | 비교 | 평균 차이 | 이긴 조각 | 기준 폴드 변동폭 | 판단 |
|---|---|---:|---:|---:|---|
| 로지스틱 회귀 (`C=0.001`) | `확정 − 없음` (`core`) | +0.30%p | 4 / 5 | 5.28%p | 승수는 충족하나 차이가 변동폭보다 훨씬 작음 |
| 로지스틱 회귀 (`C=0.001`) | `확정+후보 − 확정` (`candidate`) | **−0.16%p** | **1 / 5** | 5.63%p | 성능 하락 (미충족) |
| 로지스틱 회귀 (`C=0.001`) | `확정+후보 − 없음` (전체) | +0.14%p | 2 / 5 | 5.28%p | 미충족 |
| 랜덤포레스트 | `확정 − 없음` (`core`) | +0.05%p | 2 / 5 | 5.02%p | 미충족 |
| 랜덤포레스트 | `확정+후보 − 확정` (`candidate`) | **−0.09%p** | **2 / 5** | 4.76%p | 성능 하락 (미충족) |
| 랜덤포레스트 | `확정+후보 − 없음` (전체) | −0.04%p | 3 / 5 | 5.02%p | 미충족 |

- **결정**: 상호작용 변수(`core`, `candidate`) 모두 **채택하지 않음(109개 원입력 유지)**. 상세 수치는 `docs/interaction_experiment_report.md` 참고.

---

## 3. 합의된 프로젝트 제약 및 보류/제외 사항

1. **기존 팀장님 노트북 무수정**: `Baseline_Model.ipynb`, `Model_Comparison.ipynb`는 직접 수정하지 않고, 필요 시 별도 파일로 분리해 작업합니다.
2. **`prep/group_test.csv` 절대 미접근**: 명시적 요청·승인 전까지 열지 않습니다.
3. **합성데이터 실험 제외**: 계획에서 제외되었습니다.
4. **⑦ 추가 분석 보류**: 무작위 분할 점수 비교, 컬럼별 중요도, `occupation` 재검토, 발송 비율별 정밀도 곡선은 현재 보류 상태입니다(사용자가 명시적으로 요청할 때만 진행).
5. **공통 규칙**:
   - 노트북 마크다운은 **의도 → 관찰 → 결정**(필요 시 한계) 순서로 작성
   - `*.csv` 파일 및 `prep/`, `results/` 산출물은 커밋하지 않기
   - 사용자가 요청한 범위만 수행하고 임의로 추가 단계를 진행하지 않기

---

## 4. 다음 세션 시작 시 진행 순서

1. 저장소 변경 사항 확인 (`git status`, `git pull` 여부 확인)
2. 사용자가 지시한 작업 범위만 확인 후 진행 (`Interaction_Experiment.ipynb` 및 `docs/interaction_experiment_report.md` 기준으로 맥락 이어받기)
3. 위 3번 제약 사항(`group_test.csv` 미접근, 팀장님 노트북 무수정, 합성데이터 제외, 노트북 작성 규칙) 준수
