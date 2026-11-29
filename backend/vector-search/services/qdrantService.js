import { QdrantClient } from '@qdrant/js-client-rest';
import { createHash } from 'crypto';

const QDRANT_URL        = process.env.QDRANT_URL;
const QDRANT_API_KEY     = process.env.QDRANT_API_KEY;
const COLLECTION_NAME    = process.env.QDRANT_COLLECTION_NAME || 'products';
const VECTOR_DIM         = 384;
const EMBEDDING_MODEL    = 'Xenova/all-MiniLM-L6-v2';
const HF_TOKEN           = process.env.HF_TOKEN;
const HF_MODEL           = 'sentence-transformers/all-MiniLM-L6-v2';
const HF_URL             = `https://router.huggingface.co/hf-inference/models/${HF_MODEL}/pipeline/feature-extraction`;
const HF_RETRIES         = 3;
const LOCAL_CACHE_DIR    = process.env.TRANSFORMERS_CACHE || (process.env.VERCEL ? '/tmp/transformers-cache' : undefined);

const PAYLOAD_INDEXES = [['category', 'keyword'], ['subCategory', 'keyword'], ['bestseller', 'bool']];

let _client      = null;
let _embedder    = null;
let _collectionReady = false;

export function getClient() {
    if (!_client) {
        if (!QDRANT_URL) throw new Error('QDRANT_URL is not set in .env');
        _client = new QdrantClient({
            url:    QDRANT_URL,
            apiKey: QDRANT_API_KEY || undefined,
        });
    }
    return _client;
}

async function ensureCollection() {
    if (_collectionReady) return;

    const client = getClient();

    const exists = await client.collectionExists(COLLECTION_NAME);
    if (!exists.exists) {
        await client.createCollection(COLLECTION_NAME, {
            vectors: { size: VECTOR_DIM, distance: 'Cosine' },
        });
    }

    await Promise.all(PAYLOAD_INDEXES.map(([field, schema]) =>
        client.createPayloadIndex(COLLECTION_NAME, { field_name: field, field_schema: schema, wait: true })
    ));

    _collectionReady = true;
}

async function getEmbedder() {
    if (_embedder) return _embedder;
    const { pipeline, env } = await import('@xenova/transformers');
    if (LOCAL_CACHE_DIR) env.cacheDir = LOCAL_CACHE_DIR;
    _embedder = await pipeline('feature-extraction', EMBEDDING_MODEL);
    return _embedder;
}

async function embedRemote(text) {
    let lastError;
    for (let attempt = 1; attempt <= HF_RETRIES; attempt++) {
        const res = await fetch(HF_URL, {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${HF_TOKEN}`,
                'Content-Type': 'application/json',
                'x-wait-for-model': 'true',
            },
            body: JSON.stringify({ inputs: text }),
        });
        if (res.ok) {
            const data = await res.json();
            const vector = Array.isArray(data[0]) ? data[0] : data;
            if (vector.length !== VECTOR_DIM) throw new Error(`Unexpected embedding size ${vector.length}`);
            return vector;
        }
        lastError = new Error(`HF embedding failed: ${res.status} ${await res.text()}`);
        if (res.status < 500 && res.status !== 429) break;
        await new Promise((r) => setTimeout(r, attempt * 500));
    }
    throw lastError;
}

export async function embed(text) {
    if (HF_TOKEN) return embedRemote(text);
    const embedder = await getEmbedder();
    const output   = await embedder(text, { pooling: 'mean', normalize: true });
    return Array.from(output.data);
}

export function mongoIdToUuid(mongoId) {
    const NAMESPACE = '6f9c2e2a-1b3d-4c7e-9a2f-8e5d3b1c4a90';
    const hash = createHash('sha1')
        .update(NAMESPACE + mongoId.toString())
        .digest('hex');

    const bytes = hash.slice(0, 32).split('');
    bytes[12] = '5';
    const variantNibble = parseInt(bytes[16], 16);
    bytes[16] = ((variantNibble & 0x3) | 0x8).toString(16);

    const hex = bytes.join('');
    return [
        hex.slice(0, 8),
        hex.slice(8, 12),
        hex.slice(12, 16),
        hex.slice(16, 20),
        hex.slice(20, 32),
    ].join('-');
}

export async function getIndexInfo() {
    await ensureCollection();
    const client = getClient();
    const info   = await client.getCollection(COLLECTION_NAME);

    return {
        name:           COLLECTION_NAME,
        total_elements: info.points_count ?? 0,
        dimension:      info.config?.params?.vectors?.size ?? VECTOR_DIM,
    };
}

export async function indexProduct(product) {
    const text   = `${product.name} ${product.description} ${product.category} ${product.subCategory}`;
    const vector = await embed(text);

    await ensureCollection();
    const client = getClient();

    await client.upsert(COLLECTION_NAME, {
        points: [{
            id:     mongoIdToUuid(product._id),
            vector,
            payload: {
                mongoId:     product._id.toString(),
                name:        product.name,
                price:       product.price,
                category:    product.category,
                subCategory: product.subCategory,
                bestseller:  product.bestseller ?? false,
            },
        }],
    });

    return { success: true, id: product._id.toString() };
}

export async function removeFromIndex(productId) {
    await ensureCollection();
    const client = getClient();

    await client.delete(COLLECTION_NAME, {
        points: [mongoIdToUuid(productId)],
    });

    return { success: true };
}

export async function searchProducts(query, opts = {}) {
    const { topK = 10, category, subCategory, bestseller } = opts;

    const vector = await embed(query);

    await ensureCollection();
    const client = getClient();

    const must = [];
    if (category)    must.push({ key: 'category',    match: { value: category } });
    if (subCategory) must.push({ key: 'subCategory', match: { value: subCategory } });
    if (bestseller !== undefined) must.push({ key: 'bestseller', match: { value: bestseller } });

    const result = await client.query(COLLECTION_NAME, {
        query: vector,
        limit: topK,
        with_payload: true,
        ...(must.length ? { filter: { must } } : {}),
    });

    return result.points.map(r => ({
        id:          r.payload?.mongoId ?? r.id,
        similarity:  r.score,
        name:        r.payload?.name,
        price:       r.payload?.price,
        category:    r.payload?.category,
        subCategory: r.payload?.subCategory,
        bestseller:  r.payload?.bestseller,
    }));
}

export async function syncAllProducts(ProductModel) {
    const products = await ProductModel.find({});
    const results   = { synced: 0, errors: [] };

    const BATCH = 100;
    for (let i = 0; i < products.length; i += BATCH) {
        const batch = products.slice(i, i + BATCH);
        await Promise.all(
            batch.map(async p => {
                try {
                    await indexProduct(p);
                    results.synced++;
                } catch (err) {
                    results.errors.push({ id: p._id, error: err.message });
                }
            })
        );
    }

    return results;
}