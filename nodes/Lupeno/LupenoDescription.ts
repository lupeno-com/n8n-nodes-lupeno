import type { INodeProperties } from 'n8n-workflow';

/**
 * The Lupeno node's parameters: one resource at a time, each operation a `/v1` call (see `Lupeno.node.ts` and the
 * test that checks every path against `openapi.public.json`).
 */

const show = (resource: string, operation: string[]) => ({
  show: { resource: [resource], operation },
});

const eventField = (resource: string, operation: string[]): INodeProperties => ({
  displayName: 'Event Name or ID',
  name: 'eventId',
  type: 'options',
  typeOptions: { loadOptionsMethod: 'getEvents' },
  required: true,
  default: '',
  description:
    'The event. Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
  displayOptions: show(resource, operation),
});

const idField = (
  name: string,
  displayName: string,
  resource: string,
  operation: string[],
  description: string,
): INodeProperties => ({
  displayName,
  name,
  type: 'string',
  required: true,
  default: '',
  placeholder: '00000000-0000-4000-8000-000000000000',
  description,
  displayOptions: show(resource, operation),
});

const listFields = (resource: string, operation: string): INodeProperties[] => [
  {
    displayName: 'Return All',
    name: 'returnAll',
    type: 'boolean',
    default: false,
    description: 'Whether to return all results or only up to a given limit',
    displayOptions: show(resource, [operation]),
  },
  {
    displayName: 'Limit',
    name: 'limit',
    type: 'number',
    typeOptions: { minValue: 1 },
    default: 50,
    description: 'Max number of results to return',
    displayOptions: { show: { resource: [resource], operation: [operation], returnAll: [false] } },
  },
];

export const resourceProperty: INodeProperties = {
  displayName: 'Resource',
  name: 'resource',
  type: 'options',
  noDataExpression: true,
  options: [
    { name: 'Attendee', value: 'attendee' },
    { name: 'Check-In', value: 'checkIn' },
    { name: 'Discount Code', value: 'discountCode' },
    { name: 'Document', value: 'document' },
    { name: 'Event', value: 'event' },
    { name: 'Order', value: 'order' },
    { name: 'Organization', value: 'organization' },
    { name: 'Ticket', value: 'ticket' },
  ],
  default: 'order',
};

