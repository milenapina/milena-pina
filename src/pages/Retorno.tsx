import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../lib/auth'

const TXT: Record<string, { t: string; p: string }> = {
  sucesso: { t: 'Pagamento aprovado!', p: 'Obrigado pela compra. As artes digitais chegam no seu e-mail em instantes e já ficam disponíveis em Minha conta. Se você comprou uma tela, avisaremos por e-mail quando ela for enviada.' },
  pendente: { t: 'Pagamento em análise', p: 'Assim que o Mercado Pago confirmar (no Pix costuma ser na hora; no boleto, até 3 dias úteis), você recebe um e-mail e o pedido é atualizado em Minha conta.' },
  falha: { t: 'O pagamento não foi concluído', p: 'Nenhum valor foi cobrado. Seu pedido continua salvo em Minha conta e você pode tentar pagar de novo por lá.' },
}

export default function Retorno() {
  const { resultado } = useParams()
  const { session, loading } = useAuth()
  const semLogin = !loading && !session
  const x = TXT[resultado || ''] || TXT.pendente
  return (
    <div className="wrap pad narrow app">
      <h1>{x.t}</h1>
      <p>{x.p}</p>
      {semLogin && <p>Se esta foi sua primeira compra, enviamos um e-mail com o link para criar sua senha. Com ela você entra em Minha conta e vê seus pedidos e arquivos.</p>}
      <div className="row">
        <Link className="btn" to="/minha-conta">{semLogin ? 'Entrar na minha conta' : 'Ver meus pedidos'}</Link>
        <Link className="btn ghost" to="/#artes">Continuar vendo as artes</Link>
      </div>
    </div>
  )
}
