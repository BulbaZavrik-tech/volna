import { BadgeCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { formatCount, tracksLabel } from '../lib/format'
import type { Artist } from '../types'
import { Artwork } from './Artwork'

export function ArtistCard({ artist }: { artist: Artist }) {
  let sub = 'Исполнитель'
  if (artist.isLocal) sub = 'Локальные файлы'
  else if (artist.followers != null) sub = `${formatCount(artist.followers)} слушателей`
  else if (artist.trackCount != null) sub = tracksLabel(artist.trackCount)
  return (
    <Link to={`/artist/${encodeURIComponent(artist.id)}`} className="artist-card">
      <span className="artist-avatar">
        <Artwork src={artist.avatar} alt={artist.name} seed={artist.name} rounded="full" />
      </span>
      <span className="artist-name" title={artist.name}>
        {artist.name}
        {artist.verified && <BadgeCheck size={15} className="verified-icon" aria-label="Подтверждённый исполнитель" />}
      </span>
      <span className="artist-sub">{sub}</span>
    </Link>
  )
}
