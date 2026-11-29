import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import gsap from 'gsap'

const POINTS = 90
const MARGIN = 8
const RIP_LAG = 0.3
const PAPER = '#F7F6F4'
const FIBRE = '#FFFFFF'

// Smooth wobble plus per-point grit gives an uneven edge that never repeats between navigations.
const makeEdge = (amp, mean) => {
    const waves = [1, 2, 3].map((k) => ({
        freq: 4 * k + Math.random() * 6,
        phase: Math.random() * Math.PI * 2,
        weight: 1 / k,
    }))
    return Array.from({ length: POINTS + 1 }, (_, i) => {
        const t = i / POINTS
        const smooth = waves.reduce((sum, w) => sum + Math.sin(t * w.freq + w.phase) * w.weight, 0) / 1.8
        const grit = (Math.random() - 0.5) * 0.9
        return mean + amp * (smooth + grit)
    })
}

const buildPolygon = (progress, edge) => {
    const travel = 100 + MARGIN * 2
    const pts = edge.map((jitter, i) => {
        const y = i / POINTS
        // Higher points tear first, so the rip runs diagonally instead of as a straight wipe.
        const local = Math.min(1, Math.max(0, progress * (1 + RIP_LAG) - RIP_LAG * y))
        const x = travel * (1 - local) - MARGIN + jitter
        return `${x.toFixed(2)}% ${(y * 100).toFixed(2)}%`
    })
    return `polygon(0% 0%, ${pts.join(', ')}, 0% 100%)`
}

const PageTransition = ({ children }) => {
    const location = useLocation()
    const wrapRef = useRef(null)
    const fibreRef = useRef(null)
    const paperRef = useRef(null)
    const tweenRef = useRef(null)

    useEffect(() => {
        const isHome = location.pathname === '/' || location.pathname === '/home'
        if (isHome) return
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

        const wrap = wrapRef.current
        const paperEdge = makeEdge(3.2, 0)
        const fibreEdge = makeEdge(2.2, 1.6)
        const state = { p: 0 }

        const draw = () => {
            paperRef.current.style.clipPath = buildPolygon(state.p, paperEdge)
            fibreRef.current.style.clipPath = buildPolygon(state.p, fibreEdge)
        }

        tweenRef.current?.kill()
        draw()
        gsap.set(wrap, { display: 'block' })

        tweenRef.current = gsap.to(state, {
            p: 1,
            duration: 1.15,
            delay: 0.05,
            ease: 'power2.inOut',
            onUpdate: draw,
            onComplete: () => gsap.set(wrap, { display: 'none' }),
        })

        return () => tweenRef.current?.kill()
    }, [location.pathname])

    return (
        <div className="relative">
            <div
                ref={wrapRef}
                className="fixed inset-0 z-9999 hidden pointer-events-none"
                style={{ filter: 'drop-shadow(-6px 0 10px rgba(0,0,0,0.22))' }}
            >
                <div ref={fibreRef} className="absolute inset-0" style={{ background: FIBRE }} />
                <div ref={paperRef} className="absolute inset-0" style={{ background: PAPER }} />
            </div>
            {children}
        </div>
    )
}

export default PageTransition