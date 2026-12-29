// ────────────────────────────────────────────────────────────────────────────
// THE GATES, RUN AND ASSERTED — CP-3a.
//
// It runs EXACTLY the gates CLAUDE.md names, in this order — build, spec
// typecheck, vitest, test:gate, and (since 2026-10-02) lint + format — and
// then asserts that each one actually DID something. CI runs this file and so
// can the operator: `npm run gates`. There is deliberately no command that CI
// can run and the operator cannot — CI is not a second source of truth about
// what "green" means.
//
// WHY THE ASSERTIONS EXIST. A gate that passes because it found nothing to do
// is the failure this batch exists to prevent, and it has three faces here:
//   · a suite that collects fewer tests than yesterday and still exits 0;
//   · a build that exits 0 having emitted no bundle;
//   · a test-file glob that stops matching and reports zero tests, cleanly.
// Each is checked below against `scripts/floor.json`, which is a FLOOR and not
// an equality (operator ruling, CP-3a): below it fails, above it passes and
// says so. See `assertCount` for the ruling's reasoning and the trade it makes.
//
// EXIT DISCIPLINE. The script fails by default. Every gate appends to
// `failures`; the process exits 0 only at the very end, only if that list is
// empty. A spawn that cannot start, or a child killed by a signal, counts as a
// failure and is never mistaken for a pass.
// ────────────────────────────────────────────────────────────────────────────

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT_REL = 'node_modules/.cache/gates';
const OUT = join(ROOT, OUT_REL);
const FLOOR = JSON.parse(readFileSync(join(ROOT, 'scripts', 'floor.json'), 'utf8'));
const PKG = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));

// Which runner, if any. Until 2026-11-10 only GITHUB_ACTIONS was read, so on
// GitLab (the merge gate since 2026-10-14) the script ran in local mode: no
// log sections and a verbose vitest reporter. GitLab sets CI and GITLAB_CI.
const GH = Boolean(process.env.GITHUB_ACTIONS);
const GL = Boolean(process.env.GITLAB_CI);
const CI = GH || GL || Boolean(process.env.CI);

// ── Parts (2026-12-29) ──────────────────────────────────────────────────────
// `npm run gates` with no flag runs everything, as always. GitLab runs the same
// file in parts, side by side, because the whole run came within 4 minutes of
// the 60-minute job limit. Every part can be run locally too:
//   --only=checks              build, spec typecheck, test:gate, lint, provenance
//   --only=vitest --shard=1/4  one shard of the suite, with its own JSON report
//   --only=floor --shards=4    adds up the shard reports and asserts the floor
// The floor is asserted on the SUM. A shard that never ran leaves no report,
// and a missing report is a failure, so a lost shard cannot pass.
const flag = (name) => process.argv.slice(2).find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const ONLY = flag('only') ?? 'all';
const SHARD = flag('shard') ?? null;
const SHARDS = flag('shards') ?? null;
const usage = (msg) => {
  console.error(`gates: ${msg}`);
  process.exit(1);
};
const unknown = process.argv.slice(2).filter((a) => !/^--(only|shard|shards)=./.test(a));
if (unknown.length > 0) usage(`unknown argument ${unknown.join(' ')}`);
if (!['all', 'checks', 'vitest', 'floor'].includes(ONLY)) usage(`unknown part --only=${ONLY}`);
if ((ONLY === 'vitest') !== (SHARD !== null)) usage('--shard=i/n goes with --only=vitest, and only with it');
if ((ONLY === 'floor') !== (SHARDS !== null)) usage('--shards=n goes with --only=floor, and only with it');
if (SHARD !== null) {
  const [i, n] = /^\d+\/\d+$/.test(SHARD) ? SHARD.split('/').map(Number) : [0, 0];
  if (i < 1 || i > n) usage(`--shard=${SHARD} is not i/n with 1 <= i <= n`);
}
if (SHARDS !== null && !/^[1-9]\d*$/.test(SHARDS)) usage(`--shards=${SHARDS} is not a number of 1 or more`);
const runs = (part) => ONLY === 'all' || ONLY === part;

const failures = [];
// What was actually observed, so the closing line reports the run and not the
// floor. A summary that prints the recorded number back at you is a summary
// that would read identically if nothing had run.
const observed = { tests: null, files: null, gate: null, lintWarnings: null };

// GitLab collapsible log sections: https://docs.gitlab.com/ci/jobs/job_logs/#custom-collapsible-sections
let section = null;
const now = () => Math.floor(Date.now() / 1000);
function group(title) {
  if (GH) return console.log(`::group::${title}`);
  if (GL) {
    section = `gate_${now()}_${title.replace(/[^a-zA-Z0-9_.-]+/g, '_').slice(0, 40)}`;
    return console.log(`\x1b[0Ksection_start:${now()}:${section}\r\x1b[0K${title}`);
  }
  console.log(`\n──────── ${title} ────────`);
}
function endGroup() {
  if (GH) return console.log('::endgroup::');
  if (GL && section) {
    console.log(`\x1b[0Ksection_end:${now()}:${section}\r\x1b[0K`);
    section = null;
    return;
  }
  console.log('');
}
const ok = (msg) => console.log(`  ok   ${msg}`);
const note = (msg) => console.log(GH ? `::notice::${msg}` : `  note ${msg}`);

function fail(gate, msg) {
  failures.push(`${gate} — ${msg}`);
  // A GitHub error annotation surfaces on the run summary and in the PR diff,
  // not only in the collapsed log.
  console.log(GH ? `::error title=${gate}::${msg}` : `  FAIL ${gate} — ${msg}`);
}

/** Run a child process, streaming its output. Returns an exit code; never throws. */
function run(gate, cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { cwd: ROOT, stdio: 'inherit', ...opts });
  if (r.error) {
    fail(gate, `could not start (${r.error.message})`);
    return 1;
  }
  if (r.signal) {
    fail(gate, `killed by signal ${r.signal} — treated as a failure, not a pass`);
    return 1;
  }
  return r.status ?? 1;
}

/**
 * Assert an observed count against the recorded FLOOR.
 *
 * A floor, not an equality (operator ruling, CP-3a). Exact matching would make
 * every legitimate test-adding PR red until somebody edited a number, which
 * trains people to edit the number — and a floor that gets edited routinely is
 * not a floor. Below it fails; above it passes and says so, loudly enough that
 * the recorded figure does not quietly go stale.
 *
 * THE TRADE, RECORDED: a suite that shrinks but still exceeds the recorded
 * floor is INVISIBLE to this check. The skipped/todo refusal below covers the
 * common shape of that (a spec disabled rather than deleted); a spec file
 * genuinely deleted while others grow past it does not.
 */
function assertCount(gate, label, actual, expected, floorPath) {
  if (actual < expected) {
    fail(gate, `${label} — REGRESSION: ${actual} < ${expected}. Something stopped being collected.`);
    return;
  }
  if (actual > expected) {
    note(
      `${label} = ${actual}, above the recorded floor of ${expected}. Bump \`${floorPath}\` ` +
        `so the floor keeps defending the current suite and not an older, smaller one.`,
    );
    return;
  }
  ok(`${label} = ${actual}`);
}

mkdirSync(OUT, { recursive: true });

