import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'

type Props<T extends string> = {
  label: string
  /** Each value with the text people see, in order. */
  options: [value: T, text: string][]
  /** The value it starts with. Without one, the form can't be sent until something is chosen. */
  defaultValue?: T
  onChange?: (value: T) => void
  name?: string
  autoComplete?: string
  autoFocus?: boolean
  className?: string
}

/** Typing within this many milliseconds continues the word being searched for. */
const TYPING_PAUSE = 700

/**
 * A dropdown in the app's own style, because browsers don't let pages style the open list of a real one. A real one
 * stays behind it, so forms, validation and autofill work as usual.
 */
export function Select<T extends string>(props: Props<T>) {
  const { label, options, defaultValue, onChange, name, autoComplete, autoFocus, className } = props
  const id = useId()
  const field = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const typed = useRef({ text: '', at: 0 })
  const [value, setValue] = useState<T | ''>(defaultValue ?? '')
  const [open, setOpen] = useState(false)
  // The option the keyboard or pointer is on, which isn't chosen yet.
  const [active, setActive] = useState(0)
  const [missing, setMissing] = useState(false)
  const selected = options.findIndex(([option]) => option === value)

  useEffect(() => {
    if (!open) return
    list.current?.scrollIntoView?.({ block: 'nearest' })
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView?.({ block: 'nearest' })
    // Phones don't move the focus when people tap elsewhere on the page.
    const closeOutside = (event: PointerEvent) => {
      if (!field.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', closeOutside)
    return () => document.removeEventListener('pointerdown', closeOutside)
  }, [open])

  function show() {
    setActive(Math.max(selected, 0))
    setOpen(true)
  }

  function choose(option: T) {
    setValue(option)
    setMissing(false)
    setOpen(false)
    if (option !== value) onChange?.(option)
  }

  function moveTo(index: number) {
    setActive(index)
    list.current?.children[index]?.scrollIntoView?.({ block: 'nearest' })
  }

  /** Goes to the next option that starts with what was typed. */
  function search(key: string) {
    const now = Date.now()
    const continues = now - typed.current.at < TYPING_PAUSE
    const text = (continues ? typed.current.text : '') + key.toLowerCase()
    typed.current = { text, at: now }
    const from = open ? active : Math.max(selected, 0)
    // The first letter moves on from the current option. More letters may still match it.
    const start = text.length === 1 ? from + 1 : from
    const match = options
      .map((_, i) => (start + i) % options.length)
      .find((i) => options[i][1].toLowerCase().startsWith(text))
    if (!open) show()
    if (match !== undefined) moveTo(match)
  }

  function onKeyDown(event: KeyboardEvent) {
    const { key } = event
    if (event.ctrlKey || event.metaKey || event.altKey) return
    const typing = typed.current.text !== '' && Date.now() - typed.current.at < TYPING_PAUSE
    if (key.length === 1 && (key !== ' ' || typing)) search(key)
    else if (!open) {
      if (!['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(key)) return
      show()
    } else if (key === 'ArrowDown') moveTo(Math.min(active + 1, options.length - 1))
    else if (key === 'ArrowUp') moveTo(Math.max(active - 1, 0))
    else if (key === 'Home') moveTo(0)
    else if (key === 'End') moveTo(options.length - 1)
    else if (key === 'Enter' || key === ' ') choose(options[active][0])
    else if (key === 'Escape') setOpen(false)
    else return
    event.preventDefault()
  }

  return (
    <div ref={field} className={className ? `select ${className}` : 'select'}>
      <label htmlFor={`${id}button`}>{label}</label>
      <div className="select__box">
        <select
          className="select__native"
          name={name}
          autoComplete={autoComplete}
          required
          tabIndex={-1}
          aria-hidden="true"
          value={value}
          // Only autofill changes this one.
          onChange={(change) => choose(change.target.value as T)}
          onInvalid={(event) => {
            // The browser would point at the hidden one.
            event.preventDefault()
            setMissing(true)
            if (event.currentTarget.form?.querySelector(':invalid') === event.currentTarget) button.current?.focus()
          }}
        >
          <option value="" disabled />
          {options.map(([option, text]) => (
            <option key={option} value={option}>
              {text}
            </option>
          ))}
        </select>
        <button
          ref={button}
          id={`${id}button`}
          type="button"
          className="select__button"
          role="combobox"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={open ? `${id}list` : undefined}
          aria-activedescendant={open ? `${id}${active}` : undefined}
          aria-required="true"
          aria-invalid={missing}
          aria-describedby={missing ? `${id}error` : undefined}
          autoFocus={autoFocus}
          onClick={(event) => {
            // Safari doesn't focus buttons when they're clicked.
            event.currentTarget.focus()
            if (open) setOpen(false)
            else show()
          }}
          onKeyDown={onKeyDown}
          // Firefox would click the button when the space bar is let go.
          onKeyUp={(event) => event.key === ' ' && event.preventDefault()}
          onBlur={() => setOpen(false)}
        >
          <span>{selected < 0 ? 'Choose' : options[selected][1]}</span>
          <svg className="select__arrow" viewBox="0 0 12 8" aria-hidden="true">
            <path d="M1 1.5 6 6.5 11 1.5" />
          </svg>
        </button>
        {open && (
          <ul
            ref={list}
            id={`${id}list`}
            className="select__list"
            role="listbox"
            aria-label={label}
            // Keeps the focus on the button.
            onMouseDown={(event) => event.preventDefault()}
          >
            {options.map(([option, text], i) => (
              <li
                key={option}
                id={`${id}${i}`}
                className={i === active ? 'select__option select__option--active' : 'select__option'}
                role="option"
                aria-selected={i === selected}
                onPointerMove={() => setActive(i)}
                onClick={() => choose(option)}
              >
                {text}
              </li>
            ))}
          </ul>
        )}
      </div>
      {missing && (
        <span id={`${id}error`} className="select__error">
          Choose an option
        </span>
      )}
    </div>
  )
}
