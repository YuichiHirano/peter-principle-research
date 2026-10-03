"""Independent checks of stored data, numerical claims, formulas and final PDF."""
import gzip
import hashlib
import json
import math
from pathlib import Path
import numpy as np
import pandas as pd
from scipy import stats
from scipy.integrate import quad
from pypdf import PdfReader
from analyze import OUT, ROOT, holm, estimate

def main():
    manifest=json.loads((OUT/'manifest.json').read_text())
    completion=json.loads((OUT/'completion.json').read_text())
    for filename, digest in manifest['sourceHashes'].items():
        assert hashlib.sha256((ROOT/filename).read_bytes()).hexdigest()==digest, filename
    assert hashlib.sha256((OUT/'trajectories.jsonl.gz').read_bytes()).hexdigest()==completion['rawSha256']
    assert np.allclose(holm([.01,.04,.03]),[.03,.06,.06])
    assert estimate(np.zeros(64))['p']==1
    theory=[]
    for rho in [0,.5,.9]:
        sigma=math.sqrt(2*(1-rho))
        for d in [0,.5,1]:
            prob=stats.norm.sf(d/sigma)
            integral=quad(lambda x: x/2*stats.norm.pdf(x,scale=sigma),d,np.inf)[0]/prob
            exact=math.sqrt((1-rho)/2)*stats.norm.pdf(d/sigma)/prob
            assert abs(integral-exact)<1e-9
            theory.append({'rho':rho,'threshold':d,'integral':integral,'formula':exact})
    effects=pd.read_csv(OUT/'effects.csv')
    runs=pd.read_csv(OUT/'own-runs.csv.gz'); runs=runs[runs.month==120]
    # Recompute all 94 tests directly with scipy.ttest_1samp, separately from the estimator.
    primary=effects[effects.primary].copy()
    pvals=[]
    for _,row in primary.iterrows():
        g=runs[runs.environment==row.environment].pivot(index='replicate',columns='weight',values=row.metric)
        d=g[row.weight]-g[1]
        if row.kind=='interaction':
            base=runs[(runs.family=='main')&(runs.rho==row.rho)&(runs.mobility==0)].pivot(index='replicate',columns='weight',values=row.metric)
            d=d-(base[0]-base[1])
        if abs(d).max()<1e-8:
            p=1.; low=high=0.
        else:
            test=stats.ttest_1samp(d,0)
            p=float(test.pvalue); low,high=test.confidence_interval(.95)
        assert abs(row.difference-d.mean())<1e-7
        assert abs(row.low-low)<1e-7 and abs(row.high-high)<1e-7
        assert abs(row.p-p)<1e-12
        pvals.append(p)
    # Holm as sequential critical multipliers, independently of vectorized implementation.
    order=np.argsort(pvals); adjusted=np.empty(len(order)); previous=0.
    for k,idx in enumerate(order):
        previous=min(1,max(previous,(len(order)-k)*pvals[idx])); adjusted[idx]=previous
    assert np.allclose(adjusted,primary.holmP,atol=1e-12)
    equations=json.loads((OUT/'equations.json').read_text())
    pdf=ROOT/'output/pdf/peter-lab-retention-paradox-2026-10.pdf'
    reader=PdfReader(pdf); page_text=[p.extract_text() for p in reader.pages]
    text='\n'.join(page_text)
    assert all(len(s)>30 for s in page_text)
    for token in ['3,968','22.8','Appendix A','Appendix F','94','Monte Carlo']:
        assert token in text, token
    assert '条件付きで支持' in text
    assert not any(x in text for x in ['TODO','PLACEHOLDER','研究結果リンク','�'])
    assert len(list((OUT/'figures').glob('*.png')))==4
    result={'pages':len(reader.pages),'displayEquations':len(equations),'primaryTestsRecomputed':len(primary),
            'gaussianTheoryNumericallyVerified':theory,'pdfSha256':hashlib.sha256(pdf.read_bytes()).hexdigest(),
            'sourceAndRawHashesVerified':True,'visualReview':'See README for final rendered-page inspection.'}
    (OUT/'verification.json').write_text(json.dumps(result,indent=2)+'\n')
    print(json.dumps(result,indent=2))

if __name__=='__main__': main()
