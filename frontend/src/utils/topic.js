// Lets any CTA pre-select the contact form topic before scrolling to #contact.
export const TOPIC_EVENT = 'vyoma:select-topic';

export function selectTopic(topic) {
  window.dispatchEvent(new CustomEvent(TOPIC_EVENT, { detail: topic }));
}
