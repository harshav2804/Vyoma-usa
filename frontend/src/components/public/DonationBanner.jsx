import { useState } from 'react';
import Button from '../common/Button';
import Icon from '../common/Icon';
import Reveal from '../common/Reveal';
import SmartImage from '../common/SmartImage';
import { IMAGES, LINKS, ORG } from '../../utils/constants';

const IMPACT = [
  'Support Sanskrit education.',
  'Help expand digital learning.',
  'Support educational outreach.',
  'Encourage wider access to Sanskrit resources.',
];

function ZelleCopy() {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(ORG.zelle.replace(/[^\d+]/g, ''));
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch {
      setCopied(false);
    }
  };
  return (
    <button type="button" className="zelle__copy" onClick={copy}>
      <Icon name={copied ? 'check' : 'copy'} size={16} />
      <span>{copied ? 'Copied' : 'Copy number'}</span>
      <span className="sr-only" role="status" aria-live="polite">
        {copied ? 'Zelle number copied to clipboard' : ''}
      </span>
    </button>
  );
}

// Section 7 — Fundraiser Activities
export default function DonationBanner() {
  return (
    <section className="give" id="support" aria-labelledby="give-title">
      <div className="give__media" aria-hidden="false">
        <SmartImage image={IMAGES.manuscriptNepal} sizes="(min-width: 960px) 45vw, 100vw" className="give__img" />
        <SmartImage image={IMAGES.youngLearner} sizes="(min-width: 960px) 22vw, 50vw" className="give__img give__img--inset" />
      </div>

      <div className="give__content">
        <Reveal>
          <p className="eyebrow eyebrow--light">Support Us</p>
          <h2 id="give-title" className="h2 h2--light">
            Help Keep the Wisdom of Sanskrit Alive for Generations to Come.
          </h2>
          <p className="give__lead">
            Vyoma actively seeks donations and contributions to sustain its educational initiatives, develop learning
            resources and expand access to Sanskrit education.
          </p>
          <p>Every contribution helps support the preservation, promotion and outreach of Sanskrit.</p>

          <ul className="give__list">
            {IMPACT.map((t) => (
              <li key={t}>
                <Icon name="check" size={18} />
                <span>{t}</span>
              </li>
            ))}
          </ul>
        </Reveal>

        <Reveal className="give__actions" delay={120}>
          <Button href={LINKS.donate} variant="light" size="lg" external>
            Make a Donation
          </Button>
          <div className="give__secondary">
            <a href={LINKS.donateAnnual} target="_blank" rel="noopener noreferrer">
              Give annually <span className="sr-only">(opens in a new tab)</span>
            </a>
            <span aria-hidden="true">·</span>
            <a href={LINKS.matchingDonation} target="_blank" rel="noopener noreferrer">
              Matching donations <span className="sr-only">(opens in a new tab)</span>
            </a>
          </div>

          <div className="zelle">
            <p className="zelle__label">Or give with Zelle</p>
            <p className="zelle__number">{ORG.zelle}</p>
            <ZelleCopy />
          </div>

          <p className="give__trust">
            <Icon name="shield" size={18} />
            <span>
              {ORG.legalName} is a {ORG.status}, EIN {ORG.ein}. Contributions may be tax-deductible to the extent
              allowed by law.
            </span>
          </p>
        </Reveal>
      </div>
    </section>
  );
}
