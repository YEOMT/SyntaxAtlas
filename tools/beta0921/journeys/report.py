"""Aggregate independent trials and auditor material. This never calls a game policy."""
import csv
import hashlib
import itertools
import re
import json
import statistics
import subprocess
import sys
from collections import Counter
from pathlib import Path

origin, runs, student = map(Path, sys.argv[1:4])
builds, economy, base, decks = json.loads(subprocess.check_output(['node','--input-type=module','-e',
    "import {builds} from './tools/beta0920/student.mjs'; "
    "import {ECONOMY,COMBAT_BALANCE} from './src/data/balance.js'; "
    "import {STARTER_DECKS} from './src/data/starterDecks.js'; "
    "console.log(JSON.stringify([builds,ECONOMY,COMBAT_BALANCE,Object.fromEntries(STARTER_DECKS.map(d=>[d.id,d]))]))"]))
dest = student / 'tables'
dest.mkdir(exist_ok=True)
read = lambda path: json.loads(path.read_bytes())
mean = lambda xs: round(statistics.mean(xs),3) if xs else ''
def save(name, rows):
    if not rows:
        return
    with (dest / (name+'.csv')).open('w', encoding='utf-8', newline='') as f:
        out = csv.DictWriter(f, list(rows[0]))
        out.writeheader()
        out.writerows(rows)

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def group(key, path, count, match=lambda name: True):
    rows = []
    for p in sorted(path.glob('*.json')):
        if not match(p.stem):
            continue
        j = read(p)
        assert j['status'] in ['DEFEAT','CONTENT_COMPLETE'] and p.stem == j['plan']['id'], p
        assert len(j['battles']) == j['reached'] and j['passAt'] == 0
        rows.append(j)
        probe = student / ('audit-'+key) / p.name
        if probe.is_file():
            r = read(probe)
            assert r['rawHash'] == digest(p), probe
            j['audit'] = r
    assert len(rows)==count,(key,len(rows))
    assert len({r['revision'] for r in rows}) == 1
    if key in ['C','C26']:
        assert all('audit' in r for r in rows), f'{key} missing diagnostic replay'
    return rows

primary = lambda name: name.isdigit()
supplement = lambda name: not primary(name)
data = {
 'A':group('A',origin,200,primary), 'B':group('B',runs/'B',200,primary),
 'C':group('C',runs/'C',200,primary), 'A26':group('A26',origin,26,supplement),
 'C26':group('C26',student/'extra',26,supplement),
 'H':group('H',student/'holdout',50)
}
assert len({j['revision'] for k in ['B','C','C26','H'] for j in data[k]})==1
for k1,k2 in [('A','B'),('B','C'),('A26','C26')]:
    assert [j['plan'] for j in data[k1]] == [j['plan'] for j in data[k2]]
pairs = []
for p in sorted((Path(sys.argv[4]) if len(sys.argv)>4 else student / 'branches').glob('*.json')):
    rec = read(p)
    assert digest(origin / p.name) == rec['rawHash']
    row = dict(case=rec['id'],battle=rec['n'],exact=not rec.get('changed'),priorAttacks=rec.get('k'),
        entryHash=rec['before'],changed=rec.get('changed',''),oldDamage=rec.get('originalDamage'))
    for who,prefix in [('control','control'),('newPolicy','student')]:
        r=rec.get(who)
        b=r['battle'] if r else None
        row[prefix+'Won']=int(r['won']) if r else ''
        row[prefix+'Damage']=sum(a['loss'] for a in b['attacks']) if r else ''
        row[prefix+'Turns']=b['prepares']+len(b['attacks']) if r else ''
        row[prefix+'Commands']=len(r['commands']) if r else ''
        row[prefix+'Exchanges']=len(b['exchanges']) if r else ''
        row[prefix+'Operations']=len(b['ops']) if r else ''
    pairs.append(row)
assert Counter(x['battle'] for x in pairs)=={7:97,12:48,27:23}
save('branch',pairs)
for n in (7,12,27):
    print('branch',n,Counter((r['controlWon'],r['studentWon']) for r in pairs if r['battle']==n))

