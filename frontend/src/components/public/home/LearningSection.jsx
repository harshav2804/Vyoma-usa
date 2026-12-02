import Button from '../../common/Button';
import Icon from '../../common/Icon';
import Reveal from '../../common/Reveal';
import SectionHeading from '../../common/SectionHeading';
import { LEARNING_MODES, LINKS } from '../../../utils/constants';

export default function LearningSection() {
  return (
    <section className="learning section section--mist" id="learning" aria-labelledby="learning-title">
      <div className="container">
        <div className="learning__head">
          <SectionHeading
            eyebrow="Explore Sanskrit Learning"
            id="learning-title"
            title="Discover Sanskrit Through Different Ways of Learning."
          />
          <p className="learning__intro">
            Vyoma offers flexible learning experiences for different ages, backgrounds and learning objectives — whether
            you are taking your first steps with the script, studying alongside your children, or deepening years of
            practice.
          </p>
        </div>

        <ol className="modes">
          {LEARNING_MODES.map((m, i) => (
            <Reveal as="li" key={m.title} delay={i * 70} className={`mode ${m.variant ? `mode--${m.variant}` : ''}`}>
              <span className="mode__num" lang="sa" aria-hidden="true">
                {m.num}
              </span>
              <Icon name={m.icon} size={28} className="mode__icon" />
              <h3 className="mode__title">
                <span className="sr-only">{i + 1}. </span>
                {m.title}
              </h3>
              <p className="mode__text">{m.text}</p>
            </Reveal>
          ))}

          <Reveal as="li" className="mode mode--cta" delay={420}>
            <p className="mode__cta-kicker">All of this, in one place</p>
            <p className="mode__cta-title" lang="sa-Latn">
              Vyoma Saṃskṛta-Pāṭhaśālā
            </p>
            <Button href={LINKS.sanskritFromHome} variant="light" external>
              Visit Vyoma Saṃskṛta-Pāṭhaśālā
            </Button>
          </Reveal>
        </ol>
      </div>
    </section>
  );
}
