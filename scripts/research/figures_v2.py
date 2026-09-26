"""Publication figures for the fixed-ability market study; no additional simulations."""
import os
import tempfile
from pathlib import Path
os.environ.setdefault('MPLCONFIGDIR', str(Path(tempfile.gettempdir()) / 'peter-math-mpl'))
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.font_manager import FontProperties
import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'research/peter-promotion-market-2026-09'
LABELS = {'performance': '現職重視', 'random': '抽選', 'aptitude': '適性重視', 'mixed': '混合50/50'}
COLORS = {'performance': '#526271', 'random': '#b87626', 'aptitude': '#087f79', 'mixed': '#7661b5'}
METHODS = ['random', 'aptitude', 'mixed']
RHOS = [0, .5, 1]


def env(family, rho, noise=0):
    return f'{family}-r{rho:g}-e{noise}'


def make_figures():
    font = FontProperties(fname=os.environ.get('PETER_REPORT_FONT', '/System/Library/Fonts/Supplemental/Arial Unicode.ttf'))
    plt.rcParams.update({'font.family': font.get_name(), 'font.size': 10, 'axes.spines.top': False, 'axes.spines.right': False, 'axes.unicode_minus': False, 'axes.labelcolor': '#293a38', 'text.color': '#293a38', 'axes.edgecolor': '#9eaaa7', 'grid.alpha': .25, 'pdf.fonttype': 42})
    effects = pd.read_csv(OUT / 'effects.csv')
    cells = pd.read_csv(OUT / 'cell-means.csv')
    directory = OUT / 'figures'
    directory.mkdir(exist_ok=True)

    def effect(family, rho, method, metric='output', month=120, noise=0):
        return effects[(effects.environment == env(family, rho, noise)) & (effects.method == method) & (effects.metric == metric) & (effects.month == month)].iloc[0]

    def cell(family, rho, method, metric, month=120, noise=0):
        return cells[(cells.environment == env(family, rho, noise)) & (cells.method == method) & (cells.metric == metric) & (cells.month == month)].iloc[0]

    def save(fig, name, handles, labels):
        fig.legend(handles, labels, loc='lower center', ncol=len(labels), frameon=False, fontsize=10)
        fig.tight_layout(rect=(0, .07, 1, 1), h_pad=2, w_pad=2)
        fig.savefig(directory / f'{name}.png', dpi=210, facecolor='white')
        fig.savefig(directory / f'{name}.pdf', facecolor='white')
        plt.close(fig)

    fig, axes = plt.subplots(2, 2, figsize=(9.3, 6.3), sharex=True)
    for row, family in enumerate(['selection', 'mobility']):
        for col, noise in enumerate([0, 15]):
            ax = axes[row, col]
            for i, method in enumerate(METHODS):
                values = [effect(family, r, method, noise=noise) for r in RHOS]
                # CI is for the absolute difference; fixed observed baseline is a display scale.
                y = [x['relativePct'] for x in values]
                err = [100 * (x['high'] - x['mean']) / x['baselineMean'] for x in values]
                ax.errorbar(np.array(RHOS) + (i - 1) * .025, y, yerr=err, color=COLORS[method], marker='o', capsize=3, label=LABELS[method])
            ax.axhline(0, color='#777777', lw=.8)
            ax.set_title(f'{"転職なし" if row == 0 else "転職あり"} / 現職評価誤差 SD {noise}')
            ax.set_ylabel('自社累積成果差 / 基準平均 (%)')
            ax.set_xlabel('潜在能力の相関 ρ')
            ax.set_xticks(RHOS)
            ax.grid(axis='y')
    save(fig, '01-policy-effects', *axes[0, 0].get_legend_handles_labels())

    fig, axes = plt.subplots(2, 2, figsize=(9.3, 6.3), sharex=True)
    for row, family in enumerate(['selection', 'mobility']):
        for col, metric in enumerate(['contributorAbility', 'managerAbility']):
            ax = axes[row, col]
            for i, method in enumerate(LABELS):
                values = [cell(family, r, method, metric) for r in RHOS]
                ax.errorbar(np.array(RHOS) + (i - 1.5) * .018, [x['mean'] for x in values], yerr=[x['high'] - x['mean'] for x in values], color=COLORS[method], marker='o', capsize=2, label=LABELS[method])
            ax.set_title(f'{"転職なし" if row == 0 else "転職あり"} / {"実務者" if col == 0 else "管理職"}')
            ax.set_ylabel('在籍集団の平均職務能力 (0-100)')
            ax.set_xlabel('潜在能力の相関 ρ')
            ax.set_xticks(RHOS)
            ax.grid(axis='y')
    save(fig, '02-composition', *axes[0, 0].get_legend_handles_labels())

    fig, axes = plt.subplots(1, 2, figsize=(9.3, 4.5))
    for ax, metric, title in zip(axes, ['output', 'marketOutput'], ['自社の累積成果', '市場5社の累積成果合計']):
        for i, method in enumerate(METHODS):
            values = [effect('mobility', r, method, metric) for r in RHOS]
            ax.errorbar(np.array(RHOS) + (i - 1) * .025, [x['relativePct'] for x in values], yerr=[100 * (x['high'] - x['mean']) / x['baselineMean'] for x in values], color=COLORS[method], marker='o', capsize=3, label=LABELS[method])
        ax.axhline(0, color='#777777', lw=.8)
        ax.set_title(title)
        ax.set_ylabel('累積成果差 / 各基準平均 (%)')
        ax.set_xlabel('潜在能力の相関 ρ')
        ax.set_xticks(RHOS)
        ax.grid(axis='y')
    save(fig, '03-market-effects', *axes[0].get_legend_handles_labels())

    fig, axes = plt.subplots(1, 3, figsize=(9.3, 4.4))
    for ax, rho in zip(axes, RHOS):
        for i, method in enumerate(LABELS):
            values = [cell('mobility', rho, method, metric)['mean'] for metric in ['incoming', 'voluntary']]
            ax.bar(np.arange(2) + (i - 1.5) * .19, values, width=.18, color=COLORS[method], label=LABELS[method])
        ax.set_title(f'ρ = {rho:g}')
        ax.set_xticks([0, 1], ['転入', '転出'])
        ax.set_ylabel('120か月の延べ人数 / 市場試行')
        ax.grid(axis='y')
        ax.set_axisbelow(True)
    save(fig, '04-transfers', *axes[0].get_legend_handles_labels())

    fig, axes = plt.subplots(1, 3, figsize=(9.3, 4.4))
    for ax, rho in zip(axes, RHOS):
        for i, method in enumerate(METHODS):
            values = [effect('mobility', rho, method, month=month) for month in [36, 120, 240]]
            ax.errorbar(np.array([36, 120, 240]) + (i - 1) * 3, [x['relativePct'] for x in values], yerr=[100 * (x['high'] - x['mean']) / x['baselineMean'] for x in values], color=COLORS[method], marker='o', capsize=2, label=LABELS[method])
        ax.set_title(f'ρ = {rho:g}')
        ax.axhline(0, color='#777777', lw=.8)
        ax.set_xticks([36, 120, 240])
        ax.set_xlabel('経過月')
        ax.set_ylabel('累積成果差 / 基準平均 (%)')
        ax.grid(axis='y')
    save(fig, '05-time', *axes[0].get_legend_handles_labels())


if __name__ == '__main__':
    make_figures()
