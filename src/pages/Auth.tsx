import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { entrarComGoogle, useAuth } from '../lib/auth'
import { useSettings } from '../components/useProducts'
import { erroDoLink, traduz, validaSenha } from '../lib/errosAuth'
import { cpfValido, maskCPF, onlyDigits } from '../lib/cpf'

/** Uma caixa só para mostrar o que foi digitado nos campos de senha do formulário. */
function MostrarSenha({ ver, setVer }: { ver: boolean; setVer: (v: boolean) => void }) {
  return <label className="check"><input type="checkbox" checked={ver} onChange={(e) => setVer(e.target.checked)} /><span>Mostrar senha</span></label>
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
  const [ver, setVer] = useState(false)
  const [erro, setErro] = useState('')
  const [semConfirmar, setSemConfirmar] = useState(false)
  const [aviso, setAviso] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => { if (session) nav(volta, { replace: true }) }, [session, volta, nav])

  async function go(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setErro(''); setAviso(''); setSemConfirmar(false)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: senha })
    setBusy(false)
    if (error) { setErro(traduz(error)); setSemConfirmar(error.code === 'email_not_confirmed') }
  }

  async function reenviar() {
    setBusy(true); setErro(''); setAviso('')
    const { error } = await supabase.auth.resend({ type: 'signup', email: email.trim(), options: { emailRedirectTo: `${window.location.origin}${volta}` } })
    setBusy(false)
    if (error) return setErro(traduz(error))
    setSemConfirmar(false)
    setAviso('Enviamos um novo link de confirmação. Abra o e-mail mais recente e veja também a caixa de spam.')
  }

  return (
    <div className="wrap pad narrow app">
      <h1>Entrar</h1>
      {erroDoLink && <p className="err">{erroDoLink} Entre com seu e-mail e senha. Se ainda faltar confirmar o e-mail, você poderá pedir um novo link aqui.</p>}
      <BotaoGoogle volta={volta} />
      <form onSubmit={go}>
        <label>E-mail<input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label>Senha<input type={ver ? 'text' : 'password'} required autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} /></label>
        <MostrarSenha ver={ver} setVer={setVer} />
        {erro && <p className="err" role="alert">{erro}</p>}
        {semConfirmar && <button type="button" className="btn ghost" disabled={busy} onClick={reenviar}>Reenviar e-mail de confirmação</button>}
        {aviso && <p className="okmsg" role="status">{aviso}</p>}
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
  const [ver, setVer] = useState(false)
  const [ok, setOk] = useState(false)
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })

  async function go(e: FormEvent) {
    e.preventDefault()
    setErro('')
    if (f.nome.trim().length < 3) return setErro('Informe seu nome completo.')
    if (!cpfValido(f.cpf)) return setErro('CPF inválido.')
    const invalida = validaSenha(f.senha, f.senha2)
    if (invalida) return setErro(invalida)
    if (!termos) return setErro('Para criar a conta é preciso aceitar os Termos e a Política de Privacidade.')
    setBusy(true)
    const cpf = onlyDigits(f.cpf)
    const { data: emUso } = await supabase.rpc('cpf_em_uso', { _cpf: cpf })
    if (emUso) { setBusy(false); return setErro('Este CPF já tem cadastro. Use Entrar ou Esqueci minha senha.') }
    const { data, error } = await supabase.auth.signUp({
      email: f.email.trim(),
      password: f.senha,
      options: {
        emailRedirectTo: `${window.location.origin}${volta}`,
        data: { nome: f.nome.trim(), cpf, marketing_opt_in: mkt, aceitou_termos: true },
      },
    })
    setBusy(false)
    if (error) return setErro(traduz(error))
    // E-mail já confirmado em outra conta: o Supabase responde sem erro e não envia nada.
    if (data.user && !data.user.identities?.length) return setErro('Este e-mail já tem cadastro. Use Entrar ou Esqueci minha senha.')
    setOk(true)
  }

  if (ok)
    return (
      <div className="wrap pad narrow app">
        <h1>Quase lá!</h1>
        <p className="okmsg">Enviamos um link de confirmação para <b>{f.email}</b>. Abra o e-mail e clique no link para ativar sua conta. Se não chegar em alguns minutos, veja a caixa de spam.</p>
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
        <label>Senha<input type={ver ? 'text' : 'password'} required minLength={8} autoComplete="new-password" value={f.senha} onChange={set('senha')} /></label>
        <label>Repita a senha<input type={ver ? 'text' : 'password'} required minLength={8} autoComplete="new-password" value={f.senha2} onChange={set('senha2')} /></label>
        <MostrarSenha ver={ver} setVer={setVer} />
        <label className="check"><input type="checkbox" checked={termos} onChange={(e) => setTermos(e.target.checked)} /><span>Li e aceito os <Link to="/termos" target="_blank">Termos de uso</Link> e a <Link to="/privacidade" target="_blank">Política de Privacidade</Link>.</span></label>
        <label className="check"><input type="checkbox" checked={mkt} onChange={(e) => setMkt(e.target.checked)} /><span>Quero receber por e-mail os lançamentos de novas artes e músicas.</span></label>
        {erro && <p className="err">{erro}</p>}
        <button className="btn" disabled={busy}>{busy ? 'Criando…' : 'Criar conta'}</button>
        <p className="small">Já tem conta? <Link to={`/entrar?volta=${encodeURIComponent(volta)}`}>Entrar</Link></p>
      </form>
    </div>
  )
}

