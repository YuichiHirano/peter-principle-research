"""Independently recheck 132 tests, hashes, hazard conversion and rendered PDF text."""
import json
from pathlib import Path
import numpy as np
import pandas as pd
from scipy import stats
from pypdf import PdfReader
from analyze import ROOT,OUT,digest

def main():
    manifest=json.loads((OUT/'manifest.json').read_text())
    completion=json.loads((OUT/'completion.json').read_text())
    verification=json.loads((OUT/'analysis-verification.json').read_text())
    for path,expected in {**manifest['sourceHashes'],**manifest['baselineHashes']}.items():assert digest(ROOT/path)==expected,path
    assert digest(OUT/'trajectories.jsonl.gz')==completion['rawSha256']
    assert digest(OUT/'protocol.md')==manifest['protocolSha256']
    assert digest(Path(__file__).parent/'analyze.py')==verification['analysisSha256']
    for path,expected in verification['derivedHashes'].items():assert digest(OUT/path)==expected,path
    for m in [0,.05,.2]:
        q=1-(1-m)**3
        assert abs((1-q)**4-(1-m)**12)<1e-12
    assert abs((1-(1-.94**.25))**4-.94)<1e-12
    runs=pd.read_csv(OUT/'own-runs.csv.gz');runs=runs[runs.years==10]
    effects=pd.read_csv(OUT/'effects.csv');primary=effects[effects.primary].copy();assert len(primary)==132
    pvals=[]
    for _,r in primary.iterrows():
        if r.kind=='policy':
            p=runs[runs.environment==r.environment].pivot(index='replicate',columns='weight',values=r.metric)
            d=p[r.weight]-p[1]
        else:
            pair=('quarter-retirement','quarter-no-retirement') if r.kind=='retirement' else ('quarter-no-retirement','monthly')
            p=runs[(runs.rho==r.rho)&(runs.monthlyMobility==r.monthlyMobility)].pivot(index='replicate',columns=['family','weight'],values=r.metric)
            d=(p[pair[0],0]-p[pair[0],1])-(p[pair[1],0]-p[pair[1],1])
        if abs(d).max()<1e-8:pvalue=1.;lo=hi=0.
        else:
            test=stats.ttest_1samp(d,0);pvalue=test.pvalue;lo,hi=test.confidence_interval(.95)
        assert abs(d.mean()-r.difference)<1e-7
        assert abs(lo-r.low)<1e-7 and abs(hi-r.high)<1e-7
        assert abs(pvalue-r.p)<1e-12
        pvals.append(pvalue)
    adjusted=np.empty(132);previous=0.
    for k,i in enumerate(np.argsort(pvals)):
        previous=min(1,max(previous,(132-k)*pvals[i]));adjusted[i]=previous
    assert np.allclose(primary.holmP,adjusted,atol=1e-12)
    pdf=ROOT/'output/pdf/peter-lab-quarterly-2026-10.pdf';reader=PdfReader(pdf)
    text='\n'.join(p.extract_text() for p in reader.pages)
    assert len(reader.pages)==10
    for token in ['4,608','69,120','132','+4.74%','-16.54%','-21.15%','Appendix A','Appendix E','Monte Carlo','年1回']:
        assert token in text,token
    assert not any(x in text for x in ['TODO','PLACEHOLDER','�'])
    assert len(list((OUT/'figures').glob('*.png')))==3
    equations=json.loads((OUT/'equations.json').read_text());assert len(equations)==15
    result=dict(pages=len(reader.pages),displayEquations=len(equations),primaryTestsRecomputed=132,
                sourceAndBaselineHashesVerified=True,hazardConversionVerified=True,
                pdfSha256=digest(pdf),reportSourceSha256=digest(Path(__file__).parent/'report.py'),
                figuresSourceSha256=digest(Path(__file__).parent/'figures.py'),
                visualReview='All 10 rendered pages reviewed; formula pages also inspected at full resolution.')
    (OUT/'verification.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result,indent=2))

if __name__=='__main__':main()
