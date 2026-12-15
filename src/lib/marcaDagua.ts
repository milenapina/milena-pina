// Gera no navegador a versão pública da arte: até 800px, com marca d'água em mosaico.
export async function marcaDagua(file: File, max = 800): Promise<Blob> {
  const bmp = await createImageBitmap(file)
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const W = Math.round(bmp.width * k), H = Math.round(bmp.height * k)
  const c = document.createElement('canvas')
  c.width = W; c.height = H
  const g = c.getContext('2d')!
  g.drawImage(bmp, 0, 0, W, H)
  const txt = 'PINA · milenapina.com.br'
  g.font = 'bold 26px Karla, sans-serif'
  const tw = g.measureText(txt).width
  g.save()
  g.translate(W / 2, H / 2)
  g.rotate((-30 * Math.PI) / 180)
  const R = Math.hypot(W, H)
  for (let y = -R, row = 0; y < R; y += 110, row++) {
    const off = (row % 2) * (tw / 2)
    for (let x = -R - tw; x < R; x += tw + 60) {
      g.fillStyle = 'rgba(0,0,0,.16)'; g.fillText(txt, x + off + 1, y + 1)
      g.fillStyle = 'rgba(255,255,255,.28)'; g.fillText(txt, x + off, y)
    }
  }
  g.restore()
  return new Promise((ok, err) => c.toBlob((b) => (b ? ok(b) : err(new Error('falha'))), 'image/jpeg', 0.78))
}