summary,curve,shops,bosses,extra,offers,resources,opportunities,rechecks=[],[],[],[],[],[],[],[],[]
resourceIds=['openingHand','discards','handSize','malachite','taaffeite']
for key,rows in data.items():
    audits=sum('audit' in j for j in rows)
    print(key,len(rows),'audits',audits)
    for by in ['overall','deck','difficulty','style','seed']:
        for groupKey in sorted({r['plan'].get(by,'all') for r in rows}):
            selected=[j for j in rows if j['plan'].get(by,'all')==groupKey]
            reached=[j['reached'] for j in selected]
            win = sum(j['status']=='CONTENT_COMPLETE' for j in selected)
            battles=[b for j in selected for b in j['battles']]
            hits=[h for b in battles for h in b['attacks']]
            grades=Counter(h['grade'] for h in hits)
            prep=[a for j in selected for a in j['actions']]
            summary.append(dict(sample=key,by=by,group=groupKey,runs=len(selected),cleared=win,
                meanReached=mean(reached),medianReached=statistics.median(reached),maxReached=max(reached),
                reach28=sum(n>=28 for n in reached),reach48=sum(n>=48 for n in reached),
                battles=len(battles),commands=sum(len(r['commands']) for r in selected),
                attacks=len(hits),**{g:grades[g] for g in ['FULL','MINOR','LOCAL','FRAGMENT','ZERO']},
                unsupported=sum(c.get('status')=='UNSUPPORTED' for j in selected for c in j['commands']),
                powerMean=mean([h['power'] for h in hits]),powerMax=max((h['power'] for h in hits),default=''),
                goal=sum(h['goal'] for h in hits),exchange=sum(len(b['exchanges']) for b in battles),
                op=sum(len(b['ops']) for b in battles),prepare=len(prep),
                exhausted=sum(a['reason']=='search exhausted' for a in prep),
                endedExhausted=sum(j['commands'][-1]['type']=='PREPARE' and j['actions'][-1]['reason']=='search exhausted' for j in selected)))
            if by=='overall':
                print(summary[-1])
            if by not in ('overall','difficulty'):
                continue
            for n in range(1,51):
                bs=[b for b in battles if b['n']==n]
                wars=sum(any(a['killed'] for a in b['attacks']) for b in bs)
                curve.append(dict(sample=key,difficulty=groupKey,n=n,entered=len(bs),won=wars,lost=len(bs)-wars,
                    ratio=round(wars/len(bs),4) if bs else '',hpMean=mean([b['hp'] for b in bs]),
                    powerMean=mean([a['power'] for b in bs for a in b['attacks']])))
            for n in [3,12,22,32,42,47]:
                visits=[s for j in selected for s in j['shops'] if s['n']==n]
                shown=[x for s in visits for x in s['shown']]
                acts=[d for s in visits for d in s['decisions']]
                shops.append(dict(sample=key,difficulty=groupKey,after=n,visits=len(visits),
                    enteredGold=mean([s['gold'] for s in visits]),offered=len(shown),
                    affordable=sum(x['canPay'] for x in shown),duplicates=sum(x['duplicate'] for x in shown),
                    stock=sum(d['type']=='SHOP_BUY' for d in acts),service=sum(d['type']=='SHOP_SERVICE' for d in acts),
                    totalSpent=sum(s['gold']-s['balance'] for s in visits),
                    passed=sum(s['balance']==s['gold'] for s in visits),
                    noAffordableStock=sum(d['reason']=='no affordable stock' for d in acts),
                    offStrategy=sum(d['reason']=='off strategy' for d in acts)))
    for j in rows:
        pid=j['plan']['id']
        if key in ['A26','C26','H']:
            extra.append(dict(sample=key,case=pid,deck=j['plan']['deck'],style=j['plan']['style'],
              difficulty=j['plan']['difficulty'],seed=j['plan']['seed'],mode=j['plan']['vocabularyMode'],
              reached=j['reached'],end=j['status'],attacks=j['attacks'],peak=j['maxPower']))
        for b in j['battles']:
            if b['n'] not in [7,12,27]:
                continue
            attack=b['attacks']
            bosses.append(dict(sample=key,case=pid,n=b['n'],hp=b['hp'],won=any(a['killed'] for a in attack),
              hits=len(attack),goal=sum(a['goal'] for a in attack),loss=sum(a['loss'] for a in attack),
              preBossMinusLoss=sum(a['beforeBoss']-a['loss'] for a in attack),prepares=b['prepares'],exchange=len(b['exchanges']),
              breaks=sum(bool(a.get('phaseBreak')) for a in attack),phaseExcess=sum(a.get('phaseExcess',0) for a in attack),
              phases=' / '.join(str(a.get('phase','')) for a in attack),temporary=sum(a.get('temporary',0) for a in attack),
              facts=' / '.join(x for a in attack for x in (a.get('boss') or []))))
        audit=j.get('audit')
        if not audit:
            continue
        for a in audit['attempts']:
            rechecks.append(dict(sample=key,case=pid,n=a['n'],command=a['i'],remaining=a['remaining'],
                reason=a['reason'],tried=a['tried'],positive=bool(a.get('power')),power=a.get('power'),text=a.get('text'),
                grade=a.get('grade'),lethal=a.get('killed')))
        for a in audit['opportunities']:
            opportunities.append(dict(sample=key,case=pid,**a))
        for b,res in zip(j['battles'],audit['resources'],strict=True):
            assert b['n']==res['n']
            rules=b['rules']
            won=any(a['killed'] for a in b['attacks'])
            if won:
                kind='regionalBossKillGold' if b['n'] in (3,7,12,17,22,27,32,37,42,47) else 'normalKillGold'
                turns=max(0,b['remaining']-rules.get('taaffeiteExtraTurns',0))
                bonus=res['goldGain']-economy[kind]-turns*economy['turnBonusPerRemainingTurn']
                assert bonus==rules.get('taaffeiteVictoryGold',0),(pid,b['n'],bonus)
            for name in sorted(set(b['gear']).intersection(resourceIds)):
                deck=decks[j['plan']['deck']]
                baseDiscard=deck['discards']
                available,used={
                  'openingHand':(rules['initialHand']-deck['baseHand'],max(0,len(b['opening'])-deck['baseHand'])),
                  'handSize':(rules['handLimit']-base['handLimit'],max(0,res['peak']-base['handLimit'])),
                  'discards':(rules['discardActions']-baseDiscard,max(0,len(b['exchanges'])-baseDiscard)),
                  'taaffeite':(rules['turnLimit']-base['turnLimit'],max(0,res['turns']-base['turnLimit'])),
                  'malachite':((rules['turnDraw']-base['turnDraw'])*len(res['drawn']),sum(res['drawn']))
                }[name]
                if name=='openingHand':
                    used=min(used,available)
                assert 0<=used<=available,(pid,name,b['n'],used,available)
                resources.append(dict(sample=key,case=pid,n=b['n'],rune=name,available=available,used=used,
                   unused=available-used,bonusGold=bonus if name=='taaffeite' and won else 0,
                   ops=res['operations']))
    if not audits:
        continue
    assert audits==len(rows),key
    names=rows[0]['audit']['runes']
    assert len(names)==27
    for name in names:
        ident='rune.'+name
        eq=[b for j in rows for b in j['battles'] if name in b['gear']]
        panels=[x for j in rows for x in j['shops']+j['rewards']]
        changes=[x for j in rows for x in j['audit']['changed'] if x['rune']==name]
        can=[x for x in opportunities if x['sample']==key and x['rune']==name]
        offered=[x for s in panels for x in s['shown'] if x['id']==ident]
        actual=[x for x in resources if x['sample']==key and x['rune']==name]
        score=name not in resourceIds
        if score:
            assert len(can)==sum(len(b['attacks']) for b in eq)
        offers.append(dict(sample=key,rune=name,offered=len(offered),affordableAtEntry=sum(x['canPay'] for x in offered),
            offeredInShop=sum(x['id']==ident for j in rows for s in j['shops'] for x in s['shown']),
            affordableInShop=sum(x['id']==ident and x['canPay'] for j in rows for s in j['shops'] for x in s['shown']),
            selected=sum(x.get('item')==ident for s in panels for x in s['decisions']),
            equip=sum(x['action']=='equip' for x in changes),replace=sum(x['action']=='replace' for x in changes),
            upgrade=sum(x['action']=='upgrade' for x in changes),starter=sum(name in j['battles'][0]['gear'] for j in rows),
            equippedBattles=len(eq),equippedAttacks=sum(len(b['attacks']) for b in eq),
            eligible=sum(x['eligible'] for x in can) if score else '',
            active=sum(x['events']>0 for x in can) if score else '',
            unmatched=sum(bool(x['events'])!=x['eligible'] for x in can) if score else '',
            powerDeltaMean=mean([x['delta'] for x in can]),deltaWhenActive=mean([x['delta'] for x in can if x['events']]),
            units=sum(x['available'] for x in actual) if not score else '',
            used=sum(x['used'] for x in actual) if not score else '',
            unused=sum(x['unused'] for x in actual) if not score else '',
            bonusGold=sum(x['bonusGold'] for x in actual) if not score else ''))

