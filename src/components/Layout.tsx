import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import { useCart } from '../lib/cart'
import { useAuth } from '../lib/auth'
import ArtGuard from './ArtGuard'

export default function Layout() {
  const items = useCart()
  const { session, isAdmin } = useAuth()
  const n = items.reduce((s, i) => s + i.quantity, 0)
  const { pathname, hash } = useLocation()

  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView()
    else window.scrollTo(0, 0)
  }, [pathname, hash])

  return (
    <>
      <nav className="topnav">
        <div className="wrap">
          <Link className="logo" to="/">Pina</Link>
          <div className="tabs">
            <NavLink to="/" end>Artes</NavLink>
            <NavLink to="/milena">Milena Pina</NavLink>
          </div>
          <div className="navright">
            {isAdmin && <NavLink to="/admin">Admin</NavLink>}
            <NavLink to="/carrinho" aria-label={`Carrinho, ${n} itens`}>
              Carrinho{n > 0 && <span className="badge">{n}</span>}
            </NavLink>
            <NavLink to={session ? '/minha-conta' : '/entrar'}>{session ? 'Minha conta' : 'Entrar'}</NavLink>
          </div>
        </div>
      </nav>
      <main>
        <Outlet />
      </main>
      <footer className="foot">
        <div className="wrap">
          <span>© Pina · Milena Pina</span>
          <span>
            <Link to="/termos">Termos de uso</Link> · <Link to="/privacidade">Privacidade</Link>
          </span>
        </div>
      </footer>
      <ArtGuard />
    </>
  )
}
