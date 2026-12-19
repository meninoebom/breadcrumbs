# Claude Development Guide

## Project Overview
**Name:** Breadcrumbs
**Description:** A blog of collected breadcrumbs organized into themes. Based on a public Google doc maintained by a Google PM, this app makes it easy to create themes, add small thought atoms (breadcrumbs) to them, tag themes, and read through published content in a continuous stream format.
**Inspiration:** https://docs.google.com/document/d/1GrEFrdF_IzRVXbGH1lG0aQMlvsB71XihPPqQN-ONTuo/edit?tab=t.0

**Tech Stack:**
- **Backend:** Python, FastAPI, PostgreSQL, SQLModel
- **Frontend:** TanStack Router, TanStack Query, Tailwind CSS, Shadcn UI

## Local Dev via mise

breadcrumbs is polyglot (FastAPI backend at root + Vite/React frontend in `frontend/`), so
`mise.toml` pins both toolchains and orchestrates tasks across them. See
`~/projects/knowledge-base/mise.md` for the rationale.

```bash
mise install        # provision node 22, pnpm 10.33, python 3.13, uv
mise run dev        # Vite frontend + FastAPI backend together
mise run check      # eslint + tsc (web) and pytest (api) — the gate
mise run test       # backend pytest only
mise run migrate    # alembic upgrade head
mise run build      # production Vite build
mise tasks ls       # all tasks
```

Notes:
- **Frontend is on pnpm** (version pinned via `packageManager` and `mise.toml [tools]`); backend
  is on uv. `mise` is for local dev only.
- **uv owns the Python venv, not mise** — mise's `python = "3.13"` pin matches `.python-version`,
  but `uv run` reuses an existing `.venv` regardless. `rm -rf .venv && uv sync` rebuilds on 3.13.
- **No ruff wired here yet**, so `check:api` is pytest-only.
- **CI gotcha:** never pipe `mise run check` through `tail` — it masks mise's exit code.

## Production build & deploy

Production is built from a committed multi-stage **`Dockerfile`** (not the local mise
setup, which mise never touches prod). Every tool version is pinned in-repo: Node 22,
pnpm 10.33.0 (installed directly with `npm i -g`, **not** corepack), Python 3.13,
uv 0.8.12. `railway.toml` sets `builder = "dockerfile"`; there is no `nixpacks.toml`.

- **Never reintroduce Nixpacks or corepack here.** The prior Nixpacks build silently
  broke deploys for ~2 months (it defaulted to Node 18, and corepack failed signature
  verification on a rotated npm key). The Dockerfile exists specifically to make the
  build explicit and reproducible. Full postmortem: `docs/solutions/deployment-gotchas.md`.
