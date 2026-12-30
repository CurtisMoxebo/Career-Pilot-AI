import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

export const WORKSPACE_COVERAGE_TARGETS = [
  {
    name: '@careerpilot/shared',
    summaryPath: 'packages/shared/coverage/coverage-summary.json',
    minLines: 90,
    minBranches: 85,
  },
  {
    name: '@careerpilot/api',
    summaryPath: 'apps/api/coverage/coverage-summary.json',
    minLines: 80,
    minBranches: 75,
  },
  {
    name: '@careerpilot/web',
    summaryPath: 'apps/web/coverage/coverage-summary.json',
    minLines: 75,
    minBranches: 70,
  },
];

function formatPct(value) {
  return `${Number(value).toFixed(2)}%`;
}

export function buildCoverageSummaryMarkdown(
  repoRoot,
  targets = WORKSPACE_COVERAGE_TARGETS,
) {
  const lines = [
    '## V8 Code Coverage Summary',
    '',
    '| Workspace | Lines | Branches | Functions | Statements | Threshold (L/B) | Status |',
    '| --- | ---: | ---: | ---: | ---: | :---: | :---: |',
  ];

  let allPassed = true;

  for (const target of targets) {
    const fullPath = resolve(repoRoot, target.summaryPath);
    if (!existsSync(fullPath)) {
      allPassed = false;
      lines.push(
        `| \`${target.name}\` | — | — | — | — | ${target.minLines}% / ${target.minBranches}% | Missing |`,
      );
      continue;
    }

    const parsed = JSON.parse(readFileSync(fullPath, 'utf8'));
    const total = parsed.total ?? {};
    const linesPct = total.lines?.pct ?? 0;
    const branchesPct = total.branches?.pct ?? 0;
    const functionsPct = total.functions?.pct ?? 0;
    const statementsPct = total.statements?.pct ?? 0;
    const passed =
      linesPct >= target.minLines && branchesPct >= target.minBranches;
    if (!passed) {
      allPassed = false;
    }

    lines.push(
      `| \`${target.name}\` | ${formatPct(linesPct)} | ${formatPct(branchesPct)} | ${formatPct(functionsPct)} | ${formatPct(statementsPct)} | ${target.minLines}% / ${target.minBranches}% | ${passed ? 'PASS' : 'FAIL'} |`,
    );
  }

  lines.push('');
  return {
    markdown: `${lines.join('\n')}\n`,
    allPassed,
  };
}

export function writeCoverageSummary(options = {}) {
  const currentDir = dirname(fileURLToPath(import.meta.url));
  const repoRoot = options.repoRoot ?? resolve(currentDir, '..');
  const stepSummaryPath =
    options.stepSummaryPath ?? process.env.GITHUB_STEP_SUMMARY ?? '';
  const result = buildCoverageSummaryMarkdown(repoRoot, options.targets);

  if (stepSummaryPath) {
    appendFileSync(stepSummaryPath, result.markdown, 'utf8');
  } else {
    process.stdout.write(result.markdown);
  }
  return result;
}

const isEntrypoint =
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntrypoint) {
  const rootArgIdx = process.argv.indexOf('--root');
  const repoRoot =
    rootArgIdx !== -1 && process.argv[rootArgIdx + 1]
      ? resolve(process.argv[rootArgIdx + 1])
      : undefined;
  writeCoverageSummary(repoRoot ? { repoRoot } : {});
}
