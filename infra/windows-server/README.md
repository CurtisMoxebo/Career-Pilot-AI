# Windows Server 2022 + IIS Deployment & Operations

This folder contains the production hosting templates used by `.github/workflows/cd-windows-server.yml` on the self-hosted Windows Server 2022 runner (`[self-hosted, windows-home-server]`).

## Files

- `iis/web.config` — IIS URL Rewrite + ARR reverse proxy (`/api/*` -> `http://127.0.0.1:4000/api/*`), React Router SPA fallback to `/index.html`, and security headers.
- `scripts/deploy-windows-server.ps1` — Deploys a verified release artifact into `C:\CareerPilotAI\api` and `C:\CareerPilotAI\web`, preserves server-side `.env`, runs `prisma migrate deploy`, copies `web.config`, restarts the `CareerPilotAI-API` Windows Service, and checks `GET http://127.0.0.1:4000/api/health`.
- `scripts/backup-mariadb.ps1` — Runs `mariadb-dump` (with `MYSQL_PWD` in process memory only — no secrets in CLI args), compresses dumps to `C:\CareerPilotAI\backups\careerpilot-*.sql.gz`, and prunes backups older than `-RetentionDays` (default 14).
- `scripts/register-backup-task.ps1` — Registers the daily Windows Task Scheduler job (`CareerPilotAI-MariaDB-DailyBackup`) at `02:00`.

## Enabling Automated CD on `main`

1. Install a self-hosted GitHub Actions runner on Windows Server 2022 with label `windows-home-server` running as a Windows Service.
2. Configure the `CareerPilotAI-API` Windows Service (NSSM or PM2) with working directory `C:\CareerPilotAI\api\apps\api` and production secrets stored in `C:\CareerPilotAI\api\apps\api\.env` (NTFS ACLs restricted to the service account).
3. Ensure `C:\CareerPilotAI\private-uploads\` sits outside `C:\CareerPilotAI\web\`.
4. In GitHub repository **Settings → Secrets and variables → Actions → Variables**, set `ENABLE_WINDOWS_CD` to `true`.
5. Every passing `CI` workflow run on `main` will automatically deploy to Windows Server 2022; manual redeploys are also available anytime via `workflow_dispatch`.
