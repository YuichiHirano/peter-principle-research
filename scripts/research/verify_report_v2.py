"""Independent integrity checks for the model 2 data, statistics, and rendered report."""
import gzip
import hashlib
import json
import math
import subprocess
from pathlib import Path
import numpy as np
import pandas as pd
from scipy import stats
from pypdf import PdfReader

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'research/peter-promotion-market-2026-09'
PDF = ROOT / 'output/pdf/peter-lab-research-2026-09-model-2-market.pdf'


def main():
    manifest = json.loads((OUT / 'manifest.json').read_text())
    completion = json.loads((OUT / 'completion.json').read_text())
    raw = OUT / 'raw.jsonl.gz'
    assert hashlib.sha256(raw.read_bytes()).hexdigest() == completion['rawSha256']
    assert completion['trajectories'] == 3072 and completion['rows'] == 9216
    for file, expected in manifest['sourceHashes'].items():
        assert hashlib.sha256((ROOT / file).read_bytes()).hexdigest() == expected, file
        archived = subprocess.check_output(['git', 'show', f'{manifest["sourceCommit"]}:{file}'], cwd=ROOT)
        assert hashlib.sha256(archived).hexdigest() == expected, file
    with gzip.open(raw, 'rt') as handle:
        raw_df = pd.DataFrame(json.loads(line) for line in handle)
    assert len(raw_df) == 9216 and raw_df.seed.nunique() == 64
    assert not raw_df.duplicated(['environment', 'method', 'month', 'replicate']).any()
    assert raw_df.groupby(['environment', 'method', 'month']).size().eq(64).all()
    assert np.allclose(raw_df.output, raw_df.grossOutput)
    assert (raw_df.headcount <= 111).all()
    assert np.allclose(raw_df.voluntaryRate, 100 * raw_df.voluntary / raw_df.personMonths)
    assert np.allclose(raw_df.highRate, 100 * raw_df.highDepartures / raw_df.highPersonMonths)
    inactive = raw_df[raw_df.family == 'selection']
    assert (inactive[['incoming', 'voluntary', 'marketTransfers']] == 0).all().all()
    no_promotions = raw_df.promotionCount == 0
    assert raw_df.loc[no_promotions, ['promotedSource', 'promotedTarget']].isna().all().all()
    assert np.allclose(raw_df.loc[~no_promotions, 'promotedSource'], raw_df.loc[~no_promotions, 'sourceAbilitySum'] / raw_df.loc[~no_promotions, 'promotionCount'])
    effects = pd.read_csv(OUT / 'effects.csv')
    assert len(effects) == 108 * 7
    for x in effects.itertuples(index=False):
        sub = raw_df[(raw_df.environment == x.environment) & (raw_df.month == x.month)]
        pivot = sub.pivot(index='replicate', columns='method', values=x.metric)
        d = (pivot[x.method] - pivot.performance).to_numpy()
        assert len(d) == x.n == 64
        mean = float(np.mean(d)); se = float(np.std(d, ddof=1) / math.sqrt(64))
        assert np.isclose(mean, x.mean) and np.isclose(se, x.mcse)
        interval = stats.t.interval(.95, 63, loc=mean, scale=se) if se else (mean, mean)
        assert np.allclose(interval, [x.low, x.high])
        baseline = float(pivot.performance.mean())
        assert np.isclose(baseline, x.baselineMean)
        if baseline:
            assert np.isclose(x.relativePct, 100 * mean / baseline)
        p = stats.ttest_1samp(d, 0).pvalue if se else (1. if mean == 0 else 0.)
        assert np.isclose(p, x.p_raw, rtol=1e-8, atol=1e-300)
    primary = effects[effects.metric == 'output']
    assert len(primary) == 108 and primary.n.eq(64).all()
    ordered = primary.sort_values('p_raw')
    adjusted = []
    last = 0
    for j, value in enumerate(ordered.p_raw):
        last = min(1., max(last, (108 - j) * value))
        adjusted.append(last)
    assert np.allclose(ordered.p_holm, adjusted, atol=1e-300, rtol=1e-8)
    analysis = json.loads((OUT / 'analysis.json').read_text())
    assert analysis['analysisSourceSha256'] == hashlib.sha256((ROOT / 'scripts/research/analyze.py').read_bytes()).hexdigest()
    cell_means = pd.read_csv(OUT / 'cell-means.csv')
    for x in cell_means.itertuples(index=False):
        values = raw_df[(raw_df.environment == x.environment) & (raw_df.method == x.method) & (raw_df.month == x.month)][x.metric].dropna()
        assert len(values) == x.n and np.isclose(values.mean(), x.mean)
    report = (OUT / 'report.md').read_text()
    reader = PdfReader(PDF)
    extracted = [page.extract_text() for page in reader.pages]
    assert all('計算モデル 2.0.0' in page for page in extracted)
    assert all(len(page) > 100 for page in extracted), 'Unexpected nearly empty page'
    assert '給与・能力成長・研修は計算せず' in report
    assert '9,216' in report and '3,072' in report
    assert '26,112' not in report and '純成果' not in report
    assert '24.35%' in report and '7.74%' in report
    assert not any('\ufffd' in text or '\u25a0' in text for text in extracted)
    # All appendix entries must use the analysis rows; one row per output contrast.
    appendix = report.split('## 付表A.')[1:]
    appendix_text = '\n'.join(appendix)
    assert sum(line.startswith('| ') and not line.startswith('| ---') for line in appendix_text.splitlines()) == 108 + 6
    equations = json.loads((OUT / 'equations.json').read_text())
    assert [x['number'] for x in equations] == list(range(1, len(equations) + 1))
    summary = {'sourceCommit': manifest['sourceCommit'], 'sourceFilesVerified': len(manifest['sourceHashes']), 'rawRows': len(raw_df), 'statisticalContrastsVerified': len(effects), 'holmFamilySize': len(primary), 'cellSummariesVerified': len(cell_means), 'pdfPages': len(reader.pages), 'displayEquations': len(equations), 'figures': 5, 'pdfSha256': hashlib.sha256(PDF.read_bytes()).hexdigest(), 'automatedChecks': 'passed', 'visualReview': 'See README for page rendering review; not inferred from automated checks.'}
    (OUT / 'verification.json').write_text(json.dumps(summary, ensure_ascii=False, indent=2) + '\n')
    print(json.dumps(summary, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
