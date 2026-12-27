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
            <p className="lead">Aulas de canto online e personalizadas com Milena Pina. Técnica vocal, interpretação e cuidado com a voz, com quem vive a música no palco e na composição.</p>
            <a className="btn" href={wa(WA_AULAS)} target="_blank" rel="noopener">Quero saber mais</a>
          </div>
          <figure>
            <div className="art"><img src="/img/milena.jpg" alt="Milena Pina sorrindo, de jaqueta jeans" fetchPriority="high" /></div>
          </figure>
        </div>
      </header>

      <section className="sec on-musgo" id="aulas">
        <div className="wrap rows-wrap">
          <div className="headblock">
            <h2>Como são as aulas</h2>
            <p>Cada aula é preparada conforme a necessidade do aluno.</p>
            <div><a className="btn" href={wa(WA_AULAS)} target="_blank" rel="noopener">Consultar condições</a></div>
          </div>
          <ul className="rows">
            <li><h3>Para quem é</h3><p>Para quem quer aperfeiçoar o canto, as técnicas e a qualidade vocal, e para quem já atua cantando e quer aprimorar o que faz hoje.</p></li>
            <li><h3>Personalizadas</h3><p>As aulas são diferentes para cada tipo de aluno e seguem o que cada um precisa desenvolver.</p></li>
            <li><h3>Online</h3><p>As aulas acontecem a distância, pela internet.</p></li>
            <li><h3>Condições</h3><p>Valores e condições são informados pelo contato.</p></li>
          </ul>
        </div>
      </section>

      <Contato texto="Aulas de canto e assessoria vocal." mensagem={WA_AULAS} />
    </>
  )
}
