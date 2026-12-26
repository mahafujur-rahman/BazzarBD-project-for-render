import { useEffect, useMemo, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  Heart,
  LogOut,
  Menu,
  Package,
  Search,
  ShoppingBag,
  Store,
  UserRound,
  X,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import { useCategories, useProducts } from '../hooks/useCatalog.js'
import { useCart } from '../hooks/useCart.js'
import { getProductSearchSuggestions } from '../utils/productSearch.js'
import { developerProfile } from '../config/site.js'

export default function Navbar() {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [suggestionsOpen, setSuggestionsOpen] = useState(false)
  const [activeSuggestion, setActiveSuggestion] = useState(-1)
  const navigate = useNavigate()
  const location = useLocation()
  const { user, logout } = useAuth()
  const { data: categories = [] } = useCategories()
  const { data: catalogData } = useProducts({
    sort: 'newest',
    page: '1',
    limit: '50',
  })
  const { cart } = useCart()
  const catalogItems = useMemo(
    () => catalogData?.items || [],
    [catalogData],
  )
  const suggestions = useMemo(
    () => getProductSearchSuggestions(search, catalogItems),
    [catalogItems, search],
  )
  const cartCount = (cart?.items || []).reduce(
    (count, item) => count + item.quantity,
    0,
  )
  const accountName = user?.name || user?.email || 'My account'
  const accountInitial = accountName.trim().charAt(0).toUpperCase()
  const desktopLinkClass = ({ isActive }) =>
    `rounded-lg px-3 py-2 text-sm font-semibold transition ${
      isActive
        ? 'bg-emerald-50 text-emerald-700 shadow-sm shadow-emerald-900/5'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950'
    }`
  const mobileLinkClass = ({ isActive }) =>
    `flex items-center gap-3 rounded-xl px-3 py-2.5 font-semibold transition ${
      isActive
        ? 'bg-emerald-50 text-emerald-800'
        : 'text-slate-700 hover:bg-slate-100'
    }`

  useEffect(() => {
    if (!open) return undefined
    function closeOnEscape(event) {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [open])

  function submitSearch(event) {
    event.preventDefault()
    const query = search.trim()
    navigate(query ? `/products?q=${encodeURIComponent(query)}` : '/products')
    setSuggestionsOpen(false)
    setOpen(false)
  }

  function applySuggestion(product) {
    setSearch(product.name)
    setSuggestionsOpen(false)
    setActiveSuggestion(-1)
    navigate(`/products?q=${encodeURIComponent(product.name)}`)
    setOpen(false)
  }

  function handleSearchKeyDown(event) {
    if (event.key === 'Escape') {
      setSuggestionsOpen(false)
      setActiveSuggestion(-1)
      return
    }
    if (!suggestionsOpen || suggestions.length === 0) return
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveSuggestion((current) =>
        current < suggestions.length - 1 ? current + 1 : 0,
      )
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveSuggestion((current) =>
        current > 0 ? current - 1 : suggestions.length - 1,
      )
    } else if (event.key === 'Enter' && activeSuggestion >= 0) {
      event.preventDefault()
      applySuggestion(suggestions[activeSuggestion])
    }
  }

  function renderSuggestions(id, mobile = false) {
    if (!suggestionsOpen || !search.trim() || suggestions.length === 0) {
      return null
    }
    return (
      <div
        id={id}
        role="listbox"
        className={
          mobile
            ? 'relative mb-4 overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-lg'
            : 'absolute left-0 right-0 top-[calc(100%+0.5rem)] z-20 overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-xl shadow-slate-900/15'
        }
      >
        <p className="px-3 py-2 text-[10px] font-black uppercase tracking-[0.16em] text-emerald-600">
          Suggested products
        </p>
        {suggestions.map((product, index) => {
          const variant = product.variants?.[0]
          return (
            <button
              key={product._id}
              type="button"
              role="option"
              aria-selected={index === activeSuggestion}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => applySuggestion(product)}
              onMouseEnter={() => setActiveSuggestion(index)}
              className={`flex w-full items-center justify-between gap-4 rounded-xl px-3 py-3 text-left transition ${
                index === activeSuggestion
                  ? 'bg-emerald-50 text-emerald-900'
                  : 'text-slate-800 hover:bg-slate-50'
              }`}
            >
              <span className="min-w-0">
                <span className="block truncate font-bold">{product.name}</span>
                {product.category?.name && (
                  <span className="mt-1 block text-xs text-slate-500">
                    {product.category.name}
                  </span>
                )}
              </span>
              {variant?.price !== undefined && (
                <span className="shrink-0 text-sm font-black text-emerald-700">
                  ৳{variant.price}
                </span>
              )}
            </button>
          )
        })}
      </div>
    )
  }

  async function handleLogout() {
    try {
      await logout()
    } catch {
      // AuthContext clears the in-memory user even if logout cannot reach the API.
    } finally {
      setOpen(false)
    }
  }

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/95 shadow-sm shadow-slate-900/5 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 sm:gap-5">
        <Link
          to="/"
          className="group flex shrink-0 items-center gap-2 text-lg font-black tracking-tight text-slate-900"
        >
          <span className="grid size-9 place-items-center rounded-xl bg-emerald-600 text-white shadow-md shadow-emerald-600/20 transition-transform group-hover:-rotate-3">
            <Store size={20} />
          </span>
          <span>
            Bazaar<span className="text-emerald-600">BD</span>
          </span>
        </Link>
        <form
          onSubmit={submitSearch}
          className="relative hidden flex-1 md:flex"
          role="search"
        >
          <label htmlFor="nav-search" className="sr-only">
            Search products
          </label>
          <div className="flex w-full rounded-xl border border-slate-200 bg-slate-50/80 transition focus-within:border-emerald-500 focus-within:bg-white focus-within:ring-4 focus-within:ring-emerald-500/10">
            <input
              id="nav-search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value)
                setSuggestionsOpen(true)
                setActiveSuggestion(-1)
              }}
              onFocus={() => setSuggestionsOpen(true)}
              onBlur={() => setSuggestionsOpen(false)}
              onKeyDown={handleSearchKeyDown}
              placeholder="Search for products..."
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={suggestionsOpen && suggestions.length > 0}
              aria-controls="desktop-product-suggestions"
              className="min-w-0 flex-1 bg-transparent px-4 py-2.5 text-sm outline-none"
            />
            <button
              aria-label="Search"
              className="m-1 rounded-lg px-3 text-slate-500 transition hover:bg-emerald-50 hover:text-emerald-700"
            >
              <Search size={18} />
            </button>
          </div>
          {renderSuggestions('desktop-product-suggestions')}
        </form>
        <nav
          className="hidden items-center gap-1 md:flex"
          aria-label="Main"
        >
          <NavLink
            to="/products"
            className={({ isActive }) =>
              `rounded-lg px-3 py-2 text-sm font-semibold transition ${
                isActive
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950'
              }`
            }
          >
            Shop
          </NavLink>
          {user ? (
            <>
              <NavLink
                to="/orders"
                className={desktopLinkClass}
              >
                Orders
              </NavLink>
              <NavLink
                to="/wishlist"
                className={desktopLinkClass}
              >
                Wishlist
              </NavLink>
              <NavLink
                to="/privacy-security"
                className={({ isActive }) =>
                  `rounded-lg px-3 py-2 text-sm font-semibold transition ${
                    isActive
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950'
                  }`
                }
              >
                Privacy &amp; security
              </NavLink>
              <NavLink
                to="/account"
                aria-label={`Account for ${accountName}`}
                className={({ isActive }) =>
                  `ml-1 flex items-center gap-2 rounded-xl border py-1.5 pl-1.5 pr-3 text-sm font-bold transition ${
                    isActive
                      ? 'border-emerald-300 bg-emerald-100 text-emerald-950'
                      : 'border-emerald-100 bg-emerald-50/80 text-emerald-900 hover:border-emerald-200 hover:bg-emerald-100'
                  }`
                }
              >
                <span className="grid size-8 place-items-center overflow-hidden rounded-lg bg-emerald-600 text-xs text-white">
                  {user.avatar ? (
                    <img src={user.avatar} alt="" className="size-full object-cover" />
                  ) : accountInitial}
                </span>
                <span className="max-w-28 truncate">{accountName}</span>
              </NavLink>
              <button
                type="button"
                onClick={handleLogout}
                className="ml-1 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-semibold text-slate-500 transition hover:bg-red-50 hover:text-red-600"
              >
                <LogOut size={17} />
                <span className="sr-only xl:not-sr-only">Logout</span>
              </button>
            </>
          ) : (
            <>
              <NavLink to="/track-order" className={desktopLinkClass}>
                Track Your Order
              </NavLink>
              <NavLink
                to="/login"
                className={({ isActive }) =>
                  `ml-1 rounded-lg border px-3 py-2 text-sm font-bold transition ${
                    isActive
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                      : 'border-slate-200 text-slate-700 hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-700'
                  }`
                }
              >
                Login
              </NavLink>
              <NavLink
                to="/register"
                className={({ isActive }) =>
                  `rounded-lg px-3 py-2 text-sm font-bold shadow-sm transition ${
                    isActive
                      ? 'bg-emerald-800 text-white ring-2 ring-emerald-300'
                      : 'bg-emerald-600 text-white shadow-emerald-600/20 hover:bg-emerald-700'
                  }`
                }
              >
                Create account
              </NavLink>
            </>
          )}
          <NavLink
            to="/cart"
            className={({ isActive }) =>
              `relative ml-1 inline-flex size-10 items-center justify-center rounded-xl text-white transition ${
                isActive
                  ? 'bg-emerald-700 ring-2 ring-emerald-300'
                  : 'bg-slate-900 hover:bg-emerald-700'
              }`
            }
            aria-label={`Cart, ${cartCount} items`}
          >
            <ShoppingBag size={20} />
            {cartCount > 0 && (
              <span
                aria-hidden="true"
                className="absolute -right-1.5 -top-1.5 grid min-h-5 min-w-5 place-items-center rounded-full border-2 border-white bg-orange-500 px-1 text-[10px] font-black"
              >
                {cartCount > 99 ? '99+' : cartCount}
              </span>
            )}
          </NavLink>
        </nav>
        <button
          className="ml-auto grid size-10 place-items-center rounded-xl border border-slate-200 text-slate-700 transition hover:bg-slate-100 md:hidden"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-controls="mobile-navigation"
          aria-label={open ? 'Close menu' : 'Open menu'}
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>

      <div className="hidden border-t border-slate-100 bg-slate-50/60 md:block">
        <nav
          aria-label="Categories"
          className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-2 text-sm"
        >
          <div className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto">
            {categories.map((category) => (
              <NavLink
                key={category._id}
                to={`/products?category=${category._id}`}
                className={`whitespace-nowrap rounded-full px-3 py-1.5 transition ${
                  location.search === `?category=${category._id}`
                    ? 'bg-emerald-100 text-emerald-800 shadow-sm'
                    : 'text-slate-600 hover:bg-white hover:text-emerald-700 hover:shadow-sm'
                }`}
              >
                {category.name}
              </NavLink>
            ))}
          </div>
          {developerProfile.portfolioUrl && (
            <a
              href={developerProfile.portfolioUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 rounded-full border border-emerald-200 bg-white px-3 py-1.5 font-semibold text-emerald-800 transition hover:border-emerald-400 hover:bg-emerald-50"
            >
              About the developer
            </a>
          )}
        </nav>
      </div>

      {open && (
        <nav
          id="mobile-navigation"
          className="border-t border-slate-200 bg-white px-4 py-4 shadow-xl md:hidden"
          aria-label="Mobile"
        >
          <form
            onSubmit={submitSearch}
            className="relative mb-4 flex rounded-xl border border-slate-200 bg-slate-50"
            role="search"
          >
            <input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value)
                setSuggestionsOpen(true)
                setActiveSuggestion(-1)
              }}
              onFocus={() => setSuggestionsOpen(true)}
              onBlur={() => setSuggestionsOpen(false)}
              onKeyDown={handleSearchKeyDown}
              placeholder="Search products"
              aria-label="Search products"
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={suggestionsOpen && suggestions.length > 0}
              aria-controls="mobile-product-suggestions"
              className="min-w-0 flex-1 bg-transparent px-3 py-2.5 outline-none"
            />
            <button aria-label="Search" className="px-3">
              <Search size={18} />
            </button>
          </form>
          {renderSuggestions('mobile-product-suggestions', true)}
          <div className="grid gap-1">
            <NavLink
              to="/products"
              onClick={() => setOpen(false)}
              className={mobileLinkClass}
            >
              Shop
            </NavLink>
            {categories.map((category) => (
              <NavLink
                key={category._id}
                to={`/products?category=${category._id}`}
                onClick={() => setOpen(false)}
                className={({ isActive }) =>
                  `rounded-xl px-3 py-2 text-sm transition ${
                    location.search === `?category=${category._id}` || isActive
                      ? 'bg-emerald-50 font-semibold text-emerald-800'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`
                }
              >
                {category.name}
              </NavLink>
            ))}
            {user ? (
              <>
                <div className="my-2 flex items-center gap-3 rounded-xl bg-emerald-50 p-3">
                  <span className="grid size-10 place-items-center overflow-hidden rounded-xl bg-emerald-600 text-sm font-black text-white">
                    {user.avatar ? (
                      <img src={user.avatar} alt="" className="size-full object-cover" />
                    ) : accountInitial}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-bold text-slate-900">{accountName}</p>
                    <p className="text-xs text-emerald-700">Signed in</p>
                  </div>
                </div>
                <NavLink
                  to="/account"
                  onClick={() => setOpen(false)}
                  className={mobileLinkClass}
                >
                  <UserRound size={18} /> Account
                </NavLink>
                <NavLink
                  to="/wishlist"
                  onClick={() => setOpen(false)}
                  className={mobileLinkClass}
                >
                  <Heart size={18} /> Wishlist
                </NavLink>
                <NavLink
                  to="/orders"
                  onClick={() => setOpen(false)}
                  className={mobileLinkClass}
                >
                  <Package size={18} /> Orders
                </NavLink>
                <NavLink
                  to="/privacy-security"
                  onClick={() => setOpen(false)}
                  className={mobileLinkClass}
                >
                  <UserRound size={18} /> Privacy &amp; security
                </NavLink>
                {user.role === 'admin' && (
                  <NavLink
                    to="/admin"
                    onClick={() => setOpen(false)}
                    className={mobileLinkClass}
                  >
                    <Store size={18} /> Admin dashboard
                  </NavLink>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="mt-2 flex items-center gap-3 rounded-lg px-3 py-2.5 text-left font-semibold text-red-600 hover:bg-red-50"
                >
                  <LogOut size={18} /> Logout
                </button>
              </>
            ) : (
              <>
                <NavLink
                  to="/track-order"
                  onClick={() => setOpen(false)}
                  className={mobileLinkClass}
                >
                  Track Your Order
                </NavLink>
                <NavLink
                  to="/login"
                  onClick={() => setOpen(false)}
                  className={mobileLinkClass}
                >
                  Login
                </NavLink>
                <NavLink
                  to="/register"
                  onClick={() => setOpen(false)}
                  className={({ isActive }) =>
                    `mt-1 rounded-xl px-3 py-3 text-center font-bold transition ${
                      isActive
                        ? 'bg-emerald-800 text-white ring-2 ring-emerald-300'
                        : 'bg-emerald-600 text-white hover:bg-emerald-700'
                    }`
                  }
                >
                  Create account
                </NavLink>
              </>
            )}
            <NavLink
              to="/cart"
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                `mt-2 flex items-center justify-between rounded-xl px-4 py-3 font-bold text-white ${
                  isActive
                    ? 'bg-emerald-700 ring-2 ring-emerald-300'
                    : 'bg-slate-900'
                }`
              }
              aria-label={`Cart (${cartCount})`}
            >
              <span className="flex items-center gap-2">
                <ShoppingBag size={18} /> Cart
              </span>
              <span>{cartCount}</span>
            </NavLink>
            {developerProfile.portfolioUrl && (
              <a
                href={developerProfile.portfolioUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setOpen(false)}
                className="mt-3 block px-3 py-2 text-xs text-slate-400 transition hover:text-emerald-700"
              >
                About the developer
              </a>
            )}
          </div>
        </nav>
      )}
    </header>
  )
}
