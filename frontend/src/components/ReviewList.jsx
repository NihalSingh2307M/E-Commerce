import StarRating from './StarRating'

const ReviewItem = ({ review }) => (
  <div className="border-t border-[#E2D9CC] py-4">
    <div className="flex items-center gap-3 flex-wrap">
      <StarRating value={review.rating} size={12} />
      <span className="jost text-xs font-medium text-[#1C1C1C]">{review.userName}</span>
      {review.verifiedPurchase && (
        <span className="jost text-[9px] tracking-[0.2em] uppercase text-gold">Verified purchase</span>
      )}
      <span className="jost text-[11px] text-[#A89880] ml-auto">
        {new Date(review.date).toLocaleDateString()}
      </span>
    </div>
    {review.comment && (
      <p className="jost text-sm text-[#6B6560] font-light leading-relaxed mt-2 whitespace-pre-line wrap-break-word">
        {review.comment}
      </p>
    )}
  </div>
)

const ReviewList = ({ reviews, hasMore, loading, onLoadMore }) => {
  if (!reviews.length && !loading) {
    return <p className="jost text-sm text-[#6B6560] font-light py-6">No reviews yet. Be the first to review.</p>
  }
  return (
    <div>
      {reviews.map((r) => <ReviewItem key={r._id} review={r} />)}
      {hasMore && (
        <button
          onClick={onLoadMore}
          disabled={loading}
          className="jost mt-2 text-[11px] tracking-[0.25em] uppercase text-[#1C1C1C] border border-[#E2D9CC] px-6 py-2.5 hover:border-gold transition-colors disabled:opacity-50"
        >
          {loading ? 'Loading…' : 'Load more'}
        </button>
      )}
    </div>
  )
}

export default ReviewList
