import type {
  IDataObject,
  IExecuteFunctions,
  ILoadOptionsFunctions,
  INodeExecutionData,
  INodePropertyOptions,
  INodeType,
  INodeTypeDescription,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

import { idempotencyKeyOf, lupenoApiRequest, lupenoApiRequestAllItems } from './GenericFunctions';
import { lupenoProperties } from './LupenoDescription';
import { OPERATIONS, pathOf } from './operations';

/** The values of the path's `{parameters}`, read from the node's parameters of the same name. */
const PATH_PARAMETERS = ['eventId', 'orderId', 'ticketId', 'codeId', 'documentId'] as const;

const trimmed = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

/** An n8n date-time (`2026-11-28T10:00:00`, maybe without a zone) as the API's ISO instant; empty stays out. */
const instantOf = (value: unknown): string | undefined => {
  const text = trimmed(value);

  if (text === '') return undefined;

  const parsed = new Date(text);

  return Number.isNaN(parsed.getTime()) ? text : parsed.toISOString();
};

const dayOf = (value: unknown): string | undefined => {
  const text = trimmed(value);

  return text === '' ? undefined : text.slice(0, 10);
};

/** The JSON body of a write, from the node's parameters for item `i`. */
export function bodyOf(this: IExecuteFunctions, key: string, i: number): IDataObject | undefined {
  switch (key) {
    case 'event.create': {
      const extra = this.getNodeParameter('additionalFields', i, {});
      const format = trimmed(this.getNodeParameter('format', i, 'venue')) || 'venue';
      // A field the chosen format hides is not sent, even when it kept a value from before.
      const venueName =
        format === 'online' ? '' : trimmed(this.getNodeParameter('venueName', i, ''));
      const venueAddress =
        format === 'online' ? '' : trimmed(this.getNodeParameter('venueAddress', i, ''));
      const onlineUrl =
        format === 'venue' ? '' : trimmed(this.getNodeParameter('onlineUrl', i, ''));

      return {
        title: trimmed(this.getNodeParameter('title', i)),
        startsAt: instantOf(this.getNodeParameter('startsAt', i)),
        endsAt: instantOf(this.getNodeParameter('endsAt', i)),
        format,
        ...(venueName === '' && venueAddress === ''
          ? {}
          : {
              venue: {
                ...(venueName === '' ? {} : { name: venueName }),
                ...(venueAddress === '' ? {} : { address: venueAddress }),
              },
            }),
        ...(onlineUrl === '' ? {} : { onlineUrl }),
        ...(trimmed(extra.timezone) === '' ? {} : { timezone: trimmed(extra.timezone) }),
        ...(trimmed(extra.description) === '' ? {} : { description: trimmed(extra.description) }),
        ...(extra.billingTier === undefined ? {} : { billingTier: extra.billingTier }),
        ...(extra.defaultLanguage === undefined ? {} : { defaultLanguage: extra.defaultLanguage }),
        ...(typeof extra.listed === 'boolean' ? { listed: extra.listed } : {}),
        ...(trimmed(extra.slug) === '' ? {} : { slug: trimmed(extra.slug) }),
      };
    }
    case 'event.duplicate': {
      const extra = this.getNodeParameter('additionalFields', i, {});
      const title = trimmed(this.getNodeParameter('title', i, ''));
      const startsAt = instantOf(this.getNodeParameter('startsAt', i, ''));
      const endsAt = instantOf(extra.endsAt);

      return {
        ...(title === '' ? {} : { title }),
        ...(startsAt === undefined ? {} : { startsAt }),
        ...(endsAt === undefined ? {} : { endsAt }),
        datesFollow: this.getNodeParameter('datesFollow', i, true) !== false,
        ...(typeof extra.keepInTour === 'boolean' ? { keepInTour: extra.keepInTour } : {}),
        ...(trimmed(extra.slug) === '' ? {} : { slug: trimmed(extra.slug) }),
      };
    }
    case 'order.create': {
      const extra = this.getNodeParameter('additionalFields', i, {});
      const items = (
        (this.getNodeParameter('items', i, {}) as { item?: IDataObject[] }).item ?? []
      ).map((item) => ({
        tierId: trimmed(item.tierId),
        quantity: Number(item.quantity ?? 1),
        ...(Number(item.amountMinor ?? 0) > 0 ? { amountMinor: Number(item.amountMinor) } : {}),
      }));

      if (items.length === 0) {
        throw new NodeOperationError(this.getNode(), 'Add at least one ticket type', {
          itemIndex: i,
        });
      }

      return {
        kind: this.getNodeParameter('kind', i) as string,
        items,
        buyer: {
          name: trimmed(this.getNodeParameter('buyerName', i)),
          email: trimmed(this.getNodeParameter('buyerEmail', i)),
          ...(trimmed(extra.phone) === '' ? {} : { phone: trimmed(extra.phone) }),
        },
        ...(extra.locale === undefined ? {} : { locale: extra.locale }),
        ...(trimmed(extra.compReason) === '' ? {} : { compReason: trimmed(extra.compReason) }),
        ...(extra.method === undefined ? {} : { method: extra.method }),
        ...(dayOf(extra.paidOn) === undefined ? {} : { paidOn: dayOf(extra.paidOn) }),
        ...(extra.holdDays === undefined ? {} : { holdDays: Number(extra.holdDays) }),
        ...(trimmed(extra.note) === '' ? {} : { note: trimmed(extra.note) }),
      };
    }
    case 'ticket.assign':
      return {
        name: trimmed(this.getNodeParameter('name', i)),
        email: trimmed(this.getNodeParameter('email', i)),
      };
    case 'discountCode.create': {
      const kind = this.getNodeParameter('kind', i) as 'percent' | 'fixed';
      const extra = this.getNodeParameter('additionalFields', i, {});

      return {
        code: trimmed(this.getNodeParameter('code', i)),
        kind,
        ...(kind === 'percent'
          ? { percentBp: Math.round(Number(this.getNodeParameter('percent', i)) * 100) }
          : { amountMinor: Number(this.getNodeParameter('amountMinor', i)) }),
        ...(Array.isArray(extra.tierIds) && extra.tierIds.length > 0
          ? { tierIds: extra.tierIds }
          : {}),
        ...(instantOf(extra.validFrom) === undefined
          ? {}
          : { validFrom: instantOf(extra.validFrom) }),
        ...(instantOf(extra.validUntil) === undefined
          ? {}
          : { validUntil: instantOf(extra.validUntil) }),
        ...(extra.maxUses === undefined ? {} : { maxUses: Number(extra.maxUses) }),
        ...(extra.maxPerOrder === undefined ? {} : { maxPerOrder: Number(extra.maxPerOrder) }),
      };
    }
    case 'checkIn.create':
      return this.getNodeParameter('by', i) === 'code'
        ? { code: trimmed(this.getNodeParameter('code', i)) }
        : { ticketId: trimmed(this.getNodeParameter('ticketId', i)) };
    default:
      return undefined;
  }
}

/** The query of a list, from its filters. */
export function queryOf(this: IExecuteFunctions, key: string, i: number): IDataObject {
  if (!['event.getAll', 'order.getAll', 'ticket.getAll'].includes(key)) return {};

  const filters = this.getNodeParameter('filters', i, {});
  const query: IDataObject = {};

  for (const [name, value] of Object.entries(filters)) {
    if (value === '' || value === undefined || value === null) continue;
    query[name] =
      name === 'endsAfter' ? instantOf(value) : typeof value === 'boolean' ? String(value) : value;
  }

  return query;
}

export class Lupeno implements INodeType {
  description: INodeTypeDescription = {
    displayName: 'Lupeno',
    name: 'lupeno',
    icon: { light: 'file:lupeno.svg', dark: 'file:lupeno.dark.svg' },
    group: ['transform'],
    version: 1,
    subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
    description: 'Read and change events, orders, tickets, discount codes and check-ins in Lupeno',
    defaults: { name: 'Lupeno' },
    usableAsTool: true,
    inputs: [NodeConnectionTypes.Main],
    outputs: [NodeConnectionTypes.Main],
    credentials: [{ name: 'lupenoApi', required: true }],
    properties: lupenoProperties,
  };

  methods = {
    loadOptions: {
      /** The newest events the key reaches (an event-scoped key: its one event). */
      async getEvents(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
        const events = await lupenoApiRequestAllItems.call(this, '/v1/events', {}, 100);

        return events.map((event) => ({
          name: `${trimmed(event.title)} (${trimmed(event.startsAt).slice(0, 10)})`,
          value: trimmed(event.id),
        }));
      },

      /** The chosen event's ticket types. */
      async getTiers(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
        const eventId = trimmed(this.getCurrentNodeParameter('eventId'));

        if (eventId === '') return [];

        const answer = (await lupenoApiRequest.call(
          this,
          'GET',
          pathOf('/v1/events/{eventId}/tiers', { eventId }),
        )) as { items?: IDataObject[] };

        return (answer.items ?? []).map((tier) => ({
          name: trimmed(tier.name),
          value: trimmed(tier.id),
        }));
      },
    },
  };

  async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
    const items = this.getInputData();
    const returnData: INodeExecutionData[] = [];

    for (let i = 0; i < items.length; i++) {
      try {
        const resource = this.getNodeParameter('resource', i);
        const operation = this.getNodeParameter('operation', i);
        const key = `${resource}.${operation}`;
        const spec = OPERATIONS[key];

        if (spec === undefined) {
          throw new NodeOperationError(this.getNode(), `Unknown operation ${key}`, {
            itemIndex: i,
          });
        }

        const values: Record<string, string> = {};

        for (const name of PATH_PARAMETERS) {
          if (spec.path.includes(`{${name}}`))
            values[name] = trimmed(this.getNodeParameter(name, i));
        }

        const path = pathOf(spec.path, values);

        if (spec.list === true) {
          const returnAll = this.getNodeParameter('returnAll', i, false);
          const limit = returnAll ? null : this.getNodeParameter('limit', i, 50);
          const found = await lupenoApiRequestAllItems.call(
            this,
            path,
            queryOf.call(this, key, i),
            limit,
          );

          returnData.push(...found.map((json) => ({ json, pairedItem: { item: i } })));
          continue;
        }

        if (spec.binary === true) {
          const bytes = (await lupenoApiRequest.call(this, spec.method, path, {
            binary: true,
          })) as ArrayBuffer;
          const property = this.getNodeParameter('binaryPropertyName', i, 'data');
          const binary = await this.helpers.prepareBinaryData(
            Buffer.from(bytes),
            `${values.documentId ?? 'document'}.pdf`,
            'application/pdf',
          );

          returnData.push({
            json: { documentId: values.documentId },
            binary: { [property]: binary },
            pairedItem: { item: i },
          });
          continue;
        }

        const body = bodyOf.call(this, key, i);
        const answer = await lupenoApiRequest.call(this, spec.method, path, {
          ...(body === undefined ? {} : { body }),
          ...(spec.idempotent === true
            ? {
                headers: {
                  'Idempotency-Key': idempotencyKeyOf([
                    this.getExecutionId(),
                    this.getNode().name,
                    i,
                    key,
                  ]),
                },
              }
            : {}),
        });
        // A list that is not paged (an event's ticket types, an order's documents): one item each. Only those —
        // an order carries `items` too (its lines), and was split into them (found by the n8n trial, 2026-12-19).
        const list =
          spec.unpagedList === true
            ? (answer as { items?: IDataObject[] } | null)?.items
            : undefined;

        if (Array.isArray(list)) {
          returnData.push(...list.map((json) => ({ json, pairedItem: { item: i } })));
        } else {
          returnData.push({ json: (answer ?? {}) as IDataObject, pairedItem: { item: i } });
        }
      } catch (error) {
        if (this.continueOnFail()) {
          returnData.push({
            json: { error: error instanceof Error ? error.message : String(error) },
            pairedItem: { item: i },
          });
          continue;
        }
        // Lupeno's refusals arrive as NodeApiError already (`lupenoApiRequest`); anything else is wrapped.
        throw error instanceof NodeApiError || error instanceof NodeOperationError
          ? error
          : new NodeOperationError(this.getNode(), error as Error, { itemIndex: i });
      }
    }

    return [returnData];
  }
}