const operations: INodeProperties[] = [
  {
    displayName: 'Operation',
    name: 'operation',
    type: 'options',
    noDataExpression: true,
    displayOptions: { show: { resource: ['organization'] } },
    options: [
      {
        name: 'Get',
        value: 'get',
        action: 'Get the organization and the key',
        description: 'Who the API key belongs to and what it may do',
      },
    ],
    default: 'get',
  },
  {
    displayName: 'Operation',
    name: 'operation',
    type: 'options',
    noDataExpression: true,
    displayOptions: { show: { resource: ['event'] } },
    options: [
      {
        name: 'Create',
        value: 'create',
        action: 'Create an event',
        description: 'A draft event; the key needs the events scope',
      },
      {
        name: 'Duplicate',
        value: 'duplicate',
        action: 'Duplicate an event',
        description:
          'Copy an event to a new date: its ticket types, page, program and payments come along, its sales do not',
      },
      { name: 'Get', value: 'get', action: 'Get an event' },
      { name: 'Get Many', value: 'getAll', action: 'Get many events' },
      {
        name: 'Get Ticket Types',
        value: 'getTiers',
        action: 'Get the ticket types of an event',
        description: 'The event’s ticket types with prices and availability',
      },
      {
        name: 'Publish',
        value: 'publish',
        action: 'Publish an event',
        description: 'Put the event’s page up; a test-mode event goes up as a rehearsal',
      },
    ],
    default: 'getAll',
  },
  {
    displayName: 'Operation',
    name: 'operation',
    type: 'options',
    noDataExpression: true,
    displayOptions: { show: { resource: ['order'] } },
    options: [
      {
        name: 'Cancel',
        value: 'cancel',
        action: 'Cancel an order',
        description: 'Cancel an unpaid order; its tickets go back on sale',
      },
      {
        name: 'Create',
        value: 'create',
        action: 'Create an order',
        description: 'A complimentary order, one paid outside Lupeno, or one paid by proforma',
      },
      { name: 'Get', value: 'get', action: 'Get an order' },
      { name: 'Get Many', value: 'getAll', action: 'Get many orders' },
    ],
    default: 'getAll',
  },
  {
    displayName: 'Operation',
    name: 'operation',
    type: 'options',
    noDataExpression: true,
    displayOptions: { show: { resource: ['ticket'] } },
    options: [
      {
        name: 'Assign',
        value: 'assign',
        action: 'Assign a ticket',
        description: 'Give a ticket its holder’s name and email',
      },
      { name: 'Get', value: 'get', action: 'Get a ticket' },
      { name: 'Get Many', value: 'getAll', action: 'Get many tickets' },
    ],
    default: 'getAll',
  },
  {
    displayName: 'Operation',
    name: 'operation',
    type: 'options',
    noDataExpression: true,
    displayOptions: { show: { resource: ['attendee'] } },
    options: [{ name: 'Get Many', value: 'getAll', action: 'Get many attendees' }],
    default: 'getAll',
  },
  {
    displayName: 'Operation',
    name: 'operation',
    type: 'options',
    noDataExpression: true,
    displayOptions: { show: { resource: ['discountCode'] } },
    options: [
      { name: 'Create', value: 'create', action: 'Create a discount code' },
      {
        name: 'Deactivate',
        value: 'revoke',
        action: 'Deactivate a discount code',
        description: 'Orders already placed keep their discount',
      },
      { name: 'Get', value: 'get', action: 'Get a discount code' },
      { name: 'Get Many', value: 'getAll', action: 'Get many discount codes' },
    ],
    default: 'create',
  },
  {
    displayName: 'Operation',
    name: 'operation',
    type: 'options',
    noDataExpression: true,
    displayOptions: { show: { resource: ['checkIn'] } },
    options: [
      {
        name: 'Record',
        value: 'create',
        action: 'Check a ticket in',
        description: 'By ticket ID, or by the text its QR code holds',
      },
      { name: 'Get Many', value: 'getAll', action: 'Get many check ins' },
      {
        name: 'Undo',
        value: 'delete',
        action: 'Undo a check in',
        description: 'Check a ticket back out',
      },
    ],
    default: 'create',
  },
  {
    displayName: 'Operation',
    name: 'operation',
    type: 'options',
    noDataExpression: true,
    displayOptions: { show: { resource: ['document'] } },
    options: [
      {
        name: 'Download',
        value: 'download',
        action: 'Download a document',
        description: 'The PDF; the key needs the pii scope',
      },
      {
        name: 'Get Many',
        value: 'getAll',
        action: 'Get many documents',
        description: 'An order’s proforma, tax document and credit notes',
      },
    ],
    default: 'getAll',
  },
];

const forEventCreate = (more: Record<string, string[]> = {}) => ({
  show: { resource: ['event'], operation: ['create'], ...more },
});

