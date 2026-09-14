"""Validate all simulated replications, compute paired Monte Carlo summaries, and plot.

Run from repository root: python scripts/research/analyze.py
"""
import gzip
import hashlib
import json
import math
import os
import tempfile
from pathlib import Path

os.environ.setdefault("MPLCONFIGDIR", str(Path(tempfile.gettempdir()) / "peter-matplotlib"))
import numpy as np
import pandas as pd
from scipy import stats
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib import font_manager

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "research/peter-lab-2026-09"
FIG = OUT / "figures"
FIG.mkdir(exist_ok=True)
MANIFEST = json.loads((OUT / "manifest.json").read_text())
METRICS = ["net", "gross", "cost", "satisfaction", "departedSatisfaction", "voluntaryRate", "highRate",
           "managerAbility", "contributorAbility", "executiveAbility", "fit", "mismatch", "kpi",
           "promotedSource", "promotedTarget", "promotionCount", "headcount", "specialists",
           "payroll", "hiringCost", "assessmentCost", "trainingCost", "specialistPay", "vacancies"]
COLORS = ["#24594e", "#526fc2", "#bf7848", "#90558c", "#6e9656"]
font = Path(os.environ.get("PETER_REPORT_FONT", "/System/Library/Fonts/ヒラギノ角ゴシック W3.ttc"))
if font.exists():
    font_manager.fontManager.addfont(str(font))
    plt.rcParams["font.family"] = font_manager.FontProperties(fname=str(font)).get_name()
plt.rcParams.update({"font.size": 10, "axes.spines.top": False, "axes.spines.right": False,
                     "axes.titleweight": "bold", "axes.grid": True, "grid.alpha": .2,
                     "axes.unicode_minus": False, "savefig.facecolor": "white", "svg.fonttype": "path"})


def describe(values):
    values = np.asarray(values, dtype=float)
    values = values[np.isfinite(values)]
    n = len(values)
    if not n:
        return {"n": 0, "mean": np.nan, "sd": np.nan, "mcse": np.nan, "low": np.nan, "high": np.nan, "median": np.nan, "p05": np.nan, "p95": np.nan}
    mean = float(values.mean())
    sd = float(values.std(ddof=1)) if n > 1 else 0.
    se = sd / math.sqrt(n)
    half = stats.t.ppf(.975, n - 1) * se if n > 1 else np.nan
    return {"n": n, "mean": mean, "sd": sd, "mcse": se, "low": mean - half, "high": mean + half,
            "median": float(np.median(values)), "p05": float(np.quantile(values, .05)), "p95": float(np.quantile(values, .95))}


def holm(pvalues):
    p = np.asarray(pvalues)
    order = np.argsort(p)
    corrected = np.maximum.accumulate(p[order] * (len(p) - np.arange(len(p))))
    result = np.empty_like(corrected)
    result[order] = np.minimum(corrected, 1)
    return result


def wilson(wins, n):
    z = stats.norm.ppf(.975)
    p = wins / n
    center = (p + z*z/(2*n)) / (1 + z*z/n)
    half = z * np.sqrt(p*(1-p)/n + z*z/(4*n*n)) / (1 + z*z/n)
    return center - half, center + half


def validate(raw):
    for path, expected_hash in MANIFEST['sourceHashes'].items():
        assert hashlib.sha256((ROOT / path).read_bytes()).hexdigest() == expected_hash, path
    completion = json.loads((OUT / "completion.json").read_text())
    assert hashlib.sha256(raw).hexdigest() == completion["rawSha256"]
    with gzip.open(OUT / "raw.jsonl.gz", "rt") as stream:
        df = pd.DataFrame(json.loads(line) for line in stream)
    assert len(df) == completion["rows"] == MANIFEST["plannedTrajectories"] * 3
    assert not df.duplicated(["environment", "method", "replicate", "month"]).any()
    assert np.isfinite(df[["net", "gross", "cost", "headcount"]].to_numpy()).all()
    assert np.max(np.abs(df.net - df.gross + df.cost)) < 1e-6
    assert df.headcount.between(0, 111).all()
    assert df.groupby("replicate").seed.nunique().eq(1).all()
    expected = set()
    for env in MANIFEST["environments"]:
        for method in env["policies"]:
            for month in MANIFEST["checkpoints"]:
                key = (env["id"], method["id"], month)
                expected.add(key)
                group = df[(df.environment == key[0]) & (df.method == key[1]) & (df.month == key[2])]
                assert set(group.replicate) == set(range(env["n"])), key
    assert set(df.groupby(["environment", "method", "month"]).groups) == expected
    return df