for name,rows in [('summary',summary),('curve',curve),('shops',shops),('bosses',bosses),('secondary',extra),
  ('runes',offers),('utility',resources),('counterfactual',opportunities),('prepare',rechecks)]:
    save(name,rows)

# Use the original build specifications, including the two utility builds.
trials=[]
for key in ('A26','C26'):
    for j in data[key]:
        build=j['plan'].get('build')
        if not build:
            continue
        primarySet,secondarySet,*_=builds[build]
        matches=lambda group,held: bool(set(group)&set(held))
        formed=[b for b in j['battles'] if matches(primarySet,b['gear']) and
            (matches(secondarySet,b['gear']) if secondarySet else b['ops'])]
        simultaneous=sum(matches(primarySet,h['events']) and matches(secondarySet,h['events'])
            for b in formed for h in b['attacks'])
        spent=[r for r in resources if r['sample']==key and r['case']==j['plan']['id'] and
            r['rune'] in primarySet+secondarySet and r['used']>0]
        trials.append(dict(sample=key,case=j['plan']['id'],deck=j['plan']['deck'],reached=j['reached'],
           formed=len(formed),first=formed[0]['n'] if formed else '',pairedHits=simultaneous,
           utilityBattles=len({r['n'] for r in spent}) if j.get('audit') else '',
           withOps=len({r['n'] for r in spent if r['ops']}) if j.get('audit') else ''))