const eventFields: INodeProperties[] = [
  {
    displayName:
      'Needs a key with the events scope, which only an owner or admin of the organization can make. A test key (lup_test_…) makes test-mode events. Lupeno limits how many events an organization makes through the API a day: past it, it answers 429 api.event_limit.',
    name: 'eventsScopeNotice',
    type: 'notice',
    default: '',
    displayOptions: show('event', ['create', 'duplicate']),
  },
  {
    displayName:
      'Needs a key with the events scope. A test-mode event (every event a test key makes) is published as a rehearsal: its page is up, nothing sells live. While something is unfinished, Lupeno refuses with 409 event.not_publishable and names each blocker (errors.publish).',
    name: 'publishNotice',
    type: 'notice',
    default: '',
    displayOptions: show('event', ['publish']),
  },
  eventField('event', ['get', 'getTiers', 'duplicate', 'publish']),
  ...listFields('event', 'getAll'),
  {
    displayName: 'Title',
    name: 'title',
    type: 'string',
    required: true,
    default: '',
    displayOptions: show('event', ['create']),
  },
  {
    displayName: 'Starts At',
    name: 'startsAt',
    type: 'dateTime',
    required: true,
    default: '',
    displayOptions: show('event', ['create']),
  },
  {
    displayName: 'Ends At',
    name: 'endsAt',
    type: 'dateTime',
    required: true,
    default: '',
    displayOptions: show('event', ['create']),
  },
  {
    displayName: 'Format',
    name: 'format',
    type: 'options',
    default: 'venue',
    displayOptions: show('event', ['create']),
    options: [
      { name: 'Hybrid', value: 'hybrid', description: 'At a venue and online' },
      { name: 'Online', value: 'online' },
      { name: 'Venue', value: 'venue' },
    ],
  },
  {
    displayName: 'Venue Name',
    name: 'venueName',
    type: 'string',
    default: '',
    displayOptions: forEventCreate({ format: ['venue', 'hybrid'] }),
  },
  {
    displayName: 'Venue Address',
    name: 'venueAddress',
    type: 'string',
    default: '',
    description: 'The street address; the event page’s map is made from it',
    displayOptions: forEventCreate({ format: ['venue', 'hybrid'] }),
  },
  {
    displayName: 'Online URL',
    name: 'onlineUrl',
    type: 'string',
    default: '',
    placeholder: 'https://…',
    description:
      'Where the event is watched. Buyers get it with their tickets; it is never shown on the page.',
    displayOptions: forEventCreate({ format: ['online', 'hybrid'] }),
  },
  {
    displayName: 'Additional Fields',
    name: 'additionalFields',
    type: 'collection',
    placeholder: 'Add Field',
    default: {},
    displayOptions: show('event', ['create']),
    options: [
      {
        displayName: 'Address (Slug)',
        name: 'slug',
        type: 'string',
        default: '',
        placeholder: 'summer-concert',
        description:
          'The page’s address after lupeno.com/e/: lowercase letters, digits and single hyphens. Empty: made from the title.',
      },
      {
        displayName: 'Description',
        name: 'description',
        type: 'string',
        typeOptions: { rows: 4 },
        default: '',
        description: 'The event page’s text, in the event’s language',
      },
      {
        displayName: 'Free or Paid',
        name: 'billingTier',
        type: 'options',
        default: 'free',
        options: [
          {
            name: 'Free',
            value: 'free',
            description: 'Sells nothing priced; its places are capped',
          },
          {
            name: 'Paid',
            value: 'paid',
            description: 'Sells priced tickets; each carries Lupeno’s ticket fee',
          },
        ],
      },
      {
        displayName: 'Language',
        name: 'defaultLanguage',
        type: 'options',
        default: 'cs',
        description:
          'The language the title and description are written in. Not set: the language of whoever made the key.',
        options: [
          { name: 'Czech', value: 'cs' },
          { name: 'English', value: 'en' },
        ],
      },
      {
        displayName: 'Listed in Directory',
        name: 'listed',
        type: 'boolean',
        default: true,
        description:
          'Whether the event shows in Lupeno’s public directory once published (a test-mode event never does)',
      },
      {
        displayName: 'Time Zone',
        name: 'timezone',
        type: 'string',
        default: 'Europe/Prague',
        description: 'The IANA time zone the event’s dates are shown in',
      },
    ],
  },
  {
    displayName: 'Title',
    name: 'title',
    type: 'string',
    default: '',
    description: 'The copy’s title. Empty: the original’s with “(copy)”.',
    displayOptions: show('event', ['duplicate']),
  },
  {
    displayName: 'Starts At',
    name: 'startsAt',
    type: 'dateTime',
    default: '',
    description:
      'The copy’s start; its end keeps the original’s length. Empty: the original’s date.',
    displayOptions: show('event', ['duplicate']),
  },
  {
    displayName: 'Dates Follow',
    name: 'datesFollow',
    type: 'boolean',
    default: true,
    description:
      'Whether the program and the sale windows of ticket types and extras move with a new start',
    displayOptions: show('event', ['duplicate']),
  },
  {
    displayName: 'Additional Fields',
    name: 'additionalFields',
    type: 'collection',
    placeholder: 'Add Field',
    default: {},
    displayOptions: show('event', ['duplicate']),
    options: [
      {
        displayName: 'Address (Slug)',
        name: 'slug',
        type: 'string',
        default: '',
        placeholder: 'summer-concert-2027',
        description: 'The copy’s address after lupeno.com/e/. Empty: made from the title.',
      },
      {
        displayName: 'Ends At',
        name: 'endsAt',
        type: 'dateTime',
        default: '',
        description: 'Only to change the copy’s length',
      },
      {
        displayName: 'Keep in Tour',
        name: 'keepInTour',
        type: 'boolean',
        default: false,
        description: 'Whether the copy joins the original’s tour, if it has one',
      },
    ],
  },
  {
    displayName: 'Filters',
    name: 'filters',
    type: 'collection',
    placeholder: 'Add Filter',
    default: {},
    displayOptions: show('event', ['getAll']),
    options: [
      {
        displayName: 'State',
        name: 'state',
        type: 'options',
        default: 'published',
        options: [
          { name: 'Archived', value: 'archived' },
          { name: 'Cancelled', value: 'cancelled' },
          { name: 'Draft', value: 'draft' },
          { name: 'Published', value: 'published' },
        ],
      },
      {
        displayName: 'Ends After',
        name: 'endsAfter',
        type: 'dateTime',
        default: '',
        description: 'Only events that end at or after this moment',
      },
    ],
  },
];

