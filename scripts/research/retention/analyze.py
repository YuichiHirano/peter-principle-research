"""Paired, fixed-sample analysis. Simulation outputs are never edited."""
import gzip
import hashlib
import json
from pathlib import Path
import numpy as np
import pandas as pd
from scipy.stats import t

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / 'research/peter-retention-2026-10'
PRIMARY = ['output', 'meanCapacity']

def estimate(values):
    x = np.asarray(values, dtype=float)
    x = x[np.isfinite(x)]
    n = len(x)
    mean = x.mean()
    se = x.std(ddof=1) / np.sqrt(n)
    if np.max(np.abs(x)) < 1e-8:
        mean, se, p = 0., 0., 1.
    else:
        p = 2 * t.sf(abs(mean / se), n - 1) if se else 0.
    half = t.ppf(.975, n - 1) * se
    return dict(n=n, difference=mean, mcse=se, low=mean-half, high=mean+half, p=p)

def holm(p):
    p = np.asarray(p)
    order = np.argsort(p, kind='stable')
    adjusted = np.minimum(1, np.maximum.accumulate(p[order] * np.arange(len(p), 0, -1)))
    result = np.empty_like(p)
    result[order] = adjusted
    return result

def main():
    manifest = json.loads((OUT / 'manifest.json').read_text())
    completed = json.loads((OUT / 'completion.json').read_text())
    raw_path = OUT / 'trajectories.jsonl.gz'
    assert hashlib.sha256(raw_path.read_bytes()).hexdigest() == completed['rawSha256']
    for filename, expected in manifest['sourceHashes'].items():
        assert hashlib.sha256((ROOT / filename).read_bytes()).hexdigest() == expected, filename
    assert hashlib.sha256((OUT / 'protocol.md').read_bytes()).hexdigest() == manifest['protocolSha256']
    with gzip.open(raw_path, 'rt') as f:
        data = pd.DataFrame(json.loads(line) for line in f)
    assert len(data) == completed['rows'] == 198400
    assert not data.duplicated(['condition','replicate','month','company']).any()
    residual = data.capacity - data.initialCapacity + data.natural - data.promotion - data.hire - data.incoming + data.outgoing
    assert residual.abs().max() < 1e-6
    market = data.groupby(['condition','replicate','month'])[['incoming','outgoing','incomingN','outgoingN']].sum()
    assert (market.incoming-market.outgoing).abs().max() < 1e-6
    assert (market.incomingN == market.outgoingN).all()
    own = data[data.company == 'own'].copy()
    totals = data.groupby(['condition','replicate','month'])[['output','capacity','meanCapacity']].sum().rename(columns=lambda s: 'market' + s[0].upper()+s[1:])
    own = own.merge(totals, on=['condition','replicate','month'])
    own['netTransferCapacity'] = own.incoming-own.outgoing
    own['incomingContributorMean'] = own.contributorIncoming / own.contributorIncomingN.replace(0, np.nan)
    own['outgoingContributorMean'] = own.contributorOutgoing / own.contributorOutgoingN.replace(0, np.nan)
    own['initialTopRetention'] = own.retainedInitialTop / own.initialTop
    own.to_csv(OUT / 'own-runs.csv.gz', index=False)
    numerical = own.select_dtypes('number').columns.difference(['rho','weight','replicate','month','mobility'])
    cells = own.groupby(['condition','environment','family','rho','mobility','weight','month'])[numerical].mean().reset_index()
    cells.to_csv(OUT / 'cell-means.csv', index=False)
    final = own[own.month == 120].copy()
    metrics = PRIMARY + ['capacity','headcount','contributor','manager','executive','marketOutput','marketMeanCapacity',
                         'incomingN','outgoingN','netTransferCapacity','initialTopRetention']
    effects = []
    for env, group in final.groupby('environment'):
        baseline = group[group.weight == 1].set_index('replicate').sort_index()
        for weight, policy in group[group.weight != 1].groupby('weight'):
            policy = policy.set_index('replicate').sort_index()
            assert policy.index.equals(baseline.index) and len(policy) == manifest['n']
            for metric in metrics:
                base = float(baseline[metric].mean())
                row = dict(kind='policy', environment=env, family=policy.family.iloc[0], rho=policy.rho.iloc[0],
                           mobility=policy.mobility.iloc[0], weight=weight, metric=metric, baseline=base,
                           alternative=float(policy[metric].mean()), primary=metric in PRIMARY,
                           **estimate(policy[metric]-baseline[metric]))
                row['percent'] = 100*row['difference']/base if base else np.nan
                # CI of the paired mean difference scaled by the observed baseline mean.
                row['percentLow'] = 100*row['low']/base if base else np.nan
                row['percentHigh'] = 100*row['high']/base if base else np.nan
                effects.append(row)
    for rho in [0, .5, 1]:
        group = final[(final.family == 'main') & (final.rho == rho)]
        for rate in [.05, .2, 1]:
            for metric in PRIMARY:
                pivot = group.pivot(index='replicate', columns=['mobility','weight'], values=metric)
                diff = (pivot[rate,0]-pivot[rate,1])-(pivot[0,0]-pivot[0,1])
                effects.append(dict(kind='interaction', environment=f'main-r{rho}-m{rate}', family='main', rho=rho,
                                    mobility=rate, weight=0, metric=metric, primary=True, **estimate(diff)))
    effects = pd.DataFrame(effects)
    assert effects.primary.sum() == 94
    effects.loc[effects.primary, 'holmP'] = holm(effects.loc[effects.primary, 'p'])
    effects.to_csv(OUT / 'effects.csv', index=False)
    # All coefficient weights collapse at rho=1; this is an end-to-end negative control.
    equal = effects[(effects.rho == 1) & (effects.kind == 'policy')]
    assert equal.difference.abs().max() < 1e-8
    verification = dict(rows=len(data), trajectories=manifest['plannedTrajectories'], holmFamily=94,
                        maxCapacityResidual=float(residual.abs().max()), sourceHashesVerified=True,
                        rho1Equal=True, analysisSha256=hashlib.sha256(Path(__file__).read_bytes()).hexdigest())
    (OUT / 'analysis-verification.json').write_text(json.dumps(verification, indent=2)+'\n')
    print(effects[(effects.metric=='output') & (effects.kind=='policy')][['environment','weight','percent','percentLow','percentHigh','holmP']].to_string(index=False))
    print(json.dumps(verification, indent=2))

if __name__ == '__main__':
    main()
