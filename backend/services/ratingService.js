import reviewModel from '../models/reviewModel.js'
import productModel from '../models/productModel.js'

const emptyDistribution = () => ({ 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 })

// Single source of truth for rating math.
export const getRatingSummary = async (productId) => {
    const rows = await reviewModel.aggregate([
        { $match: { productId } },
        { $group: { _id: '$rating', count: { $sum: 1 } } },
    ])

    const distribution = emptyDistribution()
    let ratingCount = 0
    let sum = 0
    for (const { _id, count } of rows) {
        distribution[_id] = count
        ratingCount += count
        sum += _id * count
    }

    const ratingAvg = ratingCount ? Math.round((sum / ratingCount) * 10) / 10 : 0
    return { ratingAvg, ratingCount, distribution }
}

// Recompute (not $inc) so add / edit / delete all stay consistent.
export const refreshProductRating = async (productId) => {
    const summary = await getRatingSummary(productId)
    await productModel.findByIdAndUpdate(productId, {
        ratingAvg: summary.ratingAvg,
        ratingCount: summary.ratingCount,
    })
    return summary
}
