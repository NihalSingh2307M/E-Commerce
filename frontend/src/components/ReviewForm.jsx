import { useContext, useState } from 'react'
import { Link } from 'react-router-dom'
import axios from 'axios'
import { toast } from 'react-toastify'
import { ShopContext } from '../context/Shop'
import StarRating from './StarRating'

const MAX_COMMENT = 1000

// Remount with a new `key` (see ProductReviews) to reset after delete.
const ReviewForm = ({ productId, myReview, onChanged }) => {
  const { backendUrl, token } = useContext(ShopContext)
  const [rating, setRating] = useState(myReview?.rating || 0)
  const [comment, setComment] = useState(myReview?.comment || '')
  const [busy, setBusy] = useState(false)

  const call = async (path, payload, successMsg) => {
    setBusy(true)
    try {
      const { data } = await axios.post(`${backendUrl}/api/review/${path}`, payload, { headers: { token } })
      if (data.success) {
        toast.success(successMsg)
        await onChanged()
      } else {
        toast.error(data.message)
      }
    } catch (error) {
      toast.error(error.response?.data?.message || error.message)
    } finally {
      setBusy(false)
    }
  }

  const submit = (e) => {
    e.preventDefault()
    if (!rating) return toast.error('Please select a star rating')
    call('add', { productId, rating, comment }, myReview ? 'Review updated' : 'Thanks for your review')
  }

  if (!token) {
    return (
      <p className="jost text-xs text-[#6B6560] font-light">
        <Link to="/login" className="text-gold underline">Log in</Link> to rate and review this product.
      </p>
    )
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <p className="jost text-[10px] tracking-[0.25em] uppercase font-semibold text-[#1C1C1C]">
        {myReview ? 'Edit your review' : 'Write a review'}
      </p>
      <StarRating value={rating} onChange={setRating} size={22} />
      <textarea
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        maxLength={MAX_COMMENT}
        rows={3}
        placeholder="Share fit, fabric, quality… (optional)"
        className="jost text-sm w-full border border-[#E2D9CC] bg-transparent p-3 outline-none focus:border-gold resize-none"
      />
      <div className="flex items-center gap-4">
        <button
          type="submit"
          disabled={busy}
          className="jost bg-[#1C1C1C] text-[#F9F6F0] px-8 py-2.5 text-[11px] tracking-[0.25em] uppercase hover:bg-gold transition-colors duration-300 disabled:opacity-50"
        >
          {myReview ? 'Update' : 'Submit'}
        </button>
        {myReview && (
          <button
            type="button"
            disabled={busy}
            onClick={() => call('remove', { productId }, 'Review removed')}
            className="jost text-xs text-[#6B6560] underline disabled:opacity-50"
          >
            Delete my review
          </button>
        )}
        <span className="jost text-[11px] text-[#A89880] ml-auto">{comment.length}/{MAX_COMMENT}</span>
      </div>
    </form>
  )
}

export default ReviewForm
