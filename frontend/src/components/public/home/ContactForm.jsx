import { useEffect, useRef, useState } from 'react';
import Button from '../../common/Button';
import { validateContact } from '../../../utils/validators';
import { TOPIC_EVENT } from '../../../utils/topic';
import { ORG } from '../../../utils/constants';

const TOPICS = ['General enquiry', 'Learning Sanskrit', 'Membership', 'Donations', 'Projects'];
const EMPTY = { name: '', email: '', phone: '', topic: TOPICS[0], message: '', company: '' };
const MIN_FILL_MS = 3000; // bots tend to submit instantly
const COOLDOWN_MS = 60000; // one message per minute per browser
const ENDPOINT = process.env.CONTACT_ENDPOINT;

function lastSent() {
  try {
    return Number(window.sessionStorage.getItem('vyoma-contact-sent') || 0);
  } catch {
    return 0;
  }
}
function markSent() {
  try {
    window.sessionStorage.setItem('vyoma-contact-sent', String(Date.now()));
  } catch {
    /* storage unavailable — fine */
  }
}

export default function ContactForm() {
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState({ state: 'idle', message: '' });
  const startedAt = useRef(Date.now());
  const formRef = useRef(null);

  useEffect(() => {
    const onTopic = (e) => {
      if (TOPICS.includes(e.detail)) setValues((v) => ({ ...v, topic: e.detail }));
    };
    window.addEventListener(TOPIC_EVENT, onTopic);
    return () => window.removeEventListener(TOPIC_EVENT, onTopic);
  }, []);

  const onChange = (e) => {
    const { name, value } = e.target;
    setValues((v) => ({ ...v, [name]: value }));
    if (errors[name]) setErrors((er) => ({ ...er, [name]: undefined }));
  };

  const onSubmit = async (e) => {
    e.preventDefault();

    // Spam protection: honeypot + minimum fill time + per-session cooldown.
    if (values.company) {
      setStatus({ state: 'success', message: 'Thank you — your message has been received.' });
      return;
    }
    if (Date.now() - startedAt.current < MIN_FILL_MS) {
      setStatus({ state: 'error', message: 'That was quick! Please take a moment to check your message, then send again.' });
      return;
    }
    if (Date.now() - lastSent() < COOLDOWN_MS) {
      setStatus({ state: 'error', message: 'You have just sent a message. Please wait a minute before sending another.' });
      return;
    }

    const found = validateContact(values);
    setErrors(found);
    if (Object.keys(found).length) {
      setStatus({ state: 'error', message: 'Please correct the highlighted fields.' });
      const first = formRef.current?.querySelector(`[name="${Object.keys(found)[0]}"]`);
      first?.focus();
      return;
    }

    const payload = {
      name: values.name.trim(),
      email: values.email.trim(),
      phone: values.phone.trim(),
      topic: values.topic,
      message: values.message.trim(),
    };

    if (ENDPOINT) {
      setStatus({ state: 'sending', message: 'Sending…' });
      try {
        const res = await fetch(ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error(String(res.status));
        markSent();
        setValues(EMPTY);
        startedAt.current = Date.now();
        setStatus({ state: 'success', message: 'Thank you — your message has been sent. We will be in touch soon.' });
      } catch {
        setStatus({
          state: 'error',
          message: `Sorry, your message could not be sent. Please email us directly at ${ORG.email}.`,
        });
      }
      return;
    }

    // No API configured: hand the message to the visitor's email app, addressed to Vyoma.
    const subject = `[Vyoma USA website] ${payload.topic} — ${payload.name}`;
    const body = `${payload.message}\n\n—\nName: ${payload.name}\nEmail: ${payload.email}${
      payload.phone ? `\nPhone: ${payload.phone}` : ''
    }`;
    window.location.href = `mailto:${ORG.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    markSent();
    setStatus({
      state: 'success',
      message: `Your email app should now open with your message ready to send. If it doesn’t, please write to ${ORG.email}.`,
    });
  };

  const field = (name) => ({
    id: `cf-${name}`,
    name,
    value: values[name],
    onChange,
    'aria-invalid': errors[name] ? 'true' : undefined,
    'aria-describedby': errors[name] ? `cf-${name}-err` : undefined,
  });

  const Err = ({ name }) =>
    errors[name] ? (
      <p className="field__error" id={`cf-${name}-err`}>
        {errors[name]}
      </p>
    ) : null;

  return (
    <form ref={formRef} className="contact-form" onSubmit={onSubmit} noValidate aria-labelledby="contact-form-title">
      <h3 id="contact-form-title" className="h3">
        Send us a message
      </h3>

      <div className="contact-form__row">
        <div className={`field ${errors.name ? 'field--error' : ''}`}>
          <label htmlFor="cf-name">
            Name <span aria-hidden="true">*</span>
          </label>
          <input type="text" autoComplete="name" maxLength={100} required {...field('name')} />
          <Err name="name" />
        </div>
        <div className={`field ${errors.email ? 'field--error' : ''}`}>
          <label htmlFor="cf-email">
            Email address <span aria-hidden="true">*</span>
          </label>
          <input type="email" autoComplete="email" inputMode="email" maxLength={160} required {...field('email')} />
          <Err name="email" />
        </div>
      </div>

      <div className="contact-form__row">
        <div className={`field ${errors.phone ? 'field--error' : ''}`}>
          <label htmlFor="cf-phone">
            Phone <span className="field__optional">(optional)</span>
          </label>
          <input type="tel" autoComplete="tel" inputMode="tel" maxLength={20} {...field('phone')} />
          <Err name="phone" />
        </div>
        <div className="field">
          <label htmlFor="cf-topic">Topic</label>
          <select {...field('topic')}>
            {TOPICS.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </div>
      </div>

      <div className={`field ${errors.message ? 'field--error' : ''}`}>
        <label htmlFor="cf-message">
          Message <span aria-hidden="true">*</span>
        </label>
        <textarea rows={5} maxLength={2000} required {...field('message')} />
        <Err name="message" />
      </div>

      {/* Honeypot — hidden from people and assistive tech; bots fill it in. */}
      <div className="hp" aria-hidden="true">
        <label htmlFor="cf-company">Company</label>
        <input id="cf-company" name="company" type="text" tabIndex={-1} autoComplete="off" value={values.company} onChange={onChange} />
      </div>

      <div className="contact-form__footer">
        <Button type="submit" variant="primary" icon="arrow" disabled={status.state === 'sending'}>
          {status.state === 'sending' ? 'Sending…' : 'Send Message'}
        </Button>
        <p className="contact-form__required">
          <span aria-hidden="true">*</span> Required
        </p>
      </div>

      <p className={`contact-form__status contact-form__status--${status.state}`} role="status" aria-live="polite">
        {status.message}
      </p>
    </form>
  );
}
