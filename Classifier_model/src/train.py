import os
import logging

import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier, ExtraTreesClassifier, GradientBoostingClassifier
from sklearn.svm import SVC
from sklearn.model_selection import GroupShuffleSplit, RandomizedSearchCV, GroupKFold
from sklearn.metrics import f1_score, roc_auc_score, accuracy_score, classification_report
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler, LabelEncoder
from xgboost import XGBClassifier

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")

METADATA_COLS = {"track_id", "artist_id", "album_id", "listens_per_day", "listened_total", "log_listened_total", "days_since_upload", "label", "releasedate", "release_date", "is_latest_cohort"}


def load_clean_features(path: str = "data/features.csv"):
    df = pd.read_csv(path)
    drop_cols = [c for c in METADATA_COLS if c in df.columns]
    X = df.drop(columns=drop_cols)
    y = df["label"]
    groups = df["artist_id"]
    logging.info(f"X shape: {X.shape}, unique artists: {groups.nunique()}")
    return X, y, groups


def verify_group_isolation(train_idx, test_idx, groups: pd.Series) -> None:
    train_artists = set(groups.iloc[train_idx])
    test_artists = set(groups.iloc[test_idx])
    overlap = train_artists & test_artists
    assert len(overlap) == 0, f"Artist leakage detected: {len(overlap)} artists in both splits"


def run_grouped_cv(
    X: pd.DataFrame,
    y: pd.Series,
    groups: pd.Series,
    models: dict,
    n_splits: int = 5,
    test_size: float = 0.2,
    random_state: int = 42,
) -> pd.DataFrame:
    gss = GroupShuffleSplit(n_splits=n_splits, test_size=test_size, random_state=random_state)
    results = []

    for model_name, model in models.items():
        logging.info(f"Running CV for {model_name}...")
        for fold, (train_idx, test_idx) in enumerate(gss.split(X, y, groups=groups)):
            verify_group_isolation(train_idx, test_idx, groups)

            X_tr, X_te = X.iloc[train_idx], X.iloc[test_idx]
            y_tr, y_te = y.iloc[train_idx], y.iloc[test_idx]

            import copy
            m = copy.deepcopy(model)
            m.fit(X_tr, y_tr)

            for split_name, X_s, y_s in [("train", X_tr, y_tr), ("test", X_te, y_te)]:
                preds = m.predict(X_s)
                proba = m.predict_proba(X_s)[:, 1]
                results.append({
                    "model": model_name,
                    "fold": fold,
                    "split": split_name,
                    "accuracy": round(accuracy_score(y_s, preds), 4),
                    "f1": round(f1_score(y_s, preds), 4),
                    "roc_auc": round(roc_auc_score(y_s, proba), 4),
                })

    return pd.DataFrame(results)


def train_final_model(X: pd.DataFrame, y: pd.Series, groups: pd.Series, model):
    import copy
    gss = GroupShuffleSplit(n_splits=1, test_size=0.2, random_state=42)
    train_idx, test_idx = next(gss.split(X, y, groups=groups))
    verify_group_isolation(train_idx, test_idx, groups)

    X_tr, X_te = X.iloc[train_idx], X.iloc[test_idx]
    y_tr = y.iloc[train_idx]

    m = copy.deepcopy(model)
    m.fit(X_tr, y_tr)
    logging.info(f"Final model trained: {type(m).__name__}, test size: {len(X_te)}")
    return m, X_te, y.iloc[test_idx]


def run_shap_analysis(model, X_test: pd.DataFrame, out_path: str = "results/feature_importance.png") -> None:
    import shap

    os.makedirs(os.path.dirname(out_path) if os.path.dirname(out_path) else ".", exist_ok=True)

    clf = model.named_steps["clf"] if hasattr(model, "named_steps") else model
    X_input = model.named_steps["scaler"].transform(X_test) if hasattr(model, "named_steps") else X_test
    if not isinstance(X_input, pd.DataFrame):
        X_input = pd.DataFrame(X_input, columns=X_test.columns)

    if hasattr(clf, "feature_importances_"):
        explainer = shap.TreeExplainer(clf)
        shap_values = explainer.shap_values(X_input)
        if isinstance(shap_values, list):
            shap_values = shap_values[1]
    else:
        explainer = shap.LinearExplainer(clf, X_input)
        shap_values = explainer.shap_values(X_input)

    fig, axes = plt.subplots(1, 2, figsize=(20, 8))

    plt.sca(axes[0])
    shap.summary_plot(shap_values, X_input, plot_type="dot", show=False, max_display=20)
    axes[0].set_title("SHAP Beeswarm — Feature Impact on Popularity")

    plt.sca(axes[1])
    shap.summary_plot(shap_values, X_input, plot_type="bar", show=False, max_display=20)
    axes[1].set_title("SHAP Mean |Value| — Feature Importance Rank")

    plt.tight_layout()
    plt.savefig(out_path, dpi=150, bbox_inches="tight")
    plt.close()
    logging.info(f"SHAP plot saved to {out_path}")


