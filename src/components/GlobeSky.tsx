import { Cat } from './Cat'

const stars = Array.from({ length: 22 }, (_, i) => ({
  left: `${((i * 37) % 94) + 3}%`,
  top: `${((i * 23) % 72) + 9}%`,
  scale: 0.6 + (i % 3) * 0.4,
  animationDelay: `${(i % 7) * 0.4}s`,
}))

// The sky around the globe: a glow and stars behind it, shade and a flying cat in front.
// MapScreen sets --globe (its width) and --globe-y (its middle), so these always line up.
export const SkyBehind = ({ away }: { away: boolean }) => (
  <div className={away ? 'sky away' : 'sky'} aria-hidden="true">
    {stars.map((style, i) => <i key={i} className="star" style={style} />)}
    <i className="globe-glow" />
  </div>
)

export const SkyInFront = ({ away }: { away: boolean }) => (
  <div className={away ? 'sky front away' : 'sky front'} aria-hidden="true">
    <i className="globe-shade" />
    <div className="orbit"><Cat /></div>
  </div>
)
