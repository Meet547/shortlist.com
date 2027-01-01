# Deployment

The core review and manual editor run from static assets. The optional AI rewrite uses a shared server-side handler exposed by both Cloudflare Workers and Pages Functions, with a Workers AI binding.

## Build and preview

```sh
npm ci
npm run check:docs
npm test
npm run build
npm run preview
```

Publish the generated `dist/` directory using your host's normal static-site flow. Configure its build command as `npm run build`, output directory as `dist`, and Node version as 24. Keep the PDF.js worker and all emitted assets together. Serve over HTTP(S); opening `index.html` directly with `file://` is not supported.

## Cloudflare Workers

The Cloudflare Vite plugin and `cloudflare.config.ts` package the app as a Workers deployment with static assets and a server-side AI rewrite endpoint. Sign in with `npx cf auth login`, then run `npm run deploy` from the project root. The deployment prints its `workers.dev` URL. Check that URL over HTTPS, including `/samples/anchored-aero.pdf` and the emitted PDF.js worker asset, before announcing it as live. A new account subdomain may need time for its TLS certificate to activate.

To use a custom domain, first add the domain to the Cloudflare account and confirm control of its DNS. Changing existing DNS records or nameservers can replace an existing website, so inspect its current routing before connecting it to this Worker.

## Accounts

Guest resume review works with the static build. To enable email/password accounts, set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in `.env.local` for local development and as Actions repository variables for the Pages deployment. These values are bundled into the browser application. Use the project's publishable key and keep all server keys out of Vite.

In Supabase Authentication, enable email/password and email confirmation, configure custom SMTP for production, and set the Site URL to the public site origin. Add the exact `/auth/confirm` and `/reset-password` URLs for the public origin and any local preview origin that should send email. For confirmation and recovery across browsers, set the links in the corresponding email templates to:

```html
<!-- Confirm signup -->
<a href="{{ .RedirectTo }}#token_hash={{ .TokenHash }}">Confirm your Shortlist account</a>
<!-- Reset password -->
<a href="{{ .RedirectTo }}#token_hash={{ .TokenHash }}">Reset your Shortlist password</a>
```

