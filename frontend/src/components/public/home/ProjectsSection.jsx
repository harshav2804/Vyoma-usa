import Button from '../../common/Button';
import Icon from '../../common/Icon';
import Reveal from '../../common/Reveal';
import SectionHeading from '../../common/SectionHeading';
import { selectTopic } from '../../../utils/topic';

const REQUIREMENTS = ['Objectives', 'Expected deliverables', 'Scope of activities', 'Intended outcomes'];

const GOVERNANCE = [
  'All project funding proposals must receive unanimous approval from every member of the board.',
  'Individuals are not eligible for direct project funding under this activity.',
  'Targeted donations for specific projects must also receive unanimous board approval.',
];

export default function ProjectsSection() {
  return (
    <section className="projects section" id="activities" aria-labelledby="projects-title">
      <div className="container projects__grid">
        <Reveal className="projects__intro">
          <SectionHeading
            eyebrow="Project Activities"
            id="projects-title"
            title="Supporting Research. Encouraging Sanskrit Innovation."
          />
          <p>
            Vyoma may support interested organisations based in the United States and other countries working on
            research and academic projects related to Sanskrit development, education and outreach.
          </p>
          <p className="projects__note">
            Every proposal is reviewed individually by the board. Submitting a proposal does not guarantee funding.
          </p>
          <Button href="#contact" variant="primary" icon="arrow" onClick={() => selectTopic('Projects')}>
            Get in Touch About Projects
          </Button>
        </Reveal>

        <div className="projects__detail">
          <Reveal className="projects__req">
            <h3 className="h3">Project proposals must clearly describe</h3>
            <ol className="req-list">
              {REQUIREMENTS.map((r, i) => (
                <li key={r}>
                  <span className="req-list__num" aria-hidden="true">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <span>{r}</span>
                </li>
              ))}
            </ol>
          </Reveal>

          <Reveal className="governance" delay={120}>
            <h3 className="h3">Governance conditions</h3>
            <ul>
              {GOVERNANCE.map((g) => (
                <li key={g}>
                  <Icon name="shield" size={20} />
                  <span>{g}</span>
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
