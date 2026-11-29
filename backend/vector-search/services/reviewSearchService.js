import { getClient, embed, mongoIdToUuid } from './qdrantService.js';

// ── Configuration ─────────────────────────────────────────────────────────────

const VECTOR_DIM = 384; // must match the embedding model used in qdrantService
const COLLECTION_NAME =
    process.env.QDRANT_REVIEWS_COLLECTION_NAME ||
    `${process.env.QDRANT_COLLECTION_NAME || 'products'}-reviews`;

const SYNC_BATCH = 20;
const SCROLL_PAGE = 256;

let _collectionReady = false;

/**
 * Creates the reviews collection on first use (plus a keyword index on
 * productId so product-scoped filters stay fast). Idempotent.
 */
async function ensureCollection() {
    if (_collectionReady) return;

    const client = getClient();
    const exists = await client.collectionExists(COLLECTION_NAME);
    if (!exists.exists) {
        await client.createCollection(COLLECTION_NAME, {
            vectors: { size: VECTOR_DIM, distance: 'Cosine' },
        });
        await client.createPayloadIndex(COLLECTION_NAME, {
            field_name: 'productId',
            field_schema: 'keyword',
            wait: true,
        });
    }
    _collectionReady = true;
}

// ── Write path ────────────────────────────────────────────────────────────────

/**
 * Index (or re-index) one review. Rating-only reviews have no text to embed,
 * so they are removed from the index instead (covers "comment edited to empty").
 *
 * @param {{ _id, productId: string, rating: number, comment?: string,
 *           verifiedPurchase?: boolean }} review
 */
export async function indexReview(review) {
    const text = review.comment?.trim();
    if (!text) {
        await removeReviewFromIndex(review._id);
        return { success: true, indexed: false };
    }

    const vector = await embed(text);
    await ensureCollection();

    await getClient().upsert(COLLECTION_NAME, {
        points: [{
            id: mongoIdToUuid(review._id),
            vector,
            payload: {
                reviewId:         review._id.toString(),
                productId:        review.productId,
                rating:           review.rating,
                comment:          text,
                verifiedPurchase: review.verifiedPurchase ?? false,
            },
        }],
    });

    return { success: true, indexed: true };
}

export async function removeReviewFromIndex(reviewId) {
    await ensureCollection();
    await getClient().delete(COLLECTION_NAME, { points: [mongoIdToUuid(reviewId)] });
    return { success: true };
}

/** Remove every review of a product (used when the product is deleted). */
export async function removeProductReviews(productId) {
    await ensureCollection();
    await getClient().delete(COLLECTION_NAME, {
        filter: { must: [{ key: 'productId', match: { value: productId.toString() } }] },
    });
    return { success: true };
}

// ── Read path ─────────────────────────────────────────────────────────────────

/**
 * Semantic review search.
 *
 * @param {string}   query
 * @param {object}   [opts]
 * @param {string[]} [opts.productIds] — restrict to these products
 * @param {number}   [opts.topK=5]
 * @param {number}   [opts.minScore=0] — drop weak matches
 * @returns {Promise<Array<{ id, similarity, productId, rating, comment, verifiedPurchase }>>}
 */
export async function searchReviews(query, { productIds, topK = 5, minScore = 0 } = {}) {
    const vector = await embed(query);
    await ensureCollection();

    const filter = productIds?.length
        ? { must: [{ key: 'productId', match: { any: productIds.map(String) } }] }
        : undefined;

    const result = await getClient().query(COLLECTION_NAME, {
        query: vector,
        limit: topK,
        with_payload: true,
        ...(filter ? { filter } : {}),
    });

    return result.points
        .filter(p => p.score >= minScore)
        .map(p => ({
            id:               p.payload?.reviewId,
            similarity:       p.score,
            productId:        p.payload?.productId,
            rating:           p.payload?.rating,
            comment:          p.payload?.comment,
            verifiedPurchase: p.payload?.verifiedPurchase ?? false,
        }));
}

// ── Backfill / drift repair ───────────────────────────────────────────────────

/** Delete index points whose review no longer exists (or lost its text). */
async function pruneOrphans(validReviewIds) {
    const client = getClient();
    let offset;
    let removed = 0;

    do {
        const page = await client.scroll(COLLECTION_NAME, {
            limit: SCROLL_PAGE,
            offset,
            with_payload: ['reviewId'],
            with_vector: false,
        });
        const stale = page.points
            .filter(p => !validReviewIds.has(p.payload?.reviewId))
            .map(p => p.id);
        if (stale.length) {
            await client.delete(COLLECTION_NAME, { points: stale });
            removed += stale.length;
        }
        offset = page.next_page_offset ?? undefined;
    } while (offset);

    return removed;
}

/**
 * Bulk-sync all reviews that have text into Qdrant and prune orphans.
 * Safe to re-run (upserts are deterministic).
 *
 * @param {import('mongoose').Model} ReviewModel — passed in, not imported here
 */
export async function syncAllReviews(ReviewModel) {
    await ensureCollection();

    const reviews = await ReviewModel.find({ comment: { $ne: '' } });
    const results = { synced: 0, removed: 0, errors: [] };

    for (let i = 0; i < reviews.length; i += SYNC_BATCH) {
        await Promise.all(
            reviews.slice(i, i + SYNC_BATCH).map(async r => {
                try {
                    await indexReview(r);
                    results.synced++;
                } catch (err) {
                    results.errors.push({ id: r._id, error: err.message });
                }
            })
        );
    }

    results.removed = await pruneOrphans(new Set(reviews.map(r => r._id.toString())));
    return results;
}
