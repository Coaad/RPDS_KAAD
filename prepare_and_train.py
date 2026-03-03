"""
RPDS – Dataset Preparation & Full Training Pipeline
Handles Tranco top-1M (whitelist) + malicious_phish.csv (URL labels)

HOW TO PLACE YOUR FILES:
  Copy both files into:  rpds\backend\data\raw\
  Required names:
    - malicious_phish.csv    (from Kaggle / your download)
    - tranco_1m.csv          (rename from tranco_KWG3W-1m.csv)

Then run from rpds\ root:
  python prepare_and_train.py
"""
import sys, os, hashlib, json, pathlib, gc

sys.path.insert(0, str(pathlib.Path(__file__).parent / "backend"))

RAW_DIR        = pathlib.Path("backend/data/raw")
PROCESSED_DIR  = pathlib.Path("backend/data/processed")
MODELS_DIR     = pathlib.Path("backend/models")
WHITELIST_PATH = pathlib.Path("backend/data/whitelists/whitelist.txt")

for d in [RAW_DIR, PROCESSED_DIR, MODELS_DIR]:
    d.mkdir(parents=True, exist_ok=True)

phish_dst  = RAW_DIR / "malicious_phish.csv"
tranco_dst = RAW_DIR / "tranco_1m.csv"

# ── Pre-flight check ──────────────────────────────────────────────────────────
missing = []
if not phish_dst.exists():  missing.append(f"  MISSING: {phish_dst.resolve()}")
if not tranco_dst.exists(): missing.append(f"  MISSING: {tranco_dst.resolve()}")

if missing:
    print("\n" + "=" * 62)
    print("  SETUP REQUIRED – Please copy your dataset files:")
    print("=" * 62)
    for m in missing: print(m)
    print()
    print("  Steps (File Explorer):")
    print("    1. Open:  C:\\Users\\asus\\Downloads")
    print("    2. Copy:  malicious_phish.csv")
    print("              tranco_KWG3W-1m.csv")
    print(f"    3. Paste into: {(RAW_DIR).resolve()}")
    print("    4. Rename tranco_KWG3W-1m.csv  →  tranco_1m.csv")
    print()
    print("  Then re-run:  python prepare_and_train.py")
    print("=" * 62)
    sys.exit(1)

print("=" * 60)
print(f"STEP 0 – Files found in data/raw/")
print(f"  malicious_phish.csv  {phish_dst.stat().st_size/1e6:.1f} MB")
print(f"  tranco_1m.csv        {tranco_dst.stat().st_size/1e6:.1f} MB")
print("=" * 60)

# ── Step 1: Build whitelist from Tranco top-100k ───────────────────────────────
import tldextract

print("\n" + "=" * 60)
print("STEP 1 – Building whitelist from Tranco top-100k")
print("=" * 60)

whitelist_domains = set()
TOP_N = 100_000

with open(tranco_dst, encoding="utf-8", errors="replace") as f:
    for i, line in enumerate(f):
        if i >= TOP_N:
            break
        line = line.strip()
        if not line:
            continue
        parts = line.split(",")
        domain = parts[-1].strip().lower() if len(parts) >= 2 else parts[0].strip().lower()
        if domain:
            whitelist_domains.add(domain)

# Merge with existing whitelist
if WHITELIST_PATH.exists():
    existing = {l.strip().lower() for l in WHITELIST_PATH.read_text(encoding="utf-8").splitlines()
                if l.strip() and not l.startswith("#")}
    whitelist_domains.update(existing)

with open(WHITELIST_PATH, "w", encoding="utf-8") as f:
    f.write("# RPDS Whitelist – Tranco top-100k + manual entries\n")
    for d in sorted(whitelist_domains):
        f.write(d + "\n")

print(f"  Whitelist written: {len(whitelist_domains):,} domains → {WHITELIST_PATH}")

# ── Step 2: Parse malicious_phish.csv ─────────────────────────────────────────
import pandas as pd, numpy as np

print("\n" + "=" * 60)
print("STEP 2 – Loading & cleaning malicious_phish.csv")
print("=" * 60)

df_raw = pd.read_csv(phish_dst, encoding="utf-8", on_bad_lines="skip")
print(f"  Raw shape: {df_raw.shape}")
print(f"  Columns:   {list(df_raw.columns)}")
print(f"  Value counts:\n{df_raw.iloc[:, -1].value_counts()}")

# Detect url column and label column
url_col   = df_raw.columns[0]   # first column is always URL
label_col = df_raw.columns[-1]  # last column is the label

