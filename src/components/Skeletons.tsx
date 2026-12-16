export function SkeletonHero() {
  return (
    <div className="hero hero--skeleton" aria-hidden="true">
      <div className="hero-copy">
        <div className="skeleton sk-pill" style={{ width: 130 }} />
        <div className="skeleton sk-line sk-line--hero" style={{ width: '78%' }} />
        <div className="skeleton sk-line sk-line--hero" style={{ width: '52%' }} />
        <div className="skeleton sk-line" style={{ width: 190, marginTop: 14 }} />
        <div className="skeleton sk-btn" />
      </div>
      <div className="skeleton sk-hero-art" />
    </div>
  )
}

export function SkeletonCard() {
  return (
    <div className="skeleton-card" aria-hidden="true">
      <div className="skeleton sk-cover" />
      <div className="skeleton sk-line" style={{ width: '78%' }} />
      <div className="skeleton sk-line sk-line--sm" style={{ width: '52%' }} />
    </div>
  )
}

export function SkeletonCards({ count = 6 }: { count?: number }) {
  return (
    <>
      {Array.from({ length: count }).map((_, index) => (
        <SkeletonCard key={index} />
      ))}
    </>
  )
}

export function SkeletonRows({ count = 6 }: { count?: number }) {
  return (
    <div className="track-list" aria-hidden="true">
      {Array.from({ length: count }).map((_, index) => (
        <div className="skeleton-row" key={index}>
          <div className="skeleton sk-square" />
          <div className="skeleton-row-lines">
            <div className="skeleton sk-line" style={{ width: `${40 + ((index * 17) % 30)}%` }} />
            <div className="skeleton sk-line sk-line--sm" style={{ width: `${22 + ((index * 11) % 18)}%` }} />
          </div>
        </div>
      ))}
    </div>
  )
}

export function SkeletonPageHead() {
  return (
    <div className="skeleton-page-head" aria-hidden="true">
      <div className="skeleton sk-hero-art" style={{ width: 200, height: 200, borderRadius: 22 }} />
      <div className="skeleton-page-head-lines">
        <div className="skeleton sk-pill" style={{ width: 100 }} />
        <div className="skeleton sk-line sk-line--hero" style={{ width: '70%', minWidth: 240 }} />
        <div className="skeleton sk-line" style={{ width: 190 }} />
        <div className="skeleton sk-btn" />
      </div>
    </div>
  )
}