Serve the SPA entry point on deep links, including `/pricing`, `/login`, `/signup`, `/auth/confirm`, and `/reset-password`. Before enabling accounts publicly, exercise signup, confirmation, incorrect-password handling, recovery, and sign-out with a real inbox on the target domain. See [Supabase's email template docs](https://supabase.com/docs/guides/auth/auth-email-templates).

## Pro and Stripe

1. In Stripe, create a recurring **USD $9 per month** price and configure the hosted customer portal for payment methods and end-of-period cancellation.
2. Apply the repository's Supabase migration and deploy the `shortlist-pro` Edge Function with JWT verification enabled. Set the server-side secrets `STRIPE_SECRET_KEY`, `STRIPE_PRO_PRICE_ID`, and `SHORTLIST_SITE_ORIGIN` (the public origin without a trailing slash). For test-only browser origins, set `SHORTLIST_PREVIEW_ORIGINS` to a comma-separated list of exact origins.
3. Set `VITE_SHORTLIST_BILLING=true` for a local or staged frontend once it points to a configured Supabase project. For the public build, set the same repository variable after validating the service. Start with Stripe test mode and use Stripe's default hosted Checkout and Customer Portal domains.
4. Test checkout success and cancellation, repeated checkout attempts, billing management, expiry of access, and account isolation. Verify `/history` resolves directly. Saved summaries contain review type, score, and aggregate counts, with a limit of 100 per account. Users can delete saved entries after ending Pro.

The function reads subscription status from Stripe on demand. A checkout redirect alone grants no access. See the [Stripe Checkout subscription guide](https://docs.stripe.com/payments/checkout/build-subscriptions).

## Current public Pages site

`www.shortlist.work.gd` points to the existing `shortlist-site` Cloudflare Pages project. The separate `shortlist` Worker is not connected to that hostname. Build with `npm run build`, then deploy `.cloudflare/output/v1/workers/default/assets` to `shortlist-site` with `npx wrangler pages deploy`. The `cf` CLI currently does not support deployment to this legacy Pages project.

The GitHub Actions workflow in `.github/workflows/deploy-pages.yml` runs tests, builds, deploys on pushes to `main`, and checks the live homepage, robots file, and sitemap. It requires a GitHub repository secret named `CLOUDFLARE_PAGES_API_TOKEN`, containing a Cloudflare API token scoped to this account with **Cloudflare Pages: Edit**. Set the secret in GitHub repository Settings → Secrets and variables → Actions. Do not put the token in a file or commit it. The Cloudflare Pages project's Git integration could not be connected through the API because its Git installation returned error `8000011`; the Actions workflow uses a direct upload instead.

### AI rewrites

For local development, sign in with `npx cf auth login` if needed, then run `npm run dev`. For a production-build preview, run `npm run build` followed by `npm run preview`. The AI binding in `cloudflare.config.ts` uses Mistral Small 3.1 24B when an AI revision is requested.

To use Groq, set the server-side `GROQ_API_KEY` secret. In local development, put it in the ignored `.dev.vars` file. In production, add it as a secret in the Worker or Pages environment. The default model is `openai/gpt-oss-20b`; set `GROQ_MODEL` to override it. The endpoint uses Groq's strict JSON schema output, normalizes resume punctuation for parsing, and validates factual numbers, contact placeholders, candidate name, role/project headers, and achievement/certification statements before accepting a draft. A source-backed draft is returned with an explicit label when no model revision passes validation.

To try Ollama Cloud, set the server-side `OLLAMA_API_KEY` secret. Its default model is `gpt-oss:20b`; set `OLLAMA_MODEL` to override it. The endpoint tries Groq first when configured, then Ollama Cloud, then the Cloudflare AI binding. Keep API keys out of any `VITE_` variable, browser code, or repository commit. Ollama usage requires available account credits.

In the Pages project settings, add a [Workers AI binding](https://developers.cloudflare.com/pages/functions/bindings/#workers-ai) named `AI` to the environments that should offer rewrites. Run the existing deployment command from the repository root so it includes `functions/api/rewrite-resume.js`. To test the Pages Functions integration specifically, build first, then run `npx wrangler pages dev .cloudflare/output/v1/workers/default/assets --ai AI`. Local inference uses the connected Cloudflare account.

Static-only deployments and Pages environments without the binding still support manual improvement. The endpoint receives the masked resume text, a brief summary of findings, and optional verified details. It returns a full revised draft for review in the browser.

## Hosting path

The app fetches sample files from `/samples/`, so the current build expects the root of an origin. For a project subpath such as `example.com/shortlist/`, update the Vite base and the sample-fetch paths before deployment, then test the resulting URLs and PDF worker. A root custom domain or root static deployment works with the current configuration. A GitHub repository alone does not publish a live website.

## Existing private Site

The maintainer's existing [hosted workspace](https://shortlist-engineering-lab.finetrout4096.chatgpt.site/) has restricted access. Its private Site identity/configuration is intentionally not distributed in this repository. The local runnable application and its assets are complete without it. Configure a new deployment with your own host/account; do not reuse somebody else's hosting identity.

This repository's CI verifies builds; it does not automatically publish or change any audience settings.

## Operational notes

Use HTTPS for clipboard APIs and normal browser security behavior. Apply suitable security headers through the host and test PDF workers, previews and downloads with those headers. Keep dependencies current and review browser/hosting access on shared devices.

Parsing and scoring run in the browser. The static host can log asset requests according to its policy. Candidate data in session storage is not encrypted. [Privacy details](../README.md#privacy) and [security policy](../SECURITY.md) describe the relevant limits.
