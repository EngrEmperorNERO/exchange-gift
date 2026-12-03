const encoder = new TextEncoder();
const decoder = new TextDecoder();

export function parseNames(value) {
  const names = value.split(/\r?\n/).map(n => n.trim()).filter(Boolean);
  if (names.length < 3 || names.length > 100) throw new Error('Add between 3 and 100 people, one name per line.');
  if (names.some(n => n.length > 80)) throw new Error('Keep each name under 81 characters.');
  if (new Set(names.map(n => n.normalize('NFKC').toLocaleLowerCase())).size !== names.length) {
    throw new Error('Some names are repeated. Add a surname or nickname to tell people apart.');
  }
  return names;
}

function randomInt(max) {
  const limit = 2 ** 32 - (2 ** 32 % max);
  const number = new Uint32Array(1);
  do { crypto.getRandomValues(number); } while (number[0] >= limit);
  return number[0] % max;
}

export function assignRecipients(names) {
  if (names.length < 2) throw new Error('At least two people are required.');
  let indices;
  do {
    indices = names.map((_, i) => i);
    for (let i = indices.length - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }
  } while (indices.some((value, index) => value === index));
  return indices.map(i => names[i]);
}

function encode(bytes) {
  return btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}
function decode(value) {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) throw new Error('Invalid link');
  return Uint8Array.from(atob(value.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0));
}

export async function sealInvitation(invitation) {
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoder.encode(JSON.stringify(invitation)));
  return `v1.${encode(await crypto.subtle.exportKey('raw', key))}.${encode(iv)}.${encode(encrypted)}`;
}

export async function openInvitation(token) {
  try {
    if (token.length > 12000) throw new Error('Too long');
    const [version, rawKey, rawIv, rawData, extra] = token.split('.');
    if (version !== 'v1' || extra !== undefined) throw new Error('Invalid version');
    const key = await crypto.subtle.importKey('raw', decode(rawKey), 'AES-GCM', false, ['decrypt']);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: decode(rawIv) }, key, decode(rawData));
    const value = JSON.parse(decoder.decode(plain));
    for (const field of ['giver', 'recipient', 'title', 'budget', 'date', 'note']) {
      if (typeof value[field] !== 'string' || value[field].length > 1500) throw new Error('Invalid content');
    }
    return value;
  } catch {
    throw new Error('This invitation link is incomplete or damaged. Ask your organizer to resend the full link.');
  }
}

export async function createExchange(names, details, baseUrl) {
  const recipients = assignRecipients(names);
  return Promise.all(names.map(async (giver, i) => ({
    name: giver,
    url: `${baseUrl.split('#')[0]}#invite=${await sealInvitation({ ...details, giver, recipient: recipients[i] })}`
  })));
}
