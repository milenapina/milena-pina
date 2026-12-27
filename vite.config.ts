import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

const SITE = 'https://milenapina.com.br'
// Os mesmos valores públicos de src/lib/supabase.ts
const BANCO = 'https://pihmvelkbnwlayqdkkwu.supabase.co'
const CHAVE = 'sb_publishable_Tb33rOpJsSepRlXiVIM80g_zetl6uEQ'

interface Pagina { caminho: string; titulo: string; descricao: string; imagem: string }
interface Arte { title: string; slug: string; description: string; art_image_url: string | null; mockup_image_url: string | null }

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const cabecalho = (p: Pagina) => `<title>${esc(p.titulo)}</title>
  <meta name="description" content="${esc(p.descricao)}" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="Pina" />
  <meta property="og:locale" content="pt_BR" />
  <meta property="og:title" content="${esc(p.titulo)}" />
  <meta property="og:description" content="${esc(p.descricao)}" />
  <meta property="og:url" content="${SITE}${p.caminho}" />
  <meta property="og:image" content="${esc(new URL(p.imagem, SITE).href)}" />
  <meta name="twitter:card" content="summary_large_image" />`

/**
 * WhatsApp, Instagram e Facebook leem o HTML sem rodar o site. Por isso o build grava um HTML por arte,
 * com título, texto e imagem próprios. Arte criada depois do build mostra o título geral até o próximo Publish.
 */
function linksComImagem(): Plugin {
  let saida = 'dist'
  return {
    name: 'links-com-imagem',
    apply: 'build',
    configResolved(c) { saida = c.build.outDir },
    async closeBundle() {
      const base = await readFile(`${saida}/index.html`, 'utf8')
      const inicial: Pagina = {
        caminho: '/', titulo: 'Pina · Arte de Milena Pina', imagem: '/img/wm-tela-aquieta.jpg',
        descricao: 'Pinturas que comunicam o eterno, em arquivo digital ou tela 15x15 de borda grossa.',
      }
      const paginas: Pagina[] = [
        { caminho: '/milena', titulo: 'Milena Pina · Cantora, compositora e artista', imagem: '/img/milena.jpg', descricao: 'Construir pontes entre o humano e o eterno.' },
        { caminho: '/galeria', titulo: 'Galeria · Pina', imagem: inicial.imagem, descricao: inicial.descricao },
        { caminho: '/musica', titulo: 'Música · Milena Pina', imagem: '/img/milena.jpg', descricao: 'Clipes, apresentações ao vivo, shows, casamentos e eventos.' },
        { caminho: '/assessoria-vocal', titulo: 'Assessoria Vocal · Milena Pina', imagem: '/img/milena.jpg', descricao: 'Aulas de canto online e personalizadas: técnica vocal, interpretação e cuidado com a voz.' },
        { caminho: '/inquietacoes', titulo: 'Inquietações · A música que virou arte', imagem: '/img/wm-tela-box-inquietacoes.jpg', descricao: 'As quatro pinturas da série Inquietações, de Milena Pina, num box só.' },
      ]
      try {
        const r = await fetch(`${BANCO}/rest/v1/products?select=title,slug,description,art_image_url,mockup_image_url&active=eq.true`, { headers: { apikey: CHAVE }, signal: AbortSignal.timeout(15000) })
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
        for (const a of (await r.json()) as Arte[]) {
          if (!/^[a-z0-9-]+$/.test(a.slug)) continue
          paginas.push({
            caminho: `/arte/${a.slug}`, titulo: `${a.title} · Pina`,
            descricao: a.description || 'Arte de Milena Pina, em arquivo digital ou tela 15x15 de borda grossa.',
            imagem: a.mockup_image_url || a.art_image_url || inicial.imagem,
          })
        }
      } catch (e) {
        // sem o banco o site sai igual, só que os links das artes mostram o título geral
        this.warn(`links das artes sem imagem própria: ${e}`)
      }
      const montar = (p: Pagina) => base.replace(/<!-- link:[\s\S]*<!-- \/link -->/, () => cabecalho(p))
      if (montar(inicial) === base) this.error('index.html sem o trecho <!-- link -->')
      await writeFile(`${saida}/index.html`, montar(inicial))
      for (const p of paginas) {
        // dois formatos, porque cada hospedagem procura /arte/x de um jeito: pasta com index.html ou x.html
        await mkdir(`${saida}${p.caminho}`, { recursive: true })
        await writeFile(`${saida}${p.caminho}/index.html`, montar(p))
        await writeFile(`${saida}${p.caminho}.html`, montar(p))
      }
    },
  }
}

// Porta 8080 e host aberto: é o que a pré-visualização do Lovable espera.
export default defineConfig({
  server: { host: '::', port: 8080 },
  plugins: [react(), linksComImagem()],
})