/** Pede o link de nova senha. Usado em Recuperar senha e quando o link anterior não vale mais. */
function PedirLink() {
  const [email, setEmail] = useState('')
  const [erro, setErro] = useState('')
  const [ok, setOk] = useState(false)
  const [busy, setBusy] = useState(false)
  async function go(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setErro('')
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/nova-senha` })
    setBusy(false)
    if (error) return setErro(traduz(error))
    setOk(true)
  }
  if (ok) return <p className="okmsg" role="status">Se houver uma conta com esse e-mail, você vai receber um link para criar uma nova senha. Use sempre o e-mail mais recente e veja também a caixa de spam.</p>
  return (
    <form onSubmit={go}>
      <label>E-mail<input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
      {erro && <p className="err" role="alert">{erro}</p>}
      <button className="btn" disabled={busy}>{busy ? 'Enviando…' : 'Enviar link'}</button>
    </form>
  )
}

export function RecuperarSenha() {
  return <div className="wrap pad narrow app"><h1>Recuperar senha</h1><PedirLink /></div>
}

export function NovaSenha() {
  const { session, loading } = useAuth()
  const [s1, setS1] = useState('')
  const [s2, setS2] = useState('')
  const [ver, setVer] = useState(false)
  const [erro, setErro] = useState('')
  const [feito, setFeito] = useState('')
  const [busy, setBusy] = useState(false)
  async function go(e: FormEvent) {
    e.preventDefault()
    const invalida = validaSenha(s1, s2)
    if (invalida) return setErro(invalida)
    setBusy(true); setErro('')
    const { error } = await supabase.auth.updateUser({ password: s1 })
    setBusy(false)
    // Digitou a senha que já usa: ela vale para entrar, então não é um erro.
    if (error?.code === 'same_password') return setFeito('Esta já era a sua senha e ela continua valendo. Use-a para entrar.')
    if (error) return setErro(traduz(error))
    setFeito('Senha alterada. Use a nova senha da próxima vez que entrar.')
  }
  if (loading) return <div className="wrap pad app">Carregando…</div>
  if (feito)
    return (
      <div className="wrap pad narrow app">
        <h1>Tudo certo!</h1>
        <p className="okmsg" role="status">{feito}</p>
        <p><Link className="btn" to="/minha-conta">Ir para Minha conta</Link></p>
      </div>
    )
  if (erroDoLink || !session)
    return (
      <div className="wrap pad narrow app">
        <h1>Peça um novo link</h1>
        <p>{erroDoLink || 'Para criar uma nova senha, abra o link que enviamos por e-mail.'} Informe seu e-mail para receber outro.</p>
        <PedirLink />
      </div>
    )
  return (
    <div className="wrap pad narrow app">
      <h1>Nova senha</h1>
      <p className="small">Conta: {session.user.email}. Use pelo menos 8 caracteres.</p>
      <form onSubmit={go}>
        <label>Nova senha<input type={ver ? 'text' : 'password'} required minLength={8} autoComplete="new-password" value={s1} onChange={(e) => setS1(e.target.value)} /></label>
        <label>Repita a senha<input type={ver ? 'text' : 'password'} required minLength={8} autoComplete="new-password" value={s2} onChange={(e) => setS2(e.target.value)} /></label>
        <MostrarSenha ver={ver} setVer={setVer} />
        {erro && <p className="err" role="alert">{erro}</p>}
        <button className="btn" disabled={busy}>{busy ? 'Salvando…' : 'Salvar'}</button>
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
    if (error) return setErro(/cpf_em_uso/.test(error.message) ? 'Este CPF já tem cadastro com outro e-mail. Entre com esse e-mail ou fale conosco no WhatsApp.' : traduz(error))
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
