import type {
  IDataObject,
  IHookFunctions,
  INodeType,
  INodeTypeDescription,
  IWebhookFunctions,
  IWebhookResponseData,
  JsonObject,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes } from 'n8n-workflow';

import { lupenoApiRequest, verifyLupenoSignature } from '../Lupeno/GenericFunctions';
import { pathOf, TRIGGER_OPERATIONS } from '../Lupeno/operations';

/** The webhook event types Lupeno sends (`WEBHOOK_EVENT_TYPES` in the API's contract). */
export const EVENT_TYPES = [
  {
    name: 'Check-In Recorded',
    value: 'checkin.recorded',
    description: 'A ticket was admitted at the door',
  },
  { name: 'Check-In Reverted', value: 'checkin.reverted', description: 'An admission was undone' },
  {
    name: 'Document Issued',
    value: 'document.issued',
    description: 'A proforma, a tax document or a credit note got its number',
  },
  {
    name: 'Event Cancelled',
    value: 'event.cancelled',
    description: 'The organizer called the event off',
  },
  {
    name: 'Event Created',
    value: 'event.created',
    description: 'An event was made as a draft — in Lupeno, as a copy, or through the API',
  },
  {
    name: 'Event Postponed',
    value: 'event.postponed',
    description: 'The event moved to a new date',
  },
  {
    name: 'Event Published',
    value: 'event.published',
    description: 'An event’s page went up: a live sale, or a test-mode event’s rehearsal',
  },
  {
    name: 'Event Unpublished',
    value: 'event.unpublished',
    description: 'An event’s page came down: archived, or a rehearsal taken back to its draft',
  },
  { name: 'Order Cancelled', value: 'order.cancelled', description: 'An order was cancelled' },
  {
    name: 'Order Created',
    value: 'order.created',
    description: 'An order was placed, whatever state it starts in',
  },
  {
    name: 'Order Expired',
    value: 'order.expired',
    description: 'An unpaid order’s hold ran out and its tickets went back on sale',
  },
  {
    name: 'Order Forgotten',
    value: 'order.forgotten',
    description:
      'The order’s buyer and holders were forgotten — drop any copy of those people you keep',
  },
  {
    name: 'Order Paid',
    value: 'order.paid',
    description: 'An order is paid — its tickets are issued',
  },
  {
    name: 'Refund Completed',
    value: 'refund.completed',
    description: 'A refund reached the buyer',
  },
  {
    name: 'Ticket Assigned',
    value: 'ticket.assigned',
    description: 'A ticket was given a holder’s name',
  },
  {
    name: 'Ticket Transferred',
    value: 'ticket.transferred',
    description: 'A ticket was handed on; the old QR code no longer admits',
  },
  {
    name: 'Ticket Type Sold Out',
    value: 'tier.sold_out',
    description: 'Every place of a ticket type is sold',
  },
  { name: 'Ticket Voided', value: 'ticket.voided', description: 'A ticket was voided' },
] as const;

interface Subscription {
  id: string;
  url: string;
  eventTypes: string[];
}

interface StaticSubscription extends IDataObject {
  subscriptionId?: string;
  secret?: string;
  url?: string;
}

const headerOf = (headers: Record<string, unknown>, name: string): string | undefined => {
  const value = headers[name.toLowerCase()];

  return Array.isArray(value) ? String(value[0]) : typeof value === 'string' ? value : undefined;
};

export class LupenoTrigger implements INodeType {
  description: INodeTypeDescription = {
    displayName: 'Lupeno Trigger',
    name: 'lupenoTrigger',
    icon: { light: 'file:lupeno.svg', dark: 'file:lupeno.dark.svg' },
    group: ['trigger'],
    version: 1,
    subtitle: '={{$parameter["events"].join(", ")}}',
    description:
      'Starts the workflow the moment an order is paid, a ticket checked in, or anything else happens in Lupeno',
    defaults: { name: 'Lupeno Trigger' },
    inputs: [],
    outputs: [NodeConnectionTypes.Main],
    credentials: [{ name: 'lupenoApi', required: true }],
    webhooks: [
      {
        name: 'default',
        httpMethod: 'POST',
        responseMode: 'onReceived',
        path: 'webhook',
      },
    ],
    properties: [
      {
        displayName: 'Events',
        name: 'events',
        type: 'multiOptions',
        required: true,
        default: ['order.paid'],
        description: 'What should start the workflow',
        options: [...EVENT_TYPES],
      },
      {
        displayName:
          'A test key (lup_test_…) hears only events in test mode, and a key limited to one event hears only that event. Lupeno needs to reach this workflow’s URL over https from the internet.',
        name: 'notice',
        type: 'notice',
        default: '',
      },
    ],
  };

