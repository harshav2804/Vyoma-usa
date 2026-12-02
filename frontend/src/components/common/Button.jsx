import Icon from './Icon';

/**
 * Button / link-button.
 * variant: 'primary' | 'outline' | 'light' | 'ghost-light' | 'text'
 * external: opens in a new tab with a visually-hidden notice.
 */
export default function Button({
  href,
  children,
  variant = 'primary',
  size = 'md',
  external = false,
  icon,
  className = '',
  type = 'button',
  ...rest
}) {
  const cls = `btn btn--${variant} btn--${size} ${className}`.trim();
  const trailing = external ? 'external' : icon;
  const content = (
    <>
      <span>{children}</span>
      {trailing && <Icon name={trailing} size={18} className="btn__icon" />}
      {external && <span className="sr-only"> (opens in a new tab)</span>}
    </>
  );

  if (href) {
    return (
      <a
        className={cls}
        href={href}
        {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
        {...rest}
      >
        {content}
      </a>
    );
  }
  return (
    // eslint-disable-next-line react/button-has-type
    <button className={cls} type={type} {...rest}>
      {content}
    </button>
  );
}
