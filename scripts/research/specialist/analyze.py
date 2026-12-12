"""Validate all markets, average cyclic assignments, then compare paired seeds."""
import csv
import gzip
import io
import json
from pathlib import Path
from statistics import mean, stdev
import sys

ROOT = Path(__file__).resolve().parents[3]/'research/peter-specialist-2026-12'
SCENARIOS = {(.7,10,.05):'standard', (.3,10,.05):'low', (.9,10,.05):'high',
             (.7,0,.05):'bonus0', (.7,5,.05):'bonus5', (.7,20,.05):'bonus20',
             (.7,10,0):'closed'}
POLICIES = "ABCDE"
SEEDS = range(1,33)


def load():
    runs = {}
    with gzip.open(ROOT/'runs.jsonl.gz') as stream:
        for row in map(json.loads, stream):
            setting = SCENARIOS[row['r'],row['benefit'],row['mobility']]
            seed, turn = row['seed'], row['rotation']
            key = setting,seed,turn
            assert key not in runs
            firms = row['firms']
            order='ABCDE' if turn<5 else 'DECAB'
            assert ''.join(f['policy'] for f in firms)==order[turn%5:]+order[:turn%5]
            assert sum(f['personQuarters'] for f in firms)==5550*40
            assert sum(f['staff'] for f in firms)==5000
            assert sum(f['incoming']-f['outgoing'] for f in firms)==0
            assert sum(f['skilledIn']-f['skilledOut'] for f in firms)==0
            for f in firms:
                assert 800<=f['staff']==1000+f['incoming']-f['outgoing']<=1200
                assert 0<=f['skilledIn']<=f['incoming'] and 0<=f['skilledOut']<=f['outgoing']
                assert f['directorDrops']==f['managerDrops']==0
                assert f['directorHires']==f['managerHires']==0
                assert 0<=f['lowManagers']<=4000 and 0<=f['lowDirectors']<=400
                assert f['payroll']==f['personQuarters']+40*60+.5*f['specialistQuarters']
                if f['policy'] in 'ABC':
                    assert f['specialistQuarters']==0
                if setting=='closed':
                    assert f['incoming']==f['outgoing']==0
            runs[key]=row
    assert len(runs)==2240
    for seed in SEEDS:
        assert len({runs[key,seed,t]['base'] for key in SCENARIOS.values() for t in range(10)})==1
        for t in range(5):
            for a,b in zip(runs['bonus0',seed,t]['firms'],runs['bonus0',seed,t+5]['firms']):
                for k in a.keys()-{'policy','specialistQuarters','payroll'}:
                    assert a[k]==b[k]
        for slot in range(5):
            for a,b in [('A','D'),('B','E')]:
                first,second=[runs['closed',seed,(POLICIES.index(p)-slot)%5]['firms'][slot] for p in (a,b)]
                for k in ('production','lowManagers','lowDirectors','promotedManagers','promotedDirectors'):
                    assert first[k]==second[k]
    return runs


def metrics(f,base):
    return dict(index=100*f['production']/(40*base),staff=f['staff'],
                perPerson=f['production']/f['personQuarters'],
                perPay=f['production']/f['payroll'],payroll=f['payroll'],
                specialist=f['specialistQuarters']/40,skilledNet=f['skilledIn']-f['skilledOut'],
                skilledIn=f['skilledIn'],skilledOut=f['skilledOut'],
                skilledExitPct=100*f['skilledOut']/f['eligibleQuarters'],
                managerLowPct=f['lowManagers']/40,directorLowPct=f['lowDirectors']/4,
                managerPromotions=f['promotedManagers'],directorPromotions=f['promotedDirectors'],
                managerFit=f['managerSum']/f['promotedManagers'] if f['promotedManagers'] else None,
                directorFit=f['directorSum']/f['promotedDirectors'] if f['promotedDirectors'] else None,
                production=f['production'])


def save(filename, rows):
    out = io.StringIO()
    writer = csv.DictWriter(out,fieldnames=rows[0],lineterminator='\n')
    writer.writeheader()
    for row in rows:
        writer.writerow({k:round(v,8) if isinstance(v,float) else v for k,v in row.items()})
    if '--verify' in sys.argv:
        assert (ROOT/filename).read_text()==out.getvalue(), filename
    else:
        (ROOT/filename).write_text(out.getvalue())


def aggregate(runs):
    results, contrasts, paired = [], [], []
    for setting in SCENARIOS.values():
        data={}
        for p in POLICIES:
            for seed in SEEDS:
                layouts=[]
                for turn in range(10):
                    r=runs[setting,seed,turn]
                    f=next(item for item in r['firms'] if item['policy']==p)
                    layouts.append(metrics(f,r['base']))
                assert all(v is not None for row in layouts for v in row.values())
                d={k:mean(row[k] for row in layouts) for k in layouts[0]}
                data[p,seed]=d
                paired.append(dict(scenario=setting,policy=p,seed=seed,**d))
        fields=data['A',1].keys()
        for p in POLICIES:
            wins=sum(all(data[p,s]['index']>data[q,s]['index'] for q in POLICIES if q!=p) for s in SEEDS)
            results.append(dict(scenario=setting,policy=p,first=wins,
                                **{k:mean(data[p,s][k] for s in SEEDS) for k in fields}))
        for i,a in enumerate(POLICIES):
            for b in POLICIES[:i]:
                for k in fields:
                    delta=[data[a,s][k]-data[b,s][k] for s in SEEDS]
                    estimate=mean(delta)
                    se=stdev(delta)/len(delta)**.5
                    contrasts.append(dict(scenario=setting,contrast=a+'-'+b,metric=k,
                        mean=estimate,se=se,low=estimate-1.96*se,high=estimate+1.96*se,
                        wins=sum(v>1e-9 for v in delta),losses=sum(v< -1e-9 for v in delta)))
    save('summary.csv',results)
    save('effects.csv',contrasts)
    save('paired.csv',paired)
    print('Verified',len(runs),'markets,',len(contrasts),'contrasts')


if __name__=='__main__':
    aggregate(load())
