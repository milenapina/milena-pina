// Página de rastreio conforme a transportadora do pedido. A mesma regra está em supabase/functions/order-shipped/index.ts.
// O Melhor Rastreio não tem link direto documentado: o cliente cola o código na página.
export function linkRastreio(servico: string | null, codigo: string): { url: string; colarCodigo: boolean } | null {
  const s = servico || ''
  if (/correios/i.test(s)) return { url: `https://rastreamento.correios.com.br/app/index.php?objeto=${encodeURIComponent(codigo)}`, colarCodigo: false }
  if (/jadlog|latam|azul|buslog|j&t|loggi|total express|imile/i.test(s)) return { url: 'https://melhorrastreio.com.br/', colarCodigo: true }
  return null
}
