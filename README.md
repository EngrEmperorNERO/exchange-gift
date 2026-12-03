# Little Secret

A no-login gift exchange with private invitation links and a pick-a-card reveal. Static HTML, CSS, and JavaScript; no runtime dependencies, database, environment variables, or accounts.

## Use it

1. Open the deployed site and add an exchange name and 3–100 unique participant names. Budget, date, and notes are optional.
2. Create invitations. Download the private invitation list before leaving the page.
3. Send each participant only their own link by your preferred messaging app.
4. They open their link and choose any card to reveal the person they give a gift to. The link works again on another device.

Everyone gives once and receives once, with no self assignments. Two people can draw each other. Assignments use a cryptographically random shuffle, repeated until no one draws themselves. Card selection is a reveal of the assignment made at creation, not a live draw from a shared pool.

## Deploy to Netlify

Import this repository in Netlify. Leave the build command empty; the publish directory is `public` (already configured in `netlify.toml`). Alternatively, drag the `public` folder into Netlify Drop. Git-connected deployments include the security headers in `netlify.toml`; manual folder deployments include equivalent rules in `public/_headers`.

Create real exchanges on the final HTTPS address, after deploying. Localhost links cannot be used by other people. Keep the same hostname and path available for invitations to keep working.

## Local development

Requires Node.js 20 or later. Run `npm start`, then open http://127.0.0.1:4173. Run `npm test` to validate assignment rules and encrypted invitation handling. There are no packages to install.

## Privacy and limitations

- Each URL fragment contains an AES-256-GCM encrypted invitation and its unique key. The key is part of the link: anyone holding it can reveal that person's match. Encryption is packaging against casual reading or accidental modification, not protection from the link holder.
- A link includes only its giver, recipient, and event details. It does not include the full participant list or other assignments. URL fragments are not sent to the static web host. No analytics or external assets are loaded.
- The organizer creates and has access to all invitation links, so this is a trust-based exchange. A technical participant can decrypt their own match before picking a card.
- No accounts means no identity verification. Forwarding a link gives its recipient access. Links do not expire, cannot be individually revoked, and have no centrally recorded opened status.
- Names and invitations are kept only in the current page's memory unless the organizer downloads the CSV. Keep that CSV private and out of Git. It is ignored by `.gitignore`.
- Reloading an invitation preserves its match. Reloading the organizer page loses the generated list unless downloaded. Creating a new exchange generates a separate set of assignments and does not invalidate previous links.
- This version has no exclusions, wishlists, emails, or central organizer dashboard. A live shared draw, revocation, or reliable view tracking would require a backend.

## Files

`public/` is the entire deployed app. `server.mjs` is a small local-only preview server. `exchange.test.js` contains the core correctness tests.
