import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import App from './App'

describe('App', () => {
  beforeEach(() => window.localStorage.clear())
  afterEach(cleanup)

  it('adds and completes a habit', () => {
    render(<App />)
    fireEvent.change(screen.getByPlaceholderText('Add a daily habit'), { target: { value: 'Read 10 pages' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add' }))
    expect(screen.getByText('Read 10 pages')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Complete Read 10 pages' }))
    expect(screen.getByRole('button', { name: 'Uncheck Read 10 pages' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('saves a dated check-in', () => {
    render(<App />)
    fireEvent.change(screen.getByPlaceholderText('Optional'), { target: { value: '180.5' } })
    fireEvent.change(screen.getByPlaceholderText('Energy, cravings, wins…'), { target: { value: 'Felt steady' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save check-in' }))
    expect(screen.getByRole('button', { name: 'Saved ✓' })).toBeInTheDocument()
  })
})
