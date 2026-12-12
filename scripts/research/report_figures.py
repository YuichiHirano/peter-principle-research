"""Render the figures in output/README.md from the archived December runs."""
import csv
import gzip
import json
import os
from pathlib import Path

import matplotlib as mpl
import numpy as np

mpl.use("Agg")
from matplotlib import font_manager as fm, pyplot as plt

ROOT = Path(__file__).resolve().parents[2]
LARGE = ROOT / "research/peter-strength-2026-12"
SMALL = ROOT / "research/peter-channels-2026-12"
OUT = ROOT / "output/figures"
INK, MUTED, GRID = "#142c43", "#445a6d", "#d9e2e9"
BLUE, TEAL, ORANGE = "#2755a5", "#007568", "#bc4718"


def setup():
    if path := os.getenv("PETER_REPORT_FONT"):
        fm.fontManager.addfont(path)
        font = fm.FontProperties(fname=path).get_name()
    else:
        choices = ("Hiragino Sans", "Noto Sans CJK JP", "Noto Sans JP", "Yu Gothic")
        font = next((f for f in choices if f in fm.get_font_names()), None)
        if not font:
            raise RuntimeError("Set PETER_REPORT_FONT to a Japanese font file.")
    mpl.rcParams.update({
        "font.family": ["DejaVu Sans", font], "font.size": 13,
        "text.color": INK, "axes.labelcolor": MUTED, "axes.labelpad": 10,
        "xtick.color": MUTED, "ytick.color": MUTED, "axes.axisbelow": True,
        "xtick.major.size": 0, "ytick.major.size": 0,
        "xtick.major.pad": 8, "ytick.major.pad": 8,
        "axes.spines.top": False, "axes.spines.right": False,
        "axes.spines.left": False, "axes.spines.bottom": False,
        "grid.color": GRID, "grid.linewidth": .8, "savefig.dpi": 160,
    })
    OUT.mkdir(parents=True, exist_ok=True)


def chart(title, subtitle, bounds):
    fig = plt.figure(figsize=(10, 5.8))
    fig.text(.045, .90, title, fontsize=20, weight="bold")
    fig.text(.045, .827, subtitle, fontsize=14, color=MUTED)
    return fig, fig.add_axes(bounds)


def save(fig, name):
    fig.savefig(OUT / f"{name}.png", facecolor="white")
    plt.close(fig)


def trajectories(summary):
    with gzip.open(LARGE / "paths.json.gz") as stream:
        data = json.load(stream)
    fig, ax = chart("適性不足の管理職が増えたのは、役職間の能力相関が 0 のときだけ",
                    "現職の成績で昇進を決める会社  ｜  適性不足の人数の増減（管理職 110 人中）",
                    [.105, .123, .62, .635])
    ax.set(xlim=(0, 10), ylim=(-25, 8.5), yticks=range(-25, 6, 5),
           xticks=range(0, 11, 2), xticklabels=["開始時", "2年", "4年", "6年", "8年", "10年"])
    ax.yaxis.set_major_formatter(lambda v, _: f"{v:+.0f}".replace("-", "−") if v else "0人")
    ax.grid(axis="y")
    ax.axhline(0, color=INK, lw=1.35)
    ax.axhspan(0, 8.5, color="#fff3eb", zorder=-2)
    for rho, color, style, dy in [(0, ORANGE, "-", .2), (.5, BLUE, "--", 1.5), (.9, TEAL, "-.", -.3)]:
        setup = (rho, .05, 15)
        rows = [r for r in data["paths"] if
                tuple(r["setup"][k] for k in ("rho", "mobility", "aptitudeNoise")) == setup]
        assert sorted(r["setup"]["seed"] for r in rows) == list(range(1, 33))
        merit = summary[setup]["firms"][1]
        observations = np.array([r["periods"] for r in rows])[:, :, 1, data["fields"].index("low")]
        assert observations.shape == (32, 40)
        y = np.r_[merit["initialLow"], observations.mean(axis=0)]
        np.testing.assert_allclose(y[-1], merit["low"], atol=1e-6)
        change = y - y[0]
        ax.plot(np.arange(41)/4, change, color=color, linestyle=style, lw=3)
        ax.scatter([10], change[-1], s=56, color=color, clip_on=False, zorder=4)
        label = f"能力相関 {rho}"
        direction = "増" if change[-1] > 0 else "減"
        ax.text(10.31, change[-1]+dy+1.17, label, color=MUTED, va="center", fontsize=13)
        ax.text(10.31, change[-1]+dy-1.17, f"{abs(change[-1]):.1f} 人{direction}",
                color=color, va="center", fontsize=17, weight="bold")
    save(fig, "manager-fit")


