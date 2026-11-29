import { useCallback, useContext, useLayoutEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import gsap from 'gsap'
import { ShopContext } from '../context/Shop'
import StarRating from './StarRating'

const RADIUS = 16

export const MorphCard = ({ item, hidden, onOpen }) => {
  const { currency } = useContext(ShopContext)
  const open = (e) => onOpen(item, e.currentTarget)

  return (
      <div
          role="button"
          tabIndex={0}
          aria-label={`Quick view ${item.name}`}
          onClick={open}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              open(e)
            }
          }}
          className="group relative block rounded-2xl overflow-hidden bg-neutral-900 border border-neutral-800 hover:border-neutral-600 transition-colors duration-500 cursor-pointer"
          style={{ visibility: hidden ? 'hidden' : 'visible' }}
      >
        <div data-morph="img" className="relative overflow-hidden aspect-3/4 bg-neutral-800">
          <img
              className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
              src={item.image[0]}
              alt={item.name}
          />
          <div className="absolute inset-0 bg-linear-to-t from-black/70 via-black/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 translate-y-8 group-hover:translate-y-0 opacity-0 group-hover:opacity-100 transition-all duration-400 ease-out">
          <span className="px-5 py-2 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-white text-xs font-semibold tracking-widest uppercase whitespace-nowrap">
            Quick View
          </span>
          </div>
        </div>

        <div className="p-4">
          <p data-morph="title" className="text-neutral-300 text-sm font-medium leading-snug tracking-tight line-clamp-2">
            {item.name}
          </p>
          {item.ratingCount > 0 && (
              <div className="flex items-center gap-1.5 mt-1.5">
                <StarRating value={item.ratingAvg} size={11} />
                <span className="text-neutral-500 text-[11px]">({item.ratingCount})</span>
              </div>
          )}
          <div className="flex items-center justify-between mt-2">
            <p data-morph="meta" className="text-white text-sm font-semibold tracking-tight">
              {currency}{item.price}
            </p>
          </div>
        </div>
      </div>
  )
}

export const ProductMorphPanel = ({ product, from, onClosed }) => {
  const { currency, navigate } = useContext(ShopContext)
  const rootRef = useRef(null)
  const backdropRef = useRef(null)
  const panelRef = useRef(null)
  const bgRef = useRef(null)
  const imgRef = useRef(null)
  const titleRef = useRef(null)
  const metaRef = useRef(null)
  const tlRef = useRef(null)
  const reducedRef = useRef(false)
  const closingRef = useRef(false)

  const close = useCallback(() => {
    if (closingRef.current) return
    closingRef.current = true
    if (reducedRef.current || !tlRef.current) {
      onClosed()
      return
    }
    tlRef.current.timeScale(1.25).reverse()
  }, [onClosed])

  useLayoutEffect(() => {
    reducedRef.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const rectOf = (el) => el.getBoundingClientRect()
    const fontOf = (el) => parseFloat(getComputedStyle(el).fontSize)
    const to = {
      panel: rectOf(panelRef.current),
      img: rectOf(imgRef.current),
      title: rectOf(titleRef.current),
      meta: rectOf(metaRef.current),
    }
    const titleScale = from.titleFS / fontOf(titleRef.current)
    const metaScale = from.metaFS / fontOf(metaRef.current)

    // Only transforms and opacity are animated on the large layers, which keeps the morph on the GPU.
    gsap.set([bgRef.current, titleRef.current, metaRef.current], { transformOrigin: '0 0' })

    const tl = gsap.timeline({
      paused: true,
      defaults: { duration: 0.8, ease: 'power3.inOut' },
      onReverseComplete: onClosed,
    })

    tl.fromTo(backdropRef.current, { opacity: 0 }, { opacity: 1, duration: 0.45, ease: 'none' }, 0)
        .fromTo(
            bgRef.current,
            {
              x: from.card.left - to.panel.left,
              y: from.card.top - to.panel.top,
              scaleX: from.card.width / to.panel.width,
              scaleY: from.card.height / to.panel.height,
            },
            { x: 0, y: 0, scaleX: 1, scaleY: 1 },
            0
        )
        .fromTo(
            imgRef.current,
            { x: from.img.left - to.img.left, y: from.img.top - to.img.top, width: from.img.width, height: from.img.height },
            { x: 0, y: 0, width: to.img.width, height: to.img.height },
            0
        )
        .fromTo(
            titleRef.current,
            { x: from.title.left - to.title.left, y: from.title.top - to.title.top, scale: titleScale },
            { x: 0, y: 0, scale: 1 },
            0
        )
        .fromTo(
            metaRef.current,
            { x: from.meta.left - to.meta.left, y: from.meta.top - to.meta.top, scale: metaScale },
            { x: 0, y: 0, scale: 1 },
            0
        )
        .fromTo(
            gsap.utils.toArray('[data-fade]', panelRef.current),
            { opacity: 0, y: 14 },
            { opacity: 1, y: 0, duration: 0.45, ease: 'power2.out', stagger: 0.05 },
            0.4
        )

    tlRef.current = tl
    if (reducedRef.current) tl.progress(1)
    else tl.play()

    // Toggling body overflow forces a full-page relayout, so scroll is blocked with events instead.
    const block = (e) => e.preventDefault()
    const onKey = (e) => {
      if (e.key === 'Escape') close()
      else if ([' ', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'].includes(e.key)) e.preventDefault()
    }
    // Fixed pixel sizes from the tween would go stale on resize, so the panel just closes.
    const onResize = () => {
      closingRef.current = true
      onClosed()
    }
    const root = rootRef.current
    root.addEventListener('wheel', block, { passive: false })
    root.addEventListener('touchmove', block, { passive: false })
    window.addEventListener('keydown', onKey)
    window.addEventListener('resize', onResize)
    panelRef.current.focus({ preventScroll: true })

    return () => {
      root.removeEventListener('wheel', block)
      root.removeEventListener('touchmove', block)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('resize', onResize)
      tl.kill()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const viewProduct = () => navigate(`/product/${product._id}`)

  return createPortal(
      <div
          ref={rootRef}
          className="fixed inset-0 flex items-center justify-center p-4 touch-none overscroll-contain"
          style={{ zIndex: 10000 }}
      >
        <div ref={backdropRef} className="absolute inset-0 bg-black/65" onClick={close} />

        <div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label={product.name}
            tabIndex={-1}
            className="relative w-full max-w-4xl h-[min(88vh,680px)] text-white outline-none"
        >
          <div ref={bgRef} className="absolute inset-0 bg-neutral-900 rounded-2xl shadow-2xl will-change-transform" />

          <div
              ref={imgRef}
              data-morph="img"
              className="absolute inset-x-0 top-0 h-[42%] sm:right-auto sm:left-0 sm:h-full sm:w-1/2 bg-neutral-800 overflow-hidden rounded-2xl"
          >
            <img className="w-full h-full object-cover" src={product.image[0]} alt={product.name} />
          </div>

          <div className="absolute inset-x-0 bottom-0 h-[58%] sm:inset-x-auto sm:right-0 sm:top-0 sm:h-full sm:w-1/2 p-6 sm:p-10 flex flex-col">
            {(product.category || product.subCategory) && (
                <p data-fade className="text-[11px] tracking-[0.25em] uppercase text-gold">
                  {[product.category, product.subCategory].filter(Boolean).join(' · ')}
                </p>
            )}

            <h3 ref={titleRef} className="mt-3 text-xl sm:text-2xl font-medium leading-snug tracking-tight will-change-transform">
              {product.name}
            </h3>

            {product.ratingCount > 0 && (
                <div data-fade className="flex items-center gap-2 mt-3">
                  <StarRating value={product.ratingAvg} size={13} />
                  <span className="text-neutral-400 text-xs">({product.ratingCount})</span>
                </div>
            )}

            <p ref={metaRef} className="mt-3 text-lg font-semibold tracking-tight will-change-transform">
              {currency}{product.price}
            </p>

            {product.description && (
                <p data-fade className="mt-4 text-sm text-neutral-400 leading-relaxed line-clamp-3 sm:line-clamp-6">
                  {product.description}
                </p>
            )}

            {Array.isArray(product.sizes) && product.sizes.length > 0 && (
                <div data-fade className="hidden sm:flex flex-wrap gap-2 mt-5">
                  {product.sizes.map((s) => (
                      <span key={s} className="px-3 py-1 text-[11px] border border-neutral-700 text-neutral-300 rounded-sm">
                  {s}
                </span>
                  ))}
                </div>
            )}

            <div data-fade className="mt-auto flex gap-3">
              <button
                  type="button"
                  onClick={viewProduct}
                  className="flex-1 py-3 bg-gold text-charcoal text-xs font-semibold tracking-[0.2em] uppercase hover:brightness-110 transition"
              >
                View Product
              </button>
              <button
                  type="button"
                  onClick={close}
                  className="px-5 py-3 border border-neutral-700 text-neutral-300 text-xs tracking-[0.2em] uppercase hover:border-neutral-500 transition"
              >
                Close
              </button>
            </div>
          </div>

          <button
              type="button"
              data-fade
              onClick={close}
              aria-label="Close"
              className="absolute top-4 right-4 z-10 w-9 h-9 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80 transition"
          >
            ×
          </button>
        </div>
      </div>,
      document.body
  )
}