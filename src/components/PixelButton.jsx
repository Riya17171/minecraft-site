// Frosted game-menu button. Renders a link when given href.
export default function PixelButton({ children, arrow = '→', href, className = '', ...rest }) {
  const content = (
    <>
      <span>{children}</span>
      {arrow && (
        <span className="arrow" aria-hidden="true">
          {arrow}
        </span>
      )}
    </>
  )
  if (href) {
    const external = /^https?:/.test(href)
    return (
      <a
        className={`pixel-btn ${className}`}
        href={href}
        {...(external ? { target: '_blank', rel: 'noreferrer' } : {})}
        {...rest}
      >
        {content}
      </a>
    )
  }
  return (
    <button type="button" className={`pixel-btn ${className}`} {...rest}>
      {content}
    </button>
  )
}
