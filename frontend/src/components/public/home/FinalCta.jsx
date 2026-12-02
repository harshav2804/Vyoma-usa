import Button from '../../common/Button';
import Reveal from '../../common/Reveal';
import { TRIAD } from '../../../utils/constants';

export default function FinalCta() {
  return (
    <section className="final-cta" aria-labelledby="final-title">
      <p className="final-cta__watermark" lang="sa" aria-hidden="true">
        {TRIAD.map((t) => t.dev).join(' · ')}
      </p>
      <Reveal className="container final-cta__inner">
        <h2 id="final-title" className="final-cta__title">
          The Future of Sanskrit Begins With Us.
        </h2>
        <p className="final-cta__text">
          Join a global community committed to making Sanskrit education accessible, preserving timeless knowledge and
          inspiring future generations.
        </p>
        <div className="final-cta__actions">
          <Button href="#support" variant="light" size="lg" icon="heart">
            Support Vyoma
          </Button>
          <Button href="#contact" variant="ghost-light" size="lg" icon="arrow">
            Get in Touch
          </Button>
        </div>
      </Reveal>
    </section>
  );
}
