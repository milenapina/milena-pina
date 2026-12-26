// Compra de quem ainda não tem conta: numa confirmação só, cria a conta e o pedido.
// Pública (verify_jwt = false). Não devolve sessão nem confirma o e-mail: a posse do e-mail é
// provada pelo link de criar senha que enviamos. E-mail ou CPF já cadastrado precisa entrar.
import { admin, botao, cors, dentroDoLimite, enviaEmail, esc, json, layoutEmail, origem, SITE_URL } from '../_shared/util.ts'
import { criarPagamento } from '../_shared/pagamento.ts'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const VALIDADE_CHAVE = 86400000 // o link de pagamento sem login vale 1 dia

type Db = ReturnType<typeof admin>

/** Pedido já criado com esta chave (nova tentativa depois de queda de conexão). */
async function pedidoDaChave(db: Db, chave: string) {
  const { data, error } = await db.from('orders').select('*, order_items(*)').eq('chave_visitante', chave)
    .gt('created_at', new Date(Date.now() - VALIDADE_CHAVE).toISOString()).maybeSingle()
  if (error) throw error
  return data
}

async function avisaConta(db: Db, email: string, nome: string, numero: number) {
  const { data, error } = await db.auth.admin.generateLink({ type: 'recovery', email, options: { redirectTo: `${SITE_URL()}/nova-senha` } })
  if (error || !data?.properties?.action_link) { console.error('link de senha', error); return }
  const corpo = `<p>Olá, ${esc(nome.split(/\s+/)[0])}! Recebemos o seu pedido #${numero} e criamos a sua conta com este e-mail.</p>
<p>Crie sua senha para acompanhar o pedido, baixar suas artes digitais e concluir o pagamento, se ainda faltar.</p>
<p>${botao(data.properties.action_link, 'Criar minha senha')}</p>
<p style="font-size:13px;color:#cdbfae">Se o link vencer, use <a href="${SITE_URL()}/recuperar-senha" style="color:#ee8a74">Esqueci minha senha</a> para receber outro. Se não foi você quem fez este pedido, ignore este e-mail.</p>`
  await enviaEmail(email, `Seu pedido #${numero} e sua conta na Pina`, layoutEmail('Sua conta foi criada', corpo))
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const b = await req.json()
    const db = admin()
    const quem = await origem(req)

    if (b.acao === 'cupom') {
      if (!(await dentroDoLimite(db, `cupom:${quem}`, 30))) return json({ error: 'muitas_tentativas' }, 429)
      const { data, error } = await db.rpc('conferir_cupom', { _code: String(b.cupom || ''), _items: b.itens })
      return error ? json({ error: error.message }, 400) : json(data)
    }

    const chave = String(b.chave || '')
    if (!UUID.test(chave)) return json({ error: 'dados_invalidos' }, 400)

    if (b.acao === 'pagamento') {
      if (!(await dentroDoLimite(db, `pagamento:${quem}`, 30))) return json({ error: 'muitas_tentativas' }, 429)
      const o = await pedidoDaChave(db, chave)
      if (!o) return json({ error: 'Pedido não encontrado.' }, 404)
      const r = await criarPagamento(db, o)
      return 'error' in r ? json({ error: r.error }, r.status) : json(r)
    }

    if (b.acao !== 'comprar') return json({ error: 'dados_invalidos' }, 400)
    if (await pedidoDaChave(db, chave)) return json({ ok: true })

    const nome = String(b.nome || '').trim().slice(0, 150)
    const email = String(b.email || '').trim().toLowerCase()
    const cpf = String(b.cpf || '').replace(/\D/g, '')
    if (nome.length < 3) return json({ error: 'nome_invalido' }, 400)
    if (email.length > 254 || !EMAIL.test(email)) return json({ error: 'email_invalido' }, 400)
    if (b.aceitou !== true) return json({ error: 'termos_obrigatorios' }, 400)
    const { data: cpfOk } = await db.rpc('cpf_valido', { _cpf: cpf })
    if (cpfOk !== true) return json({ error: 'cpf_invalido' }, 400)

    if (!(await dentroDoLimite(db, `conta:${quem}`, 10)) || !(await dentroDoLimite(db, 'conta', 60))) return json({ error: 'muitas_tentativas' }, 429)

    const { data: emUso, error: erroCpf } = await db.rpc('cpf_em_uso', { _cpf: cpf })
    if (erroCpf) throw erroCpf
    if (emUso) return json({ error: 'cpf_em_uso' }, 409)

    const { data: novo, error: erroConta } = await db.auth.admin.createUser({
      email, email_confirm: false, user_metadata: { nome, cpf, marketing_opt_in: false, aceitou_termos: true },
    })
    if (erroConta || !novo.user) {
      // a primeira tentativa pode ter terminado enquanto esta chegava
      if (await pedidoDaChave(db, chave)) return json({ ok: true })
      if (erroConta?.code === 'email_exists' || erroConta?.code === 'user_already_exists') return json({ error: 'email_em_uso' }, 409)
      throw erroConta
    }

    const { data: pedido, error } = await db.rpc('create_order_para', {
      _uid: novo.user.id, _items: b.itens, _shipping: b.entrega ?? null, _cupom: b.cupom || null, _chave: chave,
    })
    if (error) {
      // sem pedido não fica conta: a pessoa corrige e confirma de novo
      const { error: e2 } = await db.auth.admin.deleteUser(novo.user.id)
      if (e2) console.error('conta sem pedido não removida', novo.user.id, e2)
      return json({ error: error.message }, 400)
    }

    // O pedido já existe: falha no e-mail não pode derrubar a compra.
    try {
      const { data: o } = await db.from('orders').select('numero').eq('id', pedido).single()
      await avisaConta(db, email, nome, o!.numero)
    } catch (e) { console.error('e-mail da conta', e) }
    return json({ ok: true })
  } catch (e) {
    console.error(e)
    return json({ error: 'erro' }, 500)
  }
})
