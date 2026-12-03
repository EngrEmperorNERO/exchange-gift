import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseNames, assignRecipients, sealInvitation, openInvitation, createExchange } from './public/exchange.js';
test('validate count, whitespace, and duplicates', () => {
  assert.deepEqual(parseNames(' Alex\n\nJamie\r\nSam '), ['Alex', 'Jamie', 'Sam']);
  assert.throws(() => parseNames('Alex\n alex\nSam'));
  assert.throws(() => parseNames('Alex\nSam'));
  assert.throws(() => parseNames(Array.from({ length: 101 }, (_, i) => `Person ${i}`).join('\n')));
});
test('each person gives and receives exactly once, without self draws', () => {
  for (const count of [3, 4, 5, 20, 100]) {
    const names = Array.from({ length: count }, (_, i) => `Person ${i}`);
    for (let trial = 0; trial < 200; trial++) {
      const result = assignRecipients(names);
      assert.equal(new Set(result).size, count);
      assert.deepEqual([...result].sort(), [...names].sort());
      result.forEach((name, i) => assert.notEqual(name, names[i]));
    }
  }
});
test('Unicode invitations survive reopening; corrupted ciphertext fails', async () => {
  const details = { giver: 'José 🎄', recipient: '李', title: 'Our exchange', budget: '₱500', date: '2026-12-24', note: '<script>not HTML</script>' };
  const token = await sealInvitation(details);
  assert.deepEqual(await openInvitation(token), details);
  assert.deepEqual(await openInvitation(token), details);
  const parts = token.split('.'); parts[3] = (parts[3][0] === 'A' ? 'B' : 'A') + parts[3].slice(1);
  await assert.rejects(openInvitation(parts.join('.')), /incomplete or damaged/);
  await assert.rejects(openInvitation('broken'));
});
test('individual links contain only the intended assignment', async () => {
  const names = ['Alex', 'Jamie', 'Sam', 'Taylor'];
  const links = await createExchange(names, { title: 'Party', budget: '', date: '', note: '' }, 'https://example.com/');
  const recipients = [];
  for (const [i, link] of links.entries()) {
    const value = await openInvitation(new URLSearchParams(new URL(link.url).hash.slice(1)).get('invite'));
    assert.equal(value.giver, names[i]); assert.notEqual(value.recipient, value.giver);
    assert.equal(Object.keys(value).length, 6); recipients.push(value.recipient);
  }
  assert.equal(new Set(recipients).size, names.length);
});
