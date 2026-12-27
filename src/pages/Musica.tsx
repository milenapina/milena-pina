import { Link } from 'react-router-dom'
import Contato from '../components/Contato'
import { wa } from '../lib/format'
import { useTitulo } from '../lib/titulo'

const INQUIETACOES = 'https://www.youtube.com/watch?v=CidVhz2dA-Y'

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

export default function Musica() {
  useTitulo('Música')
  return (
    <>
      <header className="hero">
        <div className="wrap">
          <div className="copy">
            <h1>Música</h1>
            <p className="lead">“Inquietações” apresenta o universo autoral da Milena: canções sobre a inquietação da alma, o medo e o chamado para perto.</p>
            <div className="row">
              <a className="btn" href={INQUIETACOES} target="_blank" rel="noopener">Ouvir “Inquietações”</a>
              <a className="btn ghost" href="#shows">Shows e eventos</a>
            </div>
          </div>
          <div className="feat">
            <a className="cover" href={INQUIETACOES} target="_blank" rel="noopener" aria-label="Assistir Inquietações no YouTube">
              <img src="/img/wm-perto.jpg" alt="" draggable={false} fetchPriority="high" />
              <span className="play"><i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4l14 8-14 8z" /></svg></i></span>
            </a>
          </div>
        </div>
      </header>

      <section className="sec on-creme" id="clipes">
        <div className="wrap">
          <div className="headblock">
            <h2>Clipes e apresentações</h2>
            <p>Clipes, sessões e apresentações ao vivo no YouTube.</p>
            <div className="row">
              <a className="btn ghost" href="https://www.youtube.com/@MilenaPinaOficial" target="_blank" rel="noopener">Canal no YouTube</a>
              <a className="btn ghost" href="https://open.spotify.com/artist/5X6tyKMy92BmrhSJaxlmAt" target="_blank" rel="noopener">Ouvir no Spotify</a>
            </div>
          </div>
          <ul className="index tracks">
            {videos.map(([t, id, k]) => (
              <li key={id}><a href={`https://www.youtube.com/watch?v=${id}`} target="_blank" rel="noopener"><strong>{t}</strong><span>{k}</span></a></li>
            ))}
          </ul>
        </div>
      </section>

      <section className="sec on-lilas" id="shows">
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

      <section className="band on-azul" id="serie">
        <div className="wrap band-inner">
          <div className="stack">
            <h2>A música que virou arte</h2>
            <p>“Inquietações” também é uma série de quatro pinturas.</p>
          </div>
          <Link className="btn" to="/arte/box-inquietacoes">Ver as artes de “Inquietações”</Link>
        </div>
      </section>

      <Contato texto="Shows, casamentos e eventos." mensagem="Olá, Milena! Vim pela página de música do site." />
    </>
  )
}