  webhookMethods = {
    default: {
      /** Whether Lupeno still has the subscription this node made for this URL. */
      async checkExists(this: IHookFunctions): Promise<boolean> {
        const data = this.getWorkflowStaticData('node') as StaticSubscription;
        const url = this.getNodeWebhookUrl('default');

        if (data.subscriptionId === undefined || data.secret === undefined) return false;

        const answer = (await lupenoApiRequest.call(
          this,
          TRIGGER_OPERATIONS.list!.method,
          TRIGGER_OPERATIONS.list!.path,
        )) as { items?: Subscription[] };
        const found = (answer.items ?? []).find((item) => item.id === data.subscriptionId);
        const events = [...(this.getNodeParameter('events') as string[])].sort();

        if (
          found !== undefined &&
          found.url === url &&
          JSON.stringify([...found.eventTypes].sort()) === JSON.stringify(events)
        ) {
          return true;
        }

        delete data.subscriptionId;
        delete data.secret;
        delete data.url;

        return false;
      },

      /**
       * Subscribes this workflow's URL. Lupeno replaces an earlier subscription of the same URL by the same key, so
       * a missed unsubscribe never leaves two.
       */
      async create(this: IHookFunctions): Promise<boolean> {
        const url = this.getNodeWebhookUrl('default');
        const events = this.getNodeParameter('events') as string[];

        if (url === undefined) return false;

        const answer = (await lupenoApiRequest.call(
          this,
          TRIGGER_OPERATIONS.create!.method,
          TRIGGER_OPERATIONS.create!.path,
          {
            body: {
              url,
              eventTypes: events,
              description:
                `n8n: ${this.getWorkflow().name ?? 'workflow'} — ${this.getNode().name}`.slice(
                  0,
                  200,
                ),
            },
          },
        )) as { subscription?: Subscription; secret?: string };

        if (answer.subscription?.id === undefined || answer.secret === undefined) {
          throw new NodeApiError(this.getNode(), answer as JsonObject, {
            message: 'Lupeno did not return a subscription',
          });
        }

        const data = this.getWorkflowStaticData('node') as StaticSubscription;

        data.subscriptionId = answer.subscription.id;
        data.secret = answer.secret;
        data.url = url;

        return true;
      },

      /** Unsubscribes; one Lupeno no longer has (the key revoked, removed on the Webhooks screen) is gone already. */
      async delete(this: IHookFunctions): Promise<boolean> {
        const data = this.getWorkflowStaticData('node') as StaticSubscription;

        if (data.subscriptionId !== undefined) {
          try {
            await lupenoApiRequest.call(
              this,
              TRIGGER_OPERATIONS.delete!.method,
              pathOf(TRIGGER_OPERATIONS.delete!.path, { subscriptionId: data.subscriptionId }),
            );
          } catch (error) {
            // Gone already: the key was revoked, or the subscription removed on the Webhooks screen.
            if (!(error instanceof NodeApiError) || error.httpCode !== '404') {
              throw error instanceof NodeApiError
                ? error
                : new NodeApiError(this.getNode(), error as JsonObject);
            }
          }
        }

        delete data.subscriptionId;
        delete data.secret;
        delete data.url;

        return true;
      },
    },
  };

  webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
    const data = this.getWorkflowStaticData('node') as StaticSubscription;
    const request = this.getRequestObject();
    const raw =
      request.rawBody === undefined
        ? JSON.stringify(this.getBodyData())
        : request.rawBody.toString('utf8');
    const signature = headerOf(this.getHeaderData(), 'Lupeno-Signature');
    const valid =
      data.secret !== undefined &&
      verifyLupenoSignature(data.secret, signature, raw, Math.floor(Date.now() / 1000));

    if (!valid) {
      // Not from Lupeno, replayed, or signed with another subscription's secret: refused, and nothing runs.
      const response = this.getResponseObject();

      response.status(401).send({ error: 'invalid_signature' }).end();

      return Promise.resolve({ noWebhookResponse: true });
    }

    const body = this.getBodyData();
    const events = this.getNodeParameter('events') as string[];

    // A sample from the Webhooks screen may carry a type this node does not listen to: nothing runs.
    if (typeof body.type !== 'string' || !events.includes(body.type)) {
      return Promise.resolve({ webhookResponse: { received: true, ignored: true } });
    }

    return Promise.resolve({ workflowData: [this.helpers.returnJsonArray([body])] });
  }
}