def contamination_experiment(
    features_csv: str = "data/features.csv",
    metadata_csv: str = "data/metadata.csv",
) -> None:
    print("\n" + "=" * 60)
    print("PHASE 3: CONTAMINATION EXPERIMENT (results NOT primary)")
    print("=" * 60)

    feats = pd.read_csv(features_csv)
    meta = pd.read_csv(metadata_csv)[["id", "album_id"]]
    meta = meta.rename(columns={"id": "track_id"})
    merged = feats.merge(meta, on="track_id", how="left")

    le_artist = LabelEncoder()
    le_album = LabelEncoder()
    merged["artist_id_enc"] = le_artist.fit_transform(merged["artist_id"].astype(str))
    merged["album_id_enc"] = le_album.fit_transform(merged["album_id"].astype(str))

    drop_cols = [c for c in METADATA_COLS if c in merged.columns] + ["album_id"]
    X_cont = merged.drop(columns=drop_cols)
    X_cont["artist_id_enc"] = merged["artist_id_enc"]
    X_cont["album_id_enc"] = merged["album_id_enc"]

    y = merged["label"]
    groups = merged["artist_id"]

    model = XGBClassifier(n_estimators=300, max_depth=6, learning_rate=0.05, random_state=42, eval_metric="logloss")
    results = run_grouped_cv(X_cont, y, groups, {"XGB_contaminated": model}, n_splits=5)

    summary = results[results["split"] == "test"].groupby("model")[["f1", "roc_auc"]].mean().round(3)
    print("\nContaminated model (with artist_id + album_id) test metrics:")
    print(summary.to_string())
    print("\nCompare against audio-only results to quantify the 'artist fame effect'.")
    print("=" * 60 + "\n")


def print_model_report(name: str, model, X_test: pd.DataFrame, y_test: pd.Series) -> None:
    preds = model.predict(X_test)
    sep = "=" * 54
    print(f"\n{sep}")
    print(name)
    print(sep)
    print(f"Accuracy: {accuracy_score(y_test, preds):.4f}")
    print(classification_report(y_test, preds, target_names=["Not Popular", "Popular"]))


def build_models() -> dict:
    return {
        "LogReg": Pipeline([
            ("scaler", StandardScaler()),
            ("clf", LogisticRegression(max_iter=1000, C=1.0, random_state=42)),
        ]),
        "SVM": Pipeline([
            ("scaler", StandardScaler()),
            ("clf", SVC(kernel="rbf", probability=True, random_state=42)),
        ]),
        "RF": RandomForestClassifier(n_estimators=300, max_depth=None, random_state=42, n_jobs=-1),
        "ExtraTrees": ExtraTreesClassifier(n_estimators=300, random_state=42, n_jobs=-1),
        "XGB": XGBClassifier(
            n_estimators=300, max_depth=6, learning_rate=0.05,
            random_state=42, eval_metric="logloss", n_jobs=-1,
        ),
    }


TUNE_PARAM_GRIDS = {
    "LogReg": {"clf__C": [0.01, 0.1, 1.0, 10.0], "clf__penalty": ["l1", "l2"], "clf__solver": ["liblinear"]},
    "SVM": {"clf__C": [0.1, 1.0, 10.0], "clf__gamma": ["scale", "auto"]},
    "RF": {"n_estimators": [100, 300, 500], "max_depth": [None, 10, 20], "min_samples_split": [2, 5]},
    "ExtraTrees": {"n_estimators": [100, 300, 500], "max_depth": [None, 10, 20], "min_samples_split": [2, 5]},
    "XGB": {"n_estimators": [100, 300], "max_depth": [4, 6, 8], "learning_rate": [0.01, 0.05, 0.1], "subsample": [0.8, 1.0]},
}


