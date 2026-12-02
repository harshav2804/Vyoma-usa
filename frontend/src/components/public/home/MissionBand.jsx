import Reveal from '../../common/Reveal';

export default function MissionBand() {
  return (
    <section className="mission" id="mission" aria-labelledby="mission-title">
      <div className="container mission__inner">
        <Reveal className="mission__label">
          <h2 id="mission-title" className="eyebrow">
            Our Mission
          </h2>
          <p className="mission__dev" lang="sa" aria-hidden="true">
            वाचं धेनुमुपासीत
          </p>
        </Reveal>
        <Reveal as="blockquote" className="mission__quote" delay={120}>
          <p>
            Our mission is to <strong>preserve</strong>, <strong>promote</strong> and make Sanskrit education{' '}
            <strong>accessible to everyone</strong>.
          </p>
        </Reveal>
      </div>
    </section>
  );
}
