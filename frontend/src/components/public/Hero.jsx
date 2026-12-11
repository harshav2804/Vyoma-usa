import { Fragment } from 'react';
import Button from '../common/Button';
import Icon from '../common/Icon';
import {
  AuroraBg,
  CountUpNumber,
  Magnet,
  ShinyText,
  SplitText,
} from '../common/MotionBits';
import { useSiteContent } from '../../context/SiteContentContext';

const DEFAULT_HERO_BACKGROUND = '/assets/images/vyoma-hero-reference-background-lettered.jpg';
const LEGACY_HERO_BACKGROUNDS = new Set([
  '/assets/images/vyoma-hero-reference-background.png',
  '/assets/images/vyoma-hero-reference-background-lettered.png',
  DEFAULT_HERO_BACKGROUND,
]);

export default function Hero() {
  const { content } = useSiteContent();
  const { hero, org, links, stats } = content;
  const isDefaultBg = !hero.backgroundImage || LEGACY_HERO_BACKGROUNDS.has(hero.backgroundImage);
  const heroBg = isDefaultBg ? DEFAULT_HERO_BACKGROUND : hero.backgroundImage;

  return (
    <section className="hero-give" id="top" aria-labelledby="hero-give-title">
      <div className="hero-give__box">
        <picture className="hero-give__art" aria-hidden="true">
          {isDefaultBg && (
            <>
              <source
                type="image/webp"
                media="(max-width: 639px)"
                srcSet="/assets/images/vyoma-hero-reference-mobile-lettered.webp"
              />
              <source
                media="(max-width: 639px)"
                srcSet="/assets/images/vyoma-hero-reference-mobile-lettered.jpg"
              />
              <source
                type="image/webp"
                srcSet="/assets/images/vyoma-hero-reference-background-lettered.webp"
              />
            </>
          )}
          <img
            src={heroBg}
            alt=""
            width={1440}
            height={810}
            loading="eager"
            fetchPriority="high"
            decoding="async"
          />
        </picture>
        <AuroraBg light className="hero-give__aurora" />

        <div className="hero-give__content">
          <p className="hero-give__eyebrow hero-give__eyebrow--sa" lang="sa">
            {hero.eyebrowWords.map((word, idx) => (
              <Fragment key={`${word}-${idx}`}>
                <ShinyText>{word}</ShinyText>
                {idx < hero.eyebrowWords.length - 1 && <i aria-hidden="true" />}
              </Fragment>
            ))}
          </p>

          <SplitText
            text={hero.title}
            as="h1"
            id="hero-give-title"
            className="hero-give__title"
          />

          <p className="hero-give__lead">{hero.lead}</p>

          <div className="hero-give__actions">
            <Magnet>
              <Button href={links.donate} variant="primary" size="lg" icon="heart" external>
                {hero.primaryCta}
              </Button>
            </Magnet>
            <Magnet>
              <Button href={links.donateAnnual} variant="outline" size="lg" external>
                {hero.secondaryCta}
              </Button>
            </Magnet>
          </div>

          <p className="hero-give__zelle">
            <Icon name="phone" size={16} /> Zelle Digital Payment: <strong>{org.zelle}</strong>
          </p>
          <p className="hero-give__legal">
            <Icon name="shield" size={16} /> {org.legalName} · 501(c)(3) Non-Profit Public Charity · EIN: {org.ein}
          </p>
        </div>

        <div className="hero-give__strip">
          {stats.map((s) => (
            <div key={s.label}>
              <strong>
                <CountUpNumber target={s.value} suffix={s.suffix} />
              </strong>
              <span>{s.label}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
