import { wa } from '../lib/format'

interface Props { texto?: string; mensagem?: string }

/** Cada página diz do que trata o contato e já abre o WhatsApp no assunto. */
export default function Contato({ texto = 'Orçamentos de artes, telas, artes personalizadas, shows e aulas.', mensagem = 'Olá! Vim pelo site da Pina.' }: Props) {
  return (
    <section className="sec on-vinho" id="contato">
      <div className="wrap">
        <div className="headblock">
          <h2>Contato</h2>
          <p>{texto}</p>
        </div>
        <ul className="contacts">
          <li><a href={wa(mensagem)} target="_blank" rel="noopener"><span>WhatsApp</span><strong>(19) 97813-1829</strong></a></li>
          <li><a href="mailto:contato@milenapina.com.br"><span>E-mail</span><strong>contato@milenapina.com.br</strong></a></li>
          <li><a href="https://www.instagram.com/sou.pina/" target="_blank" rel="noopener"><span>Instagram da Pina</span><strong>@sou.pina</strong></a></li>
          <li><a href="https://www.instagram.com/milenajpina/" target="_blank" rel="noopener"><span>Instagram da Milena</span><strong>@milenajpina</strong></a></li>
        </ul>
      </div>
    </section>
  )
}
