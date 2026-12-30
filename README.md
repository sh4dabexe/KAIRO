# KAIRO

KAIRO is a mobile-first habit and task planner. The hosted frontend is a static Next.js export on Vercel, with a same-origin sign-in route. The Hono API runs on Render and uses Neon for authentication, storage and live updates. Keep the source folders in **one GitHub repository**.

| Directory | Contents | Deployment |
| --- | --- | --- |
| [frontend](frontend) | Next.js pages, artwork, browser client, Capacitor configuration and Android project | Publish only `frontend/out` |
| [api](api) | Vercel sign-in and session handler | Vercel Functions |
| [backend](backend) | Authenticated Hono API, Neon configuration, SQL, Gemini integration and tests | Render or Neon Functions |
| [shared](shared) | Planner logic, proposal schema and validation shared by both packages | Installed from the repository at build time |
| [docs](docs) | Design references, roadmap and historical test records | No deployment |

Each app has its own package.json, lockfile, environment file and node_modules. The root package contains shortcuts. The shared dependency is installed from `file:../shared`. Check out the whole repository even when deploying just one app. Run the corresponding clean install after editing shared code because npm copies the local package into each dependency tree.

## Local setup

Use Node.js 22.20 or newer and npm. The original working copy already has its two environment files. Do not overwrite them with the example files.

From a new checkout, configure the public URLs below. Then run these commands from the repository root.

```sh
npm run setup
npm run typecheck
npm test
npm run dev
```

Open http://localhost:3000. For a production preview use `npm run build` followed by `npm start` instead of the dev server. The client calls the API specified by NEXT_PUBLIC_API. A separate local backend process is optional.

## Host the website

For the existing Vercel project, deploy from the repository root with `vercel deploy --prod`. [vercel.json](vercel.json) publishes the static export and routes `/api/auth` through the Neon Auth helper. Keep the three public URLs in Vercel's production environment. Use the Render service origin for `NEXT_PUBLIC_API`. The browser stores a secure, HTTP-only session cookie scoped to the auth route. Local static previews and Capacitor connect to Neon Auth directly.

Render uses the repository root, `npm ci --prefix backend --include=dev`, `npm start --prefix backend` and the health check `/health`. Configure `DATABASE_URL`, `NEON_AUTH_BASE_URL`, `NEON_AUTH_JWKS_URL`, `NEON_REALTIME_SECRET`, `NEON_AI_GATEWAY_BASE_URL`, `NEON_AI_GATEWAY_TOKEN` and the original `KAIRO_KEY` on Render. Set `FRONTEND_ORIGINS` to the exact Vercel production origin. When changing domains, update that setting and the Neon Auth trusted origins together. Users sign in once on the new domain.

### Other static hosts

The simplest option is a static host connected to this GitHub repository. Use the following settings. Do not publish the full repository or upload the backend to a static host.

| Setting | Value |
| --- | --- |
| Build working directory | Repository root |
| Install command | `npm ci --prefix frontend` |
| Build command | `npm run build --prefix frontend` |
| Publish directory | `frontend/out` |
| URL | Serve at the domain root, e.g. https://kairo.example.com |

If the host offers a single command, combine the two with `npm ci --prefix frontend && npm run build --prefix frontend`. If the working directory is set to frontend instead, enable access to files outside it for shared, run `npm ci && npm run build`, and publish `out`. The frontend uses root-relative paths. A GitHub Pages subdirectory such as /KAIRO/ requires additional base-path configuration.

Copy the three **public** values from your local frontend/.env.local into the host's build-time variables. For a fresh checkout use [frontend/.env.example](frontend/.env.example) as a template.

| Public frontend variable | Where to find it |
| --- | --- |
| NEXT_PUBLIC_AUTH | NEON_AUTH_BASE_URL from the linked Neon branch |
| NEXT_PUBLIC_REALTIME | NEON_REALTIME_URL from the same branch |
| NEXT_PUBLIC_API | HTTPS URL of the kairo Function from `neon functions list`, without a trailing slash |

Rebuild after changing any public URL. A successful static build alone does not authorize a new domain.

## Authorize your domain and deploy the backend

Run Neon commands from **backend**. The existing local project is already linked. A fresh machine needs the Neon CLI, sign-in and a link to the correct project. Check the target branch before deploying.

```sh
cd backend
npm ci
neon login
neon link --project-id YOUR_PROJECT_ID --branch production
neon env pull
```

- Keep the managed Neon credentials in backend/.env.local. See [backend/.env.example](backend/.env.example) for the two additional settings. Do not copy database URLs, server tokens, Gemini keys, or KAIRO_KEY to GitHub or to the frontend.
- For the existing project, securely restore the **same KAIRO_KEY** on any new deployment machine. It encrypts saved personal Gemini credentials. Replacing it without re-encrypting existing records prevents their decryption. For a brand-new empty deployment only, generate 32 random bytes encoded as base64 and keep the value in protected storage.
- For a new database apply [backend/schema.sql](backend/schema.sql) in the target database before use. The original KAIRO database already has these tables.
- In backend/.env.local set `FRONTEND_ORIGINS=https://kairo.example.com`, substituting the actual website origin. For multiple sites use comma-separated exact HTTPS origins. No paths, trailing slashes or wildcards.
- Add each site to Neon Auth's trusted domains, then deploy the Function with its environment. The sample below uses a placeholder. This step changes the linked deployment.

```sh
neon neon-auth domain add https://kairo.example.com
npm run typecheck
npm test
npm run deploy
neon functions list
```

For local API development run `npm run dev` in backend with the Neon CLI installed. To test hosting, open the published site, log in, create a task, refresh and check it in a second tab. Check the allowed origin and Neon Auth trusted domains if sign-in or API requests fail.

## Android

Run `npm run android:sync` from the repository root to bundle the static app, then open [frontend/android](frontend/android) in Android Studio. The Android app calls Neon and Render directly. Google login opens the system browser and returns through the production site's `android-return.html` page. Keep that page deployed when distributing the APK.

On Windows with Android Studio, SDK platform 37 and build tools 37.0.0, run `.\scripts\android-release.ps1` from PowerShell to build, sign and verify `dist\KAIRO.apk`. The first build creates a local signing key under `%USERPROFILE%\.android\kairo-signing`. Keep the key and a secure password backup for updates. The saved password uses Windows DPAPI and depends on the original Windows profile. Never commit those files. Increase versionCode for each new release.

## GitHub

Clone [sh4dabexe/KAIRO](https://github.com/sh4dabexe/KAIRO) as one repository. The root .gitignore excludes credentials, Neon link state, caches, reference material, build outputs and Android signing files. Keep both example env files and both package lockfiles. Render automatically deploys pushes to main. Vercel is deployed separately.

Before pushing changes, run the checks above and review the staged files with `git diff --cached --stat`.
