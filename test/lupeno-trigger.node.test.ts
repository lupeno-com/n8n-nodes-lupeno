import type { IDataObject, IHookFunctions, IWebhookFunctions } from 'n8n-workflow';
import { describe, expect, it } from 'vitest';

import { signWebhook } from './fixtures/webhook-signing';
import { LupenoTrigger } from '../nodes/LupenoTrigger/LupenoTrigger.node';
import { fakeHttp, hookContext, httpError, webhookContext } from './fakes';

const trigger = new LupenoTrigger();
const hooks = trigger.webhookMethods.default;
const URL_ = 'https://n8n.example.com/webhook/abc/webhook';

const hook = (
  http: ReturnType<typeof fakeHttp>,
  staticData: IDataObject,
  events = ['order.paid'],
) => hookContext({ events }, http, staticData, URL_) as unknown as IHookFunctions;

describe('the Lupeno Trigger’s subscription', () => {
  it('subscribes the workflow’s URL to the chosen events and keeps the secret', async () => {
    const http = fakeHttp({
      subscription: { id: 's1', url: URL_, eventTypes: ['order.paid'] },
      secret: 'whsec_x',
    });
    const staticData: IDataObject = {};

    expect(await hooks.create.call(hook(http, staticData))).toBe(true);
    expect(http.requests[0]).toMatchObject({
      method: 'POST',
      url: 'https://api.lupeno.com/v1/webhook-subscriptions',
      body: { url: URL_, eventTypes: ['order.paid'], description: 'n8n: Orders to CRM — Lupeno' },
    });
    expect(staticData).toEqual({ subscriptionId: 's1', secret: 'whsec_x', url: URL_ });
  });

  it('finds its subscription while Lupeno has it for this URL and these events, and forgets it otherwise', async () => {
    const kept: IDataObject = { subscriptionId: 's1', secret: 'whsec_x', url: URL_ };
    const listed = { items: [{ id: 's1', url: URL_, eventTypes: ['order.paid'] }] };

    expect(await hooks.checkExists.call(hook(fakeHttp(listed), kept))).toBe(true);

    // The events changed in the editor: subscribe again.
    expect(
      await hooks.checkExists.call(
        hook(fakeHttp(listed), kept, ['order.paid', 'refund.completed']),
      ),
    ).toBe(false);
    expect(kept).toEqual({});

    // Nothing kept: no call at all.
    const http = fakeHttp();

    expect(await hooks.checkExists.call(hook(http, {}))).toBe(false);
    expect(http.requests).toHaveLength(0);
  });

  it('unsubscribes, and takes a subscription Lupeno no longer has as gone', async () => {
    const http = fakeHttp({ id: 's1', state: 'deleted' });
    const staticData: IDataObject = { subscriptionId: 's1', secret: 'whsec_x', url: URL_ };

    expect(await hooks.delete.call(hook(http, staticData))).toBe(true);
    expect(http.requests[0]).toMatchObject({
      method: 'DELETE',
      url: 'https://api.lupeno.com/v1/webhook-subscriptions/s1',
    });
    expect(staticData).toEqual({});

    const gone: IDataObject = { subscriptionId: 's2', secret: 'whsec_y' };

    expect(
      await hooks.delete.call(
        hook(fakeHttp(httpError(404, { code: 'not_found', title: 'Not found' })), gone),
      ),
    ).toBe(true);
    expect(gone).toEqual({});

    await expect(
      hooks.delete.call(
        hook(fakeHttp(httpError(500, { code: 'internal', title: 'Boom' })), {
          subscriptionId: 's3',
          secret: 'x',
        }),
      ),
    ).rejects.toThrow();
  });
});

describe('a delivery', () => {
  const secret = 'whsec_test';
  const body = JSON.stringify({ id: 'ev1', type: 'order.paid', mode: 'live', data: { id: 'o1' } });
  const now = () => Math.floor(Date.now() / 1000);

  const deliver = (delivery: { body: string; signature?: string }, events = ['order.paid']) => {
    const { context, response } = webhookContext(
      { events },
      { subscriptionId: 's1', secret },
      delivery,
    );

    return { result: trigger.webhook.call(context as unknown as IWebhookFunctions), response };
  };

  it('starts the workflow with the envelope when Lupeno signed it now', async () => {
    const { result } = deliver({ body, signature: signWebhook(secret, now(), body) });

    expect(await result).toEqual({
      workflowData: [
        [{ json: { id: 'ev1', type: 'order.paid', mode: 'live', data: { id: 'o1' } } }],
      ],
    });
  });

  it('refuses an unsigned, forged or stale delivery, and runs nothing', async () => {
    for (const signature of [
      undefined,
      signWebhook('whsec_other', now(), body),
      signWebhook(secret, now() - 600, body),
      signWebhook(secret, now(), `${body} `),
    ]) {
      const { result, response } = deliver({ body, signature });

      expect(await result).toEqual({ noWebhookResponse: true });
      expect(response.statusCode).toBe(401);
    }
  });

  it('acknowledges a type the node does not listen to without running', async () => {
    const other = JSON.stringify({ id: 'ev2', type: 'checkin.recorded', sample: true, data: {} });
    const { result } = deliver({ body: other, signature: signWebhook(secret, now(), other) });

    expect(await result).toEqual({ webhookResponse: { received: true, ignored: true } });
  });
});
