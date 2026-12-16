import { ChevronLeft, ChevronRight } from 'lucide-react'
import { ReactNode, useCallback, useEffect, useRef, useState } from 'react'

interface CarouselRowProps {
  title: string
  subtitle?: string
  action?: ReactNode
  children: ReactNode
  className?: string
}

/** Горизонтальная лента карточек с кнопками прокрутки. */
export function CarouselRow({ title, subtitle, action, children, className }: CarouselRowProps) {
  const scrollerRef = useRef<HTMLDivElement>(null)
  const [edges, setEdges] = useState({ left: false, right: false })

  const update = useCallback(() => {
    const el = scrollerRef.current
    if (!el) return
    const next = {
      left: el.scrollLeft > 4,
      right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4,
    }
    // Возвращаем прежний объект, если ничего не изменилось: иначе эффект без
    // зависимостей устроит бесконечный цикл ререндеров и «заморозит» переходы.
    setEdges((prev) => (prev.left === next.left && prev.right === next.right ? prev : next))
  }, [])

  useEffect(() => {
    update()
  })

  useEffect(() => {
    const el = scrollerRef.current
    if (!el) return
    el.addEventListener('scroll', update, { passive: true })
    const observer = new ResizeObserver(update)
    observer.observe(el)
    window.addEventListener('resize', update)
    return () => {
      el.removeEventListener('scroll', update)
      observer.disconnect()
      window.removeEventListener('resize', update)
    }
  }, [update])

  const scroll = (direction: number) => {
    const el = scrollerRef.current
    if (!el) return
    el.scrollBy({ left: direction * Math.max(300, el.clientWidth * 0.72), behavior: 'smooth' })
  }

  return (
    <section className={`carousel-row${className ? ` ${className}` : ''}`}>
      <div className="section-head">
        <div className="section-head-text">
          <h2 className="section-title">{title}</h2>
          {subtitle && <p className="section-subtitle">{subtitle}</p>}
        </div>
        <div className="section-actions">
          {action}
          {(edges.left || edges.right) && (
            <div className="carousel-arrows">
              <button type="button" className="carousel-arrow" onClick={() => scroll(-1)} disabled={!edges.left} aria-label="Прокрутить назад">
                <ChevronLeft size={18} />
              </button>
              <button type="button" className="carousel-arrow" onClick={() => scroll(1)} disabled={!edges.right} aria-label="Прокрутить вперёд">
                <ChevronRight size={18} />
              </button>
            </div>
          )}
        </div>
      </div>
      <div className="hscroll" ref={scrollerRef}>
        {children}
      </div>
    </section>
  )
}
