import { createHash, createHmac, timingSafeEqual } from 'crypto';

import type {
  IDataObject,
  IExecuteFunctions,
  IHookFunctions,
  IHttpRequestMethods,
  IHttpRequestOptions,
  ILoadOptionsFunctions,
  JsonObject,
} from 'n8n-workflow';
import { NodeApiError } from 'n8n-workflow';

type Context = IExecuteFunctions | IHookFunctions | ILoadOptionsFunctions;

export const CREDENTIAL = 'lupenoApi';

/** The address the key's requests go to, without a trailing slash. */
export const baseUrlOf = async (context: Context): Promise<string> => {
  const credentials = await context.getCredentials(CREDENTIAL);
  const raw =
    typeof credentials.baseUrl === 'string' && credentials.baseUrl.trim() !== ''
      ? credentials.baseUrl
      : 'https://api.lupeno.com';

  return raw.trim().replace(/\/+$/u, '');
};

interface Problem {
  title?: string;
  code?: string;
  detail?: string;
  /** Field errors, `field: a, b` each — a refused publish names its blockers under `publish`. */
  errors?: string;
}

/** The problem a Lupeno refusal carries (RFC 9457, `code` stable), when the error has one. */
const problemOf = (error: unknown): Problem => {
  const candidate = error as {
    response?: { body?: unknown; data?: unknown };
    cause?: { response?: { body?: unknown; data?: unknown } };
    description?: unknown;
  };
  const body =
    candidate.response?.body ??
    candidate.response?.data ??
    candidate.cause?.response?.body ??
    candidate.cause?.response?.data;

  if (body !== null && typeof body === 'object') {
    const problem = body as Record<string, unknown>;
    const errors =
      problem.errors !== null && typeof problem.errors === 'object'
        ? Object.entries(problem.errors as Record<string, unknown>)
            .map(
              ([field, messages]) =>
                `${field}: ${Array.isArray(messages) ? messages.join(', ') : String(messages)}`,
            )
            .join('; ')
        : '';

    return {
      ...(typeof problem.title === 'string' ? { title: problem.title } : {}),
      ...(typeof problem.code === 'string' ? { code: problem.code } : {}),
      ...(typeof problem.detail === 'string' ? { detail: problem.detail } : {}),
      ...(errors === '' ? {} : { errors }),
    };
  }

  return {};
};

export interface RequestExtras {
  qs?: IDataObject;
  body?: IDataObject;
  headers?: Record<string, string>;
  /** Raw bytes (a document's PDF) instead of JSON. */
  binary?: boolean;
}

/** One call to `/v1` as the credential's key, a refusal turned into n8n's error with Lupeno's own words and code. */
export async function lupenoApiRequest(
  this: Context,
  method: IHttpRequestMethods,
  path: string,
  extras: RequestExtras = {},
): Promise<unknown> {
  const options: IHttpRequestOptions = {
    method,
    url: `${await baseUrlOf(this)}${path}`,
    headers: {
      accept: extras.binary === true ? 'application/pdf' : 'application/json',
      ...extras.headers,
    },
    ...(extras.qs === undefined ? {} : { qs: extras.qs }),
    ...(extras.body === undefined ? {} : { body: extras.body }),
    ...(extras.binary === true
      ? { encoding: 'arraybuffer' as const, json: false }
      : { json: true }),
  };

  try {
    return await this.helpers.httpRequestWithAuthentication.call(this, CREDENTIAL, options);
  } catch (error) {
    const problem = problemOf(error);

    throw new NodeApiError(this.getNode(), error as JsonObject, {
      ...(problem.title === undefined ? {} : { message: problem.title }),
      ...(problem.code === undefined && problem.detail === undefined && problem.errors === undefined
        ? {}
        : {
            description: [[problem.code, problem.detail].filter(Boolean).join(': '), problem.errors]
              .filter(Boolean)
              .join(' — '),
          }),
    });
  }
}

interface Page {
  items?: IDataObject[];
  nextCursor?: string | null;
}

/** A list read page by page (`nextCursor`) until `limit` items, or all of them when `limit` is null. */
export async function lupenoApiRequestAllItems(
  this: Context,
  path: string,
  qs: IDataObject,
  limit: number | null,
): Promise<IDataObject[]> {
  const items: IDataObject[] = [];
  let cursor: string | undefined;

  do {
    const pageSize = limit === null ? 100 : Math.min(100, limit - items.length);
    const page = (await lupenoApiRequest.call(this, 'GET', path, {
      qs: { ...qs, limit: pageSize, ...(cursor === undefined ? {} : { cursor }) },
    })) as Page;

    items.push(...(page.items ?? []));
    cursor = page.nextCursor ?? undefined;
  } while (cursor !== undefined && (limit === null || items.length < limit));

  return limit === null ? items : items.slice(0, limit);
}

/**
 * The `Idempotency-Key` for a create (16–128 of A–Z a–z 0–9 _ -): the same for the same execution, node, item and
 * operation, so n8n's "Retry On Fail" answers the first result instead of creating twice.
 */
export const idempotencyKeyOf = (parts: (string | number)[]): string =>
  `n8n-${createHash('sha256').update(parts.join(':')).digest('hex')}`;

/**
 * Lupeno's webhook signature, `t=<unix seconds>,v1=<hex HMAC-SHA256 of "<t>.<raw body>">`, checked against the raw
 * body and refused more than five minutes from `nowSeconds`.
 */
export const verifyLupenoSignature = (
  secret: string,
  header: string | undefined,
  rawBody: string,
  nowSeconds: number,
  toleranceSeconds = 300,
): boolean => {
  if (header === undefined || header === '') return false;

  const parts = new Map(
    header.split(',').map((part) => {
      const [key = '', ...rest] = part.trim().split('=');

      return [key, rest.join('=')] as const;
    }),
  );
  const t = Number(parts.get('t'));

  if (!Number.isInteger(t) || Math.abs(nowSeconds - t) > toleranceSeconds) return false;

  const expected = createHmac('sha256', secret).update(`${t}.${rawBody}`, 'utf8').digest();
  const given = Buffer.from(parts.get('v1') ?? '', 'hex');

  return expected.length === given.length && timingSafeEqual(expected, given);
};
