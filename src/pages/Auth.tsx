import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { entrarComGoogle, useAuth } from '../lib/auth'
import { useSettings } from '../components/useProducts'
import { cpfValido, maskCPF, onlyDigits } from '../lib/cpf'

function traduz(msg: string) {
  if (/Invalid login credentials/i.test(msg)) return 'E-mail ou senha incorretos.'
  if (/Email not confirmed/i.test(msg)) return 'Confirme seu e-mail pelo link que enviamos antes de entrar.'
  if (/already registered|already exists/i.test(msg)) return 'Este e-mail já tem cadastro. Use Entrar ou Esqueci minha senha.'
  if (/Password should be/i.test(msg)) return 'A senha precisa ter pelo menos 8 caracteres.'
  if (/rate limit/i.test(msg)) return 'Muitas tentativas. Aguarde alguns minutos e tente de novo.'
  if (/cpf/i.test(msg)) return 'CPF inválido ou já cadastrado.'
  return 'Algo deu errado. Tente novamente.'
}

/** Botão "Continuar com Google": só aparece quando o admin liga login_google nas configurações. */
function BotaoGoogle({ volta }: { volta: string }) {
  const cfg = useSettings()
  const [erro, setErro] = useState('')
  if (cfg.login_google !== 'true') return null
  return (
    <div className="oauth">
      <button type="button" className="btn ghost" onClick={async () => {
        setErro('')
        const { error } = await entrarComGoogle(volta)
        if (error) setErro('Não foi possível entrar com o Google agora. Use e-mail e senha.')
      }}>Continuar com Google</button>
      {erro && <p className="err">{erro}</p>}
      <p className="small sep">ou com e-mail</p>
    </div>
  )
}

export function Entrar() {
  const [q] = useSearchParams()
  const volta = q.get('volta') || '/minha-conta'
  const nav = useNavigate()
  const { session } = useAuth()
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => { if (session) nav(volta, { replace: true }) }, [session, volta, nav])

  async function go(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setErro('')
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: senha })
    setBusy(false)
    if (error) setErro(traduz(error.message))
  }

  return (
    <div className="wrap pad narrow app">
      <h1>Entrar</h1>
      <BotaoGoogle volta={volta} />
      <form onSubmit={go}>
        <label>E-mail<input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label>Senha<input type="password" required autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} /></label>
        {erro && <p className="err">{erro}</p>}
        <button className="btn" disabled={busy}>{busy ? 'Entrando…' : 'Entrar'}</button>
        <p className="small">
          <Link to="/recuperar-senha">Esqueci minha senha</Link> · Ainda não tem conta? <Link to={`/cadastro?volta=${encodeURIComponent(volta)}`}>Cadastre-se</Link>
        </p>
      </form>
    </div>
  )
}

