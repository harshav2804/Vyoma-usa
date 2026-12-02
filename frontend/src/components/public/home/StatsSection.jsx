import Icon from '../../common/Icon';
import SectionHeading from '../../common/SectionHeading';
import useInView from '../../../hooks/useInView';
import useCountUp from '../../../hooks/useCountUp';
import { LINKS, ORG, STATS } from '../../../utils/constants';

function Counter({ value, suffix, label, icon, start, index }) {
  const n = useCountUp(value, start, 1600 + index * 200);
  const final = `${value.toLocaleString('en-US')}${suffix}`;
  return (
    <div className="stat">
      <Icon name={icon} size={26} className="stat__icon" />
      <p className="stat__value" aria-label={final}>
        <span aria-hidden="true">
          {n.toLocaleString('en-US')}
          {suffix}
        </span>
      </p>
      <p className="stat__label">{label}</p>
    </div>
  );
}

export default function StatsSection() {
  const [ref, inView] = useInView({ threshold: 0.35 });

  return (
    <section className="stats section" id="impact" aria-labelledby="stats-title">
      <div className="container">
        <SectionHeading eyebrow="Vyoma at a Glance" id="stats-title" title="A growing global classroom for Sanskrit." align="center" />

        <div ref={ref} className={`stats__row ${inView ? 'is-visible' : ''}`}>
          {STATS.map((s, i) => (
            <Counter key={s.label} {...s} start={inView} index={i} />
          ))}
          <div className="stat stat--ein">
            <Icon name="shield" size={26} className="stat__icon" />
            <p className="stat__value stat__value--ein">
              <span className="stat__ein-prefix">EIN:</span> {ORG.ein}
            </p>
            <p className="stat__label">501(c)(3) Nonprofit</p>
          </div>
        </div>

        <div className="stats__links">
          <a className="link-arrow" href={LINKS.courses} target="_blank" rel="noopener noreferrer">
            Check out the list of courses <Icon name="arrow" size={18} />
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
          <a className="link-arrow" href={LINKS.apps} target="_blank" rel="noopener noreferrer">
            Check out the list of mobile apps <Icon name="arrow" size={18} />
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        </div>
      </div>
    </section>
  );
}
