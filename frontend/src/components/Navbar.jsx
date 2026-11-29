import { useContext, useEffect, useRef, useState } from 'react'
import { NavLink, Link, useLocation } from 'react-router-dom'
import { gsap } from 'gsap'
import { assets } from '../assets/frontend_assets/assets'
import { ShopContext } from '../context/Shop'

const LINKS = [
  { label: 'Home', to: '/' },
  { label: 'Collection', to: '/collection' },
  { label: 'About', to: '/about' },
  { label: 'Contact', to: '/contact' },
]

const iconBtn = 'relative w-9 h-9 flex items-center justify-center rounded-full hover:bg-white/10 transition-colors'
const iconImg = 'w-4 brightness-0 invert opacity-80'

const Navbar = () => {
  const [profileDropdown, setProfileDropdown] = useState(false)
  const closeTimerRef = useRef(null)
  const navRef = useRef(null)

  const location = useLocation()
  const { setShowSearch, getCartCount, navigate, token, setToken, setCartItems } = useContext(ShopContext)

  const openDropdown = () => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current)
    setProfileDropdown(true)
  }

  const closeDropdown = () => {
    closeTimerRef.current = setTimeout(() => setProfileDropdown(false), 250)
  }

  const logout = () => {
    navigate('/login')
    localStorage.removeItem('token')
    setToken('')
    setCartItems({})
    setProfileDropdown(false)
  }

  useEffect(() => {
    const ctx = gsap.context(() => {
      const play = () => gsap.from(navRef.current, { y: 90, opacity: 0, duration: 0.9, ease: 'power3.out', delay: 0.1 })
      if (window.__appReady) play()
      else window.addEventListener('app:ready', play, { once: true })
    }, navRef)
    return () => ctx.revert()
  }, [])

  return (
      <div className="fixed inset-x-0 bottom-4 sm:bottom-6 z-50 flex justify-center pointer-events-none">
        <nav
            ref={navRef}
            aria-label="Primary"
            style={{ viewTransitionName: 'site-nav' }}
            className="pointer-events-auto flex items-center gap-1 sm:gap-2 max-w-[calc(100vw-1.5rem)] rounded-full bg-charcoal/95 border border-white/10 shadow-2xl px-2 py-2 jost"
        >
          <Link
              to="/"
              viewTransition
              aria-label="Forever home"
              className="hidden sm:flex w-9 h-9 rounded-full bg-gold items-center justify-center mr-1"
          >
            <span className="playfair text-charcoal text-sm font-bold">F</span>
          </Link>

          <ul className="flex items-center gap-0.5 sm:gap-1">
            {LINKS.map(({ label, to }) => (
                <li key={to}>
                  <NavLink
                      to={to}
                      end
                      viewTransition
                      className={({ isActive }) =>
                          `relative block px-2.5 sm:px-4 py-2 rounded-full text-[10px] sm:text-[11px] uppercase tracking-[0.14em] sm:tracking-[0.2em] font-medium transition-colors ${
                              isActive ? 'bg-white/12 text-white' : 'text-white/60 hover:text-white'
                          }`
                      }
                  >
                    {({ isActive }) => (
                        <>
                          {label}
                          {isActive && (
                              <span className="absolute left-1/2 -bottom-0.5 w-1 h-1 -translate-x-1/2 rounded-full bg-gold" />
                          )}
                        </>
                    )}
                  </NavLink>
                </li>
            ))}
          </ul>

          <span className="w-px h-5 bg-white/15 mx-0.5 sm:mx-1" />

          <div className="flex items-center">
            {location.pathname === '/collection' && (
                <button onClick={() => setShowSearch(true)} aria-label="Search" className={iconBtn}>
                  <img src={assets.search_icon} className={iconImg} alt="" />
                </button>
            )}

            <div
                className="relative"
                onMouseEnter={token ? openDropdown : undefined}
                onMouseLeave={token ? closeDropdown : undefined}
            >
              <button
                  aria-label="Account"
                  onClick={() => (token ? setProfileDropdown(!profileDropdown) : navigate('/login'))}
                  className={iconBtn}
              >
                <img src={assets.profile_icon} className={iconImg} alt="" />
              </button>

              {token && profileDropdown && (
                  <div
                      className="absolute right-0 bottom-full pb-3"
                      onMouseEnter={openDropdown}
                      onMouseLeave={closeDropdown}
                  >
                    <div className="flex flex-col w-40 py-2 bg-charcoal text-ivory rounded-md shadow-xl text-xs border border-white/10">
                      <p className="px-5 py-2.5 hover:bg-charcoal-mid uppercase cursor-pointer">My Profile</p>
                      <p onClick={() => navigate('/orders')} className="px-5 py-2.5 hover:bg-charcoal-mid uppercase cursor-pointer">
                        Orders
                      </p>
                      <div className="h-px bg-charcoal-mid mx-4 my-1" />
                      <p onClick={logout} className="px-5 py-2.5 hover:bg-charcoal-mid text-gold uppercase cursor-pointer">
                        Logout
                      </p>
                    </div>
                  </div>
              )}
            </div>

            <Link to="/cart" viewTransition aria-label="Cart" className={iconBtn}>
              <img src={assets.cart_icon} className={iconImg} alt="" />
              {getCartCount() > 0 && (
                  <span className="absolute right-0 bottom-0 min-w-4 h-4 px-1 text-center leading-4 bg-gold text-charcoal rounded-full text-[9px] font-semibold">
                {getCartCount()}
              </span>
              )}
            </Link>
          </div>
        </nav>
      </div>
  )
}

export default Navbar