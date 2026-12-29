#!/usr/bin/env node
import { execSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync, unlinkSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const ROOT = process.cwd();
const MANIFEST_PATH = resolve(ROOT, 'tests/regression-manifest.json');
const REPORT_PATH = resolve(ROOT, '.vitest-verify-report.json');

function fail(msg) {
  console.error(`\n[RELEASE GATE BLOCKED] ${msg}\n`);
  process.exit(1);
}

function collectFiles(dir, predicate, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      collectFiles(full, predicate, out);
    } else if (predicate(full)) {
      out.push(full);
    }
  }
  return out;
}

// 1. Static anti-skip / anti-focus audit on all test files
const FORBIDDEN_PATTERNS = [
  { name: '.skip(', regex: /\b(?:it|test|describe|suite)\.skip\s*\(/ },
  { name: '.only(', regex: /\b(?:it|test|describe|suite)\.only\s*\(/ },
  { name: '.todo(', regex: /\b(?:it|test|describe|suite)\.todo\s*\(/ },
  { name: '.skipIf(', regex: /\b(?:it|test|describe|suite)\.skipIf\s*\(/ },
  { name: '.runIf(', regex: /\b(?:it|test|describe|suite)\.runIf\s*\(/ },
  { name: 'xit/xtest/xdescribe', regex: /\bx(?:it|test|describe)\s*\(/ },
  { name: 'fit/ftest/fdescribe', regex: /\bf(?:it|test|describe)\s*\(/ },
];

const testFiles = collectFiles(resolve(ROOT, 'src'), (f) => /\.(test|spec)\.[cm]?[jt]sx?$/.test(f));
if (testFiles.length === 0) {
  fail('No test files found under src/. Deleting tests is strictly forbidden.');
}

for (const file of testFiles) {
  const src = readFileSync(file, 'utf8');
  for (const { name, regex } of FORBIDDEN_PATTERNS) {
    if (regex.test(src)) {
      fail(`Forbidden test skip/focus pattern "${name}" detected in ${relative(ROOT, file)}.`);
    }
  }
}

// 2. Verify regression manifest exists and validate public asset integrity + 1.2 MB budget
if (!existsSync(MANIFEST_PATH)) {
  fail(`Missing locked regression manifest at ${relative(ROOT, MANIFEST_PATH)}.`);
}
const manifest = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8'));
if (!Array.isArray(manifest.requiredTests) || manifest.requiredTests.length === 0) {
  fail('tests/regression-manifest.json must declare a non-empty requiredTests list.');
}

// 2b. Append-only manifest tamper check against prior git commit(s)
for (const ref of ['HEAD', 'HEAD~1']) {
  let prevRaw = null;
  try {
    prevRaw = execSync(`git show ${ref}:tests/regression-manifest.json`, {
      cwd: ROOT,
      stdio: ['ignore', 'pipe', 'ignore'],
      encoding: 'utf8',
    });
  } catch {
    continue;
  }
  const prev = JSON.parse(prevRaw);
  const currSet = new Set(manifest.requiredTests);
  const removed = (prev.requiredTests ?? []).filter((name) => !currSet.has(name));
  if (removed.length > 0) {
    fail(
      `Manifest tampering detected vs ${ref}: removed ${removed.length} locked test(s):\n  - ${removed.join('\n  - ')}`,
    );
  }
  if ((manifest.minTestCount ?? 0) < (prev.minTestCount ?? 0)) {
    fail(
      `Manifest tampering detected vs ${ref}: minTestCount shrank (${manifest.minTestCount} < ${prev.minTestCount}).`,
    );
  }
}

const spritesTs = readFileSync(resolve(ROOT, 'src/data/sprites.ts'), 'utf8');
const extractConstArray = (name) => {
  const m = spritesTs.match(new RegExp(`export const ${name} = \\[([\\s\\S]*?)\\] as const;`));
  if (!m) fail(`Could not parse ${name} from src/data/sprites.ts.`);
  return [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]);
};

const heroIds = extractConstArray('HERO_SPRITE_IDS');
const enemyKeys = extractConstArray('ENEMY_SPRITE_KEYS');
const expectedAssetFiles = [
  'assets/arena-bg.webp',
  ...heroIds.map((id) => `assets/sprites/${id}.webp`),
  ...enemyKeys.map((id) => `assets/sprites/${id}.webp`),
];

for (const rel of expectedAssetFiles) {
  const full = resolve(ROOT, 'public', rel);
  if (!existsSync(full)) {
    fail(`Missing required WebP asset: public/${rel}`);
  }
  if (statSync(full).size === 0) {
    fail(`Corrupted 0-byte asset: public/${rel}`);
  }
}

const publicAssetsDir = resolve(ROOT, 'public/assets');
const allPublicImages = collectFiles(publicAssetsDir, (f) => /\.(webp|png|jpe?g|gif|avif)$/i.test(f));
let totalImageBytes = 0;
for (const imgPath of allPublicImages) {
  if (/\.(png|jpe?g)$/i.test(imgPath)) {
    fail(`Uncompressed PNG/JPG found in public/assets: ${relative(ROOT, imgPath)}. Use compressed WebP.`);
  }
  totalImageBytes += statSync(imgPath).size;
}
const maxImageBytes = manifest.maxImageBytes ?? 1258291;
if (totalImageBytes > maxImageBytes) {
  fail(
    `Public image budget exceeded: ${(totalImageBytes / 1024).toFixed(1)} KB > ${(maxImageBytes / 1024).toFixed(1)} KB limit.`,
  );
}

// 3. Execute Vitest and verify every locked historical test actually ran & passed
try {
  execSync(`npx vitest run --reporter=default --reporter=json --outputFile="${REPORT_PATH}"`, {
    cwd: ROOT,
    stdio: 'inherit',
  });
} catch {
  if (existsSync(REPORT_PATH)) unlinkSync(REPORT_PATH);
  fail('Vitest suite failed. Fix all failing tests without deleting or skipping them.');
}

let report;
try {
  report = JSON.parse(readFileSync(REPORT_PATH, 'utf8'));
} finally {
  if (existsSync(REPORT_PATH)) unlinkSync(REPORT_PATH);
}

if (!report.success || report.numFailedTests > 0 || report.numPendingTests > 0 || report.numTodoTests > 0) {
  fail(
    `Test integrity failed (failed=${report.numFailedTests}, pending/skipped=${report.numPendingTests}, todo=${report.numTodoTests}).`,
  );
}

const passedSet = new Set();
for (const suite of report.testResults ?? []) {
  for (const assertion of suite.assertionResults ?? []) {
    if (assertion.status === 'passed') {
      passedSet.add(assertion.fullName);
    }
  }
}

const missingTests = manifest.requiredTests.filter((name) => !passedSet.has(name));
if (missingTests.length > 0) {
  fail(
    `Locked historical regression test(s) missing or did not pass (${missingTests.length}):\n  - ${missingTests.join('\n  - ')}`,
  );
}

if (report.numPassedTests < manifest.minTestCount) {
  fail(`Passed test count (${report.numPassedTests}) is below locked baseline (${manifest.minTestCount}).`);
}

// 4. Verify TypeScript & Vite production build
try {
  execSync('npm run build', { cwd: ROOT, stdio: 'inherit' });
} catch {
  fail('Production build (tsc --noEmit && vite build) failed.');
}

console.log(
  `\n[RELEASE GATE PASSED] ${report.numPassedTests}/${manifest.requiredTests.length} locked tests passed, 0 skipped, images ${(totalImageBytes / 1024).toFixed(1)} KB / ${(maxImageBytes / 1024).toFixed(1)} KB, build OK.\n`,
);
