import { supabase } from './supabase'

const LIMITE_MS = 25000

/** O pedido já foi pago, cancelado ou perdeu o cupom: não adianta tentar de novo. */
export class PedidoEncerrado extends Error {}

/** Cria a preferência no Mercado Pago (Edge Function) e devolve o endereço do pagamento. */
export const linkDePagamento = (orderId: string) => pedeLink('mp-checkout', { order_id: orderId })

/** O mesmo para quem comprou sem conta e ainda não entrou: a chave da compra identifica o pedido. */
export const linkDePagamentoVisitante = (chave: string) => pedeLink('comprar-sem-conta', { acao: 'pagamento', chave })

async function pedeLink(funcao: string, body: Record<string, string>): Promise<string> {
  let relogio: number | undefined
  const limite = new Promise<never>((_, falha) => { relogio = window.setTimeout(() => falha(new Error('Tempo esgotado')), LIMITE_MS) })
  try {
    const { data, error } = await Promise.race([supabase.functions.invoke(funcao, { body }), limite])
    if ((error?.context as Response | undefined)?.status === 409) throw new PedidoEncerrado()
    if (error || !data?.init_point) throw new Error(data?.error || error?.message || 'Falha ao iniciar o pagamento')
    return data.init_point as string
  } finally {
    window.clearTimeout(relogio)
  }
}
