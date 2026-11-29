import express from 'express'
import { addReview, getMyReview, listReviews, removeOwnReview, removeReviewAsAdmin } from '../controllers/reviewController.js'
import authUser from '../middleware/auth.js'
import adminAuth from '../middleware/adminAuth.js'

const reviewRouter = express.Router()

reviewRouter.post('/list', listReviews)
reviewRouter.post('/add', authUser, addReview)
reviewRouter.post('/mine', authUser, getMyReview)
reviewRouter.post('/remove', authUser, removeOwnReview)
reviewRouter.post('/admin-remove', adminAuth, removeReviewAsAdmin)

export default reviewRouter
