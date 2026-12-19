# Static deployment on Vercel Hobby

NormalHuman is a personal guest-mail demo. On 19 December 2026, the original [production domain](https://normalhuman-two.vercel.app/) was restored on the existing NormalHuman Hobby project. Commit 1b7a235 was deployed from restore/guest-mail via the CLI. All 12 anonymous production browser tests passed, and the homepage matched the local HTML byte for byte.

**Release caution.** The project is still linked to GitHub main, which contained the historical connected application at release time. A future successful main deployment could supersede this build. Review and integrate the restoration branch before deploying main again. Keep the static packaging and security headers in the release workflow.

## Cost and configuration

Target recurring infrastructure cost is ₹0 within [Vercel Hobby](https://vercel.com/docs/plans/hobby) for personal, non-commercial use. The published monthly allowances checked on 19 December 2026 include 100 GB fast data transfer, 10 GB fast origin transfer and one million CDN requests. Quotas may change. Exhaustion may interrupt availability until reset. Use the included vercel.app domain and stay on Hobby. No functions, hosted database, add-ons, custom domain purchases, model credits or environment variables are required.

## Publish

Use the restored checkout with Node.js 26.x, npm and Chrome. The [static export](https://nextjs.org/docs/app/guides/static-exports) is in out/. The build also generates a [Build Output API v3](https://vercel.com/docs/build-output-api/configuration) package in .vercel/output/ containing only static files, routes and response headers. Rebuilding replaces that generated package. Never upload the old checkout or .env.

```sh
npm ci
npm run check
npm run build
npm test
npx vercel@69.5.1 login
npx vercel@69.5.1 whoami
npx vercel@69.5.1 teams ls
npx vercel@69.5.1 link
```

Select the personal Hobby scope. Link the original NormalHuman project only if its identity and domains match. If absent, create a project named normalhuman under that scope. Check that no Git deployment from the old main branch will replace this build. Stop if prompted for billing or a plan upgrade. With production approval, run the following from the same directory.

```sh
npx vercel@69.5.1 deploy --prebuilt --prod
```

The [prebuilt deployment command](https://vercel.com/docs/cli/deploy) uploads the packaged assets. Check the production alias from a logged-out browser. Use the returned HTTPS origin in place of the placeholder.

```sh
TEST_URL=https://YOUR-PRODUCTION-DOMAIN npm test
```

Confirm that the inbox opens directly, /mail/ works, /api/initial-sync returns 404 and simulated changes stay local. Verify a second browser starts clean. If the original alias is unavailable, share the assigned production alias. Do not move a domain from another project.

## Troubleshooting

- **Login expired** — rerun the CLI login and complete the current device challenge. Never put access tokens in the repo.
- **401 or sign-in screen** — verify the URL is a public production alias in the correct project. Do not weaken protection for unrelated deployments.
- **Missing assets or CSP errors** — rebuild and deploy the entire matching output. Inline hashes are generated from that build’s HTML.
- **Missing draft** — verify the origin, account, profile and storage warning. Reset replaces both sample accounts.
- **Rollback** — use the last verified guest deployment only. If none exists, fix and republish the current static build. The historical backend lacks essential isolation checks.
