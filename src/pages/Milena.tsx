import { Link } from 'react-router-dom'
import Contato from '../components/Contato'
import { wa } from '../lib/format'
import { useTitulo } from '../lib/titulo'

const videos: [string, string, string][] = [
  ['Inquietações', 'CidVhz2dA-Y', 'Clipe oficial'],
  ['Um Conselho', '6fNDbVahJ4U', 'Clipe oficial'],
  ['Mesmo Sem Entender', 'OfeKnTyZJro', 'Clipe oficial'],
  ['Minha Oração', 'AhCk593rloU', 'Clipe oficial'],
  ['Diante da Cruz', 'uWf0Pn44rqM', 'Clipe oficial'],
  ['Rude Cruz', 'qLk-8Pys5bg', 'Clipe oficial'],
  ['Tudo Pertence a Ti', 'JpWKdj4BiYM', 'Music session'],
  ['O Primeiro Filho', 'wk4Pt6JnFQ4', 'Ao vivo'],
  ['Nada Vai Nos Separar (feat. Daniel Freittas)', 'z7KYeaweFcU', 'Ao vivo'],
]

export default function Milena() {
  useTitulo('Milena Pina')
  return (
    <>
      <header className="hero portrait">
        <div className="wrap">
          <div className="copy">
            <h1>Milena Pina</h1>
            <p className="lead">Cantora, compositora, artista e professora de canto.</p>
            <div className="row">
              <a className="btn" href="https://www.youtube.com/watch?v=CidVhz2dA-Y" target="_blank" rel="noopener">Ouvir “Inquietações”</a>
              <a className="btn ghost" href="#shows">Shows e eventos</a>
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

      <section className="sec-l" id="musica">
        <div className="wrap">
          <div className="headblock"><h2>Música</h2><p>Clipes, sessões e apresentações ao vivo no YouTube.</p></div>
          <div className="feat">
            <a className="cover" href="https://www.youtube.com/watch?v=CidVhz2dA-Y" target="_blank" rel="noopener" aria-label="Assistir Inquietações no YouTube">
              <img src="/img/wm-perto.jpg" alt="" draggable={false} loading="lazy" />
              <span className="play"><i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4l14 8-14 8z" /></svg></i></span>
            </a>
            <div className="text">
              <h3 className="feat-title">Inquietações</h3>
              <p>O lançamento que apresenta o universo autoral da Milena: canções sobre a inquietação da alma, o medo e o chamado para perto. A música também virou uma série de quatro pinturas.</p>
              <Link className="btn" to="/arte/box-inquietacoes">Ver as artes de “Inquietações”</Link>
              <div className="row">
                <a className="btn ghost" href="https://www.youtube.com/@MilenaPinaOficial" target="_blank" rel="noopener">Canal no YouTube</a>
                <a className="btn ghost" href="https://open.spotify.com/artist/5X6tyKMy92BmrhSJaxlmAt" target="_blank" rel="noopener">Ouvir no Spotify</a>
              </div>
            </div>
          </div>
            <ul className="index tracks">
              {videos.map(([t, id, k]) => (
                <li key={id}><a href={`https://www.youtube.com/watch?v=${id}`} target="_blank" rel="noopener"><strong>{t}</strong><span>{k}</span></a></li>
              ))}
            </ul>
        </div>
      </section>

      <section className="sec on-musgo" id="shows">
        <div className="wrap rows-wrap">
          <div className="headblock">
            <h2>Shows e eventos</h2>
            <p>A voz da Milena para momentos que pedem sensibilidade, fé e presença.</p>
            <div><a className="btn" href={wa('Olá, Milena! Quero um orçamento para um evento. Data: , Cidade: , Tipo de evento: ')} target="_blank" rel="noopener">Consultar data</a></div>
          </div>
          <ul className="rows">
            <li><h3>Casamentos</h3><p>Cerimônia, entrada da noiva e momentos especiais, com repertório escolhido junto com o casal.</p></li>
            <li><h3>Eventos corporativos</h3><p>Apresentações para encontros, confraternizações e lançamentos que querem uma experiência marcante.</p></li>
            <li><h3>Eventos públicos</h3><p>Igrejas, conferências, festivais e apresentações abertas com o repertório autoral e releituras.</p></li>
          </ul>
        </div>
      </section>

      <section className="band on-pet" id="aulas">
        <div className="wrap band-inner">
          <div className="stack">
            <h2>Aulas de canto</h2>
            <p>Técnica vocal, interpretação e cuidado com a voz, com quem vive a música no palco e na composição.</p>
          </div>
          <a className="btn" href={wa('Olá, Milena! Tenho interesse em aulas de canto.')} target="_blank" rel="noopener">Quero saber mais</a>
        </div>
      </section>

      <Contato />
    </>
  )
}
