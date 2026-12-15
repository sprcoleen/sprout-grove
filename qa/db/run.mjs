// Runs the database tests. Installs PGlite into qa/.cache on first use (package.json is not touched).
// The check files are named *.checks.mjs, not *.test.mjs, so that `npm test` (vitest, Grove v1's tests) does not pick them up.
import { execSync, spawnSync } from 'child_process';
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../..'), cache = path.resolve(here, '../.cache');
if (!fs.existsSync(path.join(cache, 'node_modules/@electric-sql/pglite'))) {
  fs.mkdirSync(cache, { recursive: true });
  if (!fs.existsSync(path.join(cache, 'package.json'))) fs.writeFileSync(path.join(cache, 'package.json'), '{"private":true}');
  execSync('npm i @electric-sql/pglite --silent', { cwd: cache, stdio: 'inherit' });
}
const mig = path.join(root, 'supabase/migrations/27-reg-phase1.sql'), rb = path.join(root, 'supabase/tools/27-reg-phase1-rollback.sql');
const mig28 = path.join(root, 'supabase/migrations/28-reg-team-id-guard.sql'), rb28 = path.join(root, 'supabase/tools/28-reg-team-id-guard-rollback.sql');
const mig29 = path.join(root, 'supabase/migrations/29-reg-team-id-width.sql'), rb29 = path.join(root, 'supabase/tools/29-reg-team-id-width-rollback.sql');
let bad = 0;
// rules and saves run on migration 27 alone (what is on the live database); mig28 runs 27 then 28 (both live); mig29 adds 29 (live since 14 Dec 2026).
for (const [f, args] of [['rules.checks.mjs', [mig, rb]], ['saves.checks.mjs', [mig]], ['mig28.checks.mjs', [mig, mig28, rb28, rb]], ['mig29.checks.mjs', [mig, mig28, mig29, rb29, rb]]]) {
  console.log('\n== ' + f);
  bad += spawnSync(process.execPath, [path.join(here, f), ...args], { stdio: 'inherit', env: { ...process.env, PGLITE_DIR: cache } }).status ? 1 : 0;
}
process.exit(bad ? 1 : 0);
