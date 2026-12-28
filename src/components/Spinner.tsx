/** Covers the page while something loads. Clicks go through it, so that people can still go elsewhere. */
export function Spinner() {
  return (
    <div className="spinner" role="status">
      <span className="spinner__label">Loading…</span>
    </div>
  )
}
