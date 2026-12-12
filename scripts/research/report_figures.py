"""Render the three figures in output/README.md from the archived December runs."""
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
    fig = plt.figure(figsize=(10, 5.5))
    fig.text(.045, .90, title, fontsize=19, weight="bold")
    fig.text(.045, .827, subtitle, fontsize=12.5, color=MUTED)
    return fig, fig.add_axes(bounds)


def save(fig, name):
    fig.savefig(OUT / f"{name}.png", facecolor="white")
    plt.close(fig)


def trajectories(summary):
    with gzip.open(LARGE / "paths.json.gz") as stream:
        data = json.load(stream)
    fig, ax = chart("現職重視の会社で、適性不足の管理職はどう変わるか",
                    "課長・部長 110 人のうち該当する人数  ｜  検討率 5%・32 市場の平均",
                    [.102, .16, .695, .596])
    ax.set(xlim=(0, 10), ylim=(10, 46), yticks=range(10, 46, 5),
           xticks=range(11), xlabel="経過年数")
    ax.grid(axis="y")
    for rho, color, style, dy in [(0, ORANGE, "-", 0), (.5, BLUE, "--", .6), (.9, TEAL, "-.", -.65)]:
        setup = (rho, .05, 15)
        rows = [r for r in data["paths"] if
                tuple(r["setup"][k] for k in ("rho", "mobility", "aptitudeNoise")) == setup]
        assert sorted(r["setup"]["seed"] for r in rows) == list(range(1, 33))
        merit = summary[setup]["firms"][1]
        observations = np.array([r["periods"] for r in rows])[:, :, 1, data["fields"].index("low")]
        assert observations.shape == (32, 40)
        y = np.r_[merit["initialLow"], observations.mean(axis=0)]
        np.testing.assert_allclose(y[-1], merit["low"], atol=1e-6)
        ax.plot(np.arange(41)/4, y, color=color, linestyle=style, lw=2.6)
        ax.scatter([10], y[-1], s=44, color=color, clip_on=False)
        ax.text(10.24, y[-1]+dy, f"相関 {rho}   {y[-1]:.1f} 人", color=color, va="center")
    save(fig, "manager-fit")


def contrasts(summary):
    sensitivity = json.loads((LARGE / "sensitivity.json").read_text())
    def estimate(m, cost=4, pref="individual"):
        if (cost, pref) == (4, "individual") and (.5, m, 15) in summary:
            return summary[.5, m, 15]["balanced"]
        return next(c for c in sensitivity if (c["mobility"], c["cost"], c["preference"]) == (m, cost, pref))

    fig, ax = chart("転職の機会と動機で、優位な昇進制度が変わる",
                    "総合力の差（適性重視 − 現職重視）  ｜  32 組の平均と近似 95% 区間",
                    [.295, .15, .575, .61])
    ax.set(xlim=(-26, 6), ylim=(-.65, 7.65), xticks=range(-25, 6, 5))
    ax.grid(axis="x")
    ax.axvline(0, color=INK, lw=1.2)
    ax.axhline(1.5, color=GRID)
    rows = [(f"検討率  {100*m:g}%", estimate(m)) for m in (0, .005, .01, .02, .05, .25)]
    rows += [("5%   費用を 15 点に", estimate(.05, 15)),
             ("5%   昇進見込みのみ", estimate(.05, 4, "promotion"))]
    ax.set_yticks([])
    for i, (label, stats) in enumerate(rows):
        y = 7-i
        mu = stats["mean"]
        color = BLUE if mu > 0 else ORANGE
        ax.text(-.04, y, label, ha="right", va="center", transform=ax.get_yaxis_transform())
        ax.errorbar(mu, y, xerr=1.96*stats["se"], color=color, fmt="o" if i<6 else "D",
                    markersize=6.5, capsize=5, elinewidth=2, capthick=1.5)
        ax.text(1.03, y, f"{mu:+.2f}".replace("-", "−"), color=color, va="center",
                transform=ax.get_yaxis_transform(), weight="bold")
    fig.text(.295, .023, "← 現職重視が優位", color=ORANGE)
    fig.text(.87, .023, "適性重視が優位 →", color=BLUE, ha="right")
    save(fig, "policy-difference")


def spillovers():
    with gzip.open(SMALL / "runs.jsonl.gz") as stream:
        cases = [r for r in map(json.loads, stream) if r["series"] == 0 and r["rate"] == .02]
    assert sorted(r["replicate"] for r in cases) == list(range(1, 65))
    x, y = np.array([[(r["worlds"][3][k] - r["worlds"][0][k])*100/r["base"]
                      for k in ("own", "market")] for r in cases]).T
    fig, ax = chart("自社の成果が下がっても、5社の合計は増えることがある",
                    "適性重視 − 現職重視（点）  ｜  検討率 2%・1 点が同じ初期条件の 1 組",
                    [.12, .175, .835, .58])
    ax.set(xlim=(-12, 12), ylim=(-10, 23), xticks=range(-12, 13, 4),
           yticks=range(-10, 21, 5), xlabel="自社の成果差（点）", ylabel="5社合計の成果差（点）")
    ax.grid()
    ax.axhline(0, color=INK, lw=1.2)
    ax.axvline(0, color=INK, lw=1.2)
    assert np.all(x != 0) and np.all(y != 0)
    assert np.max(abs(x)) < 12 and y.min() > -10 and y.max() < 23
    for left, top, color in [(True, True, BLUE), (False, True, TEAL),
                             (True, False, ORANGE), (False, False, MUTED)]:
        keep = ((x < 0) == left) & ((y > 0) == top)
        ax.scatter(x[keep], y[keep], s=55, color=color, alpha=.82, edgecolors="white", lw=.7)
        ax.text(-11.6 if left else 11.6, 20.5 if top else -7.4, f"{keep.sum()} 組",
                ha="left" if left else "right", va="center", color=color, weight="bold",
                bbox=dict(facecolor="white", edgecolor="none", pad=1))
    print("自社減・5社増", ((x < 0) & (y > 0)).sum(), "組 / 平均", x.mean(), y.mean())
    save(fig, "market-spillovers")


if __name__ == "__main__":
    setup()
    cells = json.loads((LARGE / "summary.json").read_text())
    summary = {(c["rho"], c["mobility"], c["noise"]): c for c in cells}
    trajectories(summary)
    contrasts(summary)
    spillovers()