# Normalize labels:
#   malicious_phish.csv uses: 'benign', 'phishing', 'defacement', 'malware'
def normalize_label(v) -> int:
    s = str(v).strip().lower()
    if s == "benign":
        return 0
    return 1  # phishing / malware / defacement = threat

df = pd.DataFrame()
df["url"]   = df_raw[url_col].astype(str).str.strip()
df["label"] = df_raw[label_col].apply(normalize_label)
df = df[df["url"].str.len() > 5]

# Drop duplicate URLs
df["_hash"] = df["url"].apply(lambda u: hashlib.md5(u.lower().encode()).hexdigest())
df = df.drop_duplicates(subset=["_hash"]).drop(columns=["_hash"])
df = df.reset_index(drop=True)

print(f"\n  After cleaning: {len(df):,} samples")
print(f"  Phishing (1): {df['label'].sum():,}  Benign (0): {(df['label']==0).sum():,}")

# ── Step 3: Augment benign URLs from Tranco ───────────────────────────────────
print("\n" + "=" * 60)
print("STEP 3 – Augmenting benign URLs from Tranco")
print("=" * 60)

n_phishing = int(df["label"].sum())
n_benign_existing = int((df["label"] == 0).sum())
n_needed = max(0, n_phishing - n_benign_existing)

tranco_benign = []
with open(tranco_dst, encoding="utf-8", errors="replace") as f:
    for i, line in enumerate(f):
        if len(tranco_benign) >= n_needed + 20000:
            break
        line = line.strip()
        if not line:
            continue
        parts = line.split(",")
        domain = parts[-1].strip().lower() if len(parts) >= 2 else parts[0].strip().lower()
        if domain:
            tranco_benign.append(f"http://{domain}")

print(f"  Adding {min(n_needed, len(tranco_benign)):,} benign URLs from Tranco")

if n_needed > 0 and tranco_benign:
    tranco_df = pd.DataFrame({
        "url":   tranco_benign[:n_needed],
        "label": [0] * min(n_needed, len(tranco_benign))
    })
    df = pd.concat([df, tranco_df], ignore_index=True).sample(frac=1, random_state=42).reset_index(drop=True)

print(f"  Final balanced dataset: {len(df):,} samples")
print(f"  Phishing (1): {df['label'].sum():,}  Benign (0): {(df['label']==0).sum():,}")

# ── Step 4: Train/Test split ──────────────────────────────────────────────────
from sklearn.model_selection import train_test_split

print("\n" + "=" * 60)
print("STEP 4 – Stratified train / test split (85/15)")
print("=" * 60)

train_df, test_df = train_test_split(df, test_size=0.15, stratify=df["label"], random_state=42)
train_df.to_csv(PROCESSED_DIR / "train.csv", index=False)
test_df.to_csv(PROCESSED_DIR  / "test.csv",  index=False)
print(f"  Train: {len(train_df):,}  Test: {len(test_df):,}")

# ── Step 5: Train Tree Model (skip if already trained) ───────────────────────
import joblib
from sklearn.model_selection import cross_val_score
from sklearn.metrics import roc_auc_score, classification_report

print("\n" + "=" * 60)
print("STEP 5 – Training Tree Model (LightGBM)")
print("=" * 60)
from feature_extractor import extract_features

def extract_batch(urls, label=""):
    feats = []
    for i, url in enumerate(urls):
        if i % 10000 == 0 and i > 0:
            print(f"    {label}: {i:,}/{len(urls):,} features extracted...", flush=True)
        try:
            feats.append(extract_features(url).to_feature_vector())
        except Exception:
            feats.append([0.0] * 9)
    return np.array(feats, dtype=np.float32)

tree_pkl = MODELS_DIR / "tree_model.pkl"
if tree_pkl.exists():
    print(f"  [SKIP] tree_model.pkl already exists — loading existing model.")
    model     = joblib.load(tree_pkl)
    meta      = json.loads((MODELS_DIR / "tree_meta.json").read_text())
    print(f"  Model: {meta.get('model_type')}  CV AUC: {meta.get('cv_auc_mean')}")
