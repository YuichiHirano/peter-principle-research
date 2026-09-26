"""Exact contemporaneous assignment benchmark and prespecified paired analysis."""
import gzip
import hashlib
import json
import math
import platform
from pathlib import Path
import numpy as np
import pandas as pd
from scipy import stats
from scipy.optimize import linear_sum_assignment

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / 'research/peter-staged-2026-09'


def optimum(people):
    x = np.asarray(people, dtype=float)
    if len(x) == 0:
        return 0., []
    roles = x[:, 3].astype(int)
    slots = np.repeat(np.arange(3), np.bincount(roles, minlength=3))
    rows, columns = linear_sum_assignment(x[:, slots], maximize=True)
    assigned = slots[columns]
    value = float(x[rows, assigned].sum())
    assert sorted(assigned.tolist()) == sorted(roles.tolist())
    current = float(x[np.arange(len(x)), roles].sum())
    assert value >= current - 1e-8
    return max(value, current), assigned.tolist()


def condition_id(rho, noise=0, policy='performance', exit=False, threshold=0, window=1):
    return f'r{rho:g}-e{noise}-{policy}-x{int(exit)}-d{threshold}-w{window}'


def contrasts():
    result = []
    for rho in [0, .25, .5, .75, 1]:
        for policy in ['random', 'aptitude']:
            result.append({'stage': 1, 'rho': rho, 'label': policy, 'a': condition_id(rho), 'b': condition_id(rho, policy=policy)})
    for rho in [0, .5, 1]:
        for noise in [0, 5, 15, 30]:
            result.append({'stage': 2, 'rho': rho, 'label': f'noise{noise}', 'a': condition_id(rho, noise), 'b': condition_id(rho, noise, exit=True)})
    for rho in [0, .5, 1]:
        for threshold in [0, 10, 20]:
            for window in [1, 3, 12]:
                if threshold == 0 and window == 1: continue
                result.append({'stage': 3, 'rho': rho, 'label': f'd{threshold}-w{window}', 'a': condition_id(rho, 15, exit=True), 'b': condition_id(rho, 15, exit=True, threshold=threshold, window=window)})
    assert len(result) == 46
    return result


def holm(p):
    p = np.array(p); ix = np.argsort(p); adjusted = np.zeros_like(p)
    adjusted[ix] = np.minimum(1, np.maximum.accumulate((len(p) - np.arange(len(p))) * p[ix]))
    return adjusted


METRICS = ['capacity', 'optimalCapacity', 'gapPct', 'capacityPerPerson', 'headcount', 'cumulativeCapacity', 'teamOutput', 'exitRate', 'outgoing', 'managerAbility', 'contributorAbility', 'vacancyMonths', 'departedMeanAbility']


def main():
    manifest = json.loads((OUT / 'manifest.json').read_text())
    completion = json.loads((OUT / 'completion.json').read_text())
    source = OUT / 'snapshots.jsonl.gz'
    assert hashlib.sha256(source.read_bytes()).hexdigest() == completion['rawSha256']
    config = {c['id']: c for c in manifest['conditions']}
    rows = []
    with gzip.open(source, 'rt') as f:
        for line in f:
            row = json.loads(line); people = row.pop('people')
            opt, assignment = optimum(people)
            assert np.isclose(row['capacity'], sum(p[int(p[3])] for p in people))
            assert row['headcount'] == len(people)
            row.update({'optimalCapacity': opt, 'gapPct': 100 * (opt - row['capacity']) / opt if opt else None, 'capacityPerPerson': row['capacity'] / len(people) if people else None, 'departedMeanAbility': row['departedCurrentAbility'] / row['outgoing'] if row['outgoing'] else None})
            if abs(row['gapPct']) < 1e-10: row['gapPct'] = 0.
            if config[row['condition']]['rho'] == 1: assert row['gapPct'] == 0
            rows.append(row)
    df = pd.DataFrame(rows)
    assert len(df) == completion['rows'] == 15360
    assert not df.duplicated(['condition', 'replicate', 'month']).any()
    assert df.groupby(['condition', 'month']).size().eq(64).all()
    df.to_csv(OUT / 'runs.csv', index=False)
    cells = []
    for (cell, month), group in df.groupby(['condition', 'month'], sort=False):
        for metric in METRICS:
            x = group[metric].dropna().to_numpy(dtype=float)
            n = len(x); mean = float(x.mean()) if n else None
            se = float(x.std(ddof=1) / math.sqrt(n)) if n > 1 else None
            half = stats.t.ppf(.975, n - 1) * se if n > 1 else None
            cells.append({'condition': cell, 'month': month, 'metric': metric, 'n': n, 'mean': mean, 'mcse': se, 'low': mean - half if half is not None else None, 'high': mean + half if half is not None else None})
    pd.DataFrame(cells).to_csv(OUT / 'cells.csv', index=False)
    effects = []; rng = np.random.default_rng(20260926)
    for contrast in contrasts():
        for month in [36, 120, 240]:
            for metric in ['capacity', 'gapPct', 'capacityPerPerson', 'headcount', 'cumulativeCapacity', 'teamOutput', 'exitRate']:
                pivot = df[df.month == month].pivot(index='replicate', columns='condition', values=metric)
                d = (pivot[contrast['b']] - pivot[contrast['a']]).to_numpy(dtype=float)
                assert len(d) == 64 and np.isfinite(d).all()
                mean = float(d.mean()); se = float(d.std(ddof=1) / 8); half = float(stats.t.ppf(.975, 63) * se)
                p = float(2 * stats.t.sf(abs(mean / se), 63)) if se else (1. if mean == 0 else 0.)
                baseline = float(pivot[contrast['a']].mean())
                bootlo, boothi = None, None
                if month == 120 and metric == 'capacity':
                    boot = d[rng.integers(0, 64, (10000, 64))].mean(axis=1)
                    bootlo, boothi = map(float, np.quantile(boot, [.025, .975]))
                effects.append({**contrast, 'month': month, 'metric': metric, 'n': 64, 'mean': mean, 'mcse': se, 'low': mean - half, 'high': mean + half, 'p_raw': p, 'baselineMean': baseline, 'relativePct': 100 * mean / baseline if baseline else None, 'bootstrapLow': bootlo, 'bootstrapHigh': boothi})
    ef = pd.DataFrame(effects); primary = ef.month.eq(120) & ef.metric.eq('capacity')
    assert primary.sum() == 46
    ef.loc[primary, 'p_holm'] = holm(ef.loc[primary, 'p_raw'])
    ef.to_csv(OUT / 'effects.csv', index=False)
    ef[primary].to_csv(OUT / 'primary-contrasts.csv', index=False)
    summary = {'rows': len(df), 'trajectories': 3840, 'cells': 60, 'seeds': 64, 'primaryContrasts': 46, 'holmRejections': int((ef.loc[primary, 'p_holm'] < .05).sum()), 'assignmentProblemsSolved': len(df), 'bootstrapDraws': 10000, 'bootstrapSeed': 20260926, 'python': platform.python_version(), 'analysisSha256': hashlib.sha256(Path(__file__).read_bytes()).hexdigest(), 'snapshotsSha256': completion['rawSha256']}
    (OUT / 'analysis.json').write_text(json.dumps(summary, indent=2) + '\n')
    print(json.dumps(summary))


if __name__ == '__main__':
    main()
