import { JOIN_PATH } from './joinCode'

/** Asks for an event's code, then loads the page for it. */
export function JoinForm() {
  return (
    <form className="join-form" action={JOIN_PATH}>
      <label htmlFor="join-code">Have an event code?</label>
      <div className="join-form__row">
        <input
          id="join-code"
          name="code"
          required
          pattern="\s*([A-Za-z0-9][\s\-]*){8}"
          title="The 8 letters and numbers from the organizer"
          placeholder="K7MP-2XQ9"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
        />
        <button type="submit" className="button">
          Open event
        </button>
      </div>
    </form>
  )
}
