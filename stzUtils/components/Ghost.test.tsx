import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import { Ghost } from './Ghost'

it('draws the table it is given, out of reach of clicks and screen readers', () => {
  const view = render(
    <Ghost>
      <table><tbody><tr><td>Stand-in</td></tr></tbody></table>
    </Ghost>,
  )

  const ghost = view.getByText('Stand-in').closest('.ghost')
  expect(ghost).toHaveAttribute('inert')
})