def difference_axis(ax, low, high):
    ax.set(xlim=(-21, 6), ylim=(low, high), xticks=[-20, -15, -10, -5, 0, 5], yticks=[])
    ax.grid(axis="x")
    ax.axvline(0, color=INK, lw=1.4)


def difference_bar(ax, y, value, *, total=False, interval=None):
    color = BLUE if value > 0 else ORANGE
    ax.barh(y, value, height=.58, color=color, alpha=1 if total else .50)
    if interval is not None:
        ax.errorbar(value, y, xerr=interval, color=INK, capsize=6, capthick=1.8, lw=2)
    inside = abs(value) > 8
    offset = 0.7 + (interval or 0)
    left = value < 0 and not inside
    ax.text(value - offset if left else value + offset, y, f"{value:+.2f}".replace("-", "−"),
            ha="right" if left else "left",
            va="center", color=("white" if total else INK) if inside else color, weight="bold", fontsize=15)


def decomposition(summary):
    fig, ax = chart("転職検討率 5% では、担当者の減産が管理職の改善分を上回る",
                    "10 年間の総合力の差（適性重視 − 現職重視、点）",
                    [.305, .115, .62, .57])
    difference_axis(ax, -.65, 6.65)
    fig.text(.305, .71, "← 現職重視が優位", color=ORANGE, weight="bold")
    fig.text(.925, .71, "適性重視が優位 →", color=BLUE, weight="bold", ha="right")
    ax.plot([.045, .945], [.4, .4], transform=fig.transFigure, color=GRID, clip_on=False)
    for top, rate, label in [(6, 0, "転職なし"), (2, .05, "転職検討率\n5%")]:
        cell = summary[.5, rate, 15]
        total = cell["balanced"]["mean"]
        np.testing.assert_allclose(cell["front"]+cell["leadership"], total, atol=2e-6)
        trans = ax.get_yaxis_transform()
        ax.text(-.405, top-1, label, va="center", transform=trans, weight="bold", fontsize=15)
        for row, (name, value) in enumerate([("管理職分", cell["leadership"]),
                                             ("担当者分", cell["front"]), ("合計", total)]):
            ax.text(-.038, top-row, name, fontsize=14, ha="right", va="center", transform=trans,
                    weight="bold" if row == 2 else "normal")
            difference_bar(ax, top-row, value, total=row == 2)
    save(fig, "production-breakdown")


def contrasts(summary):
    sensitivity = json.loads((LARGE / "sensitivity.json").read_text())
    def estimate(cost, pref):
        return next(c for c in sensitivity if (c["mobility"], c["cost"], c["preference"]) == (.05, cost, pref))

    fig, ax = chart("社員が昇進の見込みだけで転職先を選ぶと、適性重視が勝る",
                    "四半期の転職検討率はすべて 5%  ｜  総合力の差（適性重視 − 現職重視、点）",
                    [.305, .14, .64, .565])
    difference_axis(ax, -.5, 2.5)
    rows = [("昇進と評価", 4, summary[.5, .05, 15]["balanced"]),
            ("昇進だけ", 4, estimate(4, "promotion")),
            ("昇進と評価", 15, estimate(15, "individual"))]
    for y, (motive, cost, stats) in zip([2, 1, 0], rows):
        trans = ax.get_yaxis_transform()
        ax.text(-.405, y+.12, motive, transform=trans, va="center", weight="bold", fontsize=16)
        ax.text(-.405, y-.15, f"移動費用 {cost} 点", transform=trans, va="center", color=MUTED)
        difference_bar(ax, y, stats["mean"], total=True, interval=1.96*stats["se"])
    ax.plot([.045, .945], [.328, .328], transform=fig.transFigure, color=GRID, clip_on=False)
    fig.text(.305, .73, "← 現職重視が優位", color=ORANGE, weight="bold")
    fig.text(.945, .73, "適性重視が優位 →", color=BLUE, weight="bold", ha="right")
    save(fig, "policy-difference")