def replay_examples(df):
    examples = [('selection-r0-e0', 'aptitude'), ('selection-r1-e0', 'random'),
                ('incentives-l0.6-a0.3', 'learning50'), ('retention-p1.3-specialty', 'specialist')]
    directory = OUT / 'replay'
    directory.mkdir(exist_ok=True)
    metadata = []
    for environment, method in examples:
        env = next(e for e in MANIFEST['environments'] if e['id'] == environment)
        part = df[(df.environment == environment) & (df.month == 120)]
        pivot = part.pivot(index='replicate', columns='method', values='net')
        delta = pivot[method] - pivot.performance
        replicate = int((delta - delta.mean()).abs().idxmin())
        seed = part[part.replicate == replicate].seed.iloc[0]
        value = {'kind': 'conditions', 'schemaVersion': 1, 'modelVersion': MANIFEST['modelVersion'],
                 'config': {**env['config'], 'seed': seed},
                 'policyA': env['policies'][0]['policy'], 'policyB': next(p['policy'] for p in env['policies'] if p['id'] == method)}
        filename = f'{environment}-{method}.json'
        (directory / filename).write_text(json.dumps(value, ensure_ascii=False, indent=2)+'\n')
        metadata.append({'file': filename, 'seed': seed, 'replicate': replicate, 'selection': 'closest paired net difference to cell mean at month 120',
                         'expectedA120': float(pivot.loc[replicate, 'performance']), 'expectedB120': float(pivot.loc[replicate, method]),
                         'pairDifference120': float(delta.loc[replicate]), 'meanDifference120': float(delta.mean())})
    (OUT / 'replay-examples.json').write_text(json.dumps(metadata, ensure_ascii=False, indent=2)+'\n')