const ORDER_STATES = [
  { name: 'Approved', value: 'approved' },
  { name: 'Cancelled', value: 'cancelled' },
  { name: 'Declined', value: 'declined' },
  { name: 'Expired', value: 'expired' },
  { name: 'Overdue', value: 'overdue' },
  { name: 'Paid', value: 'paid' },
  { name: 'Partially Refunded', value: 'partially_refunded' },
  { name: 'Pending Approval', value: 'pending_approval' },
  { name: 'Pending Payment', value: 'pending_payment' },
  { name: 'Refunded', value: 'refunded' },
];

const orderFields: INodeProperties[] = [
  idField('orderId', 'Order ID', 'order', ['get', 'cancel'], 'The order’s ID'),
  eventField('order', ['getAll', 'create']),
  ...listFields('order', 'getAll'),
  {
    displayName: 'Filters',
    name: 'filters',
    type: 'collection',
    placeholder: 'Add Filter',
    default: {},
    displayOptions: show('order', ['getAll']),
    options: [
      {
        displayName: 'State',
        name: 'state',
        type: 'options',
        default: 'paid',
        options: ORDER_STATES,
      },
    ],
  },
  {
    displayName: 'Kind',
    name: 'kind',
    type: 'options',
    required: true,
    default: 'comp',
    displayOptions: show('order', ['create']),
    options: [
      {
        name: 'Complimentary',
        value: 'comp',
        description: 'Free tickets given away — needs a reason',
      },
      {
        name: 'Paid Outside Lupeno',
        value: 'paid_outside',
        description: 'Cash, a card terminal or anything else, already taken',
      },
      {
        name: 'Proforma',
        value: 'proforma',
        description: 'Tickets held while the buyer pays a proforma by transfer',
      },
    ],
  },
  {
    displayName: 'Buyer Name',
    name: 'buyerName',
    type: 'string',
    required: true,
    default: '',
    displayOptions: show('order', ['create']),
  },
  {
    displayName: 'Buyer Email',
    name: 'buyerEmail',
    type: 'string',
    placeholder: 'name@email.com',
    required: true,
    default: '',
    displayOptions: show('order', ['create']),
  },
  {
    displayName: 'Tickets',
    name: 'items',
    type: 'fixedCollection',
    typeOptions: { multipleValues: true },
    placeholder: 'Add Ticket Type',
    required: true,
    default: {},
    displayOptions: show('order', ['create']),
    options: [
      {
        displayName: 'Ticket Type',
        name: 'item',
        values: [
          {
            displayName: 'Ticket Type Name or ID',
            name: 'tierId',
            type: 'options',
            typeOptions: { loadOptionsMethod: 'getTiers', loadOptionsDependsOn: ['eventId'] },
            default: '',
            description:
              'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
          },
          {
            displayName: 'Quantity',
            name: 'quantity',
            type: 'number',
            typeOptions: { minValue: 1, maxValue: 200 },
            default: 1,
          },
          {
            displayName: 'Price per Ticket (Minor Units)',
            name: 'amountMinor',
            type: 'number',
            typeOptions: { minValue: 0 },
            default: 0,
            description:
              'Only for a pay-what-you-want ticket type: the price per ticket in minor units (12345 = 123.45). Leave 0 for its suggested price.',
          },
        ],
      },
    ],
  },
  {
    displayName: 'Additional Fields',
    name: 'additionalFields',
    type: 'collection',
    placeholder: 'Add Field',
    default: {},
    displayOptions: show('order', ['create']),
    options: [
      {
        displayName: 'Buyer Phone',
        name: 'phone',
        type: 'string',
        default: '',
      },
      {
        displayName: 'Days Held (Proforma)',
        name: 'holdDays',
        type: 'number',
        typeOptions: { minValue: 1, maxValue: 30 },
        default: 14,
      },
      {
        displayName: 'Language',
        name: 'locale',
        type: 'options',
        default: 'cs',
        description: 'The buyer’s language for mail and documents',
        options: [
          { name: 'Czech', value: 'cs' },
          { name: 'English', value: 'en' },
        ],
      },
      {
        displayName: 'Note',
        name: 'note',
        type: 'string',
        default: '',
      },
      {
        displayName: 'Paid On (Paid Outside)',
        name: 'paidOn',
        type: 'dateTime',
        default: '',
        description: 'The day the money was taken',
      },
      {
        displayName: 'Payment Method (Paid Outside)',
        name: 'method',
        type: 'options',
        default: 'cash',
        options: [
          { name: 'Cash', value: 'cash' },
          { name: 'Card Terminal', value: 'terminal' },
          { name: 'Other', value: 'other' },
        ],
      },
      {
        displayName: 'Reason (Complimentary)',
        name: 'compReason',
        type: 'string',
        default: '',
        description: 'Why the tickets are given away — required for a complimentary order',
      },
    ],
  },
];

