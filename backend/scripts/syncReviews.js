// One-off / repair script: indexes all reviews into Qdrant and prunes orphans.
//   local:   npm run sync:reviews
//   docker:  docker compose exec backend npm run sync:reviews
import 'dotenv/config'
import mongoose from 'mongoose'
import connectDb from '../config/mongodb.js'
import reviewModel from '../models/reviewModel.js'
import { syncAllReviews } from '../vector-search/services/reviewSearchService.js'

try {
    await connectDb()
    const result = await syncAllReviews(reviewModel)
    console.log('[sync:reviews]', result)
    await mongoose.disconnect()
    process.exit(result.errors.length ? 1 : 0)
} catch (err) {
    console.error('[sync:reviews] failed:', err.message)
    process.exit(1)
}
