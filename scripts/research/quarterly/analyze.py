"""Fixed-N paired analysis of quarterly timing, retirement and graduate hiring."""
import gzip
import hashlib
import json
from pathlib import Path
import numpy as np
import pandas as pd
from scipy.stats import t

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / 'research/peter-quarterly-2026-10'
PRIMARY = ['output', 'meanCapacity']

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def estimate(values):
    x = np.asarray(values, dtype=float)
    assert len(x) == 64 and np.isfinite(x).all()
    mean, se = x.mean(), x.std(ddof=1) / np.sqrt(len(x))
    if np.max(np.abs(x)) < 1e-8:
        mean, se, p = 0., 0., 1.
    else:
        p = 2 * t.sf(abs(mean / se), len(x)-1) if se else 0.
    half = t.ppf(.975, len(x)-1)*se
    return dict(n=len(x), difference=mean, mcse=se, low=mean-half, high=mean+half, p=p)

def holm(p):
    p = np.asarray(p)
    order = np.argsort(p, kind='stable')
    result = np.empty_like(p)
    result[order] = np.minimum(1, np.maximum.accumulate(p[order]*np.arange(len(p), 0, -1)))
    return result

def main():
    manifest = json.loads((OUT/'manifest.json').read_text())
    completed = json.loads((OUT/'completion.json').read_text())
    assert digest(OUT/'trajectories.jsonl.gz') == completed['rawSha256']
    assert digest(OUT/'protocol.md') == manifest['protocolSha256']
    for path, expected in {**manifest['sourceHashes'], **manifest['baselineHashes']}.items():
        assert digest(ROOT/path) == expected, path
    with gzip.open(OUT/'trajectories.jsonl.gz', 'rt') as f:
        data = pd.DataFrame(json.loads(line) for line in f)
    assert len(data) == completed['rows'] == 69120
    assert not data.duplicated(['condition','replicate','turn','company']).any()
    assert data.groupby(['condition','turn','company']).size().eq(64).all()
    assert set(data.condition) == {c['id'] for c in manifest['conditions']}
    residual = data.capacity-data.initialCapacity+data.natural+data.retired-data.promotion-data.hire-data.incoming+data.outgoing
    assert residual.abs().max() < 1e-6
    market = data.groupby(['condition','replicate','turn'])[['incoming','outgoing','incomingN','outgoingN']].sum()
    assert (market.incoming-market.outgoing).abs().max() < 1e-6
    assert (market.incomingN == market.outgoingN).all()
    assert data[data.family=='quarter-no-retirement'].retiredN.eq(0).all()
    own = data[data.company=='own'].copy()
    totals = data.groupby(['condition','replicate','turn'])[['output','capacity','meanCapacity']].sum().rename(columns=lambda s: 'market'+s[0].upper()+s[1:])
    own = own.merge(totals, on=['condition','replicate','turn'])
    own['netTransferCapacity'] = own.incoming-own.outgoing
    own['incomingContributorMean'] = own.contributorIncoming/own.contributorIncomingN.replace(0,np.nan)
    own['outgoingContributorMean'] = own.contributorOutgoing/own.contributorOutgoingN.replace(0,np.nan)
    own['initialTopRetention'] = own.retainedInitialTop/own.initialTop
    old = pd.read_csv(ROOT/'research/peter-retention-2026-10/own-runs.csv.gz')
    old = old[(old.family=='main') & old.rho.isin([0,.5,1]) & old.mobility.isin([0,.05,.2]) & old.weight.isin([0,.5,1]) & old.month.isin([36,120])].copy()
    assert len(old) == 3456
    old['family']='monthly'; old['years']=old.month/12; old['turn']=old.month/3
    old['monthlyMobility']=old.mobility; old['mobility']=1-(1-old.mobility)**3
    old['environment']='monthly-'+old.environment
    old['condition']='monthly-'+old.condition
    old = old.drop(columns=['month'])
    combined = pd.concat([own,old], ignore_index=True)
    combined.to_csv(OUT/'own-runs.csv.gz', index=False)
    keys=['condition','environment','family','rho','monthlyMobility','mobility','weight','turn','years']
    numeric=combined.select_dtypes('number').columns.difference(keys+['replicate'])
    cells=combined.groupby(keys)[numeric].mean().reset_index()
    cells.to_csv(OUT/'cell-means.csv', index=False)
    metrics=PRIMARY+['capacity','headcount','meanHeadcount','contributor','manager','executive','marketOutput','marketMeanCapacity','incomingN','outgoingN','netTransferCapacity','initialTopRetention']
    effects=[]
    for (env,years), group in combined.groupby(['environment','years']):
        baseline=group[group.weight==1].set_index('replicate').sort_index()
        for weight, policy in group[group.weight!=1].groupby('weight'):
            policy=policy.set_index('replicate').sort_index()
            assert policy.index.equals(baseline.index) and len(policy)==64
            for metric in metrics:
                # Legacy runs do not contain meanHeadcount; unavailable values stay absent.
                if not np.isfinite(policy[metric]).all() or not np.isfinite(baseline[metric]).all(): continue
                base=float(baseline[metric].mean())
                row=dict(kind='policy',environment=env,family=policy.family.iloc[0],rho=policy.rho.iloc[0],
                         monthlyMobility=policy.monthlyMobility.iloc[0],mobility=policy.mobility.iloc[0],years=years,
                         weight=weight,metric=metric,baseline=base,alternative=float(policy[metric].mean()),
                         primary=years==10 and policy.family.iloc[0]!='monthly' and metric in PRIMARY,
                         **estimate(policy[metric]-baseline[metric]))
                for key, source in [('percent','difference'),('percentLow','low'),('percentHigh','high')]:
                    row[key]=100*row[source]/base if base else np.nan
                effects.append(row)
    final=combined[combined.years==10]
    for kind, alternative, reference in [('retirement','quarter-retirement','quarter-no-retirement'),('time-step','quarter-no-retirement','monthly')]:
        for rho in [0,.5,1]:
            for rate in [0,.05,.2]:
                group=final[(final.rho==rho)&(final.monthlyMobility==rate)]
                for metric in PRIMARY:
                    p=group.pivot(index='replicate',columns=['family','weight'],values=metric)
                    d=(p[alternative,0]-p[alternative,1])-(p[reference,0]-p[reference,1])
                    effects.append(dict(kind=kind,environment=f'{kind}-r{rho}-m{rate}',family=alternative,rho=rho,
                                        monthlyMobility=rate,mobility=1-(1-rate)**3,years=10,weight=0,
                                        metric=metric,primary=True,**estimate(d)))
    effects=pd.DataFrame(effects)
    assert effects.primary.sum()==132
    effects.loc[effects.primary,'holmP']=holm(effects.loc[effects.primary,'p'])
    effects.to_csv(OUT/'effects.csv', index=False)
    assert effects[effects.rho==1].difference.abs().max()<1e-8
    verification=dict(rows=len(data),trajectories=4608,reusedMonthlyTrajectories=1728,holmFamily=132,
                      maxCapacityResidual=float(residual.abs().max()),maxTransferResidual=float((market.incoming-market.outgoing).abs().max()),
                      sourceHashesVerified=True,baselineHashesVerified=True,rho1Equal=True,
                      analysisSha256=digest(Path(__file__)),derivedHashes={f:digest(OUT/f) for f in ['own-runs.csv.gz','cell-means.csv','effects.csv']})
    (OUT/'analysis-verification.json').write_text(json.dumps(verification,indent=2)+'\n')
    print(effects[(effects.metric=='output')&(effects.kind=='policy')&(effects.rho==.5)&(effects.years==10)][['family','monthlyMobility','weight','percent','percentLow','percentHigh','holmP']].to_string(index=False))
    print(json.dumps(verification,indent=2))

if __name__=='__main__': main()
