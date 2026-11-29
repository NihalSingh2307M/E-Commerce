import { useCallback, useContext, useEffect, useRef, useState } from 'react'
import axios from 'axios'
import { ShopContext } from '../context/Shop'

const PAGE_SIZE = 5
const EMPTY_SUMMARY = { ratingAvg: 0, ratingCount: 0, distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } }

// Data layer for a product's reviews: list, summary, and the user's own review.
const useReviews = (productId) => {
  const { backendUrl, token } = useContext(ShopContext)
  const [reviews, setReviews] = useState([])
  const [summary, setSummary] = useState(EMPTY_SUMMARY)
  const [hasMore, setHasMore] = useState(false)
  const [sort, setSort] = useState('recent')
  const [loading, setLoading] = useState(false)
  const [myReview, setMyReview] = useState(null)
  const pageRef = useRef(1)
  const latestRequest = useRef(0)

  const fetchPage = useCallback(async (page, replace) => {
    const requestId = ++latestRequest.current
    setLoading(true)
    try {
      const { data } = await axios.post(`${backendUrl}/api/review/list`, {
        productId, sort, page, limit: PAGE_SIZE,
      })
      if (requestId !== latestRequest.current || !data.success) return
      setReviews((prev) => (replace ? data.reviews : [...prev, ...data.reviews]))
      setSummary(data.summary)
      setHasMore(data.hasMore)
      pageRef.current = page
    } catch (error) {
      console.log(error)
    } finally {
      if (requestId === latestRequest.current) setLoading(false)
    }
  }, [backendUrl, productId, sort])

  const fetchMine = useCallback(async () => {
    if (!token) { setMyReview(null); return }
    try {
      const { data } = await axios.post(`${backendUrl}/api/review/mine`, { productId }, { headers: { token } })
      setMyReview(data.success ? data.review : null)
    } catch (error) {
      console.log(error)
    }
  }, [backendUrl, productId, token])

  useEffect(() => { fetchPage(1, true) }, [fetchPage])
  useEffect(() => { fetchMine() }, [fetchMine])

  const loadMore = () => fetchPage(pageRef.current + 1, false)
  const refresh = () => Promise.all([fetchPage(1, true), fetchMine()])

  return { reviews, summary, hasMore, loading, sort, setSort, myReview, loadMore, refresh }
}

export default useReviews
