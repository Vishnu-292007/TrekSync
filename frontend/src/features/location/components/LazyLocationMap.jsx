import { lazy, Suspense } from 'react'
import { MapPin } from 'lucide-react'

const LocationMap = lazy(() => import('./LocationMap'))

export default function LazyLocationMap(props) {
  return (
    <Suspense fallback={(
      <section className="location-map" aria-label={props.title || 'Location map'}>
        <div className="location-map__topline"><div><p className="location-eyebrow">MAP VIEW</p><h2>{props.title || 'Location map'}</h2></div></div>
        <div className="location-map__canvas location-map__canvas--loading" role="status"><span className="location-spinner" /><MapPin size={18} /> Preparing interactive map…</div>
      </section>
    )}>
      <LocationMap {...props} />
    </Suspense>
  )
}
