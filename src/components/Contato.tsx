import { wa } from '../lib/format'

export default function Contato() {
  return (
    <section className="contato" id="contato">
      <div className="wrap">
        <h2>Contato</h2>
        <p>Orçamentos de artes, telas, artes personalizadas, shows e aulas.</p>
        <div className="cgrid">
          <a href={wa('Olá! Vim pelo site da Pina.')} target="_blank" rel="noopener"><small>WhatsApp</small><strong>(19) 97813-1829</strong></a>
          <a href="mailto:contato@milenapina.com.br"><small>E-mail</small><strong>contato@milenapina.com.br</strong></a>
          <a href="https://www.instagram.com/sou.pina/" target="_blank" rel="noopener"><small>Instagram da Pina</small><strong>@sou.pina</strong></a>
          <a href="https://www.instagram.com/milenajpina/" target="_blank" rel="noopener"><small>Instagram da Milena</small><strong>@milenajpina</strong></a>
        </div>
      </div>
    </section>
  )
}
