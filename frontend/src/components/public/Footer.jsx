import Logo from '../common/Logo';
import Icon from '../common/Icon';
import { useSiteContent } from '../../context/SiteContentContext';

const GROUPS = [
  {
    title: 'Organization',
    links: [
      ['About Us', '/about'],
      ['Mission & Vision', '/about#mission'],
      ['Leadership', '/about#leadership'],
      ['Governance', '/about#governance'],
    ],
  },
  {
    title: 'Explore',
    links: [
      ['Our Work', '/our-work'],
      ['Courses', '/courses'],
      ['Apps', '/apps'],
      ['Testimonials', '/testimonials'],
      ['Gallery', '/gallery'],
    ],
  },
  {
    title: 'Get Involved',
    links: [
      ['Donate', '/donate'],
      ['Join Us & Membership', '/join-us'],
      ['Volunteer', '/volunteer'],
      ['Employer Matching', '/matching-donations'],
    ],
  },
];

export default function Footer() {
  const { content } = useSiteContent();
  const ORG = content.org;
  const LINKS = content.links;

  return (
    <footer className="site-footer lux-footer">
      <div className="lux-footer__glow" aria-hidden="true" />
      <div className="container lux-footer__main">
        <div className="lux-footer__brand">
          <a href="/" className="site-footer__logo" aria-label="Vyoma USA home">
            <Logo width={154} transparent />
          </a>
          <p>
            {ORG.legalName} is a non-profit, non-religious, and non-political educational organization committed to
            teaching Sanskrit to all through e-learning and community outreach.
          </p>
          <div className="lux-footer__ein-badge">
            <Icon name="shield" size={16} />
            <span>501(c)(3) Public Charity · EIN {ORG.ein}</span>
          </div>
        </div>

        {GROUPS.map((group) => (
          <nav className="lux-footer__col" aria-label={group.title} key={group.title}>
            <h2>{group.title}</h2>
            <ul>
              {group.links.map(([label, href]) => (
                <li key={`${label}-${href}`}>
                  <a href={href}>{label}</a>
                </li>
              ))}
            </ul>
          </nav>
        ))}

        <div className="lux-footer__contact">
          <h2>Contact</h2>
          <address>
            {ORG.legalName}
            <br />
            {ORG.addressLines[0]}
            <br />
            {ORG.addressLines[1]}
          </address>
          <a className="lux-footer__contact-link" href={`mailto:${ORG.email}`}>
            <Icon name="mail" size={15} />
            <span>{ORG.email}</span>
          </a>
          <a className="lux-footer__contact-link" href={ORG.phoneHref}>
            <Icon name="phone" size={15} />
            <span>{ORG.phoneDisplay}</span>
          </a>
        </div>
      </div>

      {/* Animated Monumental VYOMA Wordmark Highlight */}
      <div className="lux-footer__monument" aria-hidden="true">
        <div className="container lux-footer__monument-inner">
          <p className="lux-footer__monument-verse" lang="sa">॥ वाचं धेनुमुपासीत ॥</p>
          <div className="lux-footer__wordmark">
            {'VYOMA'.split('').map((ch, idx) => (
              <span
                key={ch + idx}
                className="lux-footer__letter"
                style={{ '--i': idx }}
              >
                {ch}
              </span>
            ))}
          </div>
          <p className="lux-footer__monument-sub">
            Teaching Sanskrit to All <span>·</span> United States &amp; Global Community
          </p>
        </div>
      </div>

      <div className="lux-footer__bottom">
        <div className="container lux-footer__bottom-inner">
          <p>© {new Date().getFullYear()} {ORG.legalName}. All rights reserved.</p>
          <div className="lux-footer__legal-links">
            <a href={LINKS.privacyPolicy} target="_blank" rel="noopener noreferrer">
              Privacy Policy
            </a>
            <a href="/about#governance">501(c)(3) Governance</a>
            <a href="/admin">Admin</a>
          </div>
          <a href="/" className="lux-footer__sig">
            Saṃskṛta <span>·</span> Saṃskṛti <span>·</span> Saṃskāra
          </a>
        </div>
      </div>
    </footer>
  );
}
