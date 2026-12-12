# TIME PORTAL

**24 cities · 144 journeys · English & Русский**

Choose a city and a year. Walk through an exhibition in Paris, move to Berlin across two generations, or look for the evidence behind a scene in ancient Rome. A bilingual, static-first museum of urban history, built for browsing rather than prompting.

**[Открыть музей / Explore the museum](https://hakkee94.github.io/time-portal/).** No account, model, API key, or installation needed.

[Русский разбор проекта](docs/learn/01-museum.md) · [Editorial pipeline](docs/learn/02-ai-editorial.md) · [30 interview questions & demo](docs/learn/03-interview.md)

## Try it

For developers, use **Node 24.12+ on the 24.x line** and npm. Tested with Node 24.24.0, npm 11.21.3. In the project root:

```sh
npm ci
npm start
```

Open [127.0.0.1:4173](http://127.0.0.1:4173/). Stop with Ctrl+C. There is no live reload: rebuild after changing content. If a prebuilt `dist/` directory is included with the source, `node src/preview.ts` serves it without installing packages. Use HTTP at the domain root, not a direct `file://` URL. The preview server binds only to loopback.

| Try this | What to notice |
| --- | --- |
| [Paris, 1889](http://127.0.0.1:4173/city/paris/1889/) | Click a numbered reference and inspect the original photograph credit. Move across dates with arrows and Enter. |
| [Berlin, 1989](http://127.0.0.1:4173/en/city/berlin/1989/) | Change the framing of two views of the Brandenburg Gate. These are not pixel-registered photographs. |
| [Rome, 100 CE](http://127.0.0.1:4173/city/rome/100/) | Distinguish an object of the period from a later artistic rendering. |
| [Explore](http://127.0.0.1:4173/en/explore/) | Filter by region and period, search in either language, switch dates and try a random journey. |
| [Collection](http://127.0.0.1:4173/en/collection/) | Save a postcard, switch languages, reload, share a direct link, then remove it. Saved and recent journeys are separate. |

## Why a static museum?

Most visitors read the same finite set of stories. Rendering those stories once makes every date directly linkable, removes model latency and ongoing inference costs, and lets historical edits go through normal code review. The trade-off: changing a date or attribution requires a rebuild. No client framework, database or server-side session is needed for the current interaction model.

```mermaid
flowchart LR
  E[Source packets] --> P[Optional AI draft]
  P --> R{Editorial review}
  E --> R
  R -->|Manual inclusion| C[RU and EN city records]
  A[Local media and rights records] --> V
  C --> V[Schema and cross-reference checks]
  V --> S[Node static renderer]
  S --> D[HTML, CSS, JS, atlas and cards]
  D --> B[Browser]
  B --> L[Local collection]
```

- **Node.js, TypeScript, Zod:** [native TypeScript execution](https://nodejs.org/api/typescript.html) for the build scripts, strict `tsc` as a separate check, runtime validation for editorial JSON. TypeScript 6 is pinned to a version supported by the installed lint toolchain.
- **esbuild, native templates and CSS:** content-hashed assets and progressively enhanced HTML. Articles, references and timeline links remain readable without JavaScript. Filters, interactive previews, saved postcards and dialogs require it.
- **D3 Geo + TopoJSON:** render modern city locator SVGs during compilation. The browser does not load a map library or make tile requests. The maps use [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) coastlines, not historical borders.
- **Self-hosted Cormorant Garamond + Manrope:** Cyrillic and Latin text, no external font requests. Local WebP files carry museum credit, source and date metadata.
- **Node test runner, Playwright, axe:** domain rules, editorial contracts, route checks and real interactions on compiled pages.

## Where to make a change

| Path | Purpose |
| --- | --- |
| [content/cities](content/cities/) · [target](content/target.json) | Bilingual records and independent list of requested years |
| [art](content/art.json) · [additional art](content/art-extra.json) · [files](public/art/) | Credit manifests, comparison pairs and local image derivatives |
| [schema](src/schema.ts) · [catalog](src/catalog.ts) · [domain](src/domain.ts) | Record shapes, cross-checks, paths, periods, artwork selection and shuffle |
| [build](src/build.ts) · [atlas](src/atlas.ts) | Per-locale pages, sharing metadata, sitemap, cards, local maps and static output |
| [pages](src/pages.ts) · [journey](src/journey.ts) · [UI](src/ui.ts) · [HTML](src/html.ts) | Shared templates and escaped content insertion |
| [browser](src/browser.ts) · [styles](src/styles.css) | Controls, collection, keyboard handling, layout and themes |
| [editorial](scripts/editorial.mjs) · [tests](tests/) | Separate review workflow and regression suites |
| [audit](src/audit.ts) · [verify](src/verify.ts) | Coverage and post-build asset/link checks |

### Add an era

1. Start from a record in [Europe](content/cities/europe.json). Add one unique integer `year` to the city's `journeys`. Use `-44` for 44 BCE (path `44-bce/`); civil chronology has no year zero.
2. Write `title`, `summary`, `place` and a clearly hypothetical `daily` scene as `{ru, en}` pairs. Provide at least two documented facts for release. Every fact uses bilingual `text` plus `url` and `label`. Register those URLs in `sources`. Add `events` or original-currency `prices` only with evidence.
3. For permission-cleared artwork, put a local file in `public/art/` and add metadata to a manifest. Keep the original date, author, license, source, dimensions and linked years. A later illustration is not evidence of an earlier streetscape.
4. Update [the release target](content/target.json) intentionally. The independent review script tracks the original brief; update its expectations separately for a newly agreed scope. Run the checks below from a clean checkout, inspect both languages, citations and mobile framing, then revise these counts. [Русский практикум](docs/learn/01-museum.md).

### AI-assisted editing, never inference for visitors

```sh
node scripts/editorial.mjs draft examples/paris-1889-editorial-packet.json review.json
```

This default is offline and writes a **new** review file. Keep drafts outside the public tree and do not commit sensitive material. A model may propose copy only from selected evidence. Unknown references and malformed output are rejected; shape validation is not fact-checking. A reviewer reads the originals, reconciles discrepancies and manually adds approved content. Even the approval command does not publish.

For an existing local OpenAI-compatible Ollama endpoint set `TP_AI_MODEL` and, if needed, loopback `TP_OLLAMA_URL`, then append `ollama` to the draft command using a new output path. The separate `openai` provider requires a trusted endpoint, a developer-only credential and explicit spending permission. Do **not** configure private credentials on the website. [Provider setup, prompt boundaries, review and failure modes](docs/learn/02-ai-editorial.md).

## Evidence and limits

The catalog contains 379 sourced fact entries, 69 event entries and 23 price entries across 144 stories. The 388 distinct source URLs include section locators, not necessarily 388 independent publications. Individual claims link to archives, museums and publications. Daily scenes are explicitly marked reconstructions, not testimony.

Illustrations are attributed and dated. A modern locator appears where there is no suitable image, and comparisons use different viewpoints. No invented period photographs, synchronized user accounts, background audio, live translation or conversational agent. No claim that every external institution always permits automated downloads. A production domain and actual iPhone Safari still require verification.

## Verify the build

```sh
npm run check
npm run audit:catalog -- --release
npx playwright install chromium
npm run test:e2e
```

`npm run check` includes type checking, lint, Node tests, content audit, build and local link verification. Browser installation is for developers only. With Chromium installed, `npm run release:check` combines the standard checks, strict catalog target and Playwright.

## Deploy to GitHub Pages

Build from a clean checkout with Node 24 and npm:

```sh
npm ci
SITE_URL=https://hakkee94.github.io SITE_PREFIX=/time-portal npm run build
SITE_PREFIX=/time-portal npm run verify:dist
```

The `dist/` contents go at the root of the Pages branch, including `.nojekyll`. Use the repository-specific prefix when deploying a fork to a project page. Omit `SITE_PREFIX` for a domain-root preview or deployment. Local HTTP builds intentionally opt out of indexing. Safari on iPhone and access from other networks need separate verification.

## Rights

Third-party illustrations, source records, fonts and cartographic data retain their own terms. See the [itemized notices](THIRD_PARTY_NOTICES.md).
