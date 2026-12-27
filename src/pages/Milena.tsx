import { Link, Navigate, useLocation } from 'react-router-dom'
import Contato from '../components/Contato'
import { wa } from '../lib/format'
import { useTitulo } from '../lib/titulo'

// Seções que saíram desta página: links antigos com # continuam levando ao assunto certo.
const MUDARAM: Record<string, string> = { '#musica': '/musica', '#shows': '/musica#shows', '#aulas': '/assessoria-vocal' }

export default function Milena() {
  useTitulo('Milena Pina')
  const { hash } = useLocation()
  if (MUDARAM[hash]) return <Navigate to={MUDARAM[hash]} replace />
  return (
    <>
      <header className="hero portrait">
        <div className="wrap">
          <div className="copy">
            <h1>Milena Pina</h1>
            <p className="lead">Cantora, compositora, artista e professora de canto.</p>
            <div className="row">
              <a className="btn" href="#sobre">Conhecer a Milena</a>
              <a className="btn ghost" href={wa('Olá, Milena! Vim pelo site.')} target="_blank" rel="noopener">Falar no WhatsApp</a>
            </div>
          </div>
          <figure>
            <div className="art"><img src="/img/milena.jpg" alt="Milena Pina sorrindo, de jaqueta jeans" fetchPriority="high" /></div>
          </figure>
        </div>
      </header>

      <section className="sec on-vinho" id="sobre">
        <div className="wrap">
          <h2 className="visually-hidden">Sobre a Milena</h2>
          <blockquote className="statement">“Construir pontes entre o humano e o eterno.”</blockquote>
          <div className="prose-2">
            <p className="lead">Sua identidade artística nasce do encontro entre a fé cristã, a sensibilidade humana e a liberdade de expressão. Música que fala de ansiedade, vulnerabilidade, identidade e busca por sentido, sem deixar de reconhecer a complexidade das emoções humanas.</p>
            <div className="cols">
              <p>Milena Pina é cantora, compositora, artista e professora de canto. Com uma abordagem que transcende os formatos convencionais da música cristã, busca comunicar o evangelho de Jesus Cristo através da arte, explorando diferentes linguagens, sonoridades e experiências estéticas.</p>
              <p>Em suas composições, aborda questões que atravessam a existência humana, como a ansiedade, a vulnerabilidade, a identidade, a liberdade e a busca por sentido. Com o lançamento de “Inquietações”, apresenta parte de seu universo autoral, no qual a música se torna um espaço de expressão, questionamento e contemplação.</p>
              <p>Sua visão artística também se estende ao audiovisual e às artes visuais, dando origem à <Link to="/">Pina</Link>, marca criada para ampliar as possibilidades de comunicação do sagrado através da arte.</p>
              <p>Milena acredita em uma arte que não precisa estar restrita a ambientes religiosos para comunicar a fé. Mais do que produzir música, deseja construir uma trajetória que atravesse fronteiras culturais, geográficas e estéticas, levando sua arte a diferentes pessoas e lugares do mundo.</p>
            </div>
          </div>
        </div>
      </section>

      <Contato />
    </>
  )
}
