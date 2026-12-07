import os,subprocess,json,shutil,hashlib
from pathlib import Path
root=Path.cwd();out=Path('/private/tmp/PAC-DEPENDENCY-SECURITY-REVIEW-01');f=out/'gate-fixture';f.mkdir();bin=f/'bin';bin.mkdir();hist=f/'docs/qa/pac-first-live-pg-correction-20261203/dependency';hist.mkdir(parents=True)
shutil.copy2(root/'package-lock.json',f/'package-lock.json')
for p in ['audit-all.json','audit-production.json']:shutil.copy2(root/'docs/qa/pac-first-live-pg-correction-20261203/dependency'/p,hist/p)
node='/private/tmp/PAC-BASELINE-INTEGRATION-02/toolchain/bin/node';npm=bin/'npm';npm.write_text('#!'+node+'\nconst fs=require("node:fs"),p=require("node:path");const prod=process.argv.includes("--omit=dev");process.stdout.write(fs.readFileSync(p.join(process.cwd(),"docs/qa/pac-first-live-pg-correction-20261203/dependency",prod?"audit-production.json":"audit-all.json")));process.exitCode=prod?0:1;\n');npm.chmod(0o700)
env={**os.environ,'PATH':str(bin)+':'+os.environ['PATH']};p=subprocess.run([node,str(root/'scripts/verification/dependency-disposition.mjs')],cwd=f,env=env,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True,timeout=10)
assert p.returncode==0;assert 'PAC_DEPENDENCY_DISPOSITION_PASS' in p.stdout;assert 'GHSA-' not in p.stdout;assert 'auditReportVersion' not in p.stdout
(out/'gate-actual-stdout.log').write_text(p.stdout);(out/'gate-actual-stderr.log').write_text(p.stderr)
result={'finding':'GATE-01','actual_prepared_helper_sha256':hashlib.sha256((root/'scripts/verification/dependency-disposition.mjs').read_bytes()).hexdigest(),'fake_npm_full_exit':1,'fake_npm_production_exit':0,'helper_exit':p.returncode,'raw_audit_json_present_in_output':False,'advisory_ids_present_in_output':False,'raw_json_persisted_by_helper':False,'scope':'actual helper, isolated synthetic transport, no network/dependency modification','assertion':'confirmed output/evidence omission; not proof of safe current audit signature'}
(out/'GATE-OUTPUT-FINDING.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result,indent=2))
