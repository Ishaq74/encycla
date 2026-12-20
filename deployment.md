# Encycla — Production deployment on Render

> Canonical production repository: **Ishaq74/encycla**  
> Production branch: **`main` only**  
> Render setup: **manual creation in the Render dashboard** — do not use **New → Blueprint** for this procedure.

This file is the production setup checklist. The detailed French operator guide is [`docs/fr/render.md`](docs/fr/render.md), and the platform-independent runbook is [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

The repository also contains `render.yaml` for reference/automation, but it is **not required** for this manual setup and must not be imported as a Blueprint.

## 1. Production architecture

- Render Web Service using the repository Dockerfile.
- Frankfurt region, one instance.
- Persistent disk mounted at `/app/data`; SQLite database at `/app/data/db/encycla.db`.
- Image cache at `/app/data/image-cache`.
- Health check: `GET /readyz`.
- Deploy from `main` only.
- TikTok integration disabled initially. Enable it only after the web game has passed production smoke tests.

**Do not scale horizontally.** Encycla v1 keeps live rooms and rate limits in process memory, and its SQLite disk is attached to one instance. A persistent disk also means deploys can cause a short interruption. Render's current plan and persistent-disk pricing/availability must be checked in the dashboard before creating resources; the free plan is not suitable for this persistent-disk setup.

## 2. Create the Render service manually

1. Confirm that `Ishaq74/encycla` is the canonical repository and that `main` is the only production branch.
2. Connect GitHub to Render and grant access to **Ishaq74/encycla**.
3. In Render, choose **New → Web Service** (not **Blueprint**) and select `Ishaq74/encycla`.
4. Set the branch to **`main`**, runtime to **Docker**, Dockerfile path to **`./Dockerfile`**, and Docker context to **`.`**.
5. Leave **Root Directory** empty. The repository's Dockerfile and application are at the repository root.
6. Name the service `encycla`, choose Frankfurt, and select the paid compute plan appropriate to the app (the repository's reference configuration is 0.5 CPU / 512 MB).
7. Set **one instance only**. Do not enable horizontal scaling.
8. Add the persistent disk named `encycla-data`, mount path `/app/data`, size **3 GB**.
9. Add the environment variables from section 3.
10. Configure every field in Render's **Advanced** section exactly as shown in section 4, then create the Web Service.

Review the plan and disk cost in Render before confirming. A persistent disk requires a paid Web Service. Creating the service manually does **not** bypass Render's billing or payment-method requirements for paid resources; it simply avoids the Blueprint flow. Do not create a Blueprint-managed duplicate.

## 3. Secrets and environment variables

Add these entries in Render's **Environment** section:

| Variable             | Production value                                                     |
| -------------------- | -------------------------------------------------------------------- |
| `NODE_ENV`           | `production`                                                         |
| `DATABASE_PATH`      | `/app/data/db/encycla.db`                                            |
| `IMAGE_CACHE_DIR`    | `/app/data/image-cache`                                              |
| `IMAGE_CACHE_MAX_MB` | `512`                                                                |
| `TRUST_PROXY`        | `true`                                                               |
| `TIKTOK_ENABLED`     | `false`                                                              |
| `TIKTOK_ADAPTER`     | `tikrelay`                                                           |
| `ADMIN_TOKEN`        | Generate a long, random secret directly in Render; never disclose it |

Render supplies `PORT` and `RENDER_EXTERNAL_URL`; the application uses the latter as its public-origin fallback. Do not hard-code the temporary `onrender.com` hostname in the repository.

Only if TikTok LIVE is deliberately enabled later: add `TIKRELAY_API_KEY` as a secret in the Render dashboard, then set `TIKTOK_ENABLED=true`. Use a production-capable provider key, not a test key. TikRelay is a third-party provider and is not TikTok. Do not enable the legacy connector by accident.

Never commit `ADMIN_TOKEN` or `TIKRELAY_API_KEY`, paste them into source code, expose them to the browser or include them in public logs. The repository's `env.render` is a variable template, not a production secret file. Generate the real `ADMIN_TOKEN` in Render.

### Required: set `ADMIN_TOKEN` before the first production start

`ADMIN_TOKEN` is **mandatory in production**. It protects the server-side administrative operations. Encycla validates its production configuration during startup; if this variable is missing or empty, startup is deliberately aborted with an error similar to:

```text
Invalid configuration:
- ADMIN_TOKEN is required in production (generate one with `openssl rand -hex 32`).
```

Generate a cryptographically random value on your own computer:

```bash
openssl rand -hex 32
```

This produces a 64-character hexadecimal secret (32 random bytes). On Windows, run the command in a terminal where OpenSSL is installed, such as Git Bash or WSL. Copy the generated value directly into Render:

1. Open the **encycla** Web Service in the Render dashboard.
2. Open **Environment**.
3. Add or edit the variable with key **`ADMIN_TOKEN`** and paste the generated value as its value. Do not include quotes or spaces.
4. Save the changes. Render will apply the environment update and trigger/recommend a redeploy; if it does not start one automatically, manually deploy the latest commit.
5. Check the deploy logs and confirm that the server starts successfully.

Keep this value private. Do not send it in chat, add it to GitHub, put it in `env.render`, or expose it in browser/client configuration. If it has been disclosed, generate a new value and replace it in Render.

**Important:** do not use the literal text `openssl rand -hex 32` as the variable value. Run the command locally and paste its generated output. An empty value is equivalent to a missing value.

## 4. Render Advanced form — exact values

Open **Advanced** in the Web Service creation form. Use the following values; do not add optional configuration that Encycla does not need.

| Render field                       | Exact value / action | Required? Why                                                                                                                    |
| ---------------------------------- | -------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| **Secret Files**                   | **Add no file**      | Not needed. All configuration is supplied through Render's **Environment** variables. Do not upload `.env` or `env.render` here. |
| **Health Check Path**              | `/readyz`            | **Required.** If the field is prefilled with `/healthz`, replace it with `/readyz`. This is Encycla's readiness endpoint.        |
| **Registry Credential**            | `No credential`      | No private Docker registry is used; Render builds the image from this GitHub repository.                                         |
| **Docker Build Context Directory** | `.`                  | **Required.** Build context is the repository root.                                                                              |
| **Dockerfile Path**                | `./Dockerfile`       | **Required.** The Dockerfile is at the repository root.                                                                          |
| **Docker Command**                 | Leave empty          | Do not override the Dockerfile's CMD or ENTRYPOINT; the repository already defines the correct startup command.                  |
| **Pre-Deploy Command**             | Leave empty          | No separate pre-deploy migration or asset-upload command is required.                                                            |
| **Auto-Deploy**                    | `On Commit`          | Enable automatic deployment when a new commit is pushed to the connected `main` branch.                                          |
| **Build Filters — Included Paths** | Add nothing          | Keep the default behavior so relevant repository changes are not accidentally excluded.                                          |
| **Build Filters — Ignored Paths**  | Add nothing          | Do not risk suppressing a build when a required application, Docker or configuration file changes.                               |

**Advanced summary:** the important values to enter are **Health Check Path = `/readyz`**, **Docker Build Context = `.`**, and **Dockerfile Path = `./Dockerfile`**. Keep **Registry Credential = No credential**. Leave Secret Files, Docker Command, Pre-Deploy Command and both Build Filters untouched/empty. Set Auto-Deploy to **On Commit**.

## 5. Persistent storage and backups

The Docker entrypoint prepares the mounted disk's writable directories and drops privileges to the non-root `encycla` user. Do not remove `scripts/docker-entrypoint.sh` or change the disk mount path without replacing that behavior.

SQLite, its image-token secret and automatic backups must remain on the persistent disk. Verify the service logs contain `db.backups_scheduled` and then `db.backup_written`.

Backups on the same Render disk are not disaster recovery. Arrange an independent, encrypted off-platform copy and test a restore periodically. Monitor disk usage, especially database backups and the image cache. The image cache is disposable; the database and image-token secret are not.

## 6. First-deploy acceptance checklist

Do not call production ready until every applicable check passes:

- [ ] Render Web Service created manually from `Ishaq74/encycla`, branch `main` (not a Blueprint).
- [ ] Render reports the deployment as **Live**.
- [ ] `GET /readyz` returns HTTP 200.
- [ ] `GET /api/health` reports `status: "ok"`, `db: "ok"` and `questions: "ok"`.
- [ ] Homepage loads over HTTPS; French, English and Arabic render correctly.
- [ ] A full solo game can be completed.
- [ ] Two separate browsers can join a private room and exchange real-time events (Socket.IO/WebSocket).
- [ ] Database and leaderboard data survive a manual service restart.
- [ ] Logs confirm scheduled backups and at least one successful backup.
- [ ] An off-platform backup and restore procedure has been tested.
- [ ] No secrets appear in client assets, URLs or logs.

If `/readyz` or `/api/health` fails, inspect Render logs and disk mount/permissions before changing application settings. A degraded database is a release blocker.

If logs show `ADMIN_TOKEN is required in production`, return to section 3 and add a non-empty `ADMIN_TOKEN` in Render **Environment**, then redeploy. This is a missing required secret, not a Docker build failure. The Render log line `Setting WEB_CONCURRENCY=1 by default, based on available CPUs in the instance` is informational: Render is selecting one worker for the instance. It is not the cause of the startup failure and does not need changing to fix the missing token.

## 7. TikTok LIVE is a separate acceptance gate

GitHub CI and simulated chat tests do not validate a real TikTok LIVE. Before enabling or advertising this feature in production:

1. Configure a real `TIKRELAY_API_KEY` as a Render secret.
2. Enable TikTok in the Render environment and redeploy.
3. Test against a live stream that is actually active.
4. Verify chat connection and A/B/C/D votes from a separate viewer account.
5. Test reconnects, room closure and redacted logs.
6. Repeat the test on a physical iPhone using the phone-first live workflow.

Keep `ADMIN_TOKEN` and `TIKRELAY_API_KEY` server-side at all times.

## 8. Release and rollback

1. Merge reviewed, CI-green changes into `main` only.
2. Render deploys when a new commit is pushed to the connected `main` branch.
3. Watch the Render deploy log and wait for **Live**.
4. Repeat the health, solo, private-room and persistence checks above.
5. For rollback, redeploy the last known-good commit/image in Render. If a database migration is incompatible, follow the SQLite restore procedure in [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) before restarting.

Do not force-push `main`, deploy from a feature branch, or manually edit production settings that should be represented in `render.yaml`.

## 9. Official platform references

- [Render Blueprints](https://render.com/docs/blueprint-spec)
- [Render persistent disks](https://render.com/docs/disks)
- [Render health checks](https://render.com/docs/health-checks)
- [Render environment variables](https://render.com/docs/configure-environment-variables)
- [Render deploys](https://render.com/docs/deploys)