// ── Gate 1/5 · npm run build (tsc && vite build) ────────────────────────────
if (runs('checks')) {
group('gate 1/5 · npm run build  (tsc && vite build)');
{
  const dist = join(ROOT, 'dist');
  // Removed first so the artifact assertions below cannot be satisfied by a
  // stale bundle from a previous run.
  rmSync(dist, { recursive: true, force: true });

  const status = run('build', 'npm', ['run', 'build'], { shell: true });
  if (status !== 0) fail('build', `\`npm run build\` exited ${status}`);

  if (!existsSync(join(dist, 'index.html'))) {
    fail('build', 'dist/index.html was not emitted — the build produced no app shell');
  } else {
    ok('dist/index.html emitted');
  }
  const assetsDir = join(dist, 'assets');
  const chunks = existsSync(assetsDir) ? readdirSync(assetsDir).filter((f) => f.endsWith('.js')) : [];
  if (chunks.length === 0) {
    fail('build', 'dist/assets holds no JS chunk — a zero-output build is not a green build');
  } else {
    ok(`dist/assets holds ${chunks.length} JS chunk(s)`);
  }
}
endGroup();

// ── Gate 2/5 · tsc -p tsconfig.vitest.json (the SPEC surface) ───────────────
// `TSC-SKIPS-TESTS-01`. Gate 1 runs `tsc` against `tsconfig.json`, which
// EXCLUDES `src/**/*.test.ts(x)` — so for the life of the suite no gate ever
// typechecked a spec, and vitest transpiles without checking. A spec could carry
// a type error indefinitely with all three gates green.
//
// ⚠️ THE BOOKED REMEDY WAS `tsc -p tsconfig.vitest.json --noEmit` AND IT DID
//   NOTHING: the child config `include`s the specs and then INHERITS the base
//   `exclude`, which wins. Measured, not reasoned — an injected type error left
//   both configs exit-0. The override (`"exclude": []`) is what closes it.
//
// AND THE CONFIG IS RUN HERE, NOT MERELY PRESENT. Adding the override without
// adding this gate would repeat the same failure one layer up: presence mistaken
// for enforcement is exactly why the booked remedy was theatre.
group('gate 2/5 · tsc -p tsconfig.vitest.json  (typecheck the specs)');
{
  const cfg = join(ROOT, 'tsconfig.vitest.json');
  if (!existsSync(cfg)) {
    fail('tsc-specs', 'tsconfig.vitest.json is missing — the spec surface has no typecheck');
  }
  // The override is asserted, not assumed: without it this gate passes while
  // checking nothing, which is the failure it exists to prevent.
  const parsed = JSON.parse(readFileSync(cfg, 'utf8'));
  if (!Array.isArray(parsed.exclude) || parsed.exclude.length !== 0) {
    fail(
      'tsc-specs',
      'tsconfig.vitest.json must set `"exclude": []` — it EXTENDS a config that excludes '
        + 'every spec, and `include` does not override an inherited `exclude`. Without the '
        + 'override this gate typechecks nothing and reports green.',
    );
  }
  ok('tsconfig.vitest.json overrides the inherited exclude');

  const status = run('tsc-specs', 'npx', ['tsc', '-p', 'tsconfig.vitest.json', '--noEmit'], {
    shell: true,
  });
  if (status !== 0) fail('tsc-specs', `\`tsc -p tsconfig.vitest.json\` exited ${status}`);
  ok('specs typecheck clean');
}
endGroup();

}

// ── Gate 3/5 · npx vitest run ───────────────────────────────────────────────
// Identical execution to the documented gate; two reporters are added so the
// run leaves a machine-readable record to assert against. Invoked through the
// installed bin rather than `npx` so no network or shell resolution is involved.

/** The JSON report of one run: the whole suite, or shard `i` of a split run. */
const vitestReport = (i) => (i === null ? `${OUT_REL}/vitest.json` : `${OUT_REL}/vitest-${i}.json`);

function runVitest() {
  const reportRel = vitestReport(SHARD === null ? null : SHARD.split('/')[0]);
  const report = join(ROOT, reportRel);
  rmSync(report, { force: true });

  // In CI the human-readable reporter is `dot` and console output is kept for
  // FAILING tests only (`--silent=passed-only`). Passing specs print ~78,700
  // React act() warnings (30 MB); GitLab truncates a job log at 4 MB, so the
  // failure that mattered was cut off, and streaming the noise cost about 25%
  // of the run (A/B, 2026-11-10). The JSON report and every assertion below are
  // identical in both modes. Locally the verbose reporter stays.
  const human = CI ? ['--reporter=dot', '--silent=passed-only'] : ['--reporter=default'];
  const status = run('vitest', process.execPath, [
    'node_modules/vitest/vitest.mjs',
    'run',
    ...human,
    '--reporter=json',
    `--outputFile.json=${reportRel}`,
    ...(SHARD === null ? [] : [`--shard=${SHARD}`]),
  ]);
  if (status !== 0) fail('vitest', `the suite exited ${status}`);
  return reportRel;
}

