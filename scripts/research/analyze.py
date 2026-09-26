"""Analyze the fixed-ability, five-company model 2 study. Historical studies use their archived code."""
import gzip
import hashlib
import json
import math
import platform
from pathlib import Path
import numpy as np
import pandas as pd
from scipy import stats

OUT = Path(__file__).resolve().parents[2] / 'research/peter-promotion-market-2026-09'


def holm(pvalues):
    """Step-down family-wise error correction over the full prespecified family."""
    p = np.asarray(pvalues, dtype=float)
    order = np.argsort(p)
    result = np.empty_like(p)
    result[order] = np.minimum(1, np.maximum.accumulate(p[order] * (len(p) - np.arange(len(p)))))
    return result


def main():
    manifest = json.loads((OUT / 'manifest.json').read_text())
    assert manifest['modelVersion'] == '2.0.0', 'This analysis requires model 2.0.0'
    completion = json.loads((OUT / 'completion.json').read_text())
    raw = OUT / 'raw.jsonl.gz'
    assert hashlib.sha256(raw.read_bytes()).hexdigest() == completion['rawSha256']
    with gzip.open(raw, 'rt') as handle:
        df = pd.DataFrame(json.loads(line) for line in handle)
    assert len(df) == completion['rows']
    assert len(df) == sum(e['n'] * len(e['policies']) * len(manifest['checkpoints']) for e in manifest['environments'])
    assert not df.duplicated(['environment', 'method', 'replicate', 'month']).any()
    rows, cells = [], []
    rng = np.random.default_rng(20260914)
    for env in manifest['environments']:
        for month in manifest['checkpoints']:
            subset = df[(df.environment == env['id']) & (df.month == month)]
            for method in env['policies']:
                values = subset[subset.method == method['id']]
                assert set(values.replicate) == set(range(env['n']))
                for metric in ['output', 'fit', 'voluntaryRate', 'highRate', 'incoming', 'voluntary', 'marketOutput', 'marketTransfers', 'managerAbility', 'contributorAbility', 'executiveAbility', 'mismatch', 'headcount', 'vacancies', 'promotionCount', 'promotedSource', 'promotedTarget']:
                    x = values[metric].dropna().to_numpy(dtype=float)
                    assert len(x) >= 2 and np.isfinite(x).all()
                    se = float(x.std(ddof=1) / math.sqrt(len(x)))
                    half = float(stats.t.ppf(.975, len(x) - 1) * se)
                    cells.append({'environment': env['id'], 'family': env['family'], 'method': method['id'], 'month': month, 'metric': metric, 'n': len(x), 'mean': float(x.mean()), 'mcse': se, 'low': float(x.mean()) - half, 'high': float(x.mean()) + half})
            for metric in ['output', 'fit', 'voluntaryRate', 'highRate', 'incoming', 'marketOutput', 'marketTransfers']:
                pivot = subset.pivot(index='replicate', columns='method', values=metric)
                for method in env['policies']:
                    name = method['id']
                    if name == 'performance':
                        continue
                    differences = (pivot[name] - pivot['performance']).dropna().to_numpy(dtype=float)
                    n = len(differences)
                    assert n >= 2 and np.isfinite(differences).all()
                    mean = float(differences.mean())
                    se = float(differences.std(ddof=1) / math.sqrt(n))
                    half = float(stats.t.ppf(.975, n - 1) * se)
                    p = float(2 * stats.t.sf(abs(mean / se), n - 1)) if se else (1. if mean == 0 else 0.)
                    boot = differences[rng.integers(0, n, (10000, n))].mean(axis=1)
                    baseline = float(pivot['performance'].mean())
                    rows.append({'environment': env['id'], 'family': env['family'], 'method': name, 'month': month, 'metric': metric, 'n': n, 'mean': mean, 'baselineMean': baseline, 'relativePct': 100 * mean / baseline if baseline else None, 'mcse': se, 'low': mean - half, 'high': mean + half, 'bootstrapLow': float(np.quantile(boot, .025)), 'bootstrapHigh': float(np.quantile(boot, .975)), 'p_raw': p, 'wins': float(np.mean(differences > 1e-6)), 'draws': float(np.mean(abs(differences) <= 1e-6))})
    effects = pd.DataFrame(rows)
    primary = effects.metric.eq('output')
    effects.loc[primary, 'p_holm'] = holm(effects.loc[primary, 'p_raw'])
    effects.to_csv(OUT / 'effects.csv', index=False)
    effects[primary].to_csv(OUT / 'output-contrasts.csv', index=False)
    pd.DataFrame(cells).to_csv(OUT / 'cell-means.csv', index=False)
    summary = {'rows': len(df), 'marketTrajectories': len(df) // len(manifest['checkpoints']), 'companyTrajectories': len(df) // len(manifest['checkpoints']) * 5, 'uniqueSeeds': int(df.seed.nunique()), 'nPerCell': 64, 'primaryMonth': 120, 'holmFamilySize': int(primary.sum()), 'holmRejected': int((effects.loc[primary, 'p_holm'] < .05).sum()), 'bootstrapResamples': 10000, 'bootstrapSeed': 20260914, 'relativePercentDefinition': '100 * mean paired difference / mean baseline; not mean of individual ratios', 'replicateUnit': 'five-company market seed; same seed reused across cells', 'python': platform.python_version(), 'analysisSourceSha256': hashlib.sha256(Path(__file__).read_bytes()).hexdigest()}
    (OUT / 'analysis.json').write_text(json.dumps(summary, ensure_ascii=False, indent=2) + '\n')
    print(json.dumps({'rows': len(df), 'outputContrasts': int(primary.sum()), 'model': manifest['modelVersion'], 'replicateUnit': 'five-company market', 'result': str(OUT / 'effects.csv')}, ensure_ascii=False))


if __name__ == '__main__':
    main()
