import { Compass } from 'lucide-react'
import { Link } from 'react-router-dom'
import { EmptyState } from '../components/EmptyState'

export function NotFoundPage() {
  return (
    <div className="page not-found-page">
      <EmptyState
        icon={<Compass size={30} />}
        title="Страница не найдена"
        description="Похоже, такой страницы нет. Вернитесь в обзор — там всегда есть что послушать."
        action={
          <Link to="/" className="btn btn--primary">
            На главную
          </Link>
        }
      />
    </div>
  )
}
