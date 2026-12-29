/** The AETHER mark: sunlight behind a pane of glass. Decorative; the name sits next to it. */
export function Logo() {
  return (
    <svg className="logo" viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
      <circle className="logo__sun" cx="12" cy="20" r="9" />
      <rect
        className="logo__pane"
        x="11"
        y="4"
        width="17"
        height="23"
        rx="5"
        transform="rotate(8 19.5 15.5)"
      />
    </svg>
  );
}