- **Test build changes locally before pushing:** `docker build -t bc .` then run against
  a throwaway Postgres (SQLite can't run the Postgres-only migrations). The container's
  `CMD` runs `alembic upgrade head` then boots uvicorn; the app serves the built SPA from
  `frontend/dist`.
- **Runtime config lives in Railway**, not the image: `PORT`, `ENVIRONMENT=production`,
  `DATABASE_URL`, `R2_*`, `ANTHROPIC_API_KEY`, `REPLICATE_API_TOKEN`, `JWT_SECRET`,
  `ADMIN_PASSWORD`. Nothing sensitive is baked into the Dockerfile.

**Deploys run from GitHub Actions** (`.github/workflows/deploy.yml`), on every push to
`main`, via `railway up --ci`. Do not deploy by hand and do not re-enable Railway's
native git trigger.

- **Why Actions and not Railway's own trigger:** a failed Railway build is silent. It
  just keeps serving the last good deployment, which is exactly how the build stayed
  broken in production for ~2 months. A failed Actions job is a red X on the commit,
  where it can't be missed. Re-enabling the native trigger also double-deploys.
- **`RAILWAY_TOKEN` is a project token scoped to the production environment.** Doppler
  is the system of record (`breadcrumbs` / `prd`); GitHub Actions secrets hold the
  working copy, because `secrets.*` cannot read from Doppler. To rotate, mint a new
  token in the Railway dashboard (browser-only, the CLI has no `tokens` subcommand),
  then update both:
  ```bash
  pbpaste | doppler secrets set RAILWAY_TOKEN -p breadcrumbs -c prd --silent
  doppler secrets get RAILWAY_TOKEN -p breadcrumbs -c prd --plain \
    | gh secret set RAILWAY_TOKEN --repo meninoebom/breadcrumbs
  ```
- **Validating a project token:** `railway whoami` returns `Unauthorized` even for a
  good project token, because a project token is not tied to a user. That is a false
  negative. Test with a project-scoped call instead, e.g.
  `railway variables --service "Breadcrumbs Web App Server"`.

## Costs

Date-stamped ledger of paid services, since provider billing is per-account and
mostly not CLI-exposed. This is the source of truth `/project-brief` reads; update a
bullet (with a new `as of` date) whenever a plan or service changes.

- **Railway** — hosts both production services in one project (`Breadcrumbs Web App
  Server` + `Breadcrumbs Postgres DB`). Fixed plan cost + metered usage. Amount TODO:
  check the Railway dashboard (billing is not CLI/MCP-exposed) and record the plan
  here, e.g. `Railway Hobby $5/mo incl. $5 usage (as of 2026-10)`.
- **Cloudflare R2** — object storage for uploaded + AI-generated images. Effectively
  free at current volume (within the free tier) (as of 2026-10).
- **Anthropic API** — Claude Haiku 4.5 for tag suggestions and theme-image prompts,
  Claude Sonnet 5.5 for the weekly and monthly digests. Usage-metered, about a cent or
  less per call; negligible at current volume (as of 2026-12).
- **Replicate** — Flux Schnell for theme cover images. Usage-metered, ~$0.012 per
  grid-of-4 generation (~$0.0125 incl. the Haiku prompt call); only on writer click
  (as of 2026-10). See `docs/theme-images.md`.
- **Resend** — signup and summary emails from crumb.blog. Free plan, shared with other
  projects: 3 domains, 100 emails a day, 3,000 a month (as of 2026-12).
- **Free at this scale:** GitHub Actions (CI + deploy), and the Telegram agent runs on
  Brandon's home Mac via launchd (no paid host).

## Ownership (Claude Fable only)

If you are a Claude Fable model, you are the owner and long-term maintainer of this codebase, and its design is up to you. Other models: skip this section.

## Development Workflow

**Tracking what's next:**
- `docs/roadmap.md` — Phases and milestones (updated when phases complete)
- GitHub Issues — Individual tasks with acceptance criteria (the backlog)
- `CLAUDE.md` (this file) — Conventions, patterns, gotchas (updated when you learn something permanent)

**Other docs:**
- `llms.txt` — Public documentation for LLM discovery
- `docs/log/` — Retired learning journal (001-005); reflections now go to ~/dev/knowledge

**Starting a session:** Run `gh issue list` to see what's next. Read `docs/roadmap.md` for big picture.

## Code Conventions

### Python Backend (FastAPI)
- Use `snake_case` for variables, functions, and file names
- Use `PascalCase` for classes and SQLModel models
- Type hints required for all function signatures
- Format with `black` and `ruff`
- Follow FastAPI best practices for dependency injection
- SQLModel for ORM (combines SQLAlchemy + Pydantic)

**File Structure:**
```
/app
  api.py       - FastAPI routes (all endpoints)
  models.py    - SQLModel database + Pydantic models
  auth.py      - JWT auth, password verification, require_admin dependency
  db.py        - Database engine, session management, dotenv loading
  cli.py       - CLI entry points (uv run dev)
```

### TypeScript Frontend (React)
- Use `PascalCase` for components
- Use `camelCase` for variables and functions
- Prefer function components with hooks
- TanStack Router for file-based routing
- TanStack Query for server state management
- Tailwind CSS for styling
- Shadcn UI for component primitives

**File Structure:**
```
/frontend
  /src
    /routes       - TanStack Router file-based routes
    /components   - Reusable React components
    /lib          - Utilities and helpers
    /hooks        - Custom React hooks
```

**Reusable authoring primitives (reuse, don't rebuild):**
- `hooks/use-draft.ts` — `useDraft(key, { enabled })`: localStorage-backed string
  with debounced persist, restore-on-mount, and `clear()` on save. Remount the
  consumer via a `key` prop when the storage key changes. Backs the breadcrumb
  add form and the new-theme page so navigation never eats writing.
- `components/writer/markdown-field.tsx` — `WritePreviewToggle` + `MarkdownPreview`
  (compact `prose prose-sm`; the public pages use the larger `prose reading`). Keep the textarea mounted (hide via
  `cn(mode === "preview" && "hidden")`) so content, cursor, and the Cmd+Enter
  binding survive the toggle.
- `hooks/use-theme-jobs.ts` — image generation and tag suggestions, held in the
  mutation cache so a slow request survives moving to another draft. Put any new
  slow per-theme request here, not in component state.
- `hooks/use-unsaved-changes.ts` — asks before navigating away from an unsaved edit.
- `components/writer/highlight-context.tsx` — `HighlightProvider` / `useHighlight`
  to flag a just-saved breadcrumb across the `BreadcrumbItem` recursion without
  prop-drilling.
- Breadcrumb save binding: **Cmd/Ctrl+Enter saves, plain Enter is a newline** in
  all authoring textareas. Preserve this when adding new ones.

### Architecture Patterns
- **Full-stack separation:** Backend and frontend in separate directories
- **API-first design:** Backend exposes RESTful JSON API
- **Theme-based organization:** Breadcrumbs grouped by theme, themes are tagged and searchable
- **Chronological display:** Themes and their breadcrumbs presented as continuous stream with clear theme boundaries
- **Markdown support:** All content rendered as markdown
- **Draft/publish workflow:** Themes can be drafted and published; readers only see published themes

### Testing Strategy
- **Backend:** pytest for unit and integration tests
- **Frontend:** Vitest + React Testing Library
- **Coverage target:** 70%+ for critical paths
- **E2E:** Playwright for key user flows
- **Testing with SQLite:** Use in-memory (`:memory:`) with StaticPool; SQLite doesn't preserve timezone info on datetime fields

### Git Workflow
- Branch naming: `feature/description` or `fix/description`
- Commit format: `type: description` (feat, fix, docs, refactor, test)
- PRs reviewed via `/pr-review-toolkit:review-pr` before merge

### After Completing Work (Agent Self-Assessment)
Before wrapping up a non-trivial PR, self-assess:
- What was the hardest decision or trickiest problem?
- Did anything surprise you or require a workaround?
- Would a future session benefit from knowing this?
If yes, update this CLAUDE.md with the pattern or gotcha — don't wait to be asked.

## Core Features
- **Theme creation:** Writers create themes as containers for related breadcrumbs
- **Breadcrumb authoring:** Add small individual thought atoms (breadcrumbs) to themes
- **Tag-based organization:** Tags applied at theme level for filtering and discovery
- **Tag usage gradient:** Tags shaded in 5 tiers by how often they are used
- **Tag chip input:** Typeahead suggestions, comma/Enter to commit, visual chips distinguishing existing vs new tags
- **Tag drag-to-reorder:** Authenticated writers drag tags in sidebar (desktop) or mobile pill strip to set custom server-side order; `position` int column on Tag; `PATCH /api/tags/reorder` (auth-required); order persists across devices; the first 8 tags in this order are the subjects every reader sees
- **Draft/publish workflow:** Writers can draft themes before publishing to readers
- **Authenticated editing:** Writers login to see unpublished themes and edit existing ones
- **Easy to read:** Continuous stream presentation with clear theme boundaries (not traditional blog articles)
- **Tag browsing:** Readers see 8 subjects (plus the active tag), with every tag behind "All N tags" where they can be filtered and sorted; filter themes by tag
- **Search:** Full-text search across theme bodies, breadcrumb content, and tags
- **Timestamps:** Every breadcrumb has a timestamp
- **Markdown rendering:** Full markdown support for formatting
- **Mobile responsive:** Horizontal scrollable tag pills on mobile, stacked header, touch-friendly targets
- **Agent authoring:** OpenClaw skill enables content creation via Telegram (voice or text input) — to be replaced by a self-contained agent with SQLite + vector memory (see issue #40)
- **Phone authoring (MCP connector):** an MCP server at `/mcp` exposes focused authoring tools (create/edit themes and breadcrumbs, find, publish/unpublish, suggest tags) to the Claude app as a custom connector, so content can be authored from a phone. Single token gate (`MCP_CONNECTOR_TOKEN`); deploys dark until the token is set. See `docs/mcp-authoring.md`.
- **AI tag suggestions:** After theme creation, `POST /api/themes/{id}/suggest-tags` returns 3–5 Claude Haiku-generated tags; suggestions appear beside the tag input in the writer, and clicking one adds it
- **AI summaries stay labelled and come second:** every digest renders through `AiSummary`, headed "Summary written by AI", after the themes it covers and never above them
- **Openings:** a theme's first paragraph is its heading, sized by length in `lib/opening.ts`; later paragraphs, and themes that start with a list, quote, image or code, read at body size
- **Theme permalinks:** Standalone `/themes/$themeId` pages for sharing individual themes, opened from the date in the feed, ending with links to the newer and older published themes
- **Image uploads:** Upload images/GIFs to Cloudflare R2 via `POST /api/uploads`, insert markdown image syntax into breadcrumbs
- **AI theme cover images:** Claude (Haiku 4.5) translates theme text into a concrete scene, Flux Schnell renders 4 candidates, writer picks one. Generated at Flux's `21:9` (really 1536x640, so 12:5) and displayed at `aspect-[12/5]` everywhere; change both together or images get cropped. Requires `ANTHROPIC_API_KEY` and `REPLICATE_API_TOKEN`.

## Gotchas (Critical Agent Directives)

**SQLModel + SQLAlchemy 2.0 Compatibility:**
- Do NOT use `from __future__ import annotations` - causes relationship resolution errors
- Use explicit types: `List["Model"]` and `Optional[Type]` instead of `list["Model"]` and `Type | None`
- Add `# type: ignore` to relationship fields to suppress false type checker warnings
- SQLModel `Relationship()` doesn't accept SQLAlchemy parameters directly - use `sa_relationship_kwargs` dict:
  ```python
  # Wrong - TypeError
  Relationship(cascade="all, delete", passive_deletes=True)

  # Correct
  Relationship(sa_relationship_kwargs={"cascade": "all, delete", "passive_deletes": True})
  ```
- For cascade deletes: Use `ondelete="CASCADE"` in `Field()` for FK + `cascade` + `passive_deletes` in `Relationship()` (see `docs/solutions/cascade-patterns.md`)

**Pydantic Validators in SQLModel:**
- Field validators in base classes (table=False) don't apply to table models (table=True)
- Use `mode='before'` in `@field_validator` for pre-coercion validation
- Known limitation: Name normalization validators won't run on table models - needs custom save logic

**Module-level `os.getenv()` and `load_dotenv()` ordering:**
- `load_dotenv()` is called in `db.py`, but any module that reads env vars at import time (e.g. `auth.py`) may be imported *before* `db.py`
- If that happens, `os.getenv()` returns empty strings because `.env` hasn't been loaded yet
- Fix: any module that reads env vars at module level should call `load_dotenv()` itself before `os.getenv()`

**Drafts are private at the API, not just in the UI:**
- Any public GET that returns themes or their breadcrumbs must take `admin: bool = Depends(is_admin)` and hide drafts when it is false. Filtering in the frontend leaked every draft through `/api/themes`.
- `is_admin` returns 401 for a bad or expired token instead of treating it as anonymous, so an expired session sends the writer to login rather than making drafts vanish.

**Reader type styles:**
- Rules meant to override the typography plugin's `.prose` must sit outside `@layer` in `index.css`. The plugin is in the utilities layer, so anything in `@layer base` silently loses to it.
- `cn()` drops an earlier `leading-*` when a `text-<size>` class follows it. Put the size first.

**Keeping the reader's place in the feed:**
- The router restores scroll as soon as the route renders, so Back works only because the feed renders at full height from the query cache. Anything that delays feed content on a cached visit (a spinner, a new uncached query, a short `gcTime`) sends the reader to the top.
- A `navigate` that changes search params but keeps the reader on the feed needs `resetScroll: false`, or it jumps to the top.
- Links from the feed to a theme pass `state={{ feedDepth: 1 }}`, and theme-to-theme links add 1. "Back to feed" goes back that many steps in history instead of loading a fresh feed.

**TanStack Router route tree must be committed:**
- `frontend/src/routeTree.gen.ts` is auto-generated during `vite dev` when route files change
- Docker builds run `tsc` before `vite build`, so the route tree must be pre-committed
- If you add a new route file, run `pnpm build` (or `mise run build`) locally and commit the updated `routeTree.gen.ts`

**Replicate theme image generation (`app/images/providers.py`) — the design and why it's simple:**

The two Flux Schnell pools are unreliable in ways that are inherent to serverless GPU, so the whole class exists to survive them without pretending it can make them reliable. It does the minimum that actually works. Do not add "cleverness" back.

**NEVER use `replicate.run()` here — it cannot be bounded from outside:**
- `run()` defaults to `wait=True`, which sets the httpx read timeout to **60.5s** (`replicate/prediction.py::_create_prediction_timeout`). Any wall-clock timeout shorter than that fires first, making retry logic dead code.
- Passing `wait=<int N>` does **not** fix it: when the long-poll expires with the prediction still `starting`, `run()` falls into `prediction.wait()`, a poll loop with **no timeout and no iteration cap** — exactly the accept-but-never-start failure we must survive.
- So we drive `client.predictions.create(..., wait=False)` and poll on our own clock (`_await_result`). That is the whole reason this class is not one line; do not "simplify" it back to `run()`.

**ONE timeout, not two (learned the hard way, 2026-07):**
- `REPLICATE_TIMEOUT_SECONDS` (default 45s) is a single per-attempt deadline: a prediction that doesn't reach a terminal state within it is treated as wedged, cancelled, and failed over.
- An earlier version split `starting` (15s) from `processing` (40s) on the theory that "still `starting`" meant "never scheduled, therefore wedged." **That was wrong and caused a production regression.** Measured reality: healthy Flux Schnell cold starts sit in `starting` for 15-30s before rendering, so the 15s bound cancelled work about to succeed and failed it over to the (then-dead) sibling pool. A single generous deadline separates the cases on its own — a real cold start finishes well under it; a genuinely wedged pool never leaves `starting` and simply hits it. Do not reintroduce a `starting`-specific bound.

**Two failure modes, two responses (this is the entire control flow):**
- **Transient `create()` error** (e.g. Replicate's intermittent "No adapter found" 404, or a 5xx/network blip): retry the **same** pool up to `REPLICATE_CREATE_ATTEMPTS` (default 2) before failing over. It's a blip on that pool, not a reason to bounce to a possibly-dead sibling.
- **Created but never finishes** (wedge, or a `failed`/OOM status): cancel it (`prediction.cancel()`, so it stops billing on the GPU) and **fail over to the next pool**. `DEFAULT_FLUX_MODELS` is a failover list precisely because the two pools wedge at different times (2026-05 canonical wedged / `-lora` healthy; 2026-07 reversed, measured).
- Unrecoverable create errors (`UNRECOVERABLE_STATUSES` = 400/401/402/403/422/429) are identical on every pool, so neither retry nor failover helps — raise immediately. 402 is the out-of-credit signal (top up at replicate.com); 429 the sub-$5 throttle.

**Diagnose before touching code:** run a 2-model probe — create one prediction per pool, poll ~45s, see which ever leaves `starting`. A `starting` wedge on both pools at once looks like our 503; check whether it's one pool (failover territory) or an account-level problem (credit/throttle) before assuming a code bug.

**Batch:** one prediction per candidate (`num_outputs=1`; `-lora` OOMs above 1), fanned out concurrently, sharing one wall-clock `_batch_timeout_seconds` (`len(models) * timeout + slack`). Per-future timeouts would let a wedged pool take `num_outputs * timeout` to surface one error.

**Env knobs are validated, not raw `int()`:** `_env_number` falls back loudly on malformed or non-positive values (these are module-level constants; a bare `int("25s")` would crash startup and `0` would disable the bound).

**Testing this file:** drive a scripted API through `httpx.MockTransport` (see `FakePool` in `tests/test_images.py`), never a fake that raises instantly — the bugs here live in the SDK's control flow. Keep test timeouts short: `ThreadPoolExecutor` cannot cancel running threads and joins them at exit, so a long abandoned attempt adds invisible wall clock.

## Deep-Dive References
- **Data model:** `docs/data-model.md`
- **Cascade delete patterns:** `docs/solutions/cascade-patterns.md`
- **Digests (weekly/monthly summaries):** `docs/digests.md`
- **Theme cover images (Claude → Flux pipeline):** `docs/theme-images.md`
- **Phone authoring (MCP connector):** `docs/mcp-authoring.md`
- **Deployment gotchas:** `docs/solutions/deployment-gotchas.md`
