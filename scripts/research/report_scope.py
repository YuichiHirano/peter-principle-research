"""Select the report cohort without altering historical data or multiplicity correction."""
import json
import os
import tempfile
from pathlib import Path

os.environ.setdefault('MPLCONFIGDIR', str(Path(tempfile.gettempdir()) / 'peter-matplotlib'))
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib import font_manager
import pandas as pd

from archive import ARCHIVE_COMMIT, verify_sources

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'research/peter-lab-2026-09'


def select_report_scope():
    manifest = json.loads((OUT / 'manifest.json').read_text())
    verify_sources(ROOT, manifest)
    selected = [dict(env, policies=[p for p in env['policies'] if p['policy'].get('trainingTime', 0) == 0])
                for env in manifest['environments'] if env['family'] != 'training']
    allowed = {(env['id'], p['id']) for env in selected for p in env['policies']}
    def select(frame):
        return frame.loc[[(e, m) in allowed for e, m in zip(frame.environment, frame.method)]].copy()
    cells = select(pd.read_csv(OUT / 'cells.csv'))
    effects = select(pd.read_csv(OUT / 'effects.csv'))
    cells = cells[cells.metric != 'trainingCost']
    effects = effects[effects.metric != 'trainingCost']
    net = effects[effects.metric == 'net']
    trajectories = sum(e['n'] * len(e['policies']) for e in selected)
    scope = {
        'revisedAt': '2026-09-22', 'sourceStudy': manifest['studyId'],
        'sourceModel': manifest['modelVersion'], 'sourceArchiveCommit': ARCHIVE_COMMIT,
        'selectionRule': 'Exclude the training experiment family and any policy with positive trainingTime; retain all other conditions regardless of outcome.',
        'multiplicity': 'Retain the original Holm adjusted p-values and Bonferroni intervals over 351 contrasts; do not recalculate after selection.',
        'environments': len(selected), 'policyCells': len(allowed), 'trajectories': trajectories,
        'organizationMonths': trajectories * 240, 'rows': trajectories * 3, 'netContrasts': len(net),
        'originalNetContrasts': 351, 'uniqueSeeds': 256,
        'significantHolmPositive': int(((net.p_holm < .05) & (net['mean'] > 0)).sum()),
        'significantHolmNegative': int(((net.p_holm < .05) & (net['mean'] < 0)).sum()),
        'medianNetMCSE': float(net.mcse.median()), 'maxNetMCSE': float(net.mcse.max()),
        'medianPairedVarianceReduction': float(net.pairedVarianceReduction.median()),
        'includedCells': [{'environment': e, 'method': m} for e, m in sorted(allowed)],
    }
    assert (scope['environments'], scope['policyCells'], trajectories, len(net)) == (42, 144, 26112, 306)
    (OUT / 'report-scope.json').write_text(json.dumps(scope, ensure_ascii=False, indent=2) + '\n')
    net.to_csv(OUT / 'report-net-contrasts.csv', index=False)
    return cells, effects, scope


def plot_bundles(cells):
    font = Path(os.environ.get('PETER_REPORT_FONT', '/System/Library/Fonts/ヒラギノ角ゴシック W3.ttc'))
    if font.exists():
        font_manager.fontManager.addfont(str(font))
        plt.rcParams['font.family'] = font_manager.FontProperties(fname=str(font)).get_name()
    plt.rcParams.update({'font.size': 10, 'axes.spines.top': False, 'axes.spines.right': False,
                         'axes.titleweight': 'bold', 'axes.grid': True, 'grid.alpha': .2,
                         'axes.unicode_minus': False, 'savefig.facecolor': 'white', 'svg.fonttype': 'path'})
    strategies = [('performance', 'MERIT', '#bc8251'), ('nova', 'NOVA', '#6884cb'),
                  ('craft', 'CRAFT', '#b477a2'), ('chance', 'CHANCE', '#60a5ad')]
    fig, axes = plt.subplots(1, 3, figsize=(12, 3.5), sharey=True, layout='constrained')
    for ax, env, title in zip(axes, ['bundles-baseline', 'bundles-growth', 'bundles-market'], ['成長・市場なし', '成長あり', '転職市場あり']):
        part = cells[(cells.environment == env) & (cells.month == 120) & (cells.metric == 'net')]
        for i, (method, label, color) in enumerate(strategies):
            data = part[part.method == method].iloc[0]
            ax.bar(i, data['mean'] / 1000, yerr=(data.high - data['mean']) / 1000, capsize=3, color=color, zorder=3)
        ax.set_xticks(range(4), [s[1] for s in strategies], rotation=30, ha='right')
        ax.set_title(title)
    axes[0].set_ylabel('120か月累積純成果（千成果単位）')
    for extension in ['png', 'svg']:
        path = OUT / f'figures/09-bundles-no-training.{extension}'
        fig.savefig(path, dpi=180)
        if extension == 'svg':
            path.write_text('\n'.join(line.rstrip() for line in path.read_text().splitlines()) + '\n')
    plt.close(fig)


if __name__ == '__main__':
    cells, effects, scope = select_report_scope()
    plot_bundles(cells)
    print(json.dumps({k: v for k, v in scope.items() if k != 'includedCells'}, ensure_ascii=False, indent=2))
