# React 19 and Next.js 15 upgrade

What changed when the app moved from Next.js 14 / React 18 to Next.js 15 / React 19, the caching
choices that came with it, and how to run the project now. The work was split into pieces 25–38,
in three stacked groups of PRs (v1, v2, v3). Merge them in order, with merge commits rather than
squash.

## What changed, piece by piece

| Piece | Change | Where |
|---|---|---|
| 25 | `next` ^15.5, `react` / `react-dom` ^19, their types ^19, `eslint-config-next` 15.5. Peer-required bumps only: `@next/third-parties` ^15.5, `@mui/joy` ^5.0.0-beta.52 (the `@types/react` override for it is gone). `experimental.serverComponentsExternalPackages` became `serverExternalPackages`. | `package.json`, `next.config.mjs` |
| 26 | `params` is a Promise in Next 15. Dynamic route handlers and server pages type it as `Promise<…>` and `await` it; the client order page unwraps it with `React.use()`. | `api/engines/[engineId]/*`, `catalog/[[...slug]]`, `brands/[brand]/[[...page]]`, `categories/[partType]/[[...page]]`, `parts/[brand]/[partNumber]`, `orders/[CHECKOUT_SESSION_ID]` |
| 27 | `headers()` is async. `getSiteUrl()` in the checkout actions awaits it. Nothing calls `cookies()` or `draftMode()`. | `src/actions/checkout.ts` |
| 28 | Next 15 no longer caches GET route handlers or `fetch()` by default, so every handler and server-side fetch states its caching choice (see [Caching](#caching)). | `src/app/api/**`, `catalog`, `robots.ts`, `src/lib/partImages.ts`, `src/lib/liveStock.ts` |
| 29 | Login, sign-up, the email discount modal, the re-auth modal (change email, delete account) and the checkout Pay button submit through `<form action>`, with `useActionState` for the result and `useFormStatus` for the submit button. Formik (`useFormik`) still owns field values and the Yup validation; the form action touches every field and validates first, as Formik's submit did. | `src/components/loginForm.tsx`, `createAccountSection.tsx`, `emailDiscountModal.tsx`, `reauthModal.tsx`, `src/app/checkout/CheckoutForm.tsx` |
| 30 | Skipped: cart add, remove and quantity changes are synchronous local `use-shopping-cart` updates, with no server write for `useOptimistic` to wait on or roll back. | — |
| 31 | Skipped: nothing used `forwardRef`, and every `useRef` already had an initial value. | — |
| 32 | `<XContext.Provider value>` became `<XContext value>` for every context. | `src/context/*`, `src/components/partFitBadges.tsx` |
| 33 | The catalog pages were already server components (see [Data loading](#data-loading)); added `loading.tsx` skeletons to the brand and category list routes. | `brands/[brand]/[[...page]]/loading.tsx`, `categories/[partType]/[[...page]]/loading.tsx`, `CatalogListLoading` in `catalogListPage.tsx` |
| 34 | `generateMetadata` and the page share one lookup per request through React `cache()`. The Facebook domain verification tag moved to `metadata.other`; `og:logo` stays in the layout's `<head>` because the Metadata API only emits `name=` tags. | list pages, `parts/[brand]/[partNumber]/page.tsx`, `src/app/layout.tsx` |
| 35 | Skipped: `images.remotePatterns` was already in use, and nothing used `legacyBehavior`, `passHref` or deprecated `next/image` props. | — |
| 36 | `.eslintrc.json` became `eslint.config.mjs` (flat config, `next/core-web-vitals` through `FlatCompat`), ESLint ^9, `lint` runs `eslint .`, `dev` runs Turbopack. `@paypal/react-paypal-js` ^8.9.2, because 8.3.0 didn't allow React 19. | `eslint.config.mjs`, `package.json` |
| 37 | Skipped: the tests cover `src/lib` in a node environment and don't import React, so nothing needed updating for React 19. | — |
| 38 | This document. | `docs/` |

## Caching

Next 15 caches nothing by default, so each choice is written next to the code with a one-line
comment. The rule: data that only changes on a catalog refresh or a deploy is cached; anything
per-user, per-time or live is not.

| What | Choice | Cached for |
|---|---|---|
| Vehicle makes, models and engines (`api/vehicles/*`) | `force-dynamic`, cached at the CDN by `Cache-Control` | 1 day, stale for up to 7 days |
| Engine categories, fitment, listing fits, related parts, part images (`api/engines/[engineId]/categories`, `api/part-fits`, `api/listing-fits`, `api/related-parts`, `api/part-images`) | same | 1 day, stale for up to 7 days |
| Engine category counts | same | 1 hour |
| Part search | same | 5 minutes |
| Old catalog URL redirects (`catalog/[[...slug]]`) | same | 1 day |
| Product fallback image (edge) | `force-dynamic`; `ImageResponse` sends an immutable `Cache-Control` | at the CDN |
| `robots.txt` | `force-static` | until the next deploy |
| Image bucket listing (`listImageFolders`) | `fetch` with `next: { revalidate: 86400 }`, also wrapped in `unstable_cache` | 1 day |
| Brand and category list pages | `revalidate = 86400` | 1 day |
| Product pages | `revalidate = 3600` | 1 hour |
| Shipping countdown | `force-dynamic`, `revalidate = 0`, `no-store` | not cached |
| VIN decode (POST) | `force-dynamic`; upstream `fetch` is `no-store`; keeps its own in-memory cache | not cached by Next |
| Live stock | `fetch` with `no-store` | not cached |

The query-string routes are `force-dynamic` because each response depends on the query, and
they're cached at the CDN with the `s-maxage` headers they already sent. The `fetch()` calls in
client components run in the browser, where Next's data cache doesn't apply. See
[data-refresh.md](data-refresh.md) for what to regenerate after a data change.

## Data loading

The catalog pages load their data in async server components that call the `src/lib` query
functions directly. No client component fetches the page's main data in an effect.

- **Brand and category lists** (`/brands/<brand>`, `/categories/<type>`): the page awaits
  `getListSummary`, `getListPage` and `getTopLinks`, and hands the parts to `CatalogListPage`.
  While the server works, `loading.tsx` shows a skeleton.
- **Part page** (`/parts/<brand>/<partNumber>`): the page awaits the product and renders the buy
  box, gallery and specs. Fitment and related parts stream in afterwards through `<Suspense>`, and
  the route's `loading.tsx` covers the first paint.
- **Metadata**: `generateMetadata` and the page share one lookup per request through React
  `cache()`, so the database or data cache is read once.
- **Client components** only refine the server data with the shopper's saved vehicle, which lives
  in the browser: the vehicle bar, the "fits your vehicle" badges, the buy box and the
  vehicle-specific related parts. They get the server data as props and call the vehicle APIs
  above.

## Running the project

Node 24 (see `engines` in `package.json`).

| Task | Command | Notes |
|---|---|---|
| Install | `npm ci` | Use `npm install` only when changing dependencies. |
| Dev server | `npm run dev` | `next dev --turbopack`. |
| Build | `npm run build` | `prebuild` first generates the sitemap and Merchant feed from MySQL (`--skip-catalog`), so it needs `.env.local`. Fonts come from Google Fonts at build time. |
| Lint | `npm run lint` | `eslint .` with `eslint.config.mjs`. `next lint` is deprecated in Next 15.5. |
| Type check | `npx next typegen && npx tsc --noEmit` | `next typegen` writes the route types to `.next/types`, so `tsc` also checks page and route-handler props (such as async `params`) without a full build. |
| Test | `npm test` | `vitest run`. |
