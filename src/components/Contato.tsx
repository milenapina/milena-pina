import { wa } from '../lib/format'

export default function Contato() {
  return (
    <section className="sec on-vinho" id="contato">
      <div className="wrap">
        <div className="headblock">
          <h2>Contato</h2>
          <p>Orçamentos de artes, telas, artes personalizadas, shows e aulas.</p>
        </div>
        <ul className="contacts">
          <li><a href={wa('Olá! Vim pelo site da Pina.')} target="_blank" rel="noopener"><span>WhatsApp</span><strong>(19) 97813-1829</strong></a></li>
          <li><a href="mailto:contato@milenapina.com.br"><span>E-mail</span><strong>contato@milenapina.com.br</strong></a></li>
          <li><a href="https://www.instagram.com/sou.pina/" target="_blank" rel="noopener"><span>Instagram da Pina</span><strong>@sou.pina</strong></a></li>
          <li><a href="https://www.instagram.com/milenajpina/" target="_blank" rel="noopener"><span>Instagram da Milena</span><strong>@milenajpina</strong></a></li>
        </ul>
      </div>
    </section>
  )
}
