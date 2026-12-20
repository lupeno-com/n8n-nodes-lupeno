import type {
  IAuthenticateGeneric,
  ICredentialTestRequest,
  ICredentialType,
  INodeProperties,
} from 'n8n-workflow';

/**
 * A Lupeno API key (`lup_live_…` or `lup_test_…`), made in Lupeno under Organization → Integrations → API keys.
 * Its mode, scopes and event decide what the nodes reach; the test asks `GET /v1/organization`, which answers who
 * the key is.
 */
export class LupenoApi implements ICredentialType {
  name = 'lupenoApi';

  displayName = 'Lupeno API';

  icon = { light: 'file:lupeno.svg', dark: 'file:lupeno.dark.svg' } as const;

  documentationUrl = 'https://lupeno.com/developers/guides/n8n';

  properties: INodeProperties[] = [
    {
      displayName: 'API Key',
      name: 'apiKey',
      type: 'string',
      typeOptions: { password: true },
      default: '',
      required: true,
      placeholder: 'lup_test_…',
      description:
        'Made in Lupeno under Organization → Integrations → API keys. Start with a test key (lup_test_…): it sees only events in test mode.',
    },
    {
      displayName: 'Base URL',
      name: 'baseUrl',
      type: 'string',
      default: 'https://api.lupeno.com',
      description: 'Leave as it is unless Lupeno asked you to use another address',
    },
  ];

  authenticate: IAuthenticateGeneric = {
    type: 'generic',
    properties: {
      headers: {
        Authorization: '=Bearer {{$credentials.apiKey}}',
      },
    },
  };

  test: ICredentialTestRequest = {
    request: {
      baseURL: '={{$credentials.baseUrl.replace(/\\/+$/, "")}}',
      url: '/v1/organization',
      method: 'GET',
    },
  };
}