def summarize(df):
    cells, effects = [], []
    for env in MANIFEST["environments"]:
        for month in MANIFEST["checkpoints"]:
            block = df[(df.environment == env["id"]) & (df.month == month)]
            base = block[block.method == "performance"].set_index("replicate").sort_index()
            for method in env["policies"]:
                group = block[block.method == method["id"]].set_index("replicate").sort_index()
                assert group.seed.equals(base.seed)
                identity = {"environment": env["id"], "family": env["family"], "method": method["id"], "label": method["label"], "month": month}
                for metric in METRICS:
                    cells.append({**identity, "metric": metric, **describe(group[metric])})
                    if method["id"] == "performance":
                        continue
                    valid = group[metric].notna() & base[metric].notna()
                    a, b = base.loc[valid, metric].to_numpy(), group.loc[valid, metric].to_numpy()
                    d = b - a
                    result = {**identity, "metric": metric, **describe(d)}
                    result["baselineMean"] = a.mean() if len(a) else np.nan
                    result["relativePct"] = result["mean"] / result["baselineMean"] * 100 if result["baselineMean"] > 0 else np.nan
                    if metric == "net":
                        n, se = len(d), result["mcse"]
                        result["p_raw"] = float(2 * stats.t.sf(abs(result["mean"] / se), n-1)) if se else float(result["mean"] == 0)
                        result["dz"] = result["mean"] / result["sd"] if result["sd"] else np.nan
                        wins, draws = int((d > 1e-6).sum()), int((np.abs(d) <= 1e-6).sum())
                        result.update(wins=wins, draws=draws, losses=n-wins-draws, winRate=wins/n, winMCSE=np.sqrt((wins/n)*(1-wins/n)/n))
                        result["winLow"], result["winHigh"] = wilson(wins, n)
                        result["pairedVarianceReduction"] = 1 - d.var(ddof=1)/(a.var(ddof=1)+b.var(ddof=1)) if a.var(ddof=1)+b.var(ddof=1) else np.nan
                        key = int.from_bytes(hashlib.sha256(f"{env['id']}:{method['id']}:{month}".encode()).digest()[:8], 'big')
                        rng = np.random.default_rng(np.random.SeedSequence([20260914, key]))
                        means = d[rng.integers(n, size=(10000, n))].mean(axis=1)
                        result["bootstrapLow"], result["bootstrapHigh"] = np.quantile(means, [.025, .975])
                    effects.append(result)
    cells, effects = pd.DataFrame(cells), pd.DataFrame(effects)
    net = effects.metric.eq("net")
    assert net.sum() == 351
    effects.loc[net, "p_holm"] = holm(effects.loc[net, "p_raw"])
    effects.loc[net, "bonferroniLow"] = effects.loc[net, "mean"] - stats.t.ppf(1-.05/(2*351), effects.loc[net, "n"]-1) * effects.loc[net, "mcse"]
    effects.loc[net, "bonferroniHigh"] = effects.loc[net, "mean"] + stats.t.ppf(1-.05/(2*351), effects.loc[net, "n"]-1) * effects.loc[net, "mcse"]
    cells.to_csv(OUT / "cells.csv", index=False)
    effects.to_csv(OUT / "effects.csv", index=False)
    effects[net].to_csv(OUT / "net-contrasts.csv", index=False)
    # Weighted rates are additional descriptions, distinct from mean company rates.
    pooled = df.groupby(["environment", "method", "month"])[["personMonths", "highPersonMonths", "voluntary", "highDepartures"]].sum()
    pooled["pooledVoluntaryRate"] = pooled.voluntary / pooled.personMonths * 100
    pooled["pooledHighRate"] = pooled.highDepartures / pooled.highPersonMonths.replace(0, np.nan) * 100
    pooled.to_csv(OUT / "pooled-rates.csv")
    return cells, effects


