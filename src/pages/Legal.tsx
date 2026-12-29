import { Link } from 'react-router-dom'
import { CNPJ, RAZAO_SOCIAL } from '../lib/format'

const ATUALIZADO = '28 de dezembro de 2026'

export function Termos() {
  return (
    <div className="wrap pad legal">
      <h1>Termos de uso</h1>
      <p className="small">Atualizado em {ATUALIZADO}.</p>
      <p>Este site (milenapina.com.br) é mantido por {RAZAO_SOCIAL} (CNPJ {CNPJ}) para a venda das artes da marca Pina. A loja funciona só pela internet, com atendimento por WhatsApp e e-mail. Ao criar uma conta ou fazer uma compra você concorda com estes termos.</p>
      <h2>Compras e pagamento</h2>
      <p>Os pagamentos são processados pelo Mercado Pago. O pedido só é confirmado depois que o Mercado Pago aprova o pagamento. Os preços exibidos são em reais e podem mudar sem aviso, valendo sempre o preço do momento da compra.</p>
      <h2>Artes digitais</h2>
      <p>A arte digital é entregue como arquivo em alta resolução, por e-mail e na página Minha conta, depois da aprovação do pagamento. A compra dá direito ao uso pessoal e não comercial do arquivo: imprimir para você, usar como papel de parede, presentear impresso. Não é permitido revender, redistribuir, publicar como se fosse sua, usar em produtos à venda ou em materiais comerciais sem autorização por escrito. Todos os direitos autorais continuam com Milena Pina.</p>
      <h2>Telas 15x15</h2>
      <p>As telas são impressas em canvas de borda grossa, sem moldura, e despachadas por nós. O frete é pago pelo cliente e informado antes do pagamento. O prazo de produção é informado na página da arte e no carrinho; o prazo de entrega é calculado pelo CEP na finalização da compra e começa a contar após o envio, que avisamos por e-mail com o código de rastreio.</p>
      <h2>Arrependimento e trocas</h2>
      <p>Para a tela física, você pode desistir da compra em até 7 dias após o recebimento, conforme o Código de Defesa do Consumidor (art. 49). Fale com a gente pelo WhatsApp ou e-mail. Telas com defeito ou danificadas no transporte são trocadas sem custo.</p>
      <p>A arte digital é entregue na hora, por e-mail e em Minha conta, e um arquivo entregue não tem como ser devolvido. Por isso, confira a arte e o formato antes de pagar: depois da entrega não trocamos o arquivo por outra arte. Se o arquivo vier com problema, corrigimos ou enviamos de novo sem custo.</p>
      <p>Pedidos de desistência da arte digital podem ser feitos em até 7 dias da compra, pelo mesmo WhatsApp ou e-mail, e são respondidos conforme o Código de Defesa do Consumidor. Nada nestes termos retira direitos que a lei garante a você.</p>
      <h2>Conta</h2>
      <p>Você é responsável por manter sua senha em segurança. Podemos suspender contas usadas para fraude ou para violar estes termos.</p>
      <h2>Contato</h2>
      <p>WhatsApp (19) 97813-1829 · contato@milenapina.com.br. Veja também a <Link to="/privacidade">Política de Privacidade</Link>.</p>
    </div>
  )
}

export function Privacidade() {
  return (
    <div className="wrap pad legal">
      <h1>Política de Privacidade</h1>
      <p className="small">Atualizado em {ATUALIZADO}. Em conformidade com a Lei Geral de Proteção de Dados (Lei 13.709/2018).</p>
      <h2>Quais dados coletamos</h2>
      <p>Nome, e-mail, CPF e senha (guardada de forma criptografada) no cadastro; telefone, se você informar; endereço de entrega, quando compra uma tela; o histórico dos seus pedidos; e por onde você chegou à loja (por exemplo, YouTube ou Instagram), anotado no seu navegador por 30 dias e junto do pedido quando você compra. Também registramos as páginas visitadas, os botões e links clicados, o tempo em cada página, o país e o tipo de aparelho, ligados a um número aleatório guardado no seu navegador, sem o seu nome, e-mail ou o que você digita. Esses registros de navegação são apagados depois de 6 meses. Os dados do cartão ou do Pix são informados diretamente ao Mercado Pago e não passam por nós.</p>
      <h2>Para que usamos</h2>
      <p>Para criar e proteger sua conta, processar e entregar seus pedidos, emitir a cobrança, enviar os e-mails sobre suas compras, cumprir obrigações legais, saber quais canais trazem vendas e entender como a loja é usada, para melhorá-la. Se um pedido ficar sem pagamento, enviamos um único e-mail de lembrete. O CPF é usado para identificar o comprador junto ao meio de pagamento. Os e-mails de lançamentos só são enviados se você autorizar, e você pode cancelar a qualquer momento em Minha conta.</p>
      <h2>Com quem compartilhamos</h2>
      <p>Somente com os serviços necessários para o site funcionar: Mercado Pago (pagamentos), Supabase (banco de dados e login), Resend (envio de e-mails), a hospedagem do site e a transportadora (nome e endereço, para entregar a tela). Não vendemos seus dados.</p>
      <h2>Seus direitos</h2>
      <p>Você pode pedir acesso, correção, portabilidade ou exclusão dos seus dados, e revogar consentimentos, pelo contato@milenapina.com.br. Alguns dados de pedidos precisam ser guardados pelo prazo exigido pela lei fiscal.</p>
      <h2>Segurança</h2>
      <p>Cada cliente só enxerga os próprios dados. O CPF aparece mascarado na sua conta e não é exibido a terceiros. A conexão com o site é criptografada (HTTPS).</p>
      <h2>Contato do responsável</h2>
      <p>{RAZAO_SOCIAL}, CNPJ {CNPJ}<br />contato@milenapina.com.br<br /><Link to="/termos">Termos de uso</Link></p>
    </div>
  )
}