/** Read the reports, refuse failed, skipped and todo tests, and add up the counts. */
function readVitestReports(reports) {
  const sum = { tests: 0, passed: 0, files: new Set() };
  for (const reportRel of reports) {
    const report = join(ROOT, reportRel);
    if (!existsSync(report)) {
      fail('vitest', `no JSON report at ${reportRel} — there is no evidence the suite ran at all`);
      continue;
    }
    const r = JSON.parse(readFileSync(report, 'utf8'));
    const results = Array.isArray(r.testResults) ? r.testResults : [];
    if (results.length === 0) fail('vitest', `${reportRel} holds no test file`);
    for (const t of results) {
      // The same file in two shards would count its tests twice and hide a lost one.
      if (sum.files.has(t.name)) fail('vitest', `${t.name} was collected by two shards`);
      sum.files.add(t.name);
    }
    sum.tests += r.numTotalTests ?? 0;
    sum.passed += r.numPassedTests ?? 0;

    if (r.numFailedTests > 0) fail('vitest', `${r.numFailedTests} test(s) failed`);
    // Skipped and todo tests are collected but never run. They inflate the
    // count while proving nothing, so the floor refuses to contain any.
    if (r.numPendingTests > 0) fail('vitest', `${r.numPendingTests} test(s) skipped — a skipped test is not a passing test`);
    if (r.numTodoTests > 0) fail('vitest', `${r.numTodoTests} test(s) marked todo`);
    if (r.success !== true) fail('vitest', 'the reporter did not record the run as successful');
  }
  observed.tests = sum.tests;
  observed.files = sum.files.size;
  if (failures.length === 0) ok(`${sum.passed} passed, 0 failed, 0 skipped`);
}

function assertVitestFloor() {
  assertCount('vitest', 'tests collected', observed.tests, FLOOR.vitest.tests, 'scripts/floor.json');
  assertCount('vitest', 'test files collected', observed.files, FLOOR.vitest.files, 'scripts/floor.json');
}

if (ONLY === 'all') {
  group('gate 3/5 · npx vitest run  (the floor)');
  readVitestReports([runVitest()]);
  assertVitestFloor();
  endGroup();
}
if (ONLY === 'vitest') {
  group(`gate 3/5 · npx vitest run --shard=${SHARD}  (the floor is asserted by --only=floor)`);
  readVitestReports([runVitest()]);
  endGroup();
}
if (ONLY === 'floor') {
  group(`gate 3/5 · the floor over ${SHARDS} shard(s)`);
  readVitestReports(Array.from({ length: Number(SHARDS) }, (_, i) => vitestReport(i + 1)));
  assertVitestFloor();
  endGroup();
}

