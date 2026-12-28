type Props = { on: boolean; onChange: (on: boolean) => void }

/** Turns a director's editing controls on and off. */
export function EditSwitch({ on, onChange }: Props) {
  return (
    <label className="edit-switch">
      <input type="checkbox" role="switch" checked={on} onChange={(event) => onChange(event.target.checked)} />
      Edit mode
    </label>
  )
}