def spillovers():
    with gzip.open(SMALL / "runs.jsonl.gz") as stream:
        cases = [r for r in map(json.loads, stream) if r["series"] == 0 and r["rate"] == .02]
    assert sorted(r["replicate"] for r in cases) == list(range(1, 65))
    x, y = np.array([[(r["worlds"][3][k] - r["worlds"][0][k])*100/r["base"]
                      for k in ("own", "market")] for r in cases]).T
    assert np.all(x != 0) and np.all(y != 0)
    groups = [(True, True), (True, False), (False, True), (False, False)]
    masks = [((x < 0) == left) & ((y > 0) == top) for left, top in groups]
    counts = [int(keep.sum()) for keep in masks]
    assert counts == [33, 15, 16, 0], "Check labels and interpretation in the report"
    fig, ax = chart("64 組中 33 組で、自社の成果は減り、5社合計は増えた",
                    "自社だけが現職重視から適性重視に変更  ｜  転職検討率 2%・10 年間の累積成果",
                    [.345, .075, .605, .58])
    ax.set(xlim=(0, 41), ylim=(-.5, 3.5))
    ax.axis("off")
    for xpos, header in [(.102, "自社"), (.244, "5社合計"), (.35, "該当する組数")]:
        fig.text(xpos, .705, header, ha="left" if xpos == .35 else "center", color=MUTED, fontsize=14)
    for i, ((own_down, market_up), count) in enumerate(zip(groups, counts)):
        y0 = 3-i
        color = BLUE if not i else "#8296ab"
        if not i:
            ax.axhspan(y0-.48, y0+.48, xmin=-.505, xmax=1.025, color="#edf4ff", clip_on=False)
        for xpos, up in [(-.402, not own_down), (-.167, market_up)]:
            ax.text(xpos, y0, "↑ 増加" if up else "↓ 減少", transform=ax.get_yaxis_transform(),
                    ha="center", va="center", fontsize=16, color=BLUE if not i else INK,
                    weight="bold" if not i else "normal")
        ax.barh(y0, count, color=color, height=.48)
        ax.text(count+1, y0, f"{count} 組", va="center", fontsize=16, weight="bold", color=BLUE if not i else INK)
    ax.axvline(0, color=GRID)
    save(fig, "market-counts")

    fig, ax = chart("自社と 5 社合計の変化が逆向きになった 33 組",
                    "青い点は自社の成果が減り、5社合計が増えた市場  ｜  検討率 2%",
                    [.12, .175, .835, .58])
    ax.set(xlim=(-12, 12), ylim=(-10, 23), xticks=range(-12, 13, 4),
           yticks=range(-10, 21, 5), xlabel="自社の成果差（点）", ylabel="5社合計の成果差（点）")
    ax.grid()
    ax.axhline(0, color=INK, lw=1.2)
    ax.axvline(0, color=INK, lw=1.2)
    assert np.max(abs(x)) < 12 and y.min() > -10 and y.max() < 23
    ax.fill_between([-12, 0], 0, 23, color="#edf4ff", zorder=-2)
    for keep, color in [(~masks[0], "#8695a6"), (masks[0], BLUE)]:
        ax.scatter(x[keep], y[keep], s=65, color=color, alpha=.9, edgecolors="white", lw=.7)
    ax.text(-11.4, 19.4, "自社 ↓   5社合計 ↑", color=BLUE, weight="bold", fontsize=15)
    save(fig, "market-spillovers")


