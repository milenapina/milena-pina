import { Link, useNavigate } from 'react-router-dom'
import Art from '../components/Art'
import { cart, itemKey, useCart } from '../lib/cart'
import { brl } from '../lib/format'
import { nomeVariacao } from '../lib/variacoes'
import { useSettings } from '../components/useProducts'

export default function Carrinho() {
  const items = useCart()
  const nav = useNavigate()
  const settings = useSettings()
  const subtotal = items.reduce((s, i) => s + i.unit_price_cents * i.quantity, 0)
  const temTela = items.some((i) => i.format === 'tela')

  if (!items.length)
    return (
      <div className="wrap pad app">
        <h1>Carrinho</h1>
        <p>Seu carrinho está vazio.</p>
        <Link className="btn" to="/#artes">Ver as artes</Link>
      </div>
    )

  return (
    <div className="wrap pad app">
      <h1>Carrinho</h1>
      <div className="checkout">
        <div className="items">
          {items.map((i) => (
            <div className="item" key={itemKey(i)}>
              <Art src={i.image} alt={i.title} />
              <div>
                <Link to={`/arte/${i.slug}`}><strong>{i.title}</strong></Link>
                <div className="small">{nomeVariacao(i)}{i.format === 'digital' ? ' (arquivo)' : ''} · {brl(i.unit_price_cents)}</div>
                <button className="link small" onClick={() => cart.remove(itemKey(i))}>Remover</button>
              </div>
              {i.format === 'tela' ? (
                <div className="qty" aria-label="Quantidade">
                  <button onClick={() => cart.setQty(itemKey(i), i.quantity - 1)} aria-label="Diminuir">−</button>
                  <span>{i.quantity}</span>
                  <button onClick={() => cart.setQty(itemKey(i), i.quantity + 1)} aria-label="Aumentar">+</button>
                </div>
              ) : <span className="small">1 un.</span>}
            </div>
          ))}
        </div>
        <div className="panel">
          <div className="totais">
            <div><span>Subtotal</span><span>{brl(subtotal)}</span></div>
            {temTela && <div><span>Frete</span><span>calculado pelo CEP</span></div>}
            <div className="t"><span>Total</span><span>{brl(subtotal)}{temTela ? ' + frete' : ''}</span></div>
          </div>
          {temTela && <p className="small">{settings.prazo_producao} O prazo de entrega é calculado pelo CEP na próxima etapa.</p>}
          <button className="btn full" onClick={() => nav('/checkout')}>Finalizar compra</button>
          <p className="small">Tem cupom? Entre na sua conta e aplique na próxima etapa. Pagamento por Pix, cartão ou boleto pelo Mercado Pago.</p>
        </div>
      </div>
    </div>
  )
}
