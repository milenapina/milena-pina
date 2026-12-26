import { Link } from 'react-router-dom'
import { Fragment, useState } from 'react'
import Art from '../components/Art'
import Contato from '../components/Contato'
import { useProducts, useSettings } from '../components/useProducts'
import { brl, wa } from '../lib/format'
import type { Product } from '../lib/supabase'
import { variacoesAtivas } from '../lib/variacoes'

const WA_PERSONALIZADA = 'Olá! Quero conversar sobre uma arte personalizada da Pina.'

function Offer({ p }: { p: Product }) {
  const [tela, setTela] = useState(!!p.mockup_image_url)
  const variacoes = variacoesAtivas(p)
  return (
    <article className="offer">
      <div className="im">
        <Link to={`/arte/${p.slug}`} aria-label={p.title}>
          <Art src={tela ? p.mockup_image_url : p.art_image_url} alt={p.title} />
        </Link>
        {p.mockup_image_url && p.art_image_url && (
          <div className="tg">
            <button className="chip" type="button" onClick={() => setTela(!tela)}>
              {tela ? 'Ver a arte' : 'Ver na tela'}
            </button>
          </div>
        )}
      </div>
      <h3>{p.title}</h3>
      <dl className="prices">
        {variacoes.map((v) => <Fragment key={v.id}><dt>{v.name}</dt><dd>{brl(v.price_cents)}</dd></Fragment>)}
        {variacoes.length === 0 && <dt>Em breve</dt>}
      </dl>
      <div><Link className="btn sm" to={`/arte/${p.slug}`}>Quero esta arte</Link></div>
    </article>
  )
}

