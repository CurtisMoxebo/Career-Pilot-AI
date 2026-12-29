import { execFileSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const CURRENT_DIR = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(CURRENT_DIR, '../../../..');

describe('CI/CD pipelines, coverage summary & Windows Server 2022 templates', () => {
  it('writes a Markdown V8 coverage summary with PASS, FAIL, and Missing statuses', () => {
    const tempRoot = mkdtempSync(join(tmpdir(), 'careerpilot-cov-summary-'));
    const summaryOutputFile = join(tempRoot, 'step-summary.md');

    try {
      mkdirSync(join(tempRoot, 'packages/shared/coverage'), { recursive: true });
      mkdirSync(join(tempRoot, 'apps/api/coverage'), { recursive: true });

      writeFileSync(
        join(tempRoot, 'packages/shared/coverage/coverage-summary.json'),
        JSON.stringify({
          total: {
            lines: { pct: 100 },
            branches: { pct: 95 },
            functions: { pct: 100 },
            statements: { pct: 100 },
          },
        }),
      );
      writeFileSync(
        join(tempRoot, 'apps/api/coverage/coverage-summary.json'),
        JSON.stringify({
          total: {
            lines: { pct: 72.5 },
            branches: { pct: 70 },
            functions: { pct: 80 },
            statements: { pct: 72.5 },
          },
        }),
      );

      execFileSync(
        process.execPath,
        [resolve(REPO_ROOT, 'scripts/write-coverage-summary.mjs'), '--root', tempRoot],
        {
          env: {
            ...process.env,
            GITHUB_STEP_SUMMARY: summaryOutputFile,
          },
          stdio: 'pipe',
        },
      );

      const markdown = readFileSync(summaryOutputFile, 'utf8');
      expect(markdown).toContain('## V8 Code Coverage Summary');
      expect(markdown).toContain('| `@careerpilot/shared` | 100.00% | 95.00% | 100.00% | 100.00% | 90% / 85% | PASS |');
      expect(markdown).toContain('| `@careerpilot/api` | 72.50% | 70.00% | 80.00% | 72.50% | 80% / 75% | FAIL |');
      expect(markdown).toContain('| `@careerpilot/web` | — | — | — | — | 75% / 70% | Missing |');
    } finally {
      rmSync(tempRoot, { recursive: true, force: true });
    }
  });

  it('defines GitHub Actions CI with separate parallel jobs for lint/typecheck, V8 coverage, MariaDB integration, and gated build', () => {
    const ciYaml = readFileSync(
      resolve(REPO_ROOT, '.github/workflows/ci.yml'),
      'utf8',
    );
    expect(ciYaml).toContain('lint-and-typecheck:');
    expect(ciYaml).toContain('unit-tests-and-coverage:');
    expect(ciYaml).toContain('integration-mariadb:');
    expect(ciYaml).toContain('build-and-package:');
    expect(ciYaml).toContain('needs:');
    expect(ciYaml).toContain('mariadb:11.4');
    expect(ciYaml).toContain('npm ci');
    expect(ciYaml).toContain('npm run build --workspace=@careerpilot/shared');
    expect(ciYaml).toContain('npm run db:generate');
    expect(ciYaml).toContain('npm run lint');
    expect(ciYaml).toContain('npm run typecheck');
    expect(ciYaml).toContain('npm run test:coverage');
    expect(ciYaml).toContain('node scripts/write-coverage-summary.mjs');
    expect(ciYaml).toContain('lcov.info');
    expect(ciYaml).toContain('npm run test:integration');
    expect(ciYaml).toContain('npm run build');
    expect(ciYaml).toContain('careerpilot-release');
  });

  it('defines Windows Server 2022 CD targeting self-hosted runner on verified main runs', () => {
    const cdYaml = readFileSync(
      resolve(REPO_ROOT, '.github/workflows/cd-windows-server.yml'),
      'utf8',
    );
    expect(cdYaml).toContain('workflow_run:');
    expect(cdYaml).toContain('workflows: ["CI"]');
    expect(cdYaml).toContain('branches: [main]');
    expect(cdYaml).toContain('workflow_dispatch:');
    expect(cdYaml).toContain('runs-on: [self-hosted, windows-home-server]');
    expect(cdYaml).toContain('vars.ENABLE_WINDOWS_CD');
    expect(cdYaml).toContain('deploy-windows-server.ps1');
    expect(cdYaml).toContain('CareerPilotAI-API');
    expect(cdYaml).toContain('http://127.0.0.1:4000/api/health');
  });

  it('provides IIS URL Rewrite + ARR web.config and secure Windows ops scripts', () => {
    const webConfig = readFileSync(
      resolve(REPO_ROOT, 'infra/windows-server/iis/web.config'),
      'utf8',
    );
    expect(webConfig).toContain('name="ReverseProxyAPI"');
    expect(webConfig).toContain('http://127.0.0.1:4000/api/{R:1}');
    expect(webConfig).toContain('name="ReactRouterFallback"');
    expect(webConfig).toContain('url="/index.html"');
    expect(webConfig).toContain('<remove name="X-Powered-By" />');
    expect(webConfig).toContain('X-Content-Type-Options');

    const deployScript = readFileSync(
      resolve(REPO_ROOT, 'infra/windows-server/scripts/deploy-windows-server.ps1'),
      'utf8',
    );
    expect(deployScript).toContain('db:migrate:deploy');
    expect(deployScript).toContain('Restart-Service');
    expect(deployScript).toContain('private-uploads');
    expect(deployScript).toContain('web.config');

    const backupScript = readFileSync(
      resolve(REPO_ROOT, 'infra/windows-server/scripts/backup-mariadb.ps1'),
      'utf8',
    );
    expect(backupScript).toContain('mariadb-dump');
    expect(backupScript).toContain('GZipStream');
    expect(backupScript).toContain('MYSQL_PWD');
    expect(backupScript).not.toMatch(/--password=/i);
  });
});
