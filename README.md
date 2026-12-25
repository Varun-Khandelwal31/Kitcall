# Kitcall

[Open the live pilot](https://kitcall-vk31.vercel.app) · [Desktop](https://kitcall-vk31.vercel.app/preview-1440.jpg) · [Mobile](https://kitcall-vk31.vercel.app/preview-390.jpg)

Team captains often have a printer already. Kitcall helps turn an existing chat into a checked handoff for that printer. Inspired by the conversation-to-order problem in [PayPal's PlusOne winner](https://developer.paypal.com/community/blog/PayPal_AI_Hackathon_Winners/). Independent implementation, no affiliation or integrated payments.

## Try it

Choose **Try sample team**. Arya's second message changes S to M. Dev and Mehra both requested 7. Change Dev to 12, check the size totals and download the CSV. Import its number column as text to preserve leading zeros. For a paper copy use Print / PDF.

To try the shared workflow, create an email/password account and save. Copy an individual link and open it in a second browser. Confirm there, then reopen the order from Saved orders. Changing a player's number and saving revokes that link. A link is a bearer capability, so share privately. Anyone with it can confirm. No identity check on the player.

## Architecture

- Browser JS parses simple one-line requests, combines exact print names within a paste, and flags ambiguous lines. Check namesakes and edits manually. Raw pasted messages stay local. Payment flags are manual.
- Node API uses private Vercel Blob storage for salted scrypt credentials, opaque sessions and one versioned roster document per account. Conditional writes protect against lost updates. Independent approvals retry against the latest document. Stale organizer writes require reopening the saved order.
- Accounts support up to 20 orders of 150 players each. No live payment processing, email verification, password recovery or account deletion UI. Use a unique password. Guest drafts disappear on reload. Delete saved orders through the workspace.
- Google Identity Services is optional. Set GOOGLE_CLIENT_ID to a Google web client with the deployment origin authorized and redeploy. Google and password accounts are separate. No Google secret is needed for this ID-token flow.
- Before scaling, add managed identity and account recovery, shared rate limiting, session garbage collection, retention controls, metrics and operational review. Move heavily contended rosters to transactional row-level storage.

## Build and checks

Use a Vercel project with a private Blob store connected and Node 24+. Install with npm install. Run npm run build on Linux with store credentials available, then vercel dev. Never commit credentials. Build copies local fonts, launches headless Chromium at 1440 and 390 pixels and runs a throwaway account against the API with real storage. Use a separate test store for development. The check removes its test account and team after completion. Tests cover CSV contents, duplicate numbers, login, session termination, concurrent approvals, stale writes and link revocation.

## Pilot experiment

Test one actual group order with a captain and their existing printer. Compare time to final approval, spelling corrections caught before print and reprints against their last spreadsheet order. Ask for a second order and a paid commitment before treating demand as validated.

Built with AI assistance. Jersey illustration generated for this project. Anton and DM Sans distributed with their font licenses at build time.