def figures(df, cells, effects):
    def save(fig, name):
        fig.savefig(FIG / f"{name}.png", dpi=200, bbox_inches="tight")
        fig.savefig(FIG / f"{name}.svg", bbox_inches="tight")
        svg = FIG / f"{name}.svg"
        svg.write_text('\n'.join(line.rstrip() for line in svg.read_text().splitlines())+'\n')
        plt.close(fig)
    def line(ax, data, x, color, label, scale=1000):
        data = data.sort_values(x)
        ax.errorbar(data[x], data["mean"]/scale, yerr=[(data["mean"]-data.low)/scale, (data.high-data["mean"])/scale], marker="o", markersize=4, capsize=3, color=color, label=label)
    config = {e["id"]: e["config"] for e in MANIFEST["environments"]}
    e = effects[effects.metric.eq("net")].copy()
    for key in ["correlation", "performanceNoise", "learningRate", "developmentAlignment", "marketPay"]:
        e[key] = e.environment.map(lambda x: config[x][key])
    fig, axes = plt.subplots(1, 3, figsize=(12, 3.6), sharey=True, layout="constrained")
    for ax, noise in zip(axes, [0, 15, 30]):
        part = e[(e.family == 'selection') & (e.month == 120) & (e.performanceNoise == noise)]
        for color, method, label in zip(COLORS, ['random', 'aptitude', 'mixed'], ['抽選', '適性検査', '実績50%・適性50%']):
            line(ax, part[part.method == method], 'correlation', color, label)
        ax.axhline(0, color='#555', linewidth=.8); ax.set_title(f'現職評価の誤差 SD={noise}')
        ax.set_xlabel('潜在尺度の能力相関 ρ'); ax.set_xticks([0, .25, .5, .75, 1])
    axes[0].set_ylabel('実績選抜との差（千成果単位）'); axes[0].legend(fontsize=8)
    save(fig, '01-selection')

    fig, axes = plt.subplots(1, 3, figsize=(12, 3.5), layout="constrained")
    for ax, metric, title in zip(axes, ['promotedSource', 'managerAbility', 'contributorAbility'], ['昇進者の昇進前の実務能力', '120月末の管理職能力', '120月末の実務担当能力']):
        part = cells[(cells.family == 'selection') & (cells.month == 120) & (cells.metric == metric)].copy()
        part['rho'] = part.environment.map(lambda x: config[x]['correlation'])
        part = part[part.environment.map(lambda x: config[x]['performanceNoise'] == 0)]
        for color, method, label in zip(COLORS, ['performance', 'random', 'aptitude', 'mixed'], ['実績', '抽選', '適性', '混合']):
            line(ax, part[part.method == method], 'rho', color, label, 1)
        ax.set_title(title, fontsize=10); ax.set_xlabel('能力相関 ρ'); ax.set_ylabel('能力（0-100）')
    axes[0].legend(fontsize=8)
    save(fig, '02-mechanism')

    fig, axes = plt.subplots(1, 2, figsize=(9, 3.5), sharey=True, layout='constrained')
    for ax, noise in zip(axes, [0, 20]):
        part = e[(e.family == 'window') & (e.month == 120) & (e.performanceNoise == noise)]
        for color, method, label in zip(COLORS, ['window3', 'window12'], ['3か月平均', '12か月平均']):
            line(ax, part[part.method == method], 'correlation', color, label)
        ax.axhline(0, color='#555', linewidth=.8); ax.set_title(f'現職誤差SD={noise}・仕事の運SD=20%')
        ax.set_xlabel('能力相関 ρ'); ax.set_xticks([0,.5,1])
    axes[0].set_ylabel('1か月評価との差（千成果単位）'); axes[0].legend(fontsize=8)
    save(fig, '03-window')

    fig, axes = plt.subplots(1, 3, figsize=(12, 3.6), sharey=True, layout='constrained')
    for ax, speed in zip(axes, [.2,.6,1.2]):
        part = e[(e.family == 'training') & (e.learningRate == speed)]
        for color, method, label in zip(COLORS, ['current10','current20','next20','candidate20'], ['全員・現職10%','全員・現職20%','全員・上位20%','候補・上位20%']):
            line(ax, part[part.method == method], 'month', color, label)
        ax.axhline(0, color='#555', linewidth=.8); ax.set_title(f'学習速度={speed}'); ax.set_xlabel('月'); ax.set_xticks([36,120,240])
    axes[0].set_ylabel('研修なしとの差（千成果単位）'); axes[0].legend(fontsize=7)
    save(fig, '04-training')

    fig, axes = plt.subplots(1, 2, figsize=(9, 3.5), sharey=True, layout='constrained')
    for ax, speed in zip(axes, [.6,1.2]):
        part = e[(e.family == 'incentives') & (e.learningRate == speed)]
        for color, month in zip(COLORS, [36,120,240]):
            line(ax, part[part.month == month], 'developmentAlignment', color, f'{month}か月')
        ax.axhline(0, color='#555', linewidth=.8); ax.set_title(f'学習速度={speed}')
        ax.set_xlabel('能力開発との整合性 η'); ax.set_xticks([0,.3,1])
    axes[0].set_ylabel('実務のみ評価との差（千成果単位）'); axes[0].legend(fontsize=8)
    save(fig, '05-incentives')

    fig, axes = plt.subplots(2, 2, figsize=(10, 6), layout='constrained')
    for col, preference in enumerate(['balanced','specialty']):
        for row, metric in enumerate(['net','highRate']):
            ax = axes[row,col]
            part = effects[(effects.family == 'retention') & (effects.month == 120) & (effects.metric == metric) & effects.environment.str.endswith(preference)].copy()
            part['marketPay'] = part.environment.map(lambda x: config[x]['marketPay'])
            for color, method, label in zip(COLORS, ['specialist','recognition','salary110'], ['専門職・手当30%','専門職・手当0%','給与10%増']):
                line(ax, part[part.method == method], 'marketPay', color, label, 1000 if metric == 'net' else 1)
            ax.axhline(0, color='#555', linewidth=.8); ax.set_xlabel('社外の給与倍率'); ax.set_xticks([1.1,1.3,1.5])
            ax.set_ylabel('純成果差（千成果単位）' if row == 0 else '高能力者転職率差（pp / 人月）')
            if row == 0: ax.set_title('希望が均等' if col == 0 else '専門性の希望が強い')
    axes[0,0].legend(fontsize=8)
    save(fig, '06-retention')

    fig, axes = plt.subplots(1, 3, figsize=(12, 3.5), layout='constrained')
    for ax, env, title in zip(axes, ['bundles-baseline','bundles-growth','bundles-market'], ['成長・市場なし','成長あり','転職市場あり']):
        part = cells[(cells.environment == env) & (cells.month == 120) & (cells.metric == 'net')]
        for i, (method, label) in enumerate(zip(['performance','nova','grove','craft','chance'], ['MERIT','NOVA','GROVE','CRAFT','CHANCE'])):
            data = part[part.method == method].iloc[0]
            ax.bar(i, data['mean']/1000, yerr=(data.high-data['mean'])/1000, capsize=3, color=COLORS[i])
        ax.set_xticks(range(5), ['MERIT','NOVA','GROVE','CRAFT','CHANCE'], rotation=35, ha='right'); ax.set_title(title)
    axes[0].set_ylabel('120か月累積純成果（千成果単位）')
    save(fig, '07-bundles')

    fig, axes = plt.subplots(1, 3, figsize=(12, 3.5), sharey=True, layout='constrained')
    for ax, rho in zip(axes, [0,.5,1]):
        part = df[(df.environment == f'selection-r{rho:g}-e0') & (df.month == 120)]
        pivot = part.pivot(index='replicate', columns='method', values='net')
        for color, method, label in zip(COLORS, ['random','aptitude'], ['抽選','適性検査']):
            delta = np.sort((pivot[method]-pivot.performance)/1000)
            ax.step(delta, np.arange(1,len(delta)+1)/len(delta), where='post', color=color, label=label)
        ax.axvline(0, color='#555', linewidth=.8); ax.set_title(f'能力相関 ρ={rho}'); ax.set_xlabel('実績選抜との差（千成果単位）')
    axes[0].set_ylabel('シード間の経験累積分布'); axes[0].legend(fontsize=8)
    save(fig, '08-distribution')