const ticketFields: INodeProperties[] = [
  idField('ticketId', 'Ticket ID', 'ticket', ['get', 'assign'], 'The ticket’s ID'),
  eventField('ticket', ['getAll']),
  ...listFields('ticket', 'getAll'),
  {
    displayName: 'Filters',
    name: 'filters',
    type: 'collection',
    placeholder: 'Add Filter',
    default: {},
    displayOptions: show('ticket', ['getAll']),
    options: [
      { displayName: 'Order ID', name: 'orderId', type: 'string', default: '' },
      {
        displayName: 'Status',
        name: 'status',
        type: 'options',
        default: 'valid',
        options: [
          { name: 'Valid', value: 'valid' },
          { name: 'Voided', value: 'voided' },
        ],
      },
      {
        displayName: 'Checked In',
        name: 'checkedIn',
        type: 'boolean',
        default: true,
        description: 'Whether to return only tickets that came in (or only those that did not)',
      },
    ],
  },
  {
    displayName: 'Holder Name',
    name: 'name',
    type: 'string',
    required: true,
    default: '',
    displayOptions: show('ticket', ['assign']),
  },
  {
    displayName: 'Holder Email',
    name: 'email',
    type: 'string',
    placeholder: 'name@email.com',
    required: true,
    default: '',
    displayOptions: show('ticket', ['assign']),
  },
];

const attendeeFields: INodeProperties[] = [
  eventField('attendee', ['getAll']),
  ...listFields('attendee', 'getAll'),
];

