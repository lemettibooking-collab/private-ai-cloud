import json,subprocess,sys,os,pathlib,hashlib,stat,shutil
root=pathlib.Path.cwd();out=pathlib.Path('/private/tmp/PAC-CI-SECURITY-REGATE-03');workflow=root/'.github/workflows/pac-owner-ui.yml'
w=json.loads(subprocess.check_output(['ruby','-ryaml','-rjson','-e','puts JSON.generate(YAML.load_file(ARGV[0]))',str(workflow)],text=True))
steps={}
for job in ['unit_build','postgresql']:
 step=next(s for s in w['jobs'][job]['steps'] if s['name']=='Export allowlisted evidence as the unprivileged verification user');steps[job]=step
assert steps['unit_build']['run']==steps['postgresql']['run']
code=steps['unit_build']['run'];assert code.startswith("python3 - <<'EXPORT'\n") and code.endswith('EXPORT\n');code=code.split('\n',1)[1].rsplit('\nEXPORT',1)[0]
assert "'pg-private-server.log'" not in code
required=['audit-full.json','audit-full.stderr.log','audit-full.status.json','audit-production.json','audit-production.stderr.log','audit-production.status.json']
results=[]
for case in ['valid','partial','symlink','hardlink','fifo','oversize','private-log-excluded','no-audits','reader-timeout']:
 base=out/'export-cases-final2'/case;src=base/'source';aud=src/'audit-evidence';run=base/'runner';aud.mkdir(parents=True,exist_ok=True);run.mkdir()
 if case!='no-audits':
  for name in required:(aud/name).write_text('REVIEW_PUBLIC_'+name)
 (src/'npm-ci.log').write_text('SAFE_LOG')
 if case=='partial':(aud/'audit-production.status.json').unlink()
 if case=='symlink':
  (aud/'audit-full.json').unlink();(base/'outside.json').write_text('MUST_NOT_EXPORT');(aud/'audit-full.json').symlink_to(base/'outside.json')
 if case=='hardlink':os.link(aud/'audit-full.json',base/'hardlinked.json')
 if case=='fifo':(aud/'audit-full.json').unlink();os.mkfifo(aud/'audit-full.json')
 if case=='oversize':
  with (aud/'audit-full.json').open('wb') as f:f.truncate(16777217)
 if case=='private-log-excluded':(src/'pg-private-server.log').write_text('NEVER_EXPORT_PRIVATE')
 # Exercise exact exporter reader/control flow; replace only sudo identity transport
 # with current-user Python because macOS has no pacverify account. Native Linux
 # cross-UID behavior remains a hosted check; reader bodies unchanged.
 local=code.replace('import os, pathlib, subprocess, json, hashlib','import os, pathlib, subprocess, json, hashlib, sys')
 local=local.replace("'/tmp/pac-auto-verify/'",repr(str(src)+'/'))
 needle="['sudo','-u','pacverify','python3','-c',reader,source]";assert needle in local;local=local.replace(needle,"[sys.executable,'-c',reader,source]")
 if case=='reader-timeout':
  local="import subprocess\n_original_run=subprocess.run\ndef _timeout_once(args,**kw):\n if args[-1].endswith('audit-full.json'): raise subprocess.TimeoutExpired(args,30)\n return _original_run(args,**kw)\nsubprocess.run=_timeout_once\n"+local
 env={**os.environ,'RUNNER_TEMP':str(run),'GITHUB_JOB':'independent'}
 p=subprocess.run([sys.executable,'-c',local],env=env,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True,timeout=10)
 target=run/'pac-public-evidence-independent';receipt=json.loads((target/'export-status.json').read_text())
 expected=case in ['valid','private-log-excluded','no-audits'];assert (p.returncode==0)==expected,(case,p.returncode,p.stderr)
 assert receipt['export_failed']==(not expected),(case,receipt)
 assert (target/'npm-ci.log').read_text()=='SAFE_LOG'
 if case=='valid':assert all((target/name).read_text()=='REVIEW_PUBLIC_'+name for name in required)
 if case=='private-log-excluded':assert not (target/'pg-private-server.log').exists()
 if case in ['symlink','hardlink','fifo','oversize','reader-timeout']:assert not (target/'audit-full.json').exists()
 if case=='no-audits':assert receipt['audits_started']==False
 assert stat.S_IMODE(target.stat().st_mode)==0o700
 results.append({'case':case,'pass':True,'exit':p.returncode,'receipt':receipt})
for job in ['unit_build','postgresql']:
 steps=w['jobs'][job]['steps'];export_idx=next(i for i,s in enumerate(steps) if s['name'].startswith('Export allowlisted'))
 upload_idx=next(i for i,s in enumerate(steps) if s.get('uses','').startswith('actions/upload-artifact@'));cleanup_idx=next(i for i,s in enumerate(steps) if s['name']=='Remove disposable verification resources')
 assert export_idx<upload_idx<cleanup_idx
 assert steps[export_idx]['if']=='${{ always() }}' and steps[upload_idx]['if']=='${{ always() }}'
 assert steps[upload_idx]['with']['if-no-files-found']=='error'
 assert steps[upload_idx]['with']['path']=='${{ runner.temp }}/pac-public-evidence-${{ github.job }}/'
result={'workflow_sha256':hashlib.sha256(workflow.read_bytes()).hexdigest(),'pass':len(results)+2,'cases':results,'jobs_checked':2,'limitation':'exact exporter code + native file-type checks, current-user reader transport replacing sudo pacverify only; Linux hosted UID separation not run locally'}
(out/'EXPORT-RESULTS.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps({'pass':result['pass'],'workflow_sha256':result['workflow_sha256']}))
