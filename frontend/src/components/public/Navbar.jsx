export default function Navbar({ items, active, onNavigate }) {
  const isItemActive = (href) =>
    href === '/' ? active === '/' : active === href || active.startsWith(`${href}/`);

  return (
    <nav id="primary-nav" className="primary-nav" aria-label="Primary">
      <ul className="primary-nav__list">
        {items.map((item) => {
          const current = isItemActive(item.href);
          return (
            <li key={item.id}>
              <a
                href={item.href}
                className={`primary-nav__link ${current ? 'is-active' : ''}`}
                aria-current={current ? 'page' : undefined}
                onClick={onNavigate}
              >
                {item.label}
              </a>
            </li>
          );
        })}
      </ul>
      <a
        href="/donate"
        className={`btn btn--primary btn--sm primary-nav__donate ${active === '/donate' ? 'is-active' : ''}`}
        onClick={onNavigate}
      >
        <span>Donate</span>
      </a>
    </nav>
  );
}