else:
    print("  Extracting train features...", flush=True)
    X_train = extract_batch(train_df["url"].tolist(), "train")
    y_train = train_df["label"].values
    print("  Extracting test features...", flush=True)
    X_test  = extract_batch(test_df["url"].tolist(), "test")
    y_test  = test_df["label"].values

    try:
        import lightgbm as lgb
        model = lgb.LGBMClassifier(
            n_estimators=800, learning_rate=0.05, num_leaves=127,
            max_depth=10, min_child_samples=20, subsample=0.8,
            colsample_bytree=0.8, reg_alpha=0.1, reg_lambda=0.1,
            n_jobs=-1, verbose=-1, random_state=42,
        )
        model_type = "LightGBM"
    except ImportError:
        from sklearn.ensemble import RandomForestClassifier
        model = RandomForestClassifier(n_estimators=500, max_depth=15, min_samples_leaf=5, n_jobs=-1, random_state=42)
        model_type = "RandomForest"

    print(f"  Running 5-fold CV ({model_type})...", flush=True)
    cv_scores = cross_val_score(model, X_train, y_train, cv=5, scoring="roc_auc", n_jobs=-1)
    print(f"  CV AUC: {cv_scores.mean():.4f} ± {cv_scores.std():.4f}")
    print("  Final fit on full train set...", flush=True)
    model.fit(X_train, y_train)
    tree_proba = model.predict_proba(X_test)[:, 1]
    tree_auc   = roc_auc_score(y_test, tree_proba)
    print(f"  Test AUC: {tree_auc:.4f}")
    print(classification_report(y_test, (tree_proba >= 0.5).astype(int), target_names=["Benign", "Phishing"]))
    joblib.dump(model, tree_pkl)
    print(f"  Saved → {tree_pkl}")
    (MODELS_DIR / "tree_meta.json").write_text(json.dumps({
        "model_type": model_type, "cv_auc_mean": round(float(cv_scores.mean()), 4),
        "test_auc": round(float(tree_auc), 4)
    }, indent=2))
    del X_train, X_test, y_train, y_test
    gc.collect()

# ── Step 6: Train CNN ─────────────────────────────────────────────────────────
print("\n" + "=" * 60)
print("STEP 6 – Training Char-CNN")
print("=" * 60)

