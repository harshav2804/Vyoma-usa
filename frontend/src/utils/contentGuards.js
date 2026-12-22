/**
 * Defensive filters for admin-managed lists.
 * A half-filled entry saved from the admin panel (e.g. "+ Add Person" pressed but
 * the name left empty, or a photo row without an image) is skipped on the public
 * site instead of rendering as an empty card.
 */
const asList = (value) => (Array.isArray(value) ? value.filter(Boolean) : []);

export const withName = (list) => asList(list).filter((item) => String(item.name || '').trim());

export const withImage = (list) => asList(list).filter((item) => String(item.src || '').trim());
