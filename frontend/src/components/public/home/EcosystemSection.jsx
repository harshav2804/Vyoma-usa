import Icon from '../../common/Icon';
import Reveal from '../../common/Reveal';
import SectionHeading from '../../common/SectionHeading';
import SmartImage from '../../common/SmartImage';
import { IMAGES, LINKS } from '../../../utils/constants';

const DESTINATIONS = [
  {
    key: 'sfh',
    title: 'Sanskrit From Home',
    domain: 'sanskritfromhome.org',
    text: 'Vyoma Saṃskṛta-Pāṭhaśālā — Vyoma’s online home for learning Sanskrit, from first lessons to deeper study.',
    href: LINKS.sanskritFromHome,
    image: IMAGES.onlineLearner,
    cta: 'Visit Sanskrit From Home',
  },
  {
    key: 'apps',
    title: 'Vyoma Mobile Applications',
    domain: 'vyomausa.org · Apps',
    text: 'Learn on the go with Vyoma’s apps for Android and iOS.',
    href: LINKS.apps,
    cta: 'See the mobile apps',
  },
  {
    key: 'courses',
    title: 'Vyoma Courses',
    domain: 'vyomausa.org · Courses',
    text: 'Browse the full list of Vyoma’s courses and choose where to begin.',
    href: LINKS.courses,
    image: IMAGES.learnerNotebook,
    cta: 'View the course list',
  },
];

function AppsPreview() {
  return (
    <div className="phone-preview" aria-hidden="true">
      <div className="phone-preview__device">
        <span className="phone-preview__notch" />
        <span className="phone-preview__glyph" lang="sa">
          अ
        </span>
        <span className="phone-preview__line" />
        <span className="phone-preview__line phone-preview__line--short" />
      </div>
      <div className="phone-preview__device phone-preview__device--back">
        <span className="phone-preview__glyph" lang="sa">
          क
        </span>
      </div>
    </div>
  );
}

export default function EcosystemSection() {
  return (
    <section className="ecosystem section section--mist" id="ecosystem" aria-labelledby="ecosystem-title">
      <div className="container">
        <SectionHeading eyebrow="Learning Ecosystem" id="ecosystem-title" title="A World of Sanskrit Learning at Your Fingertips." />

        <ul className="destinations">
          {DESTINATIONS.map((d, i) => (
            <Reveal as="li" key={d.key} delay={i * 90} className={`destination destination--${d.key}`}>
              <a href={d.href} target="_blank" rel="noopener noreferrer" className="destination__link">
                <div className="destination__preview">
                  {d.image ? (
                    <SmartImage image={d.image} sizes="(min-width: 960px) 40vw, 100vw" className="destination__img" />
                  ) : (
                    <AppsPreview />
                  )}
                </div>
                <div className="destination__body">
                  <p className="destination__domain">{d.domain}</p>
                  <h3 className="destination__title">{d.title}</h3>
                  <p className="destination__text">{d.text}</p>
                  <span className="destination__cta">
                    {d.cta} <Icon name="external" size={16} />
                    <span className="sr-only"> (opens in a new tab)</span>
                  </span>
                </div>
              </a>
            </Reveal>
          ))}
        </ul>

        <p className="ecosystem__stores">
          Also on{' '}
          <a href={LINKS.googlePlay} target="_blank" rel="noopener noreferrer">
            Google Play
          </a>{' '}
          and the{' '}
          <a href={LINKS.appStore} target="_blank" rel="noopener noreferrer">
            App Store
          </a>
          .
        </p>
      </div>
    </section>
  );
}
