import Icon from '../../common/Icon';
import Reveal from '../../common/Reveal';
import SectionHeading from '../../common/SectionHeading';
import SmartImage from '../../common/SmartImage';
import { IMAGES, ORG } from '../../../utils/constants';

const CREDENTIALS = [
  { label: 'Non-profit educational organisation', icon: 'building' },
  { label: 'Non-religious and non-political', icon: 'globe' },
  { label: `EIN: ${ORG.ein}`, icon: 'award' },
  { label: '501(c)(3) public charity', icon: 'shield' },
];

export default function AboutSection() {
  return (
    <section className="about section" id="about" aria-labelledby="about-title">
      <div className="container about__grid">
        <Reveal className="about__media">
          <div className="about__frame" aria-hidden="true" />
          <SmartImage
            image={IMAGES.teacherClassroom}
            sizes="(min-width: 960px) 520px, 100vw"
            className="about__img about__img--main"
          />
          <SmartImage
            image={IMAGES.manuscriptGrantha}
            sizes="(min-width: 960px) 260px, 50vw"
            className="about__img about__img--inset"
          />
          <p className="about__badge">
            <span className="about__badge-num">3,500+</span>
            <span className="about__badge-text">years of a living language and knowledge tradition</span>
          </p>
        </Reveal>

        <Reveal className="about__copy" delay={120}>
          <SectionHeading
            eyebrow="About Vyoma USA"
            id="about-title"
            title="Preserving Sanskrit. Connecting Generations. Inspiring the Future."
          />
          <p className="about__intro">
            Vyoma Sanskrit E-Learning Inc. is a non-profit, non-religious and non-political educational organisation
            dedicated to teaching Sanskrit to the public through e-learning technologies and in-person teaching
            methods.
          </p>
          <p>
            Sanskrit represents an ancient language and knowledge tradition with a history spanning more than 3,500
            years.
          </p>
          <p>
            Vyoma brings together teachers, learners, experts and enthusiasts across the world through accessible
            educational resources, digital learning technologies and community-based initiatives.
          </p>

          <ul className="credentials" aria-label="Organisation credentials">
            {CREDENTIALS.map((c) => (
              <li key={c.label} className="credentials__item">
                <Icon name={c.icon} size={22} />
                <span>{c.label}</span>
              </li>
            ))}
          </ul>
        </Reveal>
      </div>
    </section>
  );
}