if (runs('checks')) {
// ── Gate 4/5 · npm run test:gate (SEC-GATE-01) ──────────────────────────────
// The command is DERIVED from package.json rather than restated here: a second
// copy of the invocation is a second thing that can drift (CENSUS-MUST-DERIVE-01).
group('gate 4/5 · npm run test:gate  (SEC-GATE-01 session/HMAC)');
{
  const script = String(PKG.scripts?.['test:gate'] ?? '');
  const argv = script.split(/\s+/).filter(Boolean);
  const tapRel = `${OUT_REL}/gate.tap`;
  const tap = join(ROOT, tapRel);
  rmSync(tap, { force: true });

  const args = argv.slice(1);
  const testFlag = args.indexOf('--test');
  if (argv[0] !== 'node' || testFlag === -1) {
    fail('test:gate', `cannot derive the invocation from package.json ("${script}") — refusing to guess it`);
  } else {
    args.splice(testFlag, 1, '--test', '--test-reporter=spec', '--test-reporter-destination=stdout',
      '--test-reporter=tap', `--test-reporter-destination=${tapRel}`);

    const status = run('test:gate', process.execPath, args);
    if (status !== 0) fail('test:gate', `the gate suite exited ${status}`);

    if (!existsSync(tap)) {
      fail('test:gate', 'no TAP report was written — there is no evidence the gate suite ran');
    } else {
      const out = readFileSync(tap, 'utf8');
      const count = (key) => {
        const m = out.match(new RegExp(`^# ${key} (\\d+)$`, 'm'));
        return m ? Number(m[1]) : null;
      };
      const pass = count('pass');
      const failed = count('fail');
      const skipped = count('skipped');
      if (pass === null || failed === null) {
        fail('test:gate', 'the TAP summary could not be parsed — the count is unverified');
      } else {
        observed.gate = pass;
        assertCount('test:gate', 'gate tests passing', pass, FLOOR.gate.tests, 'scripts/floor.json');
        if (failed > 0) fail('test:gate', `${failed} gate test(s) failed`);
        if (skipped) fail('test:gate', `${skipped} gate test(s) skipped`);
      }
    }
  }
}
endGroup();

// ── Gate 5/5 · npm run lint + npm run format:check ──────────────────────────
// Added 2026-10-02 when the owner lifted the "no lint script" rule to align the
// portal with the company React boilerplate (frontend-standard plan, Phase 1).
// The rules and their reasoning live in `eslint.config.js`; read its header.
//
// WHAT IS ASSERTED, AND WHY EACH ONE
//   · ESLint exits 0 → no rule set to 'error' is violated anywhere.
//   · A JSON report was written and covers files under src/ → lint really ran
//     on the app (a config that ignored everything would also exit 0).
//   · Warnings ≤ `lint.maxWarnings` in scripts/floor.json → a CEILING, the
//     mirror image of the test floor. Rules with open violations run as
//     warnings while Phase 2 fixes them; the ceiling stops NEW ones being
//     added in the meantime. Below the ceiling passes with a note asking you
//     to lower it, so the ceiling follows the cleanup down.
//   · Prettier check passes on converted JavaScript in src/ (`format:check`).
//
// ESLint is invoked through the installed bin, like vitest above, so no
// network or shell resolution is involved.
group('gate 5/5 · npm run lint + format:check  (ESLint, Prettier)');
{
  const reportRel = `${OUT_REL}/eslint.json`;
  const report = join(ROOT, reportRel);
  rmSync(report, { force: true });

  const status = run('lint', process.execPath, [
    'node_modules/eslint/bin/eslint.js',
    '.',
    '--format=json',
    `--output-file=${reportRel}`,
  ]);
  if (status !== 0) fail('lint', `ESLint exited ${status} — an 'error' rule is violated (run \`npm run lint\` to see where)`);

  if (!existsSync(report)) {
    fail('lint', 'no ESLint report was written — there is no evidence lint ran');
  } else {
    const results = JSON.parse(readFileSync(report, 'utf8'));
    const appFiles = results.filter((r) => r.filePath.startsWith(join(ROOT, 'src'))).length;
    const errors = results.reduce((n, r) => n + r.errorCount, 0);
    const warnings = results.reduce((n, r) => n + r.warningCount, 0);
    observed.lintWarnings = warnings;

    if (appFiles === 0) fail('lint', 'ESLint linted no file under src/ — the config is ignoring the app');
    else ok(`${results.length} files linted (${appFiles} under src/)`);
    if (errors > 0) fail('lint', `${errors} lint error(s)`);

    const max = FLOOR.lint?.maxWarnings;
    if (typeof max !== 'number') {
      fail('lint', '`lint.maxWarnings` is missing from scripts/floor.json — the warning ceiling is undefended');
    } else if (warnings > max) {
      fail(
        'lint',
        `warnings — REGRESSION: ${warnings} > ${max}. New code added a violation of a rule that is ` +
          'still being cleaned up. Fix it rather than raising the ceiling.',
      );
    } else if (warnings < max) {
      note(`lint warnings = ${warnings}, below the ceiling of ${max}. Lower \`lint.maxWarnings\` in scripts/floor.json.`);
    } else {
      ok(`lint warnings = ${warnings} (at the ceiling)`);
    }
  }

  const fmt = run('format', 'npm', ['run', 'format:check'], { shell: true });
  if (fmt !== 0) fail('format', '`npm run format:check` failed — run `npm run format` on the listed files');
  else ok('converted JavaScript is Prettier-formatted');
}
endGroup();

// ── The floor is named in ONE place, and CLAUDE.md must keep pointing at it ──
// FLOOR-IN-PROSE-01: `CLAUDE.md` carried a floor of 662 against an actual 2070.
// The fix was not to correct the figure but to REMOVE it — there is now no live
// number in prose to drift, only a pointer. This asserts the pointer survives,
// because deleting it is how the number comes back. Deliberately NOT a regex
// hunting for stray digits in an English document: that would fire on the very
// sentence recording this finding, and a gate that cries wolf over its own
// prose is worse than no gate.
group('floor provenance · CLAUDE.md points at the file, not at a number');
{
  const claude = join(ROOT, 'CLAUDE.md');
  if (!existsSync(claude)) {
    fail('floor provenance', 'CLAUDE.md is missing');
  } else if (!readFileSync(claude, 'utf8').includes('scripts/floor.json')) {
    fail(
      'floor provenance',
      'CLAUDE.md no longer points at `scripts/floor.json` — restore the pointer rather ' +
        'than restating the number, which is FLOOR-IN-PROSE-01 all over again',
    );
  } else {
    ok('CLAUDE.md points at scripts/floor.json');
  }
}
endGroup();

// ── The boundary is declared as data, and the README must keep pointing at it ─
// Same shape as the floor pointer above, and for the same reason: the README is
// where an SE engineer starts, and it used to claim WhatsApp/API/EDI channel
// support COMPLETE and Ariba e-invoicing planned while `CHANNEL_CONFIG` had
// already withdrawn every one of them. A paragraph is not enforceable, so what
// is gated is the narrow, checkable part — that the pointer at the DATA survives
// (the type path and the page route), and that the retired claims have not
// grown back.
//
// ⚠️ **THE README'S CLAIMS ARE DELIBERATELY NOT ASSERTED.** Prose stays prose. A
// gate that tried to check what the paragraph MEANS would fire on the block
// quoting the retired lines — the same trap the floor pointer above avoids by
// refusing to hunt for stray digits in an English document.
group('boundary provenance · README points at the data, and the retired claims stay retired');
{
  const readme = join(ROOT, 'README.md');
  if (!existsSync(readme)) {
    fail('boundary provenance', 'README.md is missing');
  } else {
    const text = readFileSync(readme, 'utf8');
    const pointers = ['src/services/transitions/schema.js', '/buyer/process-flows'];
    const missing = pointers.filter((p) => !text.includes(p));
    if (missing.length > 0) {
      fail(
        'boundary provenance',
        `README.md no longer points at ${missing.join(' and ')} — restore the pointer. ` +
          'The owner of every act this portal will not originate is DATA on the verb; ' +
          'a README that stops naming where it lives is how prose starts contradicting it again',
      );
    } else {
      ok('README points at the ExternalFactOwner type and the process-flows route');
    }

    // The retired claims, by the exact shape that made them misleading: a
    // CHECKLIST line (- …) asserting the integration, not the quoted block that
    // records the retirement.
    const regrown = text
      .split(/\r?\n/)
      .filter((l) => /^\s*[-*]\s/.test(l))
      .filter((l) => /EDI 856|SAP Ariba|API \/ EDI/i.test(l));
    if (regrown.length > 0) {
      fail(
        'boundary provenance',
        `a retired integration claim is back on the README roadmap: ${regrown
          .map((l) => l.trim())
          .join(' | ')} — the code says these are designed and not connected`,
      );
    } else {
      ok('the retired EDI / Ariba roadmap claims have not grown back');
    }
  }
}
endGroup();

}

// ── Verdict ─────────────────────────────────────────────────────────────────
console.log('');
if (failures.length > 0) {
  console.log(`GATES FAILED (${failures.length}):`);
  for (const f of failures) console.log(`  · ${f}`);
  process.exit(1);
}
if (ONLY !== 'all') {
  console.log(`PART GREEN — --only=${ONLY}${SHARD ? ` --shard=${SHARD}` : ''}. The gates are green only when every part is.`);
  process.exit(0);
}
console.log(
  `GATES GREEN — build emitted a bundle · ${observed.tests} tests across ` +
    `${observed.files} files · ${observed.gate} gate tests · ${observed.lintWarnings} lint ` +
    `warnings. Observed, and at or above the recorded floor ` +
    `(${FLOOR.vitest.tests}/${FLOOR.vitest.files}/${FLOOR.gate.tests}); lint at or below its ` +
    `ceiling (${FLOOR.lint.maxWarnings}).`,
);
process.exit(0);
