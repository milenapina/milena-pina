import Contato from '../components/Contato'
import { wa } from '../lib/format'
import { useTitulo } from '../lib/titulo'

const WA_AULAS = 'Olá, Milena! Tenho interesse na assessoria vocal.'

export default function AssessoriaVocal() {
  useTitulo('Assessoria Vocal')
  return (
    <>
      <header className="hero portrait">
        <div className="wrap">
          <div className="copy">
            <h1>Assessoria Vocal</h1>
            <p className="lead">Aulas de canto com Milena Pina. Técnica vocal, interpretação e cuidado com a voz, com quem vive a música no palco e na composição.</p>
            <a className="btn" href={wa(WA_AULAS)} target="_blank" rel="noopener">Quero saber mais</a>
          </div>
          <figure>
            <div className="art"><img src="/img/milena.jpg" alt="Milena Pina sorrindo, de jaqueta jeans" fetchPriority="high" /></div>
          </figure>
        </div>
      </header>

      <Contato texto="Aulas de canto e assessoria vocal." mensagem={WA_AULAS} />
    </>
  )
}
