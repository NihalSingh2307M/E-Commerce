# Reviews RAG (Steps 3-4): File Changelog

Paths are relative to the project root (`E-Commerce/`). **NEW** = added, **MOD** = existing file edited.
`reviewController.js` and `productController.js` were also delivered in the previous step; use the versions from this step (they include both sets of changes).

## Backend

| Status | Path | Use case | What changed |
|---|---|---|---|
| NEW | `backend/vector-search/services/reviewSearchService.js` | Vector index for reviews | Separate Qdrant collection (`QDRANT_REVIEWS_COLLECTION_NAME`, default `<products collection>-reviews`), created on first use with a `productId` keyword index. `indexReview` (rating-only reviews are removed, not embedded), `removeReviewFromIndex`, `removeProductReviews`, `searchReviews` (optional product filter + min score), `syncAllReviews` (backfill + prune orphans). |
| NEW | `backend/vector-search/services/reviewSearchHooks.js` | Keep index fresh | `onReviewSaved`, `onReviewRemoved`, `onProductReviewsRemoved`, mirroring `productSearchHooks.js`. |
| NEW | `backend/services/chatRagService.js` | Chat retrieval logic | Intent detection (product / review / top-rated). Product search, then live data from Mongo (ratings, description; drops ghost products). For review questions: fetch relevant review excerpts, scoped to the matched products or, if none matched, across all reviews. Sanitizes review text, builds the prompt context. Never throws. |
| NEW | `backend/scripts/syncReviews.js` | Backfill / repair | Indexes all reviews with text and prunes orphans. Run `npm run sync:reviews` (Docker: `docker compose exec backend npm run sync:reviews`). |
| MOD | `backend/controllers/chatController.js` | Slimmer chat controller | Retrieval and prompt-context logic moved to `chatRagService`. System prompt now also forbids inventing ratings or reviews. Returns `rag.products` (with `ratingAvg`/`ratingCount`). Model still from `GROQ_MODEL`. |
| MOD | `backend/vector-search/services/qdrantService.js` | Share primitives | `getClient`, `embed` and `mongoIdToUuid` are now exported (no logic change). |
| MOD | `backend/controllers/reviewController.js` | Index on write | After add/edit calls `onReviewSaved`; after delete (own or admin) calls `onReviewRemoved`. Fire-and-forget with a warning log. |
| MOD | `backend/controllers/productController.js` | No orphan vectors | `removeProduct` also calls `onProductReviewsRemoved`. |
| MOD | `backend/vector-search/controllers/searchController.js` | Admin backfill endpoint | Added `syncReviewsIndex`. |
| MOD | `backend/vector-search/routes/searchRoute.js` | Route for the above | Added `POST /api/search/sync-reviews` (`adminAuth`). |
| MOD | `backend/package.json` | Script | Added `"sync:reviews": "node scripts/syncReviews.js"`. |

## Frontend

| Status | Path | Use case | What changed |
|---|---|---|---|
| MOD | `frontend/src/components/Chatbot.jsx` | Show ratings in chat cards | `ProductCard` shows `★ avg (count)` when `ratingCount > 0`. |

## How chat retrieval behaves

| User message | Retrieval |
|---|---|
| "hello" | none |
| "show me a shirt" | product search; live average rating per product added to the prompt |
| "is the shirt true to size?" | product search, then review search limited to those products |
| "how's the quality of your jackets?" (no product match) | review search across all reviews; the reviewed products become the chat cards |
| "best rated kurtas" | wider product search, re-ranked by `ratingAvg`, then `ratingCount` |
| review question, no review text exists | prompt tells the model to say there are no written reviews; no invention |

## Safety

- Review text is untrusted: control chars, `<`, `>` and backticks are stripped, each excerpt is capped at 300 chars, and excerpts sit inside `<customer_reviews>` with an instruction to treat them as data.
- Ratings and counts come from MongoDB at answer time, so they are never stale.

## Rollout

1. Copy the files, rebuild: `docker compose up -d --build backend frontend`
2. Optional `backend/.env`: `QDRANT_REVIEWS_COLLECTION_NAME=...` (defaults to `<products collection>-reviews`).
3. Backfill existing reviews: `docker compose exec backend npm run sync:reviews`