type ButtonSpec = {
  label: string
  onClick?: () => void
  // 'submit' lets the default button submit a surrounding <form> (Enter also works).
  // Defaults to 'button'. The alternative and middle buttons are always plain buttons.
  type?: 'button' | 'submit'
  disabled?: boolean
}

// The Apple/macOS dialog convention: the default (confirming) action sits on the
// RIGHT, the alternative (cancel/dismiss) on the LEFT. The alternative renders as a
// muted-grey secondary via the `buttonSecondary` class (mvp-css-override) — a plain
// button, so it is safe inside a <form>. Encoded here so callers never re-describe it.
//
// returnPressesDefault: inside a Dialog, the default button takes the focus when the
// dialog opens, so Return presses it. Opt-in, because a form wants the focus in its
// first field instead, where the user starts typing.
//
// middleButton: an optional third choice, drawn as the alternative is. It sits beside the
// default, as Apple keeps the actions together on the right and the dismissal apart.
export function AppleButtonGroup({
  defaultButton,
  alternativeButton,
  middleButton,
  returnPressesDefault = false,
}: {
  defaultButton: ButtonSpec
  alternativeButton: ButtonSpec
  middleButton?: ButtonSpec
  returnPressesDefault?: boolean
}) {
  return (
    <div style={{
      display: 'flex',
      // Three buttons are about 320px wide, more than a narrow phone has, so their row
      // wraps, and a button alone on a later line keeps to the right. Two keep the one
      // row they always had.
      justifyContent: middleButton ? 'flex-end' : 'space-between',
      flexWrap: middleButton ? 'wrap' : undefined,
      gap: '10px',
    }}>
      <button
        type="button"
        className="buttonSecondary"
        // Takes the free space, holding the alternative left and the rest right.
        style={{ marginRight: 'auto' }}
        onClick={alternativeButton.onClick}
        disabled={alternativeButton.disabled}
      >
        {alternativeButton.label}
      </button>
      {middleButton && (
        <button
          type="button"
          className="buttonSecondary"
          onClick={middleButton.onClick}
          disabled={middleButton.disabled}
        >
          {middleButton.label}
        </button>
      )}
      <button
        type={defaultButton.type ?? 'button'}
        data-autofocus={returnPressesDefault || undefined}
        onClick={defaultButton.onClick}
        disabled={defaultButton.disabled}
      >
        {defaultButton.label}
      </button>
    </div>
  )
}