export default function Pina() {
  const { list, erro } = useProducts()
  const settings = useSettings()
  const [heroTela, setHeroTela] = useState(true)
  const destaque = list?.[0]

  return (
    <>
      <header className="hero">
        <div className="wrap">
          <div className="copy">
            <h1>Pinturas que comunicam o eterno</h1>
            <p className="lead">Arte da Pina em arquivo digital ou tela 15x15 de borda grossa.</p>
            <div className="row">
              <a className="btn" href="#artes">Ver as artes</a>
              <a className="btn ghost" href={wa(WA_PERSONALIZADA)} target="_blank" rel="noopener">Arte personalizada</a>
            </div>
          </div>
          <figure>
            <Art
              src={heroTela ? destaque?.mockup_image_url || '/img/wm-tela-aquieta.jpg' : destaque?.art_image_url || '/img/wm-aquieta.jpg'}
              alt={heroTela ? 'Tela 15x15 com a arte Aquieta meu coração' : 'Arte digital Aquieta meu coração'}
              eager
            />
            <figcaption>
              {destaque ? <Link to={`/arte/${destaque.slug}`}>{destaque.title}</Link> : <span>Aquieta meu coração</span>}
              <span className="seg" role="group" aria-label="Ver a arte como">
                <button type="button" className="chip" aria-pressed={heroTela} onClick={() => setHeroTela(true)}>Na tela 15x15</button>
                <button type="button" className="chip" aria-pressed={!heroTela} onClick={() => setHeroTela(false)}>Arte digital</button>
              </span>
            </figcaption>
          </figure>
        </div>
      </header>

      <section className="sec on-pet" id="artes">
        <div className="wrap">
          <div className="headblock">
            <h2>Artes</h2>
            <p className="lead">Cada arte sai em arquivo digital, enviado por e-mail após o pagamento, ou impressa em tela 15x15 cm de borda grossa, sem moldura.</p>
          </div>
          {erro && <p className="err">Não foi possível carregar as artes agora. Tente novamente em instantes.</p>}
          {list === null
            ? <p className="small">Carregando as artes…</p>
            : <div className="rail" tabIndex={0} role="region" aria-label="Artes à venda">{list.map((p) => <Offer key={p.id} p={p} />)}</div>}
        </div>
      </section>

      <section className="sec-l" id="tela">
        <div className="wrap split">
          <div className="text">
            <h2>A tela 15x15</h2>
            <ul className="facts">
              <li><b>Impressão</b><span>Em canvas, 15 x 15 cm</span></li>
              <li><b>Chassi</b><span>Borda grossa, com a arte envolvendo as laterais</span></li>
              <li><b>Acabamento</b><span>Sem moldura: a própria espessura da tela dá o acabamento</span></li>
              <li><b>Onde fica</b><span>Na parede, na estante ou apoiada na mesa</span></li>
            </ul>
            <p className="small">{settings.prazo_producao || 'Prazo de produção informado no checkout.'} Frete (a partir de R$ 20,00) e prazo de entrega calculados pelo CEP na finalização da compra.</p>
          </div>
          <Art src="/img/wm-tela-olhos.jpg" alt="Tela Tirando os meus olhos de ti, mostrando a borda grossa" />
        </div>
      </section>

      <section className="sec on-vinho" id="sobre-pina">
        <div className="wrap">
          <h2 className="visually-hidden">Sobre a Pina</h2>
          <blockquote className="statement">“Comunicar o eterno através da arte.”</blockquote>
          <div className="prose-2">
            <img className="photo" src="/img/milena-tela.jpg" alt="Milena Pina segurando uma de suas telas pintadas à mão" loading="lazy" />
            <div className="cols">
              <p><b>A Pina existe para comunicar o eterno através da arte, sem limitar suas formas de expressão.</b> Pinturas digitais com palavras que acalmam, confrontam e chamam para perto, disponíveis em arquivo digital ou em tela 15x15 de borda grossa.</p>
              <p>A Pina é uma marca artística e criativa idealizada pela cantora e artista Milena Pina, que nasce do desejo de comunicar o evangelho de Jesus Cristo através das mais diversas expressões da arte.</p>
              <p>Concebida como uma extensão de seu universo artístico, a Pina busca materializar o sagrado por meio de criações autorais, artes visuais, design e objetos que carregam significado e identidade.</p>
              <p>Mais do que uma marca de produtos, a Pina pretende ser um espaço de expressão, contemplação e liberdade criativa, onde a arte não precisa se limitar às convenções do meio cristão para comunicar aquilo que é eterno. Sua visão é também acolher outros artistas, promovendo colaborações, exposições e experiências que aproximem a arte, a fé e a vida cotidiana.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="sec on-musgo" id="personalizada">
        <div className="wrap rows-wrap">
          <div className="headblock">
            <h2>Arte personalizada</h2>
            <p>Uma frase, um versículo, uma canção ou um momento seu transformado em pintura. Cada peça é feita sob orçamento e com alinhamento prévio, para que a arte carregue de verdade o que você quer guardar.</p>
            <div><a className="btn" href={wa(WA_PERSONALIZADA)} target="_blank" rel="noopener">Pedir orçamento</a></div>
          </div>
          <ol className="rows numbered">
            <li><h3>Conversa</h3><p>Você conta a ideia, a frase e para quem é.</p></li>
            <li><h3>Orçamento</h3><p>Formato (digital ou tela), prazo e valor combinados antes de começar.</p></li>
            <li><h3>Criação</h3><p>A arte é pintada e os detalhes alinhados com você.</p></li>
            <li><h3>Entrega</h3><p>Arquivo digital em alta ou tela 15x15 pronta para expor.</p></li>
          </ol>
        </div>
      </section>

      <section className="sec" id="milena">
        <div className="wrap split wide-left">
          <div className="text">
            <h2>Quem está por trás da Pina</h2>
            <p className="lead">A Pina nasce do universo da cantora, compositora e artista Milena Pina.</p>
            <Link className="btn ghost" to="/milena">Conheça a Milena</Link>
          </div>
          <img className="photo" src="/img/milena.jpg" alt="Milena Pina sorrindo, de jaqueta jeans" loading="lazy" />
        </div>
      </section>

      <Contato />
    </>
  )
}
