import { parseNames, createExchange, openInvitation } from './exchange.js';
const $ = id => document.getElementById(id);
let invitations = [];
let toastTimer;
let downloaded = false;
function toast(message) {
  $('toast').textContent = message;
  $('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('toast').hidden = true; }, 3500);
}
function show(id) {
  for (const section of ['organizer', 'results', 'participant', 'invalid']) $(section).hidden = section !== id;
  window.scrollTo(0, 0);
}
async function copy(text) {
  try { await navigator.clipboard.writeText(text); toast('Private link copied'); }
  catch { toast('Copy isn’t available here. Download the invitation list to get your links.'); }
}
$('names').addEventListener('input', () => {
  const count = $('names').value.split(/\r?\n/).filter(n => n.trim()).length;
  $('count').textContent = `${count} ${count === 1 ? 'person' : 'people'}`;
});
$('create-form').addEventListener('submit', async event => {
  event.preventDefault();
  $('form-error').textContent = '';
  $('create-button').disabled = true;
  $('create-button').textContent = 'Preparing your secrets…';
  try {
    if (!crypto.subtle) throw new Error('Open the app on its HTTPS address to create invitations.');
    const title = $('title').value.trim();
    if (!title) throw new Error('Give your exchange a name.');
    invitations = await createExchange(parseNames($('names').value), {
      title, budget: $('budget').value.trim(), date: $('date').value, note: $('note').value.trim()
    }, `${location.origin}${location.pathname}`);
    downloaded = false;
    $('invitation-list').replaceChildren();
    for (const invitation of invitations) {
      const row = document.createElement('div'); row.className = 'invitation-row';
      const name = document.createElement('span'); name.className = 'person'; name.textContent = invitation.name;
      const button = document.createElement('button'); button.className = 'secondary'; button.textContent = 'Copy private link';
      button.setAttribute('aria-label', `Copy private link for ${invitation.name}`);
      button.addEventListener('click', () => copy(invitation.url));
      row.append(name, button);
      if (navigator.share) {
        const share = document.createElement('button'); share.className = 'secondary'; share.textContent = 'Share';
        share.setAttribute('aria-label', `Share invitation for ${invitation.name}`);
        share.addEventListener('click', async () => {
          try { await navigator.share({ title, text: `${invitation.name}, pick a card to reveal your gift recipient!`, url: invitation.url }); }
          catch (error) { if (error.name !== 'AbortError') toast('Sharing isn’t available. Copy the private link instead.'); }
        });
        row.append(share);
      }
      $('invitation-list').append(row);
    }
    $('local-warning').hidden = !['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
    show('results');
  } catch (error) { $('form-error').textContent = error.message; }
  finally { $('create-button').disabled = false; $('create-button').textContent = 'Create private invitations'; }
});
$('download').addEventListener('click', () => {
  // Prevent spreadsheet formula execution when names begin with formula markers.
  const cell = value => `"${(/^[=+@\-\t\r]/.test(value) ? "'" : '') + value.replaceAll('"', '""')}"`;
  const csv = '\uFEFF' + [['Name', 'Private invitation link'], ...invitations.map(i => [i.name, i.url])].map(row => row.map(cell).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a'); link.href = url; link.download = 'gift-exchange-private-invitations.csv'; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000); downloaded = true;
  toast('Invitation list downloaded. Keep it private.');
});
$('new-exchange').addEventListener('click', () => {
  if (!downloaded && !confirm('Have you saved all your invitation links? Creating another exchange clears this list.')) return;
  invitations = []; $('invitation-list').replaceChildren(); show('organizer');
});
window.addEventListener('beforeunload', event => {
  if (invitations.length && !downloaded) { event.preventDefault(); event.returnValue = ''; }
});

async function loadInvitation() {
  if (!location.hash) { show('organizer'); return; }
  // Hide the organizer immediately, before decrypting, to avoid flashing the wrong view.
  for (const section of ['organizer', 'results', 'participant', 'invalid']) $(section).hidden = true;
  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('invite');
    if (!token) throw new Error('This invitation link is incomplete. Ask your organizer to resend the full link.');
    const invitation = await openInvitation(token);
    document.title = `${invitation.title} — Little Secret`;
    $('event-title').textContent = invitation.title;
    $('greeting').textContent = `Hey ${invitation.giver}, pick a card.`;
    $('recipient').textContent = invitation.recipient;
    $('participant-note').textContent = invitation.note;
    $('event-details').replaceChildren();
    const date = /^\d{4}-\d{2}-\d{2}$/.test(invitation.date) ? new Date(`${invitation.date}T12:00:00`) : null;
    const dateText = date && !Number.isNaN(date.getTime()) ? date.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }) : '';
    for (const text of [invitation.budget && `Budget: ${invitation.budget}`, dateText]) {
      if (text) { const badge = document.createElement('span'); badge.textContent = text; $('event-details').append(badge); }
    }
    const reset = () => { $('cards').hidden = false; $('reveal').hidden = true; $('pick-prompt').hidden = false; };
    reset();
    for (const card of document.querySelectorAll('.pick-card')) card.onclick = () => {
      $('cards').hidden = true; $('reveal').hidden = false; $('pick-prompt').hidden = true;
      $('hide-match').focus();
    };
    $('hide-match').onclick = () => { reset(); document.querySelector('.pick-card').focus(); };
    show('participant');
  } catch (error) { $('link-error').textContent = error.message; show('invalid'); }
}
window.addEventListener('hashchange', loadInvitation);
loadInvitation();
