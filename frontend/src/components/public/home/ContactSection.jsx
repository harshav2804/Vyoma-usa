import Icon from '../../common/Icon';
import Reveal from '../../common/Reveal';
import SectionHeading from '../../common/SectionHeading';
import ContactForm from './ContactForm';
import { ORG } from '../../../utils/constants';

export default function ContactSection() {
  return (
    <section className="contact section" id="contact" aria-labelledby="contact-title">
      <div className="container contact__grid">
        <Reveal className="contact__info">
          <SectionHeading eyebrow="Contact" id="contact-title" title="Let’s Connect. Let’s Learn. Let’s Grow Together." />

          <address className="contact__list">
            <div className="contact__item">
              <Icon name="building" size={22} />
              <div>
                <p className="contact__label">Organisation</p>
                <p>{ORG.legalName}</p>
              </div>
            </div>
            <div className="contact__item">
              <Icon name="pin" size={22} />
              <div>
                <p className="contact__label">Address</p>
                <p>
                  <a href={ORG.mapsUrl} target="_blank" rel="noopener noreferrer">
                    {ORG.addressLines[0]}
                    <br />
                    {ORG.addressLines[1]}
                    <span className="sr-only"> (opens map in a new tab)</span>
                  </a>
                </p>
              </div>
            </div>
            <div className="contact__item">
              <Icon name="phone" size={22} />
              <div>
                <p className="contact__label">Phone</p>
                <p>
                  <a href={ORG.phoneHref}>{ORG.phoneDisplay}</a>
                </p>
              </div>
            </div>
            <div className="contact__item">
              <Icon name="mail" size={22} />
              <div>
                <p className="contact__label">Email</p>
                <p>
                  <a href={`mailto:${ORG.email}`}>{ORG.email}</a>
                </p>
              </div>
            </div>
            <div className="contact__item contact__item--half">
              <Icon name="shield" size={22} />
              <div>
                <p className="contact__label">EIN</p>
                <p>{ORG.ein}</p>
              </div>
            </div>
            <div className="contact__item contact__item--half">
              <Icon name="heart" size={22} />
              <div>
                <p className="contact__label">Zelle</p>
                <p>{ORG.zelle}</p>
              </div>
            </div>
          </address>
        </Reveal>

        <Reveal className="contact__form-wrap" delay={120}>
          <ContactForm />
        </Reveal>
      </div>
    </section>
  );
}
