// Linux CI ONLY: disposable image/container/volume, no credentials or network in runtime.
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
const suffix = process.env.GITHUB_RUN_ID;
assert.ok(suffix && /^[0-9]+$/.test(suffix), 'GitHub disposable verification only');
const name = `pac-pilot-check-${suffix}`, volume = `${name}-config`, image = `${name}:test`;
const docker = (...args) => execFileSync('docker', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 240000 });
let failure;
try {
  docker('build', '--tag', image, '.');
  assert.match(docker('run', '--rm', '--network', 'none', '--entrypoint', '/usr/bin/git', image, '--version'), /^git version /);
  docker('volume', 'create', volume);
  const start = () => docker('run', '--detach', '--name', name, '--network', 'none', '--read-only', '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges:true', '--tmpfs', '/tmp:rw,noexec,nosuid,size=64m', '--tmpfs', '/app/.next/cache:rw,noexec,nosuid,size=64m,uid=1000,gid=1000', '--mount', `type=volume,source=${volume},target=/home/node/.config/private-ai-cloud`, image);
  const node = code => docker('exec', name, 'node', '--input-type=module', '-e', code);
  start();
  node(`import assert from 'node:assert/strict'; import { stat, open } from 'node:fs/promises';
    const dir='/home/node/.config/private-ai-cloud'; const s=await stat(dir); assert.equal(process.getuid(),1000); assert.equal(s.uid,1000); assert.equal(s.mode&63,0);
    const f=await open(dir+'/controller-executor-pilot.used','wx',0o600); await f.writeFile('synthetic-disabled-receipt'); await f.sync(); await f.close();
    const d=await open(dir,'r'); await d.sync(); await d.close();`);
  // Removing the container simulates replacement; the same named config volume persists.
  docker('rm', '--force', name); start();
  node(`import assert from 'node:assert/strict'; import { readFile, open, stat } from 'node:fs/promises';
    const path='/home/node/.config/private-ai-cloud/controller-executor-pilot.used'; assert.equal(await readFile(path,'utf8'),'synthetic-disabled-receipt'); assert.equal((await stat(path)).mode&63,0);
    await assert.rejects(open(path,'wx',0o600),{code:'EEXIST'});
    let page; for(let n=0;n<60;n++){try{page=await fetch('http://127.0.0.1:3000/workflows/development-execution/pilot',{headers:{Cookie:'pac_locale=en'}});break;}catch{await new Promise(r=>setTimeout(r,500));}}
    assert.ok(page?.ok); const text=await page.text(); assert.ok(text.includes('Development Agent Status Panel')); assert.ok(!text.includes('synthetic-disabled-receipt'));`);
} catch { failure = new Error('PAC_DISPOSABLE_CONTAINER_VERIFICATION_FAILED'); }
finally {
  // Cleanup errors also fail CI. Fixed, run-scoped names only.
  try { const names=docker('ps','--all','--filter',`name=^/${name}$`,'--format','{{.Names}}').trim(); if(names) docker('rm','--force',name); } catch { failure ??= new Error('PAC_CONTAINER_CLEANUP_FAILED'); }
  try { if(docker('volume','ls','--filter',`name=^${volume}$`,'--format','{{.Name}}').trim()) docker('volume','rm',volume); } catch { failure ??= new Error('PAC_VOLUME_CLEANUP_FAILED'); }
  try { if(docker('image','ls','--quiet',image).trim()) docker('image','rm',image); } catch { failure ??= new Error('PAC_IMAGE_CLEANUP_FAILED'); }
  assert.equal(docker('ps','--all','--filter',`name=^/${name}$`,'--format','{{.Names}}').trim(),'');
  assert.equal(docker('volume','ls','--filter',`name=^${volume}$`,'--format','{{.Name}}').trim(),'');
}
if(failure) throw failure;
console.log('PAC_DISPOSABLE_CONTAINER_MODULE_VOLUME_RECEIPT_CLEANUP_PASS');