export function Cadastro() {
  const [q] = useSearchParams()
  const volta = q.get('volta') || '/minha-conta'
  const [f, setF] = useState({ nome: '', email: '', cpf: '', senha: '', senha2: '' })
  const [termos, setTermos] = useState(false)
  const [mkt, setMkt] = useState(true)
  const [erro, setErro] = useState('')
  const [ok, setOk] = useState(false)
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })

  async function go(e: FormEvent) {
    e.preventDefault()
    setErro('')
    if (f.nome.trim().length < 3) return setErro('Informe seu nome completo.')
    if (!cpfValido(f.cpf)) return setErro('CPF inválido.')
    if (f.senha.length < 8) return setErro('A senha precisa ter pelo menos 8 caracteres.')
    if (f.senha !== f.senha2) return setErro('As senhas não conferem.')
    if (!termos) return setErro('Para criar a conta é preciso aceitar os Termos e a Política de Privacidade.')
    setBusy(true)
    const cpf = onlyDigits(f.cpf)
    const { data: emUso } = await supabase.rpc('cpf_em_uso', { _cpf: cpf })
    if (emUso) { setBusy(false); return setErro('Este CPF já tem cadastro. Use Entrar ou Esqueci minha senha.') }
    const { error } = await supabase.auth.signUp({
      email: f.email.trim(),
      password: f.senha,
      options: {
        emailRedirectTo: `${window.location.origin}${volta}`,
        data: { nome: f.nome.trim(), cpf, marketing_opt_in: mkt, aceitou_termos: true },
      },
    })
    setBusy(false)
    if (error) return setErro(traduz(error.message))
    setOk(true)
  }

  if (ok)
    return (
      <div className="wrap pad narrow app">
        <h1>Quase lá!</h1>
        <p className="okmsg">Enviamos um link de confirmação para <b>{f.email}</b>. Abra o e-mail e clique no link para ativar sua conta.</p>
      </div>
    )

  return (
    <div className="wrap pad narrow app">
      <h1>Criar conta</h1>
      <p className="small">Com a conta você acompanha seus pedidos, baixa suas artes digitais e compra de novo com facilidade.</p>
      <BotaoGoogle volta={volta} />
      <form onSubmit={go}>
        <label>Nome completo<input required autoComplete="name" value={f.nome} onChange={set('nome')} /></label>
        <label>E-mail<input type="email" required autoComplete="email" value={f.email} onChange={set('email')} /></label>
        <label>CPF<input required inputMode="numeric" value={f.cpf} onChange={(e) => setF({ ...f, cpf: maskCPF(e.target.value) })} placeholder="000.000.000-00" /></label>
        <span className="small">Usamos o CPF para emitir o pagamento e identificar seus pedidos. Ele não aparece para ninguém além de você.</span>
        <label>Senha<input type="password" required minLength={8} autoComplete="new-password" value={f.senha} onChange={set('senha')} /></label>
        <label>Repita a senha<input type="password" required minLength={8} autoComplete="new-password" value={f.senha2} onChange={set('senha2')} /></label>
        <label className="check"><input type="checkbox" checked={termos} onChange={(e) => setTermos(e.target.checked)} /><span>Li e aceito os <Link to="/termos" target="_blank">Termos de uso</Link> e a <Link to="/privacidade" target="_blank">Política de Privacidade</Link>.</span></label>
        <label className="check"><input type="checkbox" checked={mkt} onChange={(e) => setMkt(e.target.checked)} /><span>Quero receber por e-mail os lançamentos de novas artes e músicas.</span></label>
        {erro && <p className="err">{erro}</p>}
        <button className="btn" disabled={busy}>{busy ? 'Criando…' : 'Criar conta'}</button>
        <p className="small">Já tem conta? <Link to={`/entrar?volta=${encodeURIComponent(volta)}`}>Entrar</Link></p>
      </form>
    </div>
  )
}