save('builds',trials)
for key in data:
    print('builds',key,Counter((bool(x['formed']),bool(x['pairedHits'])) for x in trials if x['sample']==key))
    print('rechecks',key,Counter((x['reason'],x['positive']) for x in rechecks if x['sample']==key))

# Distinguish the first behavioral divergence from unstable expedition IDs.
def canonical(command):
    return re.sub(r'run\.[a-f0-9-]{36}', '<id>', json.dumps(command, sort_keys=True))
delta=[]
for pair in [('A','B'),('B','C'),('A','C')]:
    for left,right in zip(data[pair[0]],data[pair[1]],strict=True):
        index=None
        for i,(a,b) in enumerate(itertools.zip_longest(left['commands'],right['commands'])):
            if canonical(a)!=canonical(b):
                index=i
                break
        why=None
        if index is not None:
            earlier=[(battle['n'],x) for battle in right['battles']
                for x in battle.get('decisions',[]) if x['command']<=index]
            if earlier:
                why=earlier[-1]
        delta.append(dict(pair='-'.join(pair),case=left['plan']['id'],firstCommandIndex=index,
            left=(a or {}).get('type') if index is not None else '',right=(b or {}).get('type') if index is not None else '',
            lastDecisionAtOrBefore=why[1]['command'] if why else '',battle=why[0] if why else '',
            action=why[1]['type'] if why else '',reason=why[1]['reason'] if why else '',
            choice=why[1].get('choice','') if why else '',reachDelta=right['reached']-left['reached']))
save('choices',delta)
