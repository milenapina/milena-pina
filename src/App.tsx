import { useEffect, useRef } from 'react'
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import Layout from './components/Layout'
import RequireAuth from './components/RequireAuth'
import { useAuth } from './lib/auth'
import { useNavegacao } from './lib/navegacao'
import { erroDoLink, linkDeRecuperacao } from './lib/errosAuth'
import Pina from './pages/Pina'
import Milena from './pages/Milena'
import Musica from './pages/Musica'
import AssessoriaVocal from './pages/AssessoriaVocal'
import Arte from './pages/Arte'
import Carrinho from './pages/Carrinho'
import Checkout from './pages/Checkout'
import { Entrar, Cadastro, CompletarCadastro, RecuperarSenha, NovaSenha } from './pages/Auth'
import MinhaConta from './pages/MinhaConta'
import Retorno from './pages/Retorno'
import Admin from './pages/Admin'
import { Termos, Privacidade } from './pages/Legal'
import NotFound from './pages/NotFound'

/** Leva quem abriu um link do e-mail à tela certa, mesmo que o link caia em outra página do site. */
function useLinkDoEmail() {
  const { loading } = useAuth()
  const nav = useNavigate()
  const feito = useRef(false) // só na abertura da página, não a cada navegação
  useEffect(() => {
    if (loading || feito.current) return // enquanto carrega, o Supabase ainda está lendo o endereço
    feito.current = true
    const { pathname } = window.location
    if (pathname === '/nova-senha' || pathname === '/entrar') return
    if (linkDeRecuperacao) nav('/nova-senha', { replace: true })
    else if (erroDoLink) nav(`/entrar?volta=${encodeURIComponent(pathname === '/' ? '/minha-conta' : pathname)}`, { replace: true })
  }, [loading, nav])
}

export default function App() {
  useLinkDoEmail()
  useNavegacao()
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Pina />} />
        <Route path="galeria" element={<Navigate to="/" replace />} />
        <Route path="musica" element={<Musica />} />
        <Route path="assessoria-vocal" element={<AssessoriaVocal />} />
        <Route path="milena" element={<Milena />} />
        {/* endereço curto para a descrição dos vídeos; a origem (YouTube) é marcada em lib/origem.ts */}
        <Route path="inquietacoes" element={<Navigate to="/arte/box-inquietacoes" replace />} />
        <Route path="arte/:slug" element={<Arte />} />
        <Route path="carrinho" element={<Carrinho />} />
        <Route path="checkout" element={<RequireAuth visitante><Checkout /></RequireAuth>} />
        <Route path="entrar" element={<Entrar />} />
        <Route path="cadastro" element={<Cadastro />} />
        <Route path="completar-cadastro" element={<CompletarCadastro />} />
        <Route path="recuperar-senha" element={<RecuperarSenha />} />
        <Route path="nova-senha" element={<NovaSenha />} />
        <Route path="minha-conta" element={<RequireAuth><MinhaConta /></RequireAuth>} />
        <Route path="pedido/:resultado" element={<Retorno />} />
        <Route path="admin" element={<RequireAuth admin><Admin /></RequireAuth>} />
        <Route path="termos" element={<Termos />} />
        <Route path="privacidade" element={<Privacidade />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
