import type { IDataObject, IHttpRequestOptions } from 'n8n-workflow';
import { vi } from 'vitest';

/**
 * Just enough of n8n's function contexts for the nodes' code: parameters from a map, the credential, and an HTTP
 * helper that records every request and answers from a queue (an `Error` in the queue is thrown, as n8n's helper
 * throws an HTTP failure).
 */
export interface FakeHttp {
  requests: IHttpRequestOptions[];
  answers: unknown[];
}

export const fakeHttp = (...answers: unknown[]): FakeHttp => ({ requests: [], answers });

/** An n8n HTTP failure as its helper throws it: the response body is Lupeno's problem. */
export const httpError = (status: number, problem: IDataObject): Error =>
  Object.assign(new Error(`Request failed with status code ${status}`), {
    httpCode: String(status),
    response: { status, body: problem },
  });

const node = {
  id: 'n1',
  name: 'Lupeno',
  type: 'n8n-nodes-lupeno.lupeno',
  typeVersion: 1,
  position: [0, 0],
  parameters: {},
};

const base = (http: FakeHttp, credentials: IDataObject) => ({
  getNode: () => node,
  getCredentials: vi.fn(() => Promise.resolve(credentials)),
  helpers: {
    httpRequestWithAuthentication: vi.fn((_: string, options: IHttpRequestOptions) => {
      http.requests.push(options);

      const next = http.answers.shift();

      return next instanceof Error ? Promise.reject(next) : Promise.resolve(next);
    }),
    prepareBinaryData: vi.fn((data: Buffer, fileName: string, mimeType: string) =>
      Promise.resolve({ data: data.toString('base64'), fileName, mimeType }),
    ),
    returnJsonArray: (items: IDataObject[]) => items.map((json) => ({ json })),
  },
});

const parameterOf =
  (parameters: IDataObject[]) =>
  (name: string, i = 0, fallback?: unknown): unknown => {
    const value = parameters[i]?.[name];

    if (value !== undefined) return value;
    if (fallback !== undefined) return fallback;

    throw new Error(`Could not get parameter "${name}"`);
  };

/** An `IExecuteFunctions` for one run over `parameters.length` items. */
export const executeContext = (
  parameters: IDataObject[],
  http: FakeHttp,
  options: { continueOnFail?: boolean; credentials?: IDataObject } = {},
) => ({
  ...base(
    http,
    options.credentials ?? { apiKey: 'lup_test_x', baseUrl: 'https://api.lupeno.dev/' },
  ),
  getInputData: () => parameters.map(() => ({ json: {} })),
  getNodeParameter: parameterOf(parameters),
  getExecutionId: () => 'exec-1',
  continueOnFail: () => options.continueOnFail ?? false,
});

/** An `ILoadOptionsFunctions` with the node's current parameters. */
export const loadOptionsContext = (current: IDataObject, http: FakeHttp) => ({
  ...base(http, { apiKey: 'lup_test_x', baseUrl: 'https://api.lupeno.com' }),
  getCurrentNodeParameter: (name: string) => current[name],
  getNodeParameter: parameterOf([current]),
});

/** An `IHookFunctions` for the trigger's subscribe and unsubscribe, its static data kept in `staticData`. */
export const hookContext = (
  parameters: IDataObject,
  http: FakeHttp,
  staticData: IDataObject,
  url = 'https://n8n.example.com/webhook/abc/webhook',
) => ({
  ...base(http, { apiKey: 'lup_live_x', baseUrl: 'https://api.lupeno.com' }),
  getNodeParameter: parameterOf([parameters]),
  getNodeWebhookUrl: () => url,
  getWorkflowStaticData: () => staticData,
  getWorkflow: () => ({ id: 'w1', name: 'Orders to CRM', active: true }),
});

/** An `IWebhookFunctions` for one delivery. */
export const webhookContext = (
  parameters: IDataObject,
  staticData: IDataObject,
  delivery: { body: string; signature?: string },
) => {
  const response = {
    statusCode: 200,
    sent: undefined as unknown,
    status(code: number) {
      this.statusCode = code;

      return this;
    },
    send(body: unknown) {
      this.sent = body;

      return this;
    },
    end() {
      return this;
    },
  };

  return {
    response,
    context: {
      ...base(fakeHttp(), { apiKey: 'lup_live_x', baseUrl: 'https://api.lupeno.com' }),
      getNodeParameter: parameterOf([parameters]),
      getWorkflowStaticData: () => staticData,
      getRequestObject: () => ({ rawBody: Buffer.from(delivery.body, 'utf8') }),
      getHeaderData: () =>
        delivery.signature === undefined ? {} : { 'lupeno-signature': delivery.signature },
      getBodyData: () => JSON.parse(delivery.body) as IDataObject,
      getResponseObject: () => response,
    },
  };
};