const discountCodeFields: INodeProperties[] = [
  idField('codeId', 'Discount Code ID', 'discountCode', ['get', 'revoke'], 'The code’s ID'),
  eventField('discountCode', ['create', 'getAll']),
  ...listFields('discountCode', 'getAll'),
  {
    displayName: 'Code',
    name: 'code',
    type: 'string',
    required: true,
    default: '',
    placeholder: 'SUMMER25',
    description: 'Letters A–Z, digits, - and _, 3 to 40 of them (spaces dropped, upper-cased)',
    displayOptions: show('discountCode', ['create']),
  },
  {
    displayName: 'Discount Type',
    name: 'kind',
    type: 'options',
    required: true,
    default: 'percent',
    displayOptions: show('discountCode', ['create']),
    options: [
      { name: 'Percent', value: 'percent' },
      { name: 'Fixed Amount', value: 'fixed' },
    ],
  },
  {
    displayName: 'Percent Off',
    name: 'percent',
    type: 'number',
    typeOptions: { minValue: 0.01, maxValue: 100, numberPrecision: 2 },
    default: 10,
    displayOptions: {
      show: { resource: ['discountCode'], operation: ['create'], kind: ['percent'] },
    },
  },
  {
    displayName: 'Amount Off (Minor Units)',
    name: 'amountMinor',
    type: 'number',
    typeOptions: { minValue: 1 },
    default: 10000,
    description: 'Per ticket, in minor units: 10000 is 100.00',
    displayOptions: {
      show: { resource: ['discountCode'], operation: ['create'], kind: ['fixed'] },
    },
  },
  {
    displayName: 'Additional Fields',
    name: 'additionalFields',
    type: 'collection',
    placeholder: 'Add Field',
    default: {},
    displayOptions: show('discountCode', ['create']),
    options: [
      {
        displayName: 'Max Per Order',
        name: 'maxPerOrder',
        type: 'number',
        typeOptions: { minValue: 1 },
        default: 1,
      },
      {
        displayName: 'Max Uses',
        name: 'maxUses',
        type: 'number',
        typeOptions: { minValue: 1 },
        default: 1,
      },
      {
        displayName: 'Ticket Type Names or IDs',
        name: 'tierIds',
        type: 'multiOptions',
        typeOptions: { loadOptionsMethod: 'getTiers', loadOptionsDependsOn: ['eventId'] },
        default: [],
        description:
          'Only these ticket types; none means all. Choose from the list, or specify IDs using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
      },
      { displayName: 'Valid From', name: 'validFrom', type: 'dateTime', default: '' },
      { displayName: 'Valid Until', name: 'validUntil', type: 'dateTime', default: '' },
    ],
  },
];

const checkInFields: INodeProperties[] = [
  eventField('checkIn', ['create', 'delete', 'getAll']),
  ...listFields('checkIn', 'getAll'),
  {
    displayName: 'Find Ticket By',
    name: 'by',
    type: 'options',
    default: 'ticketId',
    displayOptions: show('checkIn', ['create']),
    options: [
      { name: 'Ticket ID', value: 'ticketId' },
      {
        name: 'QR Code Text',
        value: 'code',
        description: 'The text the ticket’s QR code holds, as scanned',
      },
    ],
  },
  {
    displayName: 'Ticket ID',
    name: 'ticketId',
    type: 'string',
    required: true,
    default: '',
    displayOptions: {
      show: { resource: ['checkIn'], operation: ['create'], by: ['ticketId'] },
    },
  },
  idField('ticketId', 'Ticket ID', 'checkIn', ['delete'], 'The ticket to check back out'),
  {
    displayName: 'QR Code Text',
    name: 'code',
    type: 'string',
    required: true,
    default: '',
    displayOptions: { show: { resource: ['checkIn'], operation: ['create'], by: ['code'] } },
  },
];

const documentFields: INodeProperties[] = [
  idField('orderId', 'Order ID', 'document', ['getAll'], 'The order whose documents to list'),
  idField('documentId', 'Document ID', 'document', ['download'], 'The document to download'),
  {
    displayName: 'Put Output File in Field',
    name: 'binaryPropertyName',
    type: 'string',
    required: true,
    default: 'data',
    hint: 'The name of the output binary field to put the PDF in',
    displayOptions: show('document', ['download']),
  },
];

export const lupenoProperties: INodeProperties[] = [
  resourceProperty,
  ...operations,
  ...eventFields,
  ...orderFields,
  ...ticketFields,
  ...attendeeFields,
  ...discountCodeFields,
  ...checkInFields,
  ...documentFields,
];
