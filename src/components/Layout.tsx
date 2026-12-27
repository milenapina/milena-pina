import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import { CNPJ, RAZAO_SOCIAL } from '../lib/format'
import { useCart } from '../lib/cart'
import { useAuth } from '../lib/auth'
import { useVendasNovas } from '../lib/vendasNovas'
import ArtGuard from './ArtGuard'
import Logo from './Logo'

export default function Layout() {
  const items = useCart()
  const { session, isAdmin } = useAuth()
  const n = items.reduce((s, i) => s + i.quantity, 0)
  const novas = useVendasNovas(isAdmin)
  const { pathname, hash } = useLocation()

  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView()
    else window.scrollTo(0, 0)
  }, [pathname, hash])

  return (
    <>
      <nav className="topnav">
        <div className="wrap">
          <Link className="logo" to="/"><Logo /></Link>
          <div className="tabs">
            <NavLink to="/" end>Galeria</NavLink>
            <NavLink to="/musica">Música</NavLink>
            <NavLink to="/assessoria-vocal">Assessoria Vocal</NavLink>
            <NavLink to="/milena">Milena Pina</NavLink>
          </div>
          <div className="navright">
            {isAdmin && <NavLink to="/admin" aria-label={novas ? `Admin, ${novas} vendas novas` : undefined}>Admin{novas > 0 && <span className="badge">{novas}</span>}</NavLink>}
            <NavLink to="/carrinho" aria-label={`Carrinho, ${n} itens`}>
              Carrinho{n > 0 && <span className="badge">{n}</span>}
            </NavLink>
            <NavLink to={session ? '/minha-conta' : '/entrar'}>{session ? <span><span className="so-largo">Minha </span><span className="conta">conta</span></span> : 'Entrar'}</NavLink>
          </div>
        </div>
      </nav>
      <main>
        <Outlet />
      </main>
      <footer className="foot">
        <div className="wrap">
          <div>
            <p className="mark"><Logo /></p>
            <p>Pina é a marca de artes de Milena Pina, cantora, compositora e artista. Pagamentos pelo Mercado Pago; artes digitais entregues por e-mail e telas despachadas por nós.</p>
            <p className="small">{RAZAO_SOCIAL} · CNPJ {CNPJ}</p>
          </div>
          <nav aria-label="Rodapé">
            <Link to="/termos">Termos de uso</Link>
            <Link to="/privacidade">Privacidade</Link>
            <a href="mailto:contato@milenapina.com.br">contato@milenapina.com.br</a>
          </nav>
        </div>
      </footer>
      <ArtGuard />
    </>
  )
}
