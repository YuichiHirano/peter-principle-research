"""Scientific figures; all primary correlation and mobility conditions retained."""
import os
os.environ.setdefault('MPLCONFIGDIR','/private/tmp/peter-quarterly-mpl')
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.font_manager import FontProperties
import pandas as pd
from analyze import OUT

FAMILIES=[('monthly','月次・定年なし','#8b949c'),('quarter-no-retirement','四半期・定年なし','#426c91'),('quarter-retirement','四半期・65歳定年','#078277'),('annual-hires','65歳定年・年1回採用','#ac6b31')]

def make_figures():
    font=FontProperties(fname=os.environ.get('PETER_REPORT_FONT','/System/Library/Fonts/Supplemental/Arial Unicode.ttf'))
    plt.rcParams.update({'font.family':font.get_name(),'font.size':10,'axes.spines.top':False,'axes.spines.right':False,'axes.unicode_minus':False,'grid.alpha':.2,'text.color':'#243a3e','svg.fonttype':'path'})
    e=pd.read_csv(OUT/'effects.csv'); c=pd.read_csv(OUT/'cell-means.csv')
    folder=OUT/'figures'; folder.mkdir(exist_ok=True)
    def save(fig,name,legend):
        if legend: fig.legend(*legend,loc='lower center',ncol=2,frameon=False)
        fig.tight_layout(rect=(0,.15 if legend else 0,1,1),w_pad=2)
        fig.savefig(folder/f'{name}.png',dpi=210,facecolor='white');fig.savefig(folder/f'{name}.svg',facecolor='white');plt.close(fig)
        svg=folder/f'{name}.svg'
        svg.write_text('\n'.join(line.rstrip() for line in svg.read_text().splitlines())+'\n')
    fig,axes=plt.subplots(1,3,figsize=(10,4.6),sharey=True)
    for ax,rho in zip(axes,[0,.5,1]):
        for j,(f,label,color) in enumerate(FAMILIES):
            p=e[(e.kind=='policy')&(e.metric=='output')&(e.weight==0)&(e.years==10)&(e.rho==rho)&(e.family==f)].sort_values('monthlyMobility')
            if len(p)==0: continue
            x=[i+(j-1.5)*.05 for i in range(len(p))]
            ax.errorbar(x,p.percent,yerr=p.percentHigh-p.percent,marker='o',ms=4,capsize=2,color=color,label=label)
        ax.axhline(0,color='#81918f',lw=.8);ax.set_xticks(range(3),['0','14.26','48.8']);ax.set_xlabel('四半期の検討率 (%)');ax.set_title(f'能力相関 ρ={rho:g}');ax.grid(axis='y')
    axes[0].set_ylabel('適性重視 - 現職重視の成果差 (%)')
    save(fig,'01-timing',axes[0].get_legend_handles_labels())
    fig,axes=plt.subplots(1,2,figsize=(9.4,4.1))
    for ax,metric,title in zip(axes,['contributor','manager'],['実務者の平均現職能力','管理職の平均現職能力']):
        for w,label,color in [(1,'現職重視','#426c91'),(.5,'50%ずつ','#078277'),(0,'適性重視','#ac6b31')]:
            p=c[(c.family=='quarter-retirement')&(c.rho==.5)&(c.monthlyMobility==.05)&(c.weight==w)].sort_values('years')
            ax.plot(p.years,p[metric],marker='o',color=color,label=label)
        ax.set_xticks([3,10,20]);ax.set_ylim(30,85);ax.set_xlabel('経過年');ax.set_ylabel('能力 (0-100)');ax.set_title(title);ax.grid(axis='y')
    save(fig,'02-roles',axes[0].get_legend_handles_labels())
    fig,axes=plt.subplots(1,2,figsize=(9.4,4.1))
    for ax,metric,title in zip(axes,['output','meanHeadcount'],['10年の自社累積成果','10年間の平均在籍人数']):
        for f,label,color in [FAMILIES[2],FAMILIES[3]]:
            p=c[(c.family==f)&(c.rho==.5)&(c.monthlyMobility==.05)&(c.years==10)].sort_values('weight')
            ax.plot(p.weight*100,p[metric]/(10000 if metric=='output' else 1),marker='o',color=color,label=label)
        ax.set_xlabel('昇進点に占める現職能力 (%)');ax.set_xticks([0,50,100]);ax.set_title(title);ax.grid(axis='y')
    axes[0].set_ylabel('累積成果 (万pt)');axes[1].set_ylabel('在籍人数 (人)')
    save(fig,'03-hiring',axes[0].get_legend_handles_labels())

if __name__=='__main__': make_figures()
