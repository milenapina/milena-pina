import { supabase } from './supabase'

const LIMITE_MS = 25000

/** O pedido já foi pago, cancelado ou perdeu o cupom: não adianta tentar de novo. */
export class PedidoEncerrado extends Error {}

/** Cria a preferência no Mercado Pago (Edge Function) e devolve o endereço do pagamento. */
export async function linkDePagamento(orderId: string): Promise<string> {
  let relogio: number | undefined
  const limite = new Promise<never>((_, falha) => { relogio = window.setTimeout(() => falha(new Error('Tempo esgotado')), LIMITE_MS) })
  try {
    const { data, error } = await Promise.race([supabase.functions.invoke('mp-checkout', { body: { order_id: orderId } }), limite])
    if ((error?.context as Response | undefined)?.status === 409) throw new PedidoEncerrado()
    if (error || !data?.init_point) throw new Error(data?.error || error?.message || 'Falha ao iniciar o pagamento')
    return data.init_point as string
  } finally {
    window.clearTimeout(relogio)
  }
}
