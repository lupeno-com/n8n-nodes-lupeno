# n8n-nodes-lupeno

[Lupeno](https://lupeno.com) for [n8n](https://n8n.io): ticketing and event registration in your workflows.

- **Lupeno** — events (get, list, create a draft, copy one to a new date, publish) and their ticket types, orders (get, list, enter a comp / paid-outside / proforma order, cancel an unpaid one), tickets (get, list, name the holder), attendees, discount codes (create, get, list, deactivate), check-ins (record by ticket ID or QR text, undo, list) and documents (list, download the PDF).
- **Lupeno Trigger** — starts a workflow the moment something happens: an order paid, expired or cancelled, a refund completed, a ticket assigned, transferred or voided, a check-in recorded or undone, an event created, published, unpublished, cancelled or postponed, a ticket type sold out, a document issued, an order's personal data forgotten. Every delivery's `Lupeno-Signature` is verified; anything unsigned, forged or older than five minutes is refused.

Full guide: <https://lupeno.com/developers/guides/n8n>

## Install

In n8n: **Settings → Community Nodes → Install**, enter `n8n-nodes-lupeno`.

## Credentials

Make an API key in Lupeno under **Organization → Integrations → API keys** and add a **Lupeno API** credential with it.

- **Start with a test key** (`lup_test_…`): it sees only events in test mode, never billed.
- The key's **scopes** decide what the node may do: `read` for gets, lists and the trigger, `write` for orders, assignments and discount codes, `checkin` for check-ins, `events` for creating, copying and publishing events (only an owner or admin can make such a key), `pii` for unmasked e-mails, the checkout form's answers and document PDFs.
- **A test key's events are test-mode events**: an event it creates or copies is in test mode, and publishing one publishes a rehearsal — its page is up, nothing sells live. Going live is done by a person in Lupeno. Publishing is refused while something is unfinished (`409 event.not_publishable`, each blocker named), and an organization makes only so many events through the API a day (`429 api.event_limit`).
- A key **limited to one event** reaches that event only (it may publish it, never create or copy one), and its trigger hears that event only.

## The trigger

Activating the workflow subscribes its webhook URL in Lupeno; deactivating unsubscribes it. Lupeno must reach the URL over `https://` from the internet, by a name that resolves — on your own computer, put n8n behind a tunnel (Cloudflare Tunnel, ngrok) and set `N8N_WEBHOOK_URL` to its address. The organization sees the subscription on its **Webhooks** screen under the key's name, and revoking the key ends it.

## Compatibility

Built and tested against `n8n-workflow` 2.49 (`n8nNodesApiVersion` 1), and run end to end in n8n 3.6. No runtime dependencies.

## License

MIT © Eventee s.r.o.