if __name__ == '__main__':
    assert np.allclose(holm([.01,.04,.03]), [.03,.06,.06])
    assert describe([1,2,3])['mean'] == 2
    assert describe([1,2,3])['sd'] == 1
    assert 0 <= wilson(0,128)[0] + 1e-12 and wilson(128,128)[1] <= 1 + 1e-12
    raw = (OUT / 'raw.jsonl.gz').read_bytes()
    df = validate(raw)
    cells, effects = summarize(df)
    figures(df, cells, effects)
    replay_examples(df)
    net = effects[effects.metric.eq('net')]
    diagnostics = {'rows': len(df), 'uniqueSeeds': df.seed.nunique(), 'cellsIncludingTime': len(df.groupby(['environment','method','month'])),
                   'netContrasts': len(net), 'missingNetPairs': int(net.n.isna().sum()), 'nullHighRateRows': int(df.highRate.isna().sum()),
                   'significantHolmPositive': int(((net.p_holm<.05)&(net['mean']>0)).sum()),
                   'significantHolmNegative': int(((net.p_holm<.05)&(net['mean']<0)).sum()),
                   'tBootstrapDirectionDisagreements': int((((net.low>0)&(net.bootstrapLow<=0))|((net.high<0)&(net.bootstrapHigh>=0))).sum()),
                   'medianPairedVarianceReduction': float(net.pairedVarianceReduction.median()),
                   'maxNetMCSE': float(net.mcse.max()), 'medianNetMCSE': float(net.mcse.median()),
                   'software': {'numpy': np.__version__, 'pandas': pd.__version__, 'scipy': __import__('scipy').__version__, 'matplotlib': matplotlib.__version__},
                   'rawSha256': hashlib.sha256(raw).hexdigest()}
    (OUT / 'analysis.json').write_text(json.dumps(diagnostics, ensure_ascii=False, indent=2)+'\n')
    print(json.dumps(diagnostics, ensure_ascii=False, indent=2))