export function RecuperarSenha() {
  const [email, setEmail] = useState('')
  const [ok, setOk] = useState(false)
  const [busy, setBusy] = useState(false)
  async function go(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/nova-senha` })
    setBusy(false); setOk(true)
  }
  return (
    <div className="wrap pad narrow app">
      <h1>Recuperar senha</h1>
      {ok ? <p className="okmsg">Se houver uma conta com esse e-mail, você vai receber um link para criar uma nova senha.</p> : (
        <form onSubmit={go}>
          <label>E-mail<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          <button className="btn" disabled={busy}>Enviar link</button>
        </form>
      )}
    </div>
  )
}

export function NovaSenha() {
  const nav = useNavigate()
  const { session, loading } = useAuth()
  const [s1, setS1] = useState('')
  const [s2, setS2] = useState('')
  const [erro, setErro] = useState('')
  async function go(e: FormEvent) {
    e.preventDefault()
    if (s1.length < 8) return setErro('A senha precisa ter pelo menos 8 caracteres.')
    if (s1 !== s2) return setErro('As senhas não conferem.')
    const { error } = await supabase.auth.updateUser({ password: s1 })
    if (error) return setErro(traduz(error.message))
    nav('/minha-conta')
  }
  if (loading) return <div className="wrap pad app">Carregando…</div>
  if (!session) return <div className="wrap pad narrow app"><h1>Link expirado</h1><p>Peça um novo link em <Link to="/recuperar-senha">Recuperar senha</Link>.</p></div>
  return (
    <div className="wrap pad narrow app">
      <h1>Nova senha</h1>
      <form onSubmit={go}>
        <label>Nova senha<input type="password" required minLength={8} autoComplete="new-password" value={s1} onChange={(e) => setS1(e.target.value)} /></label>
        <label>Repita a senha<input type="password" required minLength={8} autoComplete="new-password" value={s2} onChange={(e) => setS2(e.target.value)} /></label>
        {erro && <p className="err">{erro}</p>}
        <button className="btn">Salvar</button>
      </form>
    </div>
  )
}

/** Quem entrou pelo Google completa nome, CPF e o aceite dos termos antes de comprar. */
export function CompletarCadastro() {
  const [q] = useSearchParams()
  const volta = q.get('volta') || '/minha-conta'
  const nav = useNavigate()
  const { session, loading, incompleto, recarregarPerfil } = useAuth()
  const [f, setF] = useState({ nome: '', cpf: '' })
  const [termos, setTermos] = useState(false)
  const [mkt, setMkt] = useState(true)
  const [erro, setErro] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (loading) return
    if (!session) { nav(`/entrar?volta=${encodeURIComponent(volta)}`, { replace: true }); return }
    if (!incompleto) { nav(volta, { replace: true }); return }
    const m = session.user.user_metadata || {}
    setF((x) => ({ ...x, nome: x.nome || m.full_name || m.name || '' }))
  }, [loading, session, incompleto, volta, nav])

  async function go(e: FormEvent) {
    e.preventDefault()
    setErro('')
    if (f.nome.trim().length < 3) return setErro('Informe seu nome completo.')
    if (!cpfValido(f.cpf)) return setErro('CPF inválido.')
    if (!termos) return setErro('Para continuar é preciso aceitar os Termos e a Política de Privacidade.')
    setBusy(true)
    const { error } = await supabase.rpc('completar_cadastro', { _nome: f.nome.trim(), _cpf: onlyDigits(f.cpf), _marketing: mkt, _aceitou: true })
    setBusy(false)
    if (error) return setErro(/cpf_em_uso/.test(error.message) ? 'Este CPF já tem cadastro com outro e-mail. Entre com esse e-mail ou fale conosco no WhatsApp.' : traduz(error.message))
    recarregarPerfil()
  }

  if (loading || !session) return <div className="wrap pad app">Carregando…</div>
  return (
    <div className="wrap pad narrow app">
      <h1>Complete seu cadastro</h1>
      <p className="small">Falta pouco. Precisamos do seu CPF para emitir o pagamento e identificar seus pedidos. Ele não aparece para ninguém além de você.</p>
      <form onSubmit={go}>
        <label>Nome completo<input required autoComplete="name" value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} /></label>
        <label>CPF<input required inputMode="numeric" value={f.cpf} onChange={(e) => setF({ ...f, cpf: maskCPF(e.target.value) })} placeholder="000.000.000-00" /></label>
        <label className="check"><input type="checkbox" checked={termos} onChange={(e) => setTermos(e.target.checked)} /><span>Li e aceito os <Link to="/termos" target="_blank">Termos de uso</Link> e a <Link to="/privacidade" target="_blank">Política de Privacidade</Link>.</span></label>
        <label className="check"><input type="checkbox" checked={mkt} onChange={(e) => setMkt(e.target.checked)} /><span>Quero receber por e-mail os lançamentos de novas artes e músicas.</span></label>
        {erro && <p className="err">{erro}</p>}
        <button className="btn" disabled={busy}>{busy ? 'Salvando…' : 'Continuar'}</button>
      </form>
    </div>
  )
}
