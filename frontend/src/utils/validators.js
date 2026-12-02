const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^[+()\-.\s\d]{7,20}$/;
const URL_RE = /(https?:\/\/|www\.)/gi;

export const isEmail = (v) => EMAIL_RE.test(String(v).trim());
export const isPhone = (v) => PHONE_RE.test(String(v).trim()) && String(v).replace(/\D/g, '').length >= 7;

export function validateContact(values) {
  const errors = {};
  const name = values.name.trim();
  const message = values.message.trim();

  if (!name) errors.name = 'Please enter your name.';
  else if (name.length > 100) errors.name = 'Please keep your name under 100 characters.';

  if (!values.email.trim()) errors.email = 'Please enter your email address.';
  else if (!isEmail(values.email)) errors.email = 'Please enter a valid email address, like name@example.com.';

  if (values.phone.trim() && !isPhone(values.phone)) errors.phone = 'Please enter a valid phone number, or leave it blank.';

  if (!message) errors.message = 'Please write a short message.';
  else if (message.length < 10) errors.message = 'Your message should be at least 10 characters.';
  else if (message.length > 2000) errors.message = 'Please keep your message under 2,000 characters.';
  else if ((message.match(URL_RE) || []).length > 3) errors.message = 'Please include no more than three links.';

  return errors;
}
