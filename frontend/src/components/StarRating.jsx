import { useState } from 'react'

const STAR_PATH = 'M12 2l3.09 6.26L22 9.27l-5 4.87L18.18 21 12 17.77 5.82 21 7 14.14 2 9.27l6.91-1.01L12 2z'

const StarIcon = () => (
  <svg viewBox="0 0 24 24" className="w-full h-full" fill="currentColor" aria-hidden="true">
    <path d={STAR_PATH} />
  </svg>
)

// Display mode: <StarRating value={4.3} />  (supports fractional fill)
// Input mode:   <StarRating value={rating} onChange={setRating} />
const StarRating = ({ value = 0, size = 14, onChange }) => {
  const [hover, setHover] = useState(0)
  const interactive = typeof onChange === 'function'
  const shown = interactive && hover ? hover : value

  return (
    <div
      className="inline-flex items-center gap-0.5"
      role={interactive ? 'radiogroup' : 'img'}
      aria-label={`${value} out of 5 stars`}
      onMouseLeave={() => setHover(0)}
    >
      {[1, 2, 3, 4, 5].map((n) => {
        const fill = Math.max(0, Math.min(1, shown - (n - 1)))
        const star = (
          <span className="relative block" style={{ width: size, height: size }}>
            <span className="absolute inset-0 text-[#E2D9CC]"><StarIcon /></span>
            <span className="absolute inset-y-0 left-0 overflow-hidden text-gold" style={{ width: `${fill * 100}%` }}>
              <span className="block" style={{ width: size, height: size }}><StarIcon /></span>
            </span>
          </span>
        )
        return interactive ? (
          <button
            type="button"
            key={n}
            onClick={() => onChange(n)}
            onMouseEnter={() => setHover(n)}
            aria-label={`${n} star${n > 1 ? 's' : ''}`}
            className="cursor-pointer"
          >
            {star}
          </button>
        ) : (
          <span key={n}>{star}</span>
        )
      })}
    </div>
  )
}

export default StarRating
