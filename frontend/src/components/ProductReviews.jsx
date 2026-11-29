import { useContext } from 'react'
import { ShopContext } from '../context/Shop'
import useReviews from '../hooks/useReviews'
import StarRating from './StarRating'
import ReviewForm from './ReviewForm'
import ReviewList from './ReviewList'

const DistributionBars = ({ distribution, total }) => (
  <div className="flex flex-col gap-1.5 flex-1 min-w-40">
    {[5, 4, 3, 2, 1].map((n) => {
      const pct = total ? (distribution[n] / total) * 100 : 0
      return (
        <div key={n} className="flex items-center gap-2">
          <span className="jost text-[11px] text-[#6B6560] w-3">{n}</span>
          <div className="flex-1 h-1.5 bg-[#E2D9CC]">
            <div className="h-full bg-gold transition-all duration-500" style={{ width: `${pct}%` }} />
          </div>
          <span className="jost text-[11px] text-[#A89880] w-6 text-right">{distribution[n]}</span>
        </div>
      )
    })}
  </div>
)

const ProductReviews = ({ productId }) => {
  const { getProductData } = useContext(ShopContext)
  const { reviews, summary, hasMore, loading, sort, setSort, myReview, loadMore, refresh } = useReviews(productId)

  // refresh this section, then refresh the shared product list so stars elsewhere stay current
  const handleChanged = async () => {
    await refresh()
    getProductData()
  }

  return (
    <section className="border-t border-[#E2D9CC] mt-16 pt-10">
      <h2 className="playfair text-2xl text-[#1C1C1C] mb-6">Customer Reviews</h2>

      <div className="flex flex-col md:flex-row gap-10">
        <div className="md:w-1/3 flex flex-col gap-6">
          <div className="flex items-center gap-6 flex-wrap">
            <div>
              <p className="playfair text-5xl text-[#1C1C1C] leading-none">{summary.ratingAvg.toFixed(1)}</p>
              <div className="mt-2"><StarRating value={summary.ratingAvg} size={16} /></div>
              <p className="jost text-xs text-[#6B6560] mt-1 font-light">
                {summary.ratingCount} review{summary.ratingCount === 1 ? '' : 's'}
              </p>
            </div>
            <DistributionBars distribution={summary.distribution} total={summary.ratingCount} />
          </div>

          <ReviewForm
            key={myReview?._id ?? 'new'}
            productId={productId}
            myReview={myReview}
            onChanged={handleChanged}
          />
        </div>

        <div className="flex-1">
          <div className="flex justify-end mb-2">
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="jost text-xs border border-[#E2D9CC] bg-transparent px-3 py-2 outline-none"
            >
              <option value="recent">Most recent</option>
              <option value="high">Highest rated</option>
              <option value="low">Lowest rated</option>
            </select>
          </div>
          <ReviewList reviews={reviews} hasMore={hasMore} loading={loading} onLoadMore={loadMore} />
        </div>
      </div>
    </section>
  )
}

export default ProductReviews
