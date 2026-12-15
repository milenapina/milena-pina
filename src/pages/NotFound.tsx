import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <div className="wrap pad app">
      <h1>Página não encontrada</h1>
      <p>O endereço pode ter mudado.</p>
      <Link className="btn" to="/">Ir para as artes</Link>
    </div>
  )
}
