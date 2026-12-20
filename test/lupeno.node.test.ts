import type { IExecuteFunctions, ILoadOptionsFunctions } from 'n8n-workflow';
import { NodeApiError } from 'n8n-workflow';
import { describe, expect, it } from 'vitest';

import { Lupeno } from '../nodes/Lupeno/Lupeno.node';
import { executeContext, fakeHttp, httpError, loadOptionsContext } from './fakes';

const node = new Lupeno();

const run = (
  parameters: Parameters<typeof executeContext>[0],
  http = fakeHttp(),
  continueOnFail = false,
) =>
  node.execute.call(
    executeContext(parameters, http, { continueOnFail }) as unknown as IExecuteFunctions,
  );

describe('the Lupeno node', () => {
  it('calls the credential’s address without a trailing slash, as the key', async () => {
    const http = fakeHttp({ organization: { id: 'o1' }, key: { mode: 'test' } });
    const [items] = await run([{ resource: 'organization', operation: 'get' }], http);

    expect(http.requests[0]).toMatchObject({
      method: 'GET',
      url: 'https://api.lupeno.dev/v1/organization',
      json: true,
    });
    expect(items).toEqual([
      { json: { organization: { id: 'o1' }, key: { mode: 'test' } }, pairedItem: { item: 0 } },
    ]);
  });

  it('reads a list page by page up to the limit, with its filters', async () => {
    const http = fakeHttp(
      { items: [{ id: 'a' }, { id: 'b' }], nextCursor: 'c1' },
      { items: [{ id: 'c' }], nextCursor: 'c2' },
    );
    const [items] = await run(
      [
        {
          resource: 'order',
          operation: 'getAll',
          eventId: 'e 1',
          returnAll: false,
          limit: 3,
          filters: { state: 'paid' },
        },
      ],
      http,
    );

    expect(items?.map((item) => item.json.id)).toEqual(['a', 'b', 'c']);
    expect(http.requests.map((request) => [request.url, request.qs])).toEqual([
      ['https://api.lupeno.dev/v1/events/e%201/orders', { state: 'paid', limit: 3 }],
      ['https://api.lupeno.dev/v1/events/e%201/orders', { state: 'paid', limit: 1, cursor: 'c1' }],
    ]);
  });

  it('reads every page with Return All', async () => {
    const http = fakeHttp(
      { items: [{ id: 'a' }], nextCursor: 'c1' },
      { items: [{ id: 'b' }], nextCursor: null },
    );
    const [items] = await run(
      [
        {
          resource: 'ticket',
          operation: 'getAll',
          eventId: 'e1',
          returnAll: true,
          filters: { checkedIn: true },
        },
      ],
      http,
    );

    expect(items).toHaveLength(2);
    expect(http.requests[0]?.qs).toEqual({ checkedIn: 'true', limit: 100 });
  });

  it('creates an order with its tickets and an Idempotency-Key that a retry repeats', async () => {
    const parameters = {
      resource: 'order',
      operation: 'create',
      eventId: 'e1',
      kind: 'comp',
      buyerName: ' Jana Nováková ',
      buyerEmail: 'jana@example.com',
      items: {
        item: [
          { tierId: 't1', quantity: 2, amountMinor: 0 },
          { tierId: 't2', quantity: 1, amountMinor: 15000 },
        ],
      },
      additionalFields: { compReason: 'Press', locale: 'en' },
    };
    const first = fakeHttp({ id: 'o1' });
    const again = fakeHttp({ id: 'o1' });

    await run([parameters], first);
    await run([parameters], again);

    expect(first.requests[0]).toMatchObject({
      method: 'POST',
      url: 'https://api.lupeno.dev/v1/events/e1/orders',
      body: {
        kind: 'comp',
        items: [
          { tierId: 't1', quantity: 2 },
          { tierId: 't2', quantity: 1, amountMinor: 15000 },
        ],
        buyer: { name: 'Jana Nováková', email: 'jana@example.com' },
        locale: 'en',
        compReason: 'Press',
      },
    });

    const key = first.requests[0]?.headers?.['Idempotency-Key'];

    expect(key).toMatch(/^n8n-[0-9a-f]{64}$/u);
    expect(again.requests[0]?.headers?.['Idempotency-Key']).toBe(key);
  });

  it('creates a percent discount code in basis points, with its dates as instants', async () => {
    const http = fakeHttp({ id: 'd1' });

    await run(
      [
        {
          resource: 'discountCode',
          operation: 'create',
          eventId: 'e1',
          code: 'summer25',
          kind: 'percent',
          percent: 12.5,
          additionalFields: {
            validUntil: '2026-12-31T23:00:00.000Z',
            tierIds: ['t1'],
            maxUses: 100,
          },
        },
      ],
      http,
    );

    expect(http.requests[0]?.body).toEqual({
      code: 'summer25',
      kind: 'percent',
      percentBp: 1250,
      tierIds: ['t1'],
      validUntil: '2026-12-31T23:00:00.000Z',
      maxUses: 100,
    });
    expect(http.requests[0]?.headers?.['Idempotency-Key']).toBeDefined();
  });

  it('creates an event with its venue as instants, and an Idempotency-Key a retry repeats', async () => {
    const parameters = {
      resource: 'event',
      operation: 'create',
      title: ' Jarní koncert ',
      startsAt: '2027-04-01T17:00:00.000Z',
      endsAt: '2027-04-01T21:00:00.000Z',
      format: 'venue',
      venueName: 'Lucerna',
      venueAddress: 'Vodičkova 36, Praha',
      // Hidden by the venue format: never sent.
      onlineUrl: 'https://stream.example.com/x',
      additionalFields: { billingTier: 'paid', description: 'Jaro.', listed: false },
    };
    const first = fakeHttp({ id: 'e9' });
    const again = fakeHttp({ id: 'e9' });

    await run([parameters], first);
    await run([parameters], again);

    expect(first.requests[0]).toMatchObject({
      method: 'POST',
      url: 'https://api.lupeno.dev/v1/events',
    });
    expect(first.requests[0]?.body).toEqual({
      title: 'Jarní koncert',
      startsAt: '2027-04-01T17:00:00.000Z',
      endsAt: '2027-04-01T21:00:00.000Z',
      format: 'venue',
      venue: { name: 'Lucerna', address: 'Vodičkova 36, Praha' },
      description: 'Jaro.',
      billingTier: 'paid',
      listed: false,
    });

    const key = first.requests[0]?.headers?.['Idempotency-Key'];

    expect(key).toMatch(/^n8n-[0-9a-f]{64}$/u);
    expect(again.requests[0]?.headers?.['Idempotency-Key']).toBe(key);
  });

  it('copies an event to a new date idempotently, and publishes one', async () => {
    const http = fakeHttp({ id: 'e2' }, { id: 'e2', state: 'published' });

    await run(
      [
        {
          resource: 'event',
          operation: 'duplicate',
          eventId: 'e1',
          title: 'Koncert — květen',
          startsAt: '2027-05-01T17:00:00.000Z',
          datesFollow: true,
          additionalFields: {},
        },
        { resource: 'event', operation: 'publish', eventId: 'e2' },
      ],
      http,
    );

    expect(http.requests.map((request) => [request.method, request.url, request.body])).toEqual([
      [
        'POST',
        'https://api.lupeno.dev/v1/events/e1/duplicate',
        { title: 'Koncert — květen', startsAt: '2027-05-01T17:00:00.000Z', datesFollow: true },
      ],
      ['POST', 'https://api.lupeno.dev/v1/events/e2/publish', undefined],
    ]);
    expect(http.requests[0]?.headers?.['Idempotency-Key']).toMatch(/^n8n-[0-9a-f]{64}$/u);
    expect(http.requests[1]?.headers?.['Idempotency-Key']).toBeUndefined();
  });

  it('names the blockers when Lupeno refuses to publish', async () => {
    const refused = run(
      [{ resource: 'event', operation: 'publish', eventId: 'e1' }],
      fakeHttp(
        httpError(409, {
          title: 'Not ready to publish',
          code: 'event.not_publishable',
          status: 409,
          errors: { publish: ['no_tiers', 'missing_venue'] },
        }),
      ),
    );

    await expect(refused).rejects.toMatchObject({
      message: 'Not ready to publish',
      description: expect.stringContaining('publish: no_tiers, missing_venue') as unknown,
    });
  });

  it('checks a ticket in by its QR code text, and undoes a check-in by ticket', async () => {
    const http = fakeHttp(
      { id: 't1', checkedInAt: '2026-11-28T10:00:00.000Z' },
      { id: 't1', checkedInAt: null },
    );

    await run(
      [
        { resource: 'checkIn', operation: 'create', eventId: 'e1', by: 'code', code: 'LUP1.abc' },
        { resource: 'checkIn', operation: 'delete', eventId: 'e1', ticketId: 't1' },
      ],
      http,
    );

    expect(http.requests.map((request) => [request.method, request.url, request.body])).toEqual([
      ['POST', 'https://api.lupeno.dev/v1/events/e1/check-ins', { code: 'LUP1.abc' }],
      ['DELETE', 'https://api.lupeno.dev/v1/events/e1/check-ins/t1', undefined],
    ]);
  });

  it('returns an unpaged list one item each', async () => {
    const [items] = await run(
      [{ resource: 'event', operation: 'getTiers', eventId: 'e1' }],
      fakeHttp({ items: [{ id: 't1' }, { id: 't2' }] }),
    );

    expect(items?.map((item) => item.json.id)).toEqual(['t1', 't2']);
  });

  // The n8n trial (2026-12-19): an order's own `items` (its lines) were taken for an unpaged list.
  it('returns an order whole — its lines stay inside it — when it is read or made', async () => {
    const order = { id: 'o1', number: '2026900003', items: [{ tierId: 't1', quantity: 1 }] };
    const [read] = await run(
      [{ resource: 'order', operation: 'get', orderId: 'o1' }],
      fakeHttp(order),
    );
    const [made] = await run(
      [
        {
          resource: 'order',
          operation: 'create',
          eventId: 'e1',
          kind: 'comp',
          buyerName: 'Jana',
          buyerEmail: 'jana@example.com',
          items: { item: [{ tierId: 't1', quantity: 1 }] },
          additionalFields: { compReason: 'Press' },
        },
      ],
      fakeHttp(order),
    );

    expect(read?.map((item) => item.json)).toEqual([order]);
    expect(made?.map((item) => item.json)).toEqual([order]);
  });

  it('downloads a document as binary data', async () => {
    const http = fakeHttp(new TextEncoder().encode('%PDF-1.7').buffer);
    const [items] = await run(
      [
        {
          resource: 'document',
          operation: 'download',
          documentId: 'doc1',
          binaryPropertyName: 'pdf',
        },
      ],
      http,
    );

    expect(http.requests[0]).toMatchObject({ encoding: 'arraybuffer', json: false });
    expect(items?.[0]?.binary?.pdf).toMatchObject({
      fileName: 'doc1.pdf',
      mimeType: 'application/pdf',
      data: Buffer.from('%PDF-1.7').toString('base64'),
    });
  });

  it('says Lupeno’s refusal in Lupeno’s words, or carries on with Continue On Fail', async () => {
    const refusal = () =>
      httpError(409, {
        title: 'Only an unpaid order can be cancelled',
        code: 'order.not_cancellable',
        status: 409,
      });

    const failed = run(
      [{ resource: 'order', operation: 'cancel', orderId: 'o1' }],
      fakeHttp(refusal()),
    );

    await expect(failed).rejects.toBeInstanceOf(NodeApiError);
    await expect(
      run([{ resource: 'order', operation: 'cancel', orderId: 'o1' }], fakeHttp(refusal())),
    ).rejects.toThrow('Only an unpaid order can be cancelled');

    const [items] = await run(
      [{ resource: 'order', operation: 'cancel', orderId: 'o1' }],
      fakeHttp(refusal()),
      true,
    );

    expect(items?.[0]?.json.error).toBe('Only an unpaid order can be cancelled');
  });

  it('offers the key’s events and the chosen event’s ticket types', async () => {
    const events = await node.methods.loadOptions.getEvents.call(
      loadOptionsContext(
        {},
        fakeHttp({
          items: [{ id: 'e1', title: 'Koncert', startsAt: '2027-02-01T18:00:00Z' }],
          nextCursor: null,
        }),
      ) as unknown as ILoadOptionsFunctions,
    );
    const tiers = await node.methods.loadOptions.getTiers.call(
      loadOptionsContext(
        { eventId: 'e1' },
        fakeHttp({ items: [{ id: 't1', name: 'Standard' }] }),
      ) as unknown as ILoadOptionsFunctions,
    );

    expect(events).toEqual([{ name: 'Koncert (2027-02-01)', value: 'e1' }]);
    expect(tiers).toEqual([{ name: 'Standard', value: 't1' }]);
  });
});
