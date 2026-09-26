"""Figures for the progression from single-company promotion to undervaluation exits."""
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
from analyze import OUT, condition_id

COLORS = {'performance': '#4a6374', 'random': '#b67726', 'aptitude': '#087f79'}
LABELS = {'performance': '現職評価順', 'random': '抽選', 'aptitude': '上位職適性順'}


def make_figures():
    font = FontProperties(fname=os.environ.get('PETER_REPORT_FONT', '/System/Library/Fonts/Supplemental/Arial Unicode.ttf'))
    plt.rcParams.update({'font.family': font.get_name(), 'font.size': 11, 'axes.spines.top': False, 'axes.spines.right': False, 'axes.unicode_minus': False, 'grid.alpha': .25, 'text.color': '#293a38', 'axes.edgecolor': '#9eaaa7', 'pdf.fonttype': 42})
    cells = pd.read_csv(OUT / 'cells.csv'); effects = pd.read_csv(OUT / 'effects.csv')
    folder = OUT / 'figures'; folder.mkdir(exist_ok=True)
    def cell(metric, rho, noise=0, policy='performance', exit=False, threshold=0, window=1, month=120):
        key = condition_id(rho, noise, policy, exit, threshold, window)
        return cells[(cells.condition == key) & (cells.month == month) & (cells.metric == metric)].iloc[0]
    def save(fig, name, legend=None):
        if legend: fig.legend(*legend, loc='lower center', ncol=3, frameon=False)
        fig.tight_layout(rect=(0, .09 if legend else 0, 1, 1), w_pad=2, h_pad=2)
        fig.savefig(folder / f'{name}.png', dpi=210, facecolor='white')
        fig.savefig(folder / f'{name}.pdf', facecolor='white'); plt.close(fig)
    fig, axes = plt.subplots(1, 2, figsize=(9.4, 4.5))
    rhos = [0, .25, .5, .75, 1]
    for ax, metric, label in zip(axes, ['gapPct', 'capacity'], ['最適配置に対する不足率 (%)', '職務能力の合計']):
        for j, policy in enumerate(LABELS):
            values = [cell(metric, rho, policy=policy) for rho in rhos]
            ax.errorbar(np.array(rhos) + .012 * (j - 1), [x['mean'] for x in values], yerr=[x.high - x['mean'] for x in values], capsize=2, marker='o', color=COLORS[policy], label=LABELS[policy])
        ax.set_ylabel(label); ax.set_xlabel('潜在能力の相関 ρ'); ax.set_xticks(rhos); ax.grid(axis='y')
    save(fig, '01-correlation-optimum', axes[0].get_legend_handles_labels())

    fig, axes = plt.subplots(1, 3, figsize=(9.4, 4.5))
    for ax, rho in zip(axes, [0, .5, 1]):
        for exit, label, color in [(False, '転職なし', '#4a6374'), (True, '過小評価で即転職', '#bc673d')]:
            values = [cell('capacity', rho, noise=noise, exit=exit) for noise in [0, 5, 15, 30]]
            ax.errorbar([0, 5, 15, 30], [x['mean'] for x in values], yerr=[x.high - x['mean'] for x in values], capsize=2, marker='o', color=color, label=label)
        ax.set_title(f'ρ = {rho:g}'); ax.set_xlabel('評価誤差の標準偏差'); ax.set_ylabel('職務能力の合計'); ax.grid(axis='y')
    save(fig, '02-undervaluation', axes[0].get_legend_handles_labels())

    fig, axes = plt.subplots(1, 3, figsize=(9.4, 4.6))
    for ax, metric, label in zip(axes, ['exitRate', 'headcount', 'capacityPerPerson'], ['転職件数 / 100人月', '期末在籍人数', '在籍者の平均現職能力']):
        for exit, name, color in [(False, '転職なし', '#4a6374'), (True, '過小評価で即転職', '#bc673d')]:
            values = [cell(metric, .5, noise=noise, exit=exit) for noise in [0, 5, 15, 30]]
            ax.errorbar([0, 5, 15, 30], [x['mean'] for x in values], yerr=[x.high - x['mean'] for x in values], capsize=2, marker='o', color=color, label=name)
        ax.set_xlabel('評価誤差の標準偏差'); ax.set_ylabel(label); ax.grid(axis='y')
    save(fig, '03-retention-components', axes[0].get_legend_handles_labels())

    fig, axes = plt.subplots(1, 3, figsize=(9.4, 4.6))
    for ax, metric, label in zip(axes, ['capacity', 'exitRate', 'gapPct'], ['職務能力の合計', '転職件数 / 100人月', '最適配置に対する不足率 (%)']):
        for window, color in [(1, '#4a6374'), (3, '#087f79'), (12, '#7661b5')]:
            values = [cell(metric, .5, noise=15, exit=True, threshold=d, window=window) for d in [0, 10, 20]]
            ax.errorbar([0, 10, 20], [x['mean'] for x in values], yerr=[x.high - x['mean'] for x in values], capsize=2, marker='o', color=color, label=f'評価{window}か月')
        ax.set_xlabel('転職に必要な順位差 (ポイント)'); ax.set_ylabel(label); ax.grid(axis='y')
    save(fig, '04-threshold-window', axes[0].get_legend_handles_labels())

    fig, axes = plt.subplots(1, 2, figsize=(9.4, 4.5))
    for ax, metric, label in zip(axes, ['cumulativeCapacity', 'teamOutput'], ['累積職務能力への影響 (%)', '既存のチーム成果への影響 (%)']):
        for rho, color in [(0, '#4a6374'), (.5, '#087f79'), (1, '#7661b5')]:
            values = [effects[(effects.stage == 2) & (effects.rho == rho) & (effects.label == f'noise{noise}') & (effects.month == 120) & (effects.metric == metric)].iloc[0] for noise in [0, 5, 15, 30]]
            ax.errorbar([0, 5, 15, 30], [x.relativePct for x in values], yerr=[100 * (x.high - x['mean']) / x.baselineMean for x in values], capsize=2, marker='o', color=color, label=f'ρ = {rho:g}')
        ax.axhline(0, color='#777777', lw=.8); ax.set_xlabel('評価誤差の標準偏差'); ax.set_ylabel(label); ax.grid(axis='y')
    save(fig, '05-team-output', axes[0].get_legend_handles_labels())


if __name__ == '__main__': make_figures()
