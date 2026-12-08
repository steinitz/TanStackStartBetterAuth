import { fireEvent, render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { AppleButtonGroup } from './AppleButtonGroup'
import { Dialog } from './Dialog'

const labelsOf = (view: ReturnType<typeof render>) =>
  view.getAllByRole('button').map((button) => button.textContent)

describe('AppleButtonGroup', () => {
  it('lays out two buttons as it always has: the alternative left, the default right, on one row', () => {
    const view = render(
      <AppleButtonGroup alternativeButton={{ label: 'Cancel' }} defaultButton={{ label: 'Ask' }} />,
    )

    expect(labelsOf(view)).toEqual(['Cancel', 'Ask'])
    const row = view.getByText('Cancel').parentElement!
    expect(row).toHaveStyle({ display: 'flex', justifyContent: 'space-between' })
    expect(row.style.flexWrap).toBe('')
  })

  it('lays out three in order, the alternative, the middle and the default, on a row that may wrap', () => {
    const view = render(
      <AppleButtonGroup
        alternativeButton={{ label: 'Cancel' }}
        middleButton={{ label: 'Ask All 3' }}
        defaultButton={{ label: 'Ask' }}
      />,
    )

    expect(labelsOf(view)).toEqual(['Cancel', 'Ask All 3', 'Ask'])
    expect(view.getByText('Cancel').parentElement).toHaveStyle({ flexWrap: 'wrap', justifyContent: 'flex-end' })
  })

  it('makes the middle button a plain one, safe inside a form, that presses its own handler', () => {
    const onMiddle = vi.fn()
    const onDefault = vi.fn()
    const view = render(
      <AppleButtonGroup
        alternativeButton={{ label: 'Cancel' }}
        middleButton={{ label: 'Ask All 3', onClick: onMiddle, type: 'submit' }}
        defaultButton={{ label: 'Ask', onClick: onDefault }}
      />,
    )

    const middle = view.getByText('Ask All 3')
    expect(middle).toHaveAttribute('type', 'button')
    fireEvent.click(middle)
    expect(onMiddle).toHaveBeenCalledTimes(1)
    expect(onDefault).not.toHaveBeenCalled()
  })

  it('disables the middle button when asked', () => {
    const view = render(
      <AppleButtonGroup
        alternativeButton={{ label: 'Cancel' }}
        middleButton={{ label: 'Ask All 3', disabled: true }}
        defaultButton={{ label: 'Ask' }}
      />,
    )

    expect(view.getByText('Ask All 3')).toBeDisabled()
  })

  it('still gives the default button the focus in a Dialog, so Return presses it, with a middle button', () => {
    const view = render(
      <Dialog isOpen onCancel={() => {}}>
        <AppleButtonGroup
          alternativeButton={{ label: 'Cancel' }}
          middleButton={{ label: 'Ask All 3' }}
          defaultButton={{ label: 'Ask' }}
          returnPressesDefault
        />
      </Dialog>,
    )

    expect(view.getByText('Ask')).toHaveFocus()
  })
})
