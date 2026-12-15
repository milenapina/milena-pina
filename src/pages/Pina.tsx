import { Link } from 'react-router-dom'
import { useState } from 'react'
import Art from '../components/Art'
import Contato from '../components/Contato'
import { useProducts, useSettings } from '../components/useProducts'
import { brl, wa } from '../lib/format'
import type { Product } from '../lib/supabase'

function Card({ p }: { p: Product }) {
  const [tela, setTela] = useState(true)
  return (
    <article className="card">
      <div className="im">
        <Link to={`/arte/${p.slug}`} aria-label={p.title}>
          <Art src={tela ? p.mockup_image_url : p.art_image_url} alt={p.title} />
        </Link>
        <button className="tg" type="button" onClick={() => setTela(!tela)}>
          {tela ? 'Ver arte digital' : 'Ver na tela 15x15'}
        </button>
      </div>
      <div className="b">
        <h3>{p.title}</h3>
        <div className="price">
          {p.price_digital_cents ? <>Digital {brl(p.price_digital_cents)}</> : 'Digital em breve'}
          {' · '}
          {p.price_tela_cents ? <>Tela {brl(p.price_tela_cents)}</> : 'Tela em breve'}
        </div>
        <Link className="btn" to={`/arte/${p.slug}`}>Quero esta arte</Link>
      </div>
    </article>
  )
}

export default function Pina() {
  const { list, erro } = useProducts()
  const settings = useSettings()
  return (
    <>
      <header className="hero tela-hero">
        <div className="wrap">
          <div>
            <p className="tag">Arte autoral · digital e em tela</p>
            <h1>Pina</h1>
            <p>A Pina existe para comunicar o eterno através da arte, sem limitar suas formas de expressão. Pinturas digitais com palavras que acalmam, confrontam e chamam para perto, disponíveis em arquivo digital ou em tela 15x15 de borda grossa.</p>
            <div className="row">
              <a className="btn" href="#artes">Ver as artes</a>
              <a className="btn ghost" href={wa('Olá! Quero conversar sobre uma arte personalizada da Pina.')} target="_blank" rel="noopener">Arte personalizada</a>
            </div>
          </div>
          <Art src="/img/wm-tela-aquieta.jpg" alt="Tela 15x15 com a arte Aquieta meu coração" className="hero-art" />
        </div>
      </header>

      <section className="sobre" id="sobre-pina">
        <div className="wrap">
          <div>
            <h2>Sobre a Pina</h2>
            <blockquote>“Comunicar o eterno através da arte.”</blockquote>
            <img className="autora" src="/img/milena-tela.jpg" alt="Milena Pina segurando uma de suas telas pintadas à mão" />
          </div>
          <div>
            <p>A Pina é uma marca artística e criativa idealizada pela cantora e artista Milena Pina, que nasce do desejo de comunicar o evangelho de Jesus Cristo através das mais diversas expressões da arte.</p>
            <p>Concebida como uma extensão de seu universo artístico, a Pina busca materializar o sagrado por meio de criações autorais, artes visuais, design e objetos que carregam significado e identidade.</p>
            <p>Mais do que uma marca de produtos, a Pina pretende ser um espaço de expressão, contemplação e liberdade criativa, onde a arte não precisa se limitar às convenções do meio cristão para comunicar aquilo que é eterno. Sua visão é também acolher outros artistas, promovendo colaborações, exposições e experiências que aproximem a arte, a fé e a vida cotidiana.</p>
          </div>
        </div>
      </section>

      <section className="pina" id="artes">
        <div className="wrap">
          <h2>Artes</h2>
          <p>Cada arte está disponível em versão digital (arquivo em alta resolução, enviado por e-mail logo após a confirmação do pagamento) ou impressa em tela 15x15 cm de borda grossa, sem moldura.</p>
          {erro && <p className="small">Não foi possível carregar as artes agora. Tente novamente em instantes.</p>}
          <div className="grid">
            {list === null ? <p className="small">Carregando…</p> : list.map((p) => <Card key={p.id} p={p} />)}
          </div>
        </div>
      </section>

      <section className="pina" id="tela" style={{ paddingTop: 0 }}>
        <div className="wrap spec">
          <Art src="/img/wm-tela-olhos.jpg" alt="Tela Tirando os meus olhos de ti, mostrando a borda grossa" />
          <div>
            <h2>A tela 15x15</h2>
            <ul>
              <li>Impressão em canvas, 15 x 15 cm</li>
              <li>Chassi de borda grossa, com a arte envolvendo as laterais</li>
              <li>Sem moldura: a própria espessura da tela dá o acabamento</li>
              <li>Fica bonita na parede, na estante ou apoiada na mesa</li>
            </ul>
            <p className="small">{settings.prazo_producao || 'Prazo de produção informado no checkout.'} Frete calculado no checkout e pago pelo cliente.</p>
          </div>
        </div>
      </section>

      <section className="custom" id="personalizada">
        <div className="wrap">
          <div className="box">
            <div>
              <h2>Arte personalizada</h2>
              <p>Uma frase, um versículo, uma canção ou um momento seu transformado em pintura. Cada peça é feita sob orçamento e com alinhamento prévio, para que a arte carregue de verdade o que você quer guardar.</p>
              <a className="btn" href={wa('Olá! Quero conversar sobre uma arte personalizada da Pina.')} target="_blank" rel="noopener">Pedir orçamento</a>
            </div>
            <ol className="steps">
              <li><b>1</b><div><strong>Conversa</strong><br /><span className="small">Você conta a ideia, a frase e para quem é.</span></div></li>
              <li><b>2</b><div><strong>Orçamento</strong><br /><span className="small">Formato (digital ou tela), prazo e valor combinados antes de começar.</span></div></li>
              <li><b>3</b><div><strong>Criação</strong><br /><span className="small">A arte é pintada e os detalhes alinhados com você.</span></div></li>
              <li><b>4</b><div><strong>Entrega</strong><br /><span className="small">Arquivo digital em alta ou tela 15x15 pronta para expor.</span></div></li>
            </ol>
          </div>
        </div>
      </section>

      <section className="next">
        <div className="wrap">
          <h2>Quem está por trás da Pina</h2>
          <p>A Pina nasce do universo da cantora, compositora e artista Milena Pina.</p>
          <Link className="btn" to="/milena">Conheça a Milena</Link>
        </div>
      </section>

      <Contato />
    </>
  )
}
