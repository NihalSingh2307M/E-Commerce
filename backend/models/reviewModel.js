import mongoose from 'mongoose'

const reviewSchema = new mongoose.Schema({
    productId: { type: String, required: true, index: true },
    userId: { type: String, required: true },
    userName: { type: String, required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, default: '', trim: true, maxlength: 1000 },
    verifiedPurchase: { type: Boolean, default: false },
    date: { type: Number, required: true },
})

// one editable review per user per product
reviewSchema.index({ productId: 1, userId: 1 }, { unique: true })

const reviewModel = mongoose.models.review || mongoose.model('review', reviewSchema)

export default reviewModel
