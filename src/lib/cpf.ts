export const onlyDigits = (s: string) => s.replace(/\D/g, '')

export function maskCPF(v: string) {
  const d = onlyDigits(v).slice(0, 11)
  return d
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d{1,2})$/, '$1-$2')
}

export function cpfValido(v: string) {
  const c = onlyDigits(v)
  if (c.length !== 11 || /^(\d)\1{10}$/.test(c)) return false
  const calc = (n: number) => {
    let s = 0
    for (let i = 0; i < n; i++) s += Number(c[i]) * (n + 1 - i)
    const r = (s * 10) % 11
    return r === 10 ? 0 : r
  }
  return calc(9) === Number(c[9]) && calc(10) === Number(c[10])
}

export const cpfOculto = (cpf: string | null) =>
  cpf ? `***.${cpf.slice(3, 6)}.***-${cpf.slice(9)}` : '—'

export function maskCEP(v: string) {
  const d = onlyDigits(v).slice(0, 8)
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d
}
