import { supabase } from './supabase'

/** Cria a preferência no Mercado Pago (Edge Function) e redireciona o cliente. */
export async function pagarPedido(orderId: string) {
  const { data, error } = await supabase.functions.invoke('mp-checkout', { body: { order_id: orderId } })
  if (error || !data?.init_point) throw new Error(data?.error || error?.message || 'Falha ao iniciar o pagamento')
  window.location.href = data.init_point as string
}
