import { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { Track } from '../types'
import { PlaylistCover } from './PlaylistCover'

interface PlaylistCardProps {
  to: string
  title: string
  subtitle?: string
  artwork?: string
  tracks?: Track[]
  seed?: string
  actions?: ReactNode
}

export function PlaylistCard({ to, title, subtitle, artwork, tracks, seed, actions }: PlaylistCardProps) {
  return (
    <article className="playlist-card">
      <Link to={to} className="pc-link" title={title}>
        <PlaylistCover artwork={artwork} tracks={tracks} seed={seed || title} className="pc-cover" />
        <span className="pc-title">{title}</span>
        {subtitle && <span className="pc-sub">{subtitle}</span>}
      </Link>
      {actions && <div className="pc-actions">{actions}</div>}
    </article>
  )
}
