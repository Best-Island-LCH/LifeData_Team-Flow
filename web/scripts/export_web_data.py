"""웹 시뮬레이터용 데이터 만들기.

저장소 루트(Team-Flow)에서 실행한다.
    python web/scripts/export_web_data.py            # 1단계: 학습용 조각 밖 예측(OOF)
    python web/scripts/export_web_data.py --source test   # 2단계: 최종 평가 뒤에만 사용

결과: web/public/data/drivers.json

- 모델: Model_Comparison.ipynb에서 고른 랜덤포레스트(상호작용 컬럼 없음, 109개 컬럼).
- oof : 학습용 453명의 각 행을 "그 사람을 학습에 쓰지 않은 모델"(같은 5조각)이 예측한 점수.
        설정을 고를 때 쓴 조각이라 점수가 조금 낙관적이다. 화면에 '임시 데이터'로 표시한다.
- test: 학습용 전체로 다시 학습하고 평가용 114명을 예측한다. 최종 평가(노션 8번)를 끝낸 뒤에만 쓴다.
"""
import argparse
import json
from datetime import date
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier

RF_PARAMS = dict(n_estimators=300, max_depth=20, max_features=0.3, min_samples_leaf=10,
                 n_jobs=-1, random_state=42)
REGULAR = ["1~3", "4~8", "gt8"]            # baseline B: 월 1회 이상 방문
AGE = ["below21", "21", "26", "31", "36", "41", "46", "50plus"]
EXPIRATION = ["2h", "1d"]
ONEHOT = ["destination", "passanger", "weather", "time", "coupon", "gender", "match_freq"]
OUT = Path("web/public/data/drivers.json")


def load(name):
    df = pd.read_csv(f"prep/{name}.csv", encoding="utf-8-sig")
    return df.drop(columns=["Y", "profile_id"]), df["Y"].values, df["profile_id"].values


def decode(X):
    """원핫·순서형 컬럼을 사람이 읽는 값으로 되돌린다."""
    out = pd.DataFrame(index=X.index)
    for col in ONEHOT:
        cols = [c for c in X.columns if c.startswith(col + "_")]
        assert (X[cols].sum(axis=1) == 1).all(), f"{col} 원핫이 행마다 하나가 아니다"
        out[col] = X[cols].idxmax(axis=1).str[len(col) + 1:]
    out["age"] = X["age"].map(dict(enumerate(AGE)))
    out["expiration"] = X["expiration"].map(dict(enumerate(EXPIRATION)))
    for col in ["temperature", "distance", "direction_same", "has_children"]:
        out[col] = X[col].astype(int)
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--source", choices=["oof", "test"], default="oof")
    args = ap.parse_args()

    X, y, pid = load("group_train")
    if args.source == "oof":
        fold_file = pd.read_csv("prep/cv_folds.csv", encoding="utf-8-sig")
        assert (fold_file["profile_id"].values == pid).all(), "cv_folds.csv 행 순서가 다르다"
        fold = fold_file["fold"].values
        score = np.zeros(len(y))
        for k in np.unique(fold):
            model = RandomForestClassifier(**RF_PARAMS).fit(X[fold != k], y[fold != k])
            score[fold == k] = model.predict_proba(X[fold == k])[:, 1]
        Xs, ys, pids = X, y, pid
        label = "학습용 교차검증 (조각 밖 예측, 임시)"
    else:
        print("주의: 평가용 데이터를 사용한다. 최종 평가를 끝낸 뒤에만 실행할 것.")
        model = RandomForestClassifier(**RF_PARAMS).fit(X, y)
        Xs, ys, pids = load("group_test")
        score = model.predict_proba(Xs)[:, 1]
        label = "평가용 114명 (최종 평가)"

    d = decode(Xs)
    d["regular"] = d["match_freq"].isin(REGULAR).astype(int)
    d["score"] = np.round(score, 4)
    d["y"] = ys
    d["pid"] = pids

    # 컬럼 방향으로 저장하고, 문자열 컬럼은 범주 번호로 줄인다(파일 크기 절약)
    cats, cols = {}, {}
    for c in d.columns:
        if d[c].dtype == object:
            cat = pd.Categorical(d[c])
            cats[c] = [str(v) for v in cat.categories]
            cols[c] = cat.codes.tolist()
        else:
            cols[c] = d[c].tolist()

    payload = {
        "meta": {
            "source": args.source, "label": label, "generated": str(date.today()),
            "rows": int(len(d)), "people": int(pd.Series(pids).nunique()),
            "model": "RandomForestClassifier " + ", ".join(f"{k}={v}" for k, v in RF_PARAMS.items()
                                                          if k not in ("n_jobs", "random_state")),
            "baseline_b": "match_freq in " + "/".join(REGULAR),
        },
        "categories": cats,
        "columns": cols,
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"저장: {OUT}  ({len(d)}행, {payload['meta']['people']}명, {OUT.stat().st_size / 1024:.0f} KB)")

    # 확인용: 노트북 결과와 같은 숫자가 나오는지 (같은 발송량 정밀도, 전체)
    rate = d["regular"].mean()
    n = int(round(len(d) * rate))
    top = np.argsort(-score, kind="stable")[:n]
    print(f"baseline B 발송 {rate * 100:.1f}% · 정밀도 {ys[d['regular'] == 1].mean() * 100:.1f}%"
          f"  |  모델 같은 발송량 정밀도 {ys[top].mean() * 100:.1f}%")


if __name__ == "__main__":
    main()
