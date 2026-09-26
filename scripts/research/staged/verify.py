"""Check snapshots, exact benchmark by an independent LP, paired inference and report scope."""
import gzip
import hashlib
import json
import subprocess
from pathlib import Path
import numpy as np
import pandas as pd
from scipy import stats
from scipy.optimize import linprog
from pypdf import PdfReader
from analyze import OUT, ROOT, contrasts


def main():
    manifest = json.loads((OUT / 'manifest.json').read_text()); completion = json.loads((OUT / 'completion.json').read_text())
    assert hashlib.sha256((OUT / 'snapshots.jsonl.gz').read_bytes()).hexdigest() == completion['rawSha256']
    for path, expected in manifest['sourceHashes'].items():
        assert hashlib.sha256((ROOT / path).read_bytes()).hexdigest() == expected
        archived = subprocess.check_output(['git', 'show', f'{manifest["sourceCommit"]}:{path}'], cwd=ROOT)
        assert hashlib.sha256(archived).hexdigest() == expected
    df = pd.read_csv(OUT / 'runs.csv'); assert len(df) == 15360
    assert not df.duplicated(['condition','replicate','month']).any()
    assert df.groupby(['condition','month']).size().eq(64).all()
    lookup = df.set_index(['condition','replicate','month']); configs = {x['id']: x for x in manifest['conditions']}
    lp_checks = 0
    with gzip.open(OUT / 'snapshots.jsonl.gz','rt') as f:
        for line in f:
            raw = json.loads(line); x = np.asarray(raw['people']); roles = x[:,3].astype(int); n = len(x)
            row = lookup.loc[(raw['condition'],raw['replicate'],raw['month'])]
            assert np.isclose(x[np.arange(n),roles].sum(),row.capacity)
            assert row.headcount == n == 111 + row.hires - row.natural - row.outgoing
            assert row.optimalCapacity >= row.capacity - 1e-8
            assert np.isclose(row.gapPct,100*(row.optimalCapacity-row.capacity)/row.optimalCapacity)
            assert np.isclose(row.capacityPerPerson,row.capacity/n)
            config = configs[raw['condition']]
            if config['rho'] == 1: assert row.gapPct == 0
            if not config['exit'] or config['noise'] == 0: assert row.outgoing == 0
            if row.personMonths: assert np.isclose(row.exitRate,100*row.outgoing/row.personMonths)
            # Alternative formulation: a 3-role transportation LP. Its integral optimum
            # is compared with the slot-based assignment solver for every condition.
            if raw['replicate'] == 0 and raw['month'] == 120:
                aeq = np.zeros((n+3,n*3))
                for i in range(n): aeq[i,3*i:3*i+3] = 1
                for role in range(3): aeq[n+role,role::3] = 1
                result = linprog(-x[:,:3].ravel(), A_eq=aeq, b_eq=np.r_[np.ones(n),np.bincount(roles,minlength=3)], bounds=(0,1), method='highs')
                assert result.success and np.isclose(-result.fun,row.optimalCapacity,atol=1e-7)
                lp_checks += 1
    effects = pd.read_csv(OUT / 'effects.csv'); assert len(effects) == 966
    for contrast in contrasts():
        for month in [36,120,240]:
            pairs = df[df.month==month].set_index(['condition','replicate'])
            for x in effects[(effects.stage==contrast['stage']) & (effects.rho==contrast['rho']) & (effects.label==contrast['label']) & (effects.month==month)].itertuples(index=False):
                d = pairs.loc[x.b,x.metric].sort_index().to_numpy() - pairs.loc[x.a,x.metric].sort_index().to_numpy()
                assert len(d)==64 and np.isclose(x.mean,d.mean())
                se=d.std(ddof=1)/8
                assert np.isclose(se,x.mcse)
                assert np.allclose([x.low,x.high],[d.mean()-stats.t.ppf(.975,63)*se,d.mean()+stats.t.ppf(.975,63)*se])
                p=stats.ttest_1samp(d,0).pvalue if se else (1. if d.mean()==0 else 0.)
                assert np.isclose(x.p_raw,p,rtol=1e-8,atol=1e-300)
    primary=effects[(effects.metric=='capacity')&(effects.month==120)].sort_values('p_raw')
    assert len(primary)==46
    last=0
    for j,x in enumerate(primary.itertuples(index=False)):
        last=min(1,max(last,(46-j)*x.p_raw)); assert np.isclose(last,x.p_holm,rtol=1e-8,atol=1e-300)
    report=(OUT/'report.md').read_text(); body,appendix=report.split('## 付録A.',1)
    assert '$$' not in body and 'Monte Carlo誤差' not in body and 'Holm補正' not in body
    assert '線形割当問題' in appendix and '過小評価と転職の数学的定義' in appendix
    assert '13.06%' in body and '37.64%' in body
    pdf=ROOT/'output/pdf/peter-lab-research-2026-09.pdf'; reader=PdfReader(pdf)
    text=[p.extract_text() for p in reader.pages]
    assert len(text)==21 and all('staged-1.0' in t for t in text)
    assert all(len(t)>150 for t in text)
    assert all('\ufffd' not in t and '\u25a0' not in t for t in text)
    assert next(i+1 for i,t in enumerate(text) if '付録A.' in t)==9
    analysis=json.loads((OUT/'analysis.json').read_text())
    assert analysis['analysisSha256']==hashlib.sha256((Path(__file__).parent/'analyze.py').read_bytes()).hexdigest()
    summary={'rawRows':len(df),'sourceFilesVerified':len(manifest['sourceHashes']),'assignmentLPChecks':lp_checks,'pairedContrastsVerified':len(effects),'holmFamily':46,'bodyPages':8,'appendixPages':13,'pdfPages':len(text),'figures':5,'equations':len(json.loads((OUT/'equations.json').read_text())),'pdfSha256':hashlib.sha256(pdf.read_bytes()).hexdigest(),'automatedChecks':'passed','visualReview':'Recorded separately in README after rendering all pages.'}
    (OUT/'verification.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2)+'\n');print(json.dumps(summary,ensure_ascii=False))


if __name__=='__main__': main()
