# src/lib rules

- Keep news articles behind the helpers in `src/lib/news.ts` (published-only, newest-first); homepage carousel and /berita pages share them so a future API swap touches one module.
- News article body uses a Markdown subset rendered to React elements by `src/components/grazu/news-content.tsx` (no raw HTML, no editor dependency); creates/edits go through `newsActions.upsert` in `src/lib/news.ts` so admin list and public pages share one dataset.
- Keep news categories in the shared store in `src/lib/news-categories.ts` (articles reference categories by name); the editor combobox and the admin list filter both read it so inline-created categories appear everywhere.

- Orchestrate organization decisions in `organization-review.ts` and membership decisions in `membership-review.ts`; persist user directory links and synchronize onboarding after review writes to retain approved relationships across reloads without changing application roles.
- Derive organization presentation from the master and directory/onboarding links, including existing demo accounts; profile edits update the same master while preserving its immutable key so names never drift and products stay linked.
- Use the shared scope helpers for product-linked detail pages, reports and review rows; direct URLs and aggregate statistics must obey the same frontend organization visibility as listings.
- Legacy `policy-api.ts`, AI registry and routing remain demo adapters; connected policy metadata uses `policy-metadata-api.ts` with separate query keys and no mock fallback to avoid changing out-of-scope consumers.