def tune_model(name: str, model, X_tr: pd.DataFrame, y_tr: pd.Series, groups_tr: pd.Series, n_iter: int = 20) -> object:
    param_grid = TUNE_PARAM_GRIDS.get(name)
    if not param_grid:
        logging.info(f"No tuning grid for {name}, skipping.")
        return model

    cv = GroupKFold(n_splits=3)
    search = RandomizedSearchCV(
        model, param_grid,
        n_iter=n_iter, scoring="roc_auc", cv=cv,
        random_state=42, n_jobs=-1, refit=True,
    )
    search.fit(X_tr, y_tr, groups=groups_tr)
    logging.info(f"[{name}] Best params: {search.best_params_} | CV ROC-AUC: {search.best_score_:.4f}")
    return search.best_estimator_


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="Train trend prediction models on audio features.")
    parser.add_argument("--features", default="data/features_enriched.csv", help="Path to features CSV")
    parser.add_argument("--metadata", default="data/metadata.csv", help="Path to metadata CSV")
    parser.add_argument("--results-dir", default="results", help="Directory to save outputs")
    parser.add_argument("--n-splits", type=int, default=5, help="Number of CV splits")
    parser.add_argument("--tune", action="store_true", help="Run hyperparameter tuning on --tune-model")
    parser.add_argument("--tune-model", nargs="+", default=["ExtraTrees", "XGB"], choices=["LogReg", "SVM", "RF", "ExtraTrees", "XGB"], help="Which model(s) to tune (default: ExtraTrees XGB)")
    parser.add_argument("--skip-shap", action="store_true", help="Skip SHAP analysis")
    parser.add_argument("--skip-contamination", action="store_true", help="Skip contamination experiment")
    args = parser.parse_args()

    os.makedirs(args.results_dir, exist_ok=True)

    X, y, groups = load_clean_features(args.features)
    models = build_models()

    display_names = {
        "LogReg": "LOGISTIC REGRESSION (Baseline)",
        "SVM": "SUPPORT VECTOR MACHINE",
        "RF": "RANDOM FOREST CLASSIFIER",
        "ExtraTrees": "EXTRA TREES CLASSIFIER",
        "XGB": "XGBOOST CLASSIFIER",
    }

    # Single hold-out split for per-model classification reports
    import copy
    gss_single = GroupShuffleSplit(n_splits=1, test_size=0.2, random_state=42)
    train_idx, test_idx = next(gss_single.split(X, y, groups=groups))
    X_tr, X_te = X.iloc[train_idx], X.iloc[test_idx]
    y_tr, y_te = y.iloc[train_idx], y.iloc[test_idx]

    trained_models = {}
    for key, model in models.items():
        m = copy.deepcopy(model)
        if args.tune and key in args.tune_model:
            logging.info(f"Tuning {key}...")
            m = tune_model(key, m, X_tr, y_tr, groups.iloc[train_idx])
        else:
            m.fit(X_tr, y_tr)
        trained_models[key] = m
        print_model_report(display_names[key], m, X_te, y_te)

    # Full grouped CV for mean ± std
    logging.info("Running grouped cross-validation...")
    cv_results = run_grouped_cv(X, y, groups, models, n_splits=args.n_splits)

    cv_path = os.path.join(args.results_dir, "cv_results.csv")
    cv_results.to_csv(cv_path, index=False)

    test_cv = cv_results[cv_results["split"] == "test"]
    cv_summary = test_cv.groupby("model")["accuracy"].agg(["mean", "std"])

    sep = "=" * 54
    print(f"\n{sep}")
    print(f"CROSS VALIDATION ({args.n_splits}-Fold)")
    print(sep)
    for key, label in display_names.items():
        row = cv_summary.loc[key]
        short = label.split(" (")[0].title()
        print(f"{short + ':':<28} {row['mean']:.4f} (+/- {row['std']:.4f})")

    best_key = args.tune_model[0] if args.tune else "XGB"
    logging.info(f"Training final {best_key} model...")
    final_model, X_test, y_test = train_final_model(X, y, groups, trained_models[best_key])

    if not args.skip_shap:
        shap_path = os.path.join(args.results_dir, "feature_importance.png")
        run_shap_analysis(final_model, X_test, out_path=shap_path)

    if not args.skip_contamination:
        contamination_experiment(features_csv=args.features, metadata_csv=args.metadata)
