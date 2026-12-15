// Imagem de arte protegida: sem arrastar, sem menu, com camada transparente por cima
export default function Art({ src, alt, className = '', eager = false }: { src: string | null; alt: string; className?: string; eager?: boolean }) {
  if (!src) return <div className={`art empty ${className}`} />
  return (
    <div className={`art ${className}`}>
      <img src={src} alt={alt} draggable={false} loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : 'auto'} />
      <span className="art-shield" aria-hidden="true" />
    </div>
  )
}
