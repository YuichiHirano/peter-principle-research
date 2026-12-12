"""Recompute outcomes independently from the stored company totals."""
import csv
import gzip
import io
import json
from pathlib import Path
import statistics as st
import sys

DATA = Path(__file__).resolve().parents[3] / "research/peter-mobility-2026-12"
FIRMS = ("PETER", "MERIT", "NOVA", "BLEND", "CHANCE")


def population(rows):
    records = {}
    for r in rows:
        seed = r["seed"]
        firms = r["stats"]
        assert len(firms) == 5
        assert sum(f["incoming"] - f["outgoing"] for f in firms) == 0
        if not r.get("legacy"):
            assert sum(f["personQuarters"] for f in firms) == 5550*40
            assert sum(f["staff"] for f in firms) == 5000
            for f in firms:
                assert f["staff"] == 1000+f["incoming"]-f["outgoing"]
                assert abs(f["staff"]-1000) <= r["width"]
                if not r["internal"]:
                    assert f["managerDrops"] == f["managerHires"]+f["directorHires"]
                    assert f["directorDrops"] == f["directorHires"]
        denominator = r["base"]*40/100
        output = [f["production"]/denominator for f in firms]
        staff = [f["staff"] for f in firms]
        def total(key):
            return sum(f[key] for f in firms)

        assert seed not in records
        records[seed] = dict(
            index=st.mean(output), volume=total("production"),
            perPerson=total("production")/total("personQuarters"),
            managerLowPct=100*total("lowManagers")/(40*500),
            directorLowPct=100*total("lowDirectors")/(40*50),
            transfers=total("incoming"), drops=total("managerDrops")+total("directorDrops"),
            managerDrops=total("managerDrops"), directorDrops=total("directorDrops"),
            staffSD=st.pstdev(staff), indexSD=st.pstdev(output),
            policyGap=output[2]-output[1],
        )
    assert sorted(records) == list(range(1,33))
    return records


def load(filename):
    with gzip.open(DATA/filename) as stream:
        return list(map(json.loads, stream))


def write(name, rows):
    buffer = io.StringIO()
    writer = csv.DictWriter(buffer, fieldnames=rows[0], lineterminator="\n")
    writer.writeheader()
    for row in rows:
        writer.writerow({k:round(v, 8) if isinstance(v,float) else v for k,v in row.items()})
    path = DATA/name
    if "--verify" in sys.argv:
        assert path.read_text() == buffer.getvalue(), path
    else:
        path.write_text(buffer.getvalue())


def analyze():
    groups = {}
    for r in load("runs.jsonl.gz"):
        delta = r["external"]
        rule = "internal" if r["internal"] else "none"
        if delta is not None:
            rule = "both" if r["internal"] else f"external{delta}"
        groups.setdefault(f'{r["width"]}-{rule}', []).append(r)
    assert len(groups) == 15
    for r in load("reference.jsonl.gz"):
        key = "200-manager" if not r.get("legacy") else "legacy-" + ("manager" if r["external"] else "none")
        groups.setdefault(key, []).append(r)
    assert len(groups) == 18
    values = {k:population(v) for k,v in groups.items()}
    assert values["0-none"] == values["0-external10"]
    summary, effects, by_firm = [], [], []
    for name, market in values.items():
        rows = groups[name]
        summary.append(dict(condition=name, **{k:st.mean(r[k] for r in market.values()) for k in market[1]}))
        for j, firm in enumerate(FIRMS):
            obs = [r["stats"][j] for r in rows]
            def mean(field):
                return st.mean(f[field] for f in obs)
            by_firm.append(dict(condition=name,firm=firm,staff=mean("staff"),
                index=st.mean(100*r["stats"][j]["production"]/(40*r["base"]) for r in rows),
                perPerson=st.mean(f["production"]/f["personQuarters"] for f in obs),
                managerLowPct=mean("lowManagers")/40,directorLowPct=mean("lowDirectors")/4,
                transfersIn=mean("incoming"),transfersOut=mean("outgoing"),
                drops=mean("managerDrops")+mean("directorDrops")))
        base = name.split("-")[0]+"-none"
        controls = [base] if name != base else []
        if name.startswith("200-") and name not in ("200-none", "200-external10"):
            controls.append("200-external10")
        if name=="200-both":
            controls.append("200-internal")
        if name=="200-none":
            controls.append("0-none")
        for control in controls:
            for key in market[1]:
                delta = [market[i][key]-values[control][i][key] for i in range(1,33)]
                mu, se = st.mean(delta), st.stdev(delta)/32**.5
                effects.append(dict(condition=name,baseline=control,metric=key,mean=mu,se=se,
                    low=mu-1.96*se,high=mu+1.96*se,positive=sum(x>0 for x in delta),
                    negative=sum(x<0 for x in delta)))
    write("summary.csv", summary)
    write("companies.csv", by_firm)
    write("effects.csv", effects)
    primary = [r for r in effects if r["condition"]=="200-external10" and r["baseline"]=="200-none"]
    result = {r["metric"]:r["mean"] for r in primary}
    print("Break-even cost in production units per demotion:", result["volume"]/result["drops"])
    print("Checked", len(groups)*32, "markets,", len(effects), "paired estimates")


if __name__ == "__main__":
    analyze()
