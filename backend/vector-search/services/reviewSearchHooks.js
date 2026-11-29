import { indexReview, removeReviewFromIndex, removeProductReviews } from './reviewSearchService.js';

/** Call after a review is added or edited. */
export const onReviewSaved = (review) => indexReview(review);

/** Call after a single review is deleted. */
export const onReviewRemoved = (reviewId) => removeReviewFromIndex(reviewId);

/** Call after a product is deleted. */
export const onProductReviewsRemoved = (productId) => removeProductReviews(productId);
