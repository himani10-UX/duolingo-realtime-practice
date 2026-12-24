const colours = ['#58cc02', '#ffc800', '#ce82ff', '#ff9600', '#ff4b4b']

export const Confetti = () => (
  <div className="confetti" aria-hidden="true">
    {Array.from({ length: 28 }, (_, i) => (
      <i key={i} style={{ left: `${(i * 37) % 100}%`, background: colours[i % 5], animationDelay: `${(i % 7) * 0.09}s` }} />
    ))}
  </div>
)
