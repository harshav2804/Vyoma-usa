// Eyebrow + H2 with the Vyoma amber underline (fixed gap, per brand rules).
export default function SectionHeading({ eyebrow, title, id, align = 'left', tone = 'default', children }) {
  return (
    <header className={`section-heading section-heading--${align} section-heading--${tone}`}>
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h2 id={id} className="h2">
        {title}
      </h2>
      {children && <div className="section-heading__lead">{children}</div>}
    </header>
  );
}
