import type { IHttpRequestMethods } from 'n8n-workflow';

/**
 * Every operation of the Lupeno node, as the `/v1` call it makes. The path is the published template
 * (`openapi.public.json`), its `{parameters}` the node's own parameters of the same name; the test checks each
 * against the document, so the node cannot call what the API does not publish.
 */
export interface Operation {
  method: IHttpRequestMethods;
  path: string;
  /** A page of `{ items, nextCursor }`, read with Return All / Limit. */
  list?: true;
  /** One answer `{ items }` that is not paged (an event's ticket types, an order's documents): an item each. */
  unpagedList?: true;
  /** A create: sent with an `Idempotency-Key`. */
  idempotent?: true;
  /** Answers bytes (a PDF), not JSON. */
  binary?: true;
}

export const OPERATIONS: Record<string, Operation> = {
  'organization.get': { method: 'GET', path: '/v1/organization' },
  'event.get': { method: 'GET', path: '/v1/events/{eventId}' },
  'event.getAll': { method: 'GET', path: '/v1/events', list: true },
  'event.getTiers': { method: 'GET', path: '/v1/events/{eventId}/tiers', unpagedList: true },
  'event.create': { method: 'POST', path: '/v1/events', idempotent: true },
  'event.duplicate': { method: 'POST', path: '/v1/events/{eventId}/duplicate', idempotent: true },
  'event.publish': { method: 'POST', path: '/v1/events/{eventId}/publish' },
  'order.get': { method: 'GET', path: '/v1/orders/{orderId}' },
  'order.getAll': { method: 'GET', path: '/v1/events/{eventId}/orders', list: true },
  'order.create': { method: 'POST', path: '/v1/events/{eventId}/orders', idempotent: true },
  'order.cancel': { method: 'POST', path: '/v1/orders/{orderId}/cancel' },
  'ticket.get': { method: 'GET', path: '/v1/tickets/{ticketId}' },
  'ticket.getAll': { method: 'GET', path: '/v1/events/{eventId}/tickets', list: true },
  'ticket.assign': { method: 'POST', path: '/v1/tickets/{ticketId}/assign' },
  'attendee.getAll': { method: 'GET', path: '/v1/events/{eventId}/attendees', list: true },
  'discountCode.create': {
    method: 'POST',
    path: '/v1/events/{eventId}/discount-codes',
    idempotent: true,
  },
  'discountCode.get': { method: 'GET', path: '/v1/discount-codes/{codeId}' },
  'discountCode.getAll': {
    method: 'GET',
    path: '/v1/events/{eventId}/discount-codes',
    list: true,
  },
  'discountCode.revoke': { method: 'POST', path: '/v1/discount-codes/{codeId}/revoke' },
  'checkIn.create': { method: 'POST', path: '/v1/events/{eventId}/check-ins' },
  'checkIn.delete': { method: 'DELETE', path: '/v1/events/{eventId}/check-ins/{ticketId}' },
  'checkIn.getAll': { method: 'GET', path: '/v1/events/{eventId}/check-ins', list: true },
  'document.getAll': {
    method: 'GET',
    path: '/v1/orders/{orderId}/documents',
    unpagedList: true,
  },
  'document.download': { method: 'GET', path: '/v1/documents/{documentId}/pdf', binary: true },
};

/** The calls the trigger makes. */
export const TRIGGER_OPERATIONS: Record<string, Operation> = {
  list: { method: 'GET', path: '/v1/webhook-subscriptions' },
  create: { method: 'POST', path: '/v1/webhook-subscriptions' },
  delete: { method: 'DELETE', path: '/v1/webhook-subscriptions/{subscriptionId}' },
  samples: { method: 'GET', path: '/v1/webhook-samples' },
};

/** `/v1/events/{eventId}` with `{ eventId: 'e1' }` → `/v1/events/e1`, each value URL-encoded. */
export const pathOf = (template: string, values: Record<string, string>): string =>
  template.replace(/\{(\w+)\}/gu, (_, name: string) => {
    const value = values[name];

    if (value === undefined || value === '') throw new Error(`Missing ${name}`);

    return encodeURIComponent(value);
  });
