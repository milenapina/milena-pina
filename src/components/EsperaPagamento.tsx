import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { linkDePagamento, linkDePagamentoVisitante, PedidoEncerrado } from '../lib/pagar'

/** visitante: pedido de quem comprou sem conta; id é a chave da compra, não o id do pedido. */
interface Pedido { id: string; visitante?: boolean }

type Estado =
  | { fase: 'pedido' }
  | { fase: 'pagamento'; pedido: Pedido }
  | { fase: 'indo'; pedido: Pedido; url: string }
  | { fase: 'erro' | 'voltou'; pedido: Pedido }

const DEMORA_MS = 8000

const TXT: Record<Estado['fase'], { t: string; p: string }> = {
  pedido: { t: 'Registrando seu pedido', p: 'Só um instante. Não feche nem atualize esta página.' },
  pagamento: { t: 'Preparando seu pagamento', p: 'Seu pedido está salvo. Não feche nem atualize esta página.' },
  indo: { t: 'Abrindo o Mercado Pago', p: 'Você vai escolher Pix, cartão ou boleto no ambiente seguro do Mercado Pago.' },
  erro: { t: 'O pagamento não abriu', p: 'Seu pedido está salvo e esta tentativa não gerou cobrança. Tente de novo agora ou pague depois em Minha conta.' },
  voltou: { t: 'Seu pedido está salvo', p: 'Se você já pagou, a confirmação chega por e-mail. Se ainda não, continue de onde parou.' },
}
const ERRO_VISITANTE = 'Seu pedido está salvo e esta tentativa não gerou cobrança. Tente de novo agora ou use o link que enviamos por e-mail para criar sua senha e pagar depois em Minha conta.'

/**
 * Tela de espera entre o clique e a abertura do Mercado Pago.
 * Checkout: registrando() → abrir(pedido) ou abrirVisitante(chave), ou cancelar() se o pedido não for criado.
 * Minha conta: abrir(pedido) direto.
 */
export function usePagamento() {
  const [estado, setEstado] = useState<Estado | null>(null)
  const ocupado = useRef(false) // vale na hora, antes de o React redesenhar: clique duplo não cria dois pedidos

  const iniciar = useCallback(async (pedido: Pedido) => {
    ocupado.current = true
    setEstado({ fase: 'pagamento', pedido })
    try {
      const url = await (pedido.visitante ? linkDePagamentoVisitante(pedido.id) : linkDePagamento(pedido.id))
      setEstado({ fase: 'indo', pedido, url })
      window.location.assign(url)
    } catch (e) {
      if (e instanceof PedidoEncerrado) window.location.assign('/minha-conta')
      else setEstado({ fase: 'erro', pedido })
    }
  }, [])

  // Botão voltar: o navegador pode devolver a página congelada na espera.
  useEffect(() => {
    const aoVoltar = (e: PageTransitionEvent) => {
      if (e.persisted) setEstado((s) => (s && 'pedido' in s ? { fase: 'voltou', pedido: s.pedido } : s))
    }
    window.addEventListener('pageshow', aoVoltar)
    return () => window.removeEventListener('pageshow', aoVoltar)
  }, [])

  return {
    ativo: estado !== null,
    /** Mostra a espera; devolve false se já havia um pedido em andamento. */
    registrando: () => {
      if (ocupado.current) return false
      ocupado.current = true
      setEstado({ fase: 'pedido' })
      return true
    },
    cancelar: () => { ocupado.current = false; setEstado(null) },
    abrir: (id: string) => iniciar({ id }),
    abrirVisitante: (chave: string) => iniciar({ id: chave, visitante: true }),
    tela: estado && <Espera estado={estado} abrir={iniciar} />,
  }
}

function Espera({ estado, abrir }: { estado: Estado; abrir: (pedido: Pedido) => void }) {
  const caixa = useRef<HTMLDivElement>(null)
  const [demora, setDemora] = useState(false)
  const { fase } = estado
  const visitante = 'pedido' in estado && !!estado.pedido.visitante
  const parado = fase === 'erro' || fase === 'voltou'

  // O site atrás fica fora do alcance do teclado, do toque e do leitor de tela.
  useEffect(() => {
    const site = document.getElementById('root')
    const antes = document.activeElement as HTMLElement | null
    site?.setAttribute('inert', '')
    document.body.classList.add('em-espera')
    caixa.current?.focus()
    return () => {
      site?.removeAttribute('inert')
      document.body.classList.remove('em-espera')
      antes?.focus?.()
    }
  }, [])

  useEffect(() => {
    setDemora(false)
    if (parado) return
    const t = window.setTimeout(() => setDemora(true), DEMORA_MS)
    return () => window.clearTimeout(t)
  }, [fase, parado])

  return createPortal(
    <div className="espera" role="dialog" aria-modal="true" aria-labelledby="espera-t" tabIndex={-1} ref={caixa}>
      <div className="espera-in">
        {!parado && (
          <svg className="pincelada keep-motion" viewBox="0 0 240 60" aria-hidden="true">
            <path d="M12 38 C 40 8, 62 10, 70 32 S 104 54, 122 28 S 160 8, 172 32 S 206 48, 228 20" pathLength="100" />
            <path className="tinta keep-motion" d="M12 38 C 40 8, 62 10, 70 32 S 104 54, 122 28 S 160 8, 172 32 S 206 48, 228 20" pathLength="100" />
          </svg>
        )}
        <div className="espera-txt" role="status">
          <h2 id="espera-t">{TXT[fase].t}</h2>
          <p>{fase === 'erro' && visitante ? ERRO_VISITANTE : TXT[fase].p}</p>
          {demora && <p className="small">{fase === 'indo' ? 'Se a página não abrir sozinha, use o botão abaixo.' : 'Está demorando mais que o normal, mas continuamos tentando.'}</p>}
        </div>
        {demora && estado.fase === 'indo' && <a className="btn" href={estado.url}>Abrir o Mercado Pago</a>}
        {(estado.fase === 'erro' || estado.fase === 'voltou') && (
          <div className="row">
            <button type="button" className="btn" onClick={() => abrir(estado.pedido)}>{fase === 'erro' ? 'Tentar de novo' : 'Continuar para o pagamento'}</button>
            {!visitante && <a className="btn ghost" href="/minha-conta">Ver meus pedidos</a>}
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}
