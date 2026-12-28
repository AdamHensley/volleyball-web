import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { chooseOption } from '../test/chooseOption'
import { Select } from './Select'

const STATES: [string, string][] = [
  ['AZ', 'Arizona'],
  ['NV', 'Nevada'],
  ['NM', 'New Mexico'],
  ['NY', 'New York'],
]

function open(defaultValue?: string) {
  const onChange = vi.fn()
  render(
    <form>
      <Select label="State" name="state" options={STATES} defaultValue={defaultValue} onChange={onChange} />
      <button type="submit">Save</button>
    </form>,
  )
  return onChange
}

const dropdown = () => screen.getByRole('combobox', { name: 'State' })
const press = (...keys: string[]) => keys.forEach((key) => fireEvent.keyDown(dropdown(), { key }))
const sent = () => new FormData(dropdown().closest('form')!).get('state')

it('opens on a click, marks the current choice, and closes with the new one', () => {
  const onChange = open('NV')
  expect(dropdown()).toHaveTextContent('Nevada')
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument()

  fireEvent.click(dropdown())
  expect(dropdown()).toHaveAttribute('aria-expanded', 'true')
  expect(screen.getByRole('option', { selected: true })).toHaveTextContent('Nevada')

  fireEvent.click(screen.getByRole('option', { name: 'Arizona' }))
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  expect(dropdown()).toHaveTextContent('Arizona')
  expect(onChange).toHaveBeenCalledExactlyOnceWith('AZ')
  expect(sent()).toBe('AZ')
})

it('closes without a change on Escape, a click elsewhere or a second click', () => {
  const onChange = open('NV')
  const closers = [
    () => press('ArrowDown', 'Escape'),
    () => fireEvent.pointerDown(document.body),
    () => fireEvent.click(dropdown()),
  ]
  for (const close of closers) {
    fireEvent.click(dropdown())
    expect(screen.getByRole('listbox')).toBeInTheDocument()
    close()
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  }
  expect(onChange).not.toHaveBeenCalled()
  expect(sent()).toBe('NV')
})

it('works with the arrow keys and by typing', () => {
  open()
  press('ArrowDown', 'ArrowDown', 'Enter')
  expect(sent()).toBe('NV')

  press('n', 'e', 'w', ' ', 'y', 'Enter')
  expect(sent()).toBe('NY')
})

it('asks for a choice when the form is sent without one', () => {
  open()
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  expect(dropdown()).toBeInvalid()
  expect(dropdown()).toHaveFocus()
  expect(dropdown()).toHaveAccessibleDescription('Choose an option')

  chooseOption('State', 'Nevada')
  expect(dropdown()).toBeValid()
  expect(screen.queryByText('Choose an option')).not.toBeInTheDocument()
})
