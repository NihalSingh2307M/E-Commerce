import mongoose from 'mongoose'
import connectDB from '../config/mongodb.js'
import reviewModel from '../models/reviewModel.js'
import productModel from '../models/productModel.js'
import userModel from '../models/userModel.js'
import orderModel from '../models/orderModel.js'
import { getRatingSummary, refreshProductRating } from '../services/ratingService.js'
import { onReviewSaved, onReviewRemoved } from '../vector-search/services/reviewSearchHooks.js'

const MAX_COMMENT = 1000
const PAGE_LIMIT_MAX = 50
const SORTS = {
    recent: { date: -1 },
    high: { rating: -1, date: -1 },
    low: { rating: 1, date: -1 },
}

const isValidId = (id) => typeof id === 'string' && mongoose.isValidObjectId(id)

// add or edit the logged-in user's review for a product
const addReview = async (req, res) => {
    try {
        await connectDB()
        const { userId, productId } = req.body
        const rating = Number(req.body.rating)
        const comment = typeof req.body.comment === 'string' ? req.body.comment.trim() : ''

        if (!isValidId(productId)) return res.json({ success: false, message: 'Invalid product' })
        if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
            return res.json({ success: false, message: 'Rating must be between 1 and 5' })
        }
        if (comment.length > MAX_COMMENT) {
            return res.json({ success: false, message: `Comment must be under ${MAX_COMMENT} characters` })
        }

        const [product, user, purchased] = await Promise.all([
            productModel.exists({ _id: productId }),
            userModel.findById(userId).select('name'),
            orderModel.exists({ userId, 'items._id': productId }),
        ])
        if (!product) return res.json({ success: false, message: 'Product not found' })
        if (!user) return res.json({ success: false, message: 'User not found' })

        const review = await reviewModel.findOneAndUpdate(
            { productId, userId },
            {
                $set: { rating, comment, userName: user.name, verifiedPurchase: Boolean(purchased) },
                $setOnInsert: { date: Date.now() },
            },
            { upsert: true, new: true, runValidators: true }
        )

        const summary = await refreshProductRating(productId)

        onReviewSaved(review).catch(err => console.warn('[search] review index failed:', err.message))

        res.json({ success: true, message: 'Review saved', review, summary })
    } catch (error) {
        console.log(error)
        res.json({ success: false, message: error.message })
    }
}

// logged-in user's own review (to prefill the edit form)
const getMyReview = async (req, res) => {
    try {
        await connectDB()
        const { userId, productId } = req.body
        if (!isValidId(productId)) return res.json({ success: false, message: 'Invalid product' })
        const review = await reviewModel.findOne({ productId, userId }).select('-userId')
        res.json({ success: true, review })
    } catch (error) {
        console.log(error)
        res.json({ success: false, message: error.message })
    }
}

// public: paginated reviews + live summary
const listReviews = async (req, res) => {
    try {
        await connectDB()
        const { productId, sort = 'recent' } = req.body
        const page = Math.max(1, parseInt(req.body.page) || 1)
        const limit = Math.min(PAGE_LIMIT_MAX, Math.max(1, parseInt(req.body.limit) || 10))

        if (!isValidId(productId)) return res.json({ success: false, message: 'Invalid product' })

        const [reviews, summary] = await Promise.all([
            reviewModel
                .find({ productId })
                .sort(SORTS[sort] || SORTS.recent)
                .skip((page - 1) * limit)
                .limit(limit)
                .select('-userId'),   // never expose user ids publicly
            getRatingSummary(productId),
        ])

        res.json({
            success: true,
            reviews,
            summary,
            hasMore: page * limit < summary.ratingCount,
        })
    } catch (error) {
        console.log(error)
        res.json({ success: false, message: error.message })
    }
}

const deleteAndRefresh = async (filter, res) => {
    const deleted = await reviewModel.findOneAndDelete(filter)
    if (!deleted) return res.json({ success: false, message: 'Review not found' })
    onReviewRemoved(deleted._id).catch(err => console.warn('[search] review remove failed:', err.message))
    const summary = await refreshProductRating(deleted.productId)
    res.json({ success: true, message: 'Review removed', summary })
}

// owner deletes their own review
const removeOwnReview = async (req, res) => {
    try {
        await connectDB()
        const { userId, productId } = req.body
        if (!isValidId(productId)) return res.json({ success: false, message: 'Invalid product' })
        await deleteAndRefresh({ productId, userId }, res)
    } catch (error) {
        console.log(error)
        res.json({ success: false, message: error.message })
    }
}

// admin moderation: delete any review by id
const removeReviewAsAdmin = async (req, res) => {
    try {
        await connectDB()
        const { reviewId } = req.body
        if (!isValidId(reviewId)) return res.json({ success: false, message: 'Invalid review' })
        await deleteAndRefresh({ _id: reviewId }, res)
    } catch (error) {
        console.log(error)
        res.json({ success: false, message: error.message })
    }
}

export { addReview, getMyReview, listReviews, removeOwnReview, removeReviewAsAdmin }
