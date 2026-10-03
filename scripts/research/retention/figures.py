"""Standalone scientific figures with the full prespecified condition range."""
import os
import tempfile
from pathlib import Path
os.environ.setdefault('MPLCONFIGDIR', str(Path(tempfile.gettempdir()) / 'peter-retention-mpl'))
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.font_manager import FontProperties
import numpy as np
import pandas as pd
from analyze import OUT, estimate

COLORS = ['#426c91','#078277','#ac6b31']
FAMILIES = [('main','基本条件'),('linked-hiring','採用も昇進基準に連動'),('score','転職動機を評価点に変更'),
            ('all-performance','競合すべて現職重視'),('all-aptitude','競合すべて適性重視'),('noise10','双方の評価誤差10'),('threshold15','必要な順位差15')]

def make_figures():
    font = FontProperties(fname=os.environ.get('PETER_REPORT_FONT', '/System/Library/Fonts/Supplemental/Arial Unicode.ttf'))
    plt.rcParams.update({'font.family':font.get_name(), 'font.size':11, 'axes.spines.top':False,'axes.spines.right':False,
                         'axes.unicode_minus':False,'grid.alpha':.2,'text.color':'#243a3e','svg.fonttype':'path'})
    e = pd.read_csv(OUT/'effects.csv'); cells = pd.read_csv(OUT/'cell-means.csv'); runs = pd.read_csv(OUT/'own-runs.csv.gz')
    folder = OUT/'figures'; folder.mkdir(exist_ok=True)
    def effect(rho, rate, metric='output', family='main', weight=0):
        return e[(e.rho==rho)&(e.mobility==rate)&(e.metric==metric)&(e.family==family)&(e.weight==weight)&(e.kind=='policy')].iloc[0]
    def save(fig, name, legend=None):
        if legend: fig.legend(*legend, loc='lower center', ncol=3, frameon=False)
        fig.tight_layout(rect=(0,.1 if legend else 0,1,1),w_pad=2.5)
        fig.savefig(folder/f'{name}.png', dpi=210, facecolor='white')
        fig.savefig(folder/f'{name}.svg', facecolor='white'); plt.close(fig)
    fig, axes = plt.subplots(1,2,figsize=(9.4,4.6))
    for ax, metric, title in zip(axes,['output','meanCapacity'],['自社累積成果への影響','自社の期間平均能力への影響']):
        for rho, color in zip([0,.5,1],COLORS):
            v = [effect(rho,r,metric) for r in [0,.05,.2,1]]
            ax.errorbar(range(4),[x.percent for x in v],yerr=[x.percentHigh-x.percent for x in v],color=color,marker='o',capsize=3,label=f'相関 ρ={rho:g}')
        ax.axhline(0,color='#81918f',lw=.8);ax.set_xticks(range(4),['0','5','20','100'])
        ax.set_xlabel('月次転職検討率 (%)');ax.set_ylabel('適性重視 - 現職重視 (%)');ax.set_title(title);ax.grid(axis='y')
    save(fig,'01-reversal',axes[0].get_legend_handles_labels())
    fig, axes = plt.subplots(1,2,figsize=(9.4,4.4))
    for ax, metric, title in zip(axes,['contributor','manager'],['実務者の平均現職能力','管理職の平均現職能力']):
        for w,label,color in zip([1,.5,0],['現職重視','50%ずつ','適性重視'],COLORS):
            part=cells[(cells.family=='main')&(cells.rho==.5)&(cells.mobility==.2)&(cells.weight==w)].sort_values('month')
            ax.plot(part.month,part[metric],color=color,marker='o',ms=3,label=label)
        ax.set_xlabel('経過月');ax.set_ylabel('能力 (0-100)');ax.set_ylim(25,85);ax.set_title(title);ax.grid(axis='y')
    save(fig,'02-sorting',axes[0].get_legend_handles_labels())
    fig,ax=plt.subplots(figsize=(9.4,4.9))
    for k,(rho,color) in enumerate(zip([0,.5],COLORS)):
        v=[effect(rho,.2,family=f) for f,_ in FAMILIES]
        y=np.arange(len(v))+(k-.5)*.2
        ax.errorbar([x.percent for x in v],y,xerr=[x.percentHigh-x.percent for x in v],fmt='o',capsize=3,color=color,label=f'相関 ρ={rho:g}')
    ax.set_yticks(range(len(FAMILIES)),[name for _,name in FAMILIES]);ax.invert_yaxis();ax.axvline(0,color='#81918f',lw=.8)
    ax.set_xlabel('自社累積成果：適性重視 - 現職重視 (%)');ax.grid(axis='x')
    save(fig,'03-sensitivity',ax.get_legend_handles_labels())
    fig,axes=plt.subplots(1,2,figsize=(9.4,4.5))
    part=runs[(runs.family=='main')&(runs.rho==.5)&(runs.mobility==.2)&(runs.month==120)]
    for ax,metric,title,color in zip(axes,['output','marketOutput'],['自社累積成果','5社の累積成果合計'],COLORS):
        p=part.pivot(index='replicate',columns='weight',values=metric);base=p[1].mean()
        v=[estimate(p[w]-p[1]) for w in [0,.25,.5,.75,1]]
        ax.errorbar([0,25,50,75,100],[100*x['difference']/base for x in v],yerr=[100*(x['high']-x['difference'])/base for x in v],fmt='o-',color=color,capsize=3)
        ax.axhline(0,color='#81918f',lw=.8);ax.set_xlabel('自社の昇進点に占める現職能力 (%)');ax.set_xticks([0,25,50,75,100])
        ax.set_ylabel('現職重視に対する差 (%)');ax.set_title(title);ax.grid(axis='y')
    save(fig,'04-policy-market')

if __name__=='__main__': make_figures()
