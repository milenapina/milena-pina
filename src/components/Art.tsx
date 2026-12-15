// Imagem de arte protegida: sem arrastar, sem menu, com camada transparente por cima
export default function Art({ src, alt, className = '' }: { src: string | null; alt: string; className?: string }) {
  if (!src) return <div className={`art empty ${className}`} />
  return (
    <div className={`art ${className}`}>
      <img src={src} alt={alt} draggable={false} loading="lazy" />
      <span className="art-shield" aria-hidden="true" />
    </div>
  )
}
