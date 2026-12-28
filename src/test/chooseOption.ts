import { fireEvent, screen, within } from '@testing-library/react'

const dropdown = (label: string, form: HTMLElement) => within(form).getByRole('combobox', { name: label })

/** Opens a dropdown and clicks one of its options, as people do. */
export function chooseOption(label: string, option: string, form: HTMLElement = document.body) {
  fireEvent.click(dropdown(label, form))
  fireEvent.click(screen.getByRole('option', { name: option }))
}

/** What a dropdown offers. */
export function optionsIn(label: string, form: HTMLElement = document.body) {
  fireEvent.click(dropdown(label, form))
  const options = screen.getAllByRole('option').map((option) => option.textContent)
  fireEvent.click(dropdown(label, form))
  return options
}