try:
    import torch
    import torch.nn as nn
    from torch.utils.data import DataLoader, Dataset
    from engines.cnn_engine import CharCNN, tokenize_url

    class URLDataset(Dataset):
        def __init__(self, urls, labels):
            self.tokens = [tokenize_url(u) for u in urls]
            self.labels = labels
        def __len__(self): return len(self.labels)
        def __getitem__(self, i):
            return (torch.tensor(self.tokens[i], dtype=torch.long),
                    torch.tensor(self.labels[i], dtype=torch.float32))

    class FocalLoss(nn.Module):
        def __init__(self, alpha=0.25, gamma=2.0):
            super().__init__(); self.alpha=alpha; self.gamma=gamma
        def forward(self, p, t):
            bce = nn.functional.binary_cross_entropy(p, t, reduction="none")
            pt = torch.exp(-bce)
            return (self.alpha * (1-pt)**self.gamma * bce).mean()

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print(f"  Device: {device}")

    # ── Cap CNN dataset at 50k samples (25k per class) for CPU tractability ──
    CNN_CAP = 25_000  # per class
    tr = pd.read_csv(PROCESSED_DIR / "train.csv")
    te = pd.read_csv(PROCESSED_DIR / "test.csv")
    tr_pos = tr[tr["label"] == 1].sample(min(CNN_CAP, int((tr["label"]==1).sum())), random_state=42)
    tr_neg = tr[tr["label"] == 0].sample(min(CNN_CAP, int((tr["label"]==0).sum())), random_state=42)
    tr_cnn = pd.concat([tr_pos, tr_neg]).sample(frac=1, random_state=42).reset_index(drop=True)
    te_pos = te[te["label"] == 1].sample(min(5_000, int((te["label"]==1).sum())), random_state=42)
    te_neg = te[te["label"] == 0].sample(min(5_000, int((te["label"]==0).sum())), random_state=42)
    te_cnn = pd.concat([te_pos, te_neg]).sample(frac=1, random_state=42).reset_index(drop=True)
    print(f"  CNN train subset: {len(tr_cnn):,}  test subset: {len(te_cnn):,}")

    print("  Tokenizing train URLs...", flush=True)
    train_ds = URLDataset(tr_cnn["url"].tolist(), tr_cnn["label"].tolist())
    print("  Tokenizing test URLs...",  flush=True)
    test_ds  = URLDataset(te_cnn["url"].tolist(), te_cnn["label"].tolist())
    train_loader = DataLoader(train_ds, batch_size=256, shuffle=True,  num_workers=0)
    test_loader  = DataLoader(test_ds,  batch_size=256, shuffle=False, num_workers=0)
    print(f"  Batches per epoch: {len(train_loader)}")

    model_cnn  = CharCNN().to(device)
    optimizer  = torch.optim.AdamW(model_cnn.parameters(), lr=1e-3, weight_decay=1e-4)
    scheduler  = torch.optim.lr_scheduler.ReduceLROnPlateau(optimizer, mode="max", patience=2, factor=0.5)
    criterion  = FocalLoss()

    best_auc   = 0.0
    best_state = None
    patience   = 3
    no_improve = 0
    EPOCHS     = 15

    for epoch in range(1, EPOCHS + 1):
        model_cnn.train(); total_loss = 0.0
        for batch_i, (x, y) in enumerate(train_loader):
            x, y = x.to(device), y.to(device)
            optimizer.zero_grad()
            loss = criterion(model_cnn(x), y)
            loss.backward(); optimizer.step()
            total_loss += loss.item()
            if batch_i % 50 == 0:
                print(f"    Epoch {epoch} batch {batch_i}/{len(train_loader)}", flush=True)

        model_cnn.eval(); all_p, all_l = [], []
        with torch.no_grad():
            for x, y in test_loader:
                all_p.extend(model_cnn(x.to(device)).cpu().numpy())
                all_l.extend(y.numpy())
        auc = roc_auc_score(all_l, all_p)
        scheduler.step(auc)
        print(f"  Epoch {epoch:3d} | loss={total_loss/len(train_loader):.4f} | AUC={auc:.4f}", flush=True)

        if auc > best_auc:
            best_auc = auc
            best_state = {k: v.clone() for k, v in model_cnn.state_dict().items()}
            no_improve = 0
        else:
            no_improve += 1
            if no_improve >= patience:
                print(f"  Early stopping at epoch {epoch}")
                break

    torch.save(best_state, MODELS_DIR / "cnn_model.pt")
    print(f"\n  CNN saved → {MODELS_DIR}/cnn_model.pt  (best AUC={best_auc:.4f})")

    # ── Step 7: Temperature calibration ──────────────────────────────────────
    print("\n" + "=" * 60)
    print("STEP 7 – Temperature Scaling Calibration")
    print("=" * 60)
    from scipy.optimize import minimize_scalar

    final_cnn = CharCNN(); final_cnn.load_state_dict(best_state); final_cnn.eval().to(device)
    all_logits, all_labels_cal = [], []
    with torch.no_grad():
        for x, y in test_loader:
            e = final_cnn.embedding(x.to(device)).transpose(1,2)
            ps = [c.max(dim=2).values for c in [torch.relu(conv(e)) for conv in final_cnn.convs]]
            h = final_cnn.fc2(torch.relu(final_cnn.fc1(final_cnn.dropout(torch.cat(ps,dim=1)))))
            all_logits.extend(h.squeeze(-1).cpu().numpy())
            all_labels_cal.extend(y.numpy())
    logits  = np.array(all_logits)
    labels_cal = np.array(all_labels_cal)

    def nll(T):
        p = np.clip(1/(1+np.exp(-logits/T)), 1e-7, 1-1e-7)
        return -np.mean(labels_cal*np.log(p) + (1-labels_cal)*np.log(1-p))

    res = minimize_scalar(nll, bounds=(0.1, 10.0), method="bounded")
    T = round(float(res.x), 4)
    print(f"  Optimal temperature: {T}  (NLL: {nll(1.0):.4f} → {nll(T):.4f})")
    (MODELS_DIR / "temperature.json").write_text(json.dumps({"temperature": T}, indent=2))

    # ── Step 8: Threshold Tuning ──────────────────────────────────────────────
    print("\n" + "=" * 60)
    print("STEP 8 – Threshold Tuning (Youden's J)")
    print("=" * 60)
    from sklearn.metrics import roc_curve

    scaled_p = np.clip(1/(1+np.exp(-logits/T)), 0, 1)
    fpr, tpr, thresholds = roc_curve(labels_cal, scaled_p)
    j       = tpr - fpr
    best_t  = float(thresholds[np.argmax(j)])
    print(f"  Optimal threshold: {best_t:.4f}  (Youden's J={float(np.max(j)):.4f})")
    (MODELS_DIR / "threshold.json").write_text(json.dumps({
        "threshold": round(best_t, 4),
        "youden_j": round(float(np.max(j)), 4),
        "roc_auc": round(float(roc_auc_score(labels_cal, scaled_p)), 4),
    }, indent=2))
    print(classification_report(labels_cal, (scaled_p >= best_t).astype(int), target_names=["Benign","Phishing"]))

except ImportError as e:
    print(f"  PyTorch not installed – CNN training skipped ({e})")
    print("  Install: pip install torch --index-url https://download.pytorch.org/whl/cpu")

print("\n" + "=" * 60)
print("PIPELINE COMPLETE")
print(f"  Models → {MODELS_DIR}")
print(f"  Whitelist → {WHITELIST_PATH}")
print("  Restart the backend server to activate all engines.")
print("=" * 60)
