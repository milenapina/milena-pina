import { Link } from 'react-router-dom'
import Contato from '../components/Contato'
import { wa } from '../lib/format'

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
  return (
    <>
      <header className="hero">
        <div className="wrap">
          <div>
            <p className="tag">Cantora, compositora, artista e professora de canto</p>
            <h1>Milena <span>Pina</span></h1>
            <p>Sua identidade artística nasce do encontro entre a fé cristã, a sensibilidade humana e a liberdade de expressão. Música que fala de ansiedade, vulnerabilidade, identidade e busca por sentido, sem deixar de reconhecer a complexidade das emoções humanas.</p>
            <div className="row">
              <a className="btn" href="https://www.youtube.com/watch?v=CidVhz2dA-Y" target="_blank" rel="noopener">Ouvir “Inquietações”</a>
              <a className="btn ghost" href="#shows">Shows e eventos</a>
            </div>
          </div>
          <div className="foto"><img src="/img/milena.jpg" alt="Milena Pina sorrindo, de jaqueta jeans" /></div>
        </div>
      </header>

      <section className="sobre" id="sobre">
        <div className="wrap">
          <div>
            <h2>Sobre a Milena</h2>
            <blockquote>“Construir pontes entre o humano e o eterno.”</blockquote>
          </div>
          <div>
            <p>Milena Pina é cantora, compositora, artista e professora de canto. Com uma abordagem que transcende os formatos convencionais da música cristã, busca comunicar o evangelho de Jesus Cristo através da arte, explorando diferentes linguagens, sonoridades e experiências estéticas.</p>
            <p>Em suas composições, aborda questões que atravessam a existência humana, como a ansiedade, a vulnerabilidade, a identidade, a liberdade e a busca por sentido. Com o lançamento de “Inquietações”, apresenta parte de seu universo autoral, no qual a música se torna um espaço de expressão, questionamento e contemplação.</p>
            <p>Sua visão artística também se estende ao audiovisual e às artes visuais, dando origem à <Link to="/">Pina</Link>, marca criada para ampliar as possibilidades de comunicação do sagrado através da arte.</p>
            <p>Milena acredita em uma arte que não precisa estar restrita a ambientes religiosos para comunicar a fé. Mais do que produzir música, deseja construir uma trajetória que atravesse fronteiras culturais, geográficas e estéticas, levando sua arte a diferentes pessoas e lugares do mundo.</p>
          </div>
        </div>
      </section>

      <section className="musica" id="musica">
        <div className="wrap">
          <h2>Música</h2>
          <div className="feat">
            <a className="cover" href="https://www.youtube.com/watch?v=CidVhz2dA-Y" target="_blank" rel="noopener" aria-label="Assistir Inquietações no YouTube">
              <img src="/img/wm-perto.jpg" alt="" draggable={false} /><span className="play"><i /></span>
            </a>
            <div>
              <h3>Inquietações</h3>
              <p>O lançamento que apresenta o universo autoral da Milena: canções sobre a inquietação da alma, o medo e o chamado para perto.</p>
              <div className="row">
                <a className="btn" href="https://www.youtube.com/@MilenaPinaOficial" target="_blank" rel="noopener">Canal no YouTube</a>
                <a className="btn ghost" href="https://open.spotify.com/artist/5X6tyKMy92BmrhSJaxlmAt" target="_blank" rel="noopener">Ouvir no Spotify</a>
              </div>
            </div>
          </div>
          <div className="list">
            {videos.map(([t, id, k]) => (
              <a key={id} href={`https://www.youtube.com/watch?v=${id}`} target="_blank" rel="noopener"><b>{t}</b><span>{k}</span></a>
            ))}
          </div>
        </div>
      </section>

      <section className="shows" id="shows">
        <div className="wrap">
          <h2>Shows e eventos</h2>
          <p>A voz da Milena para momentos que pedem sensibilidade, fé e presença.</p>
          <div className="three">
            <div><h3>Casamentos</h3><p>Cerimônia, entrada da noiva e momentos especiais, com repertório escolhido junto com o casal.</p></div>
            <div><h3>Eventos corporativos</h3><p>Apresentações para encontros, confraternizações e lançamentos que querem uma experiência marcante.</p></div>
            <div><h3>Eventos públicos</h3><p>Igrejas, conferências, festivais e apresentações abertas com o repertório autoral e releituras.</p></div>
          </div>
          <a className="btn" href={wa('Olá, Milena! Quero um orçamento para um evento. Data: , Cidade: , Tipo de evento: ')} target="_blank" rel="noopener">Consultar data e orçamento</a>
        </div>
      </section>

      <section className="aulas" id="aulas">
        <div className="wrap">
          <div className="box">
            <div>
              <h2>Aulas de canto</h2>
              <p style={{ margin: 0 }}>Técnica vocal, interpretação e cuidado com a voz, com quem vive a música no palco e na composição.</p>
            </div>
            <a className="btn" href={wa('Olá, Milena! Tenho interesse em aulas de canto.')} target="_blank" rel="noopener">Quero saber mais</a>
          </div>
        </div>
      </section>

      <Contato />
    </>
  )
}
