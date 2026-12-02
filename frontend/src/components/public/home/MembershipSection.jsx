import Button from '../../common/Button';
import Reveal from '../../common/Reveal';
import SectionHeading from '../../common/SectionHeading';
import { selectTopic } from '../../../utils/topic';

export default function MembershipSection() {
  return (
    <section className="membership section" id="membership" aria-labelledby="membership-title">
      <div className="container membership__grid">
        <Reveal className="membership__fee">
          <p className="membership__fee-label">Membership fee</p>
          <p className="membership__fee-value">$0.00</p>
          <p className="membership__fee-note">Open to everyone.</p>
        </Reveal>

        <Reveal className="membership__copy" delay={120}>
          <SectionHeading eyebrow="Membership and Community" id="membership-title" title="Be Part of the Sanskrit Learning Community." />
          <p>
            Anyone interested in learning, supporting or participating in Sanskrit educational activities can connect
            with Vyoma.
          </p>
          <p className="membership__policy">
            Membership is open to everyone without discrimination based on race, sex, gender, disability, age, sexual
            orientation, political affiliation, veteran status or religious affiliation.
          </p>
          <Button href="#contact" variant="primary" icon="arrow" onClick={() => selectTopic('Membership')}>
            Join the Vyoma Community
          </Button>
        </Reveal>
      </div>
    </section>
  );
}