def mobility():
    folder = ROOT / "research/peter-mobility-2026-12"
    with (folder / "summary.csv").open() as stream:
        cells = {r["condition"]: r for r in csv.DictReader(stream)}
    fig, ax = chart("転入者との交代で、課長・部長とも適性不足が大幅に減った",
                    "担当者 800〜1,200 人  ｜  10 年間の管理職在任期間に占める適性不足の割合",
                    [.27, .13, .665, .60])
    ax.set(ylim=(-.6, 3.6), xlim=(0, 33), xticks=range(0, 31, 5), yticks=[])
    ax.xaxis.set_major_formatter(lambda v, _: f"{v:.0f}%")
    ax.grid(axis="x")
    for y, role, key in [(3, "課長", "managerLowPct"), (1, "部長", "directorLowPct")]:
        ax.text(-.345, y-.5, role, transform=ax.get_yaxis_transform(), fontsize=17,
                va="center", weight="bold")
        for pos, condition, label, color in [(y, "200-none", "交代なし", MUTED),
                                               (y-1, "200-external10", "交代あり", BLUE)]:
            rate = float(cells[condition][key])
            ax.text(-.035, pos, label, transform=ax.get_yaxis_transform(), fontsize=14,
                    va="center", ha="right", color=color)
            ax.barh(pos, rate, height=.56, color=color)
            ax.text(rate+.6, pos, f"{rate:.1f}%", fontsize=16, color=color, weight="bold", va="center")
    save(fig, "demotion-fit")

    fig, ax = chart("人数枠を広げるだけでは、5 社の生産量はほぼ変わらない",
                    "10 年間の生産指数  ｜  初期の生産ペースを 100 とした 32 市場の平均",
                    [.26, .135, .675, .53])
    ax.set(xlim=(99.8, 111.7), ylim=(-.5, 4.5), xticks=range(100, 112, 2), yticks=[])
    ax.grid(axis="x")
    for y, width in enumerate([500, 200, 100, 50, 0]):
        label = f"{1000-width:,}〜{1000+width:,} 人" if width else "1,000 人固定"
        if width == 200:
            ax.axhspan(y-.46, y+.46, xmin=-.33, xmax=1.01, color="#edf4ff", clip_on=False, zorder=-2)
        ax.text(-.04, y, label, transform=ax.get_yaxis_transform(), ha="right", va="center",
                fontsize=14, weight="bold" if width==200 else "normal")
        a, b = [float(cells[f"{width}-{regime}"]["index"]) for regime in ("none", "external10")]
        ax.plot([a,b], [y,y], lw=2, color="#98b1cf")
        ax.scatter(a, y, s=72, color=MUTED, marker="s", zorder=3)
        ax.text(a-.27, y, f"{a:.2f}", color=MUTED, va="center", ha="right", weight="bold")
        if width:
            ax.scatter(b, y, s=100, color=BLUE, zorder=3)
            ax.text(b+.27, y, f"{b:.2f}", color=BLUE, va="center", weight="bold")
        else:
            ax.text(a+.3, y, "転職できず、交代の有無で差はゼロ", va="center", color=MUTED)
    fig.text(.045, .717, "担当者数の範囲", color=MUTED)
    fig.text(.30, .717, "■ 交代なし", color=MUTED, weight="bold")
    fig.text(.697, .717, "● 転入者と交代", color=BLUE, weight="bold")
    save(fig, "headcount-bounds")


def specialist():
    folder = ROOT / "research/peter-specialist-2026-12"
    with (folder / "effects.csv").open() as stream:
        differences = {(row["scenario"], row["metric"]): row for row in csv.DictReader(stream)
                       if row["contrast"] == "E-D"}
    fig = plt.figure(figsize=(10, 5.8))
    fig.text(.045, .90, "検査で新任課長の適性が上がっても、転職があると総合力で劣る",
             fontsize=19, weight="bold")
    fig.text(.045, .817, "専門職のある2社を比較   ｜   検査で昇進（E）から現職実績で昇進（D）を引いた差",
             fontsize=13, color=MUTED)
    fig.text(.045, .717, "検査相関", color=MUTED)
    for left, metric, label, low, high in [
            (.208, "managerFit", "新任課長の真の適性差（点）", -19, 25),
            (.616, "index", "10年の総合力の差（点）", -37, 12)]:
        ax = fig.add_axes([left, .167, .342, .516])
        fig.text(left+.171, .717, label, ha="center", weight="bold")
        ax.set(xlim=(low, high), ylim=(-.49, 3.49), yticks=[], xticks=[])
        ax.axvline(0, color=INK, lw=1)
        ax.axhline(.55, color=GRID, lw=1.25)
        for y, scenario, name in [(3,"low","0.3"), (2,"standard","0.7  標準"),
                                  (1,"high","0.9"), (0,"closed","0.7  転職なし")]:
            row = differences[scenario, metric]
            v = float(row["mean"])
            pos = v > 0
            color = BLUE if pos else ORANGE
            if metric == "managerFit":
                ax.text((.045-left)/.342, y, name, transform=ax.get_yaxis_transform(),
                        va="center", weight="bold" if scenario=="standard" else "normal")
            ax.barh(y, v, height=.34, color=color)
            ax.annotate(f"{v:+.1f}".replace("-", "−"), (v, y), xytext=(6 if pos else -6, 0),
                        textcoords="offset points", ha="left" if pos else "right",
                        va="center", color=color, weight="bold", fontsize=14)
        ax.text(0, -.63, "0", ha="center", va="center", color=MUTED)
    fig.text(.046, .05, "左（−） 現職実績の方が高い", color=ORANGE, weight="bold")
    fig.text(.56, .05, "右（＋） 検査の方が高い", color=BLUE, weight="bold")
    save(fig, "specialist-assessment")


if __name__ == "__main__":
    setup()
    cells = json.loads((LARGE / "summary.json").read_text())
    summary = {(c["rho"], c["mobility"], c["noise"]): c for c in cells}
    trajectories(summary)
    decomposition(summary)
    contrasts(summary)
    spillovers()
    mobility()
    specialist()
