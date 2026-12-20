import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { lupenoProperties } from '../nodes/Lupeno/LupenoDescription';
import { OPERATIONS, TRIGGER_OPERATIONS } from '../nodes/Lupeno/operations';
import { EVENT_TYPES } from '../nodes/LupenoTrigger/LupenoTrigger.node';

/**
 * The node against the published API: every call is an operation `openapi.public.json` publishes, every operation
 * the editor offers has its call, and the trigger offers exactly the webhook types the API sends.
 */
// Vitest runs from the package's directory.
const root = process.cwd();
const document = JSON.parse(
  readFileSync(join(root, 'test/fixtures/openapi.public.json'), 'utf8'),
) as {
  paths: Record<string, Record<string, unknown>>;
  components: { schemas: Record<string, { properties?: Record<string, { enum?: string[] }> }> };
};

describe('the published API', () => {
  it('has every call the nodes make', () => {
    for (const [key, { method, path }] of Object.entries({
      ...OPERATIONS,
      ...TRIGGER_OPERATIONS,
    })) {
      expect(
        document.paths[path]?.[method.toLowerCase()],
        `${key}: ${method} ${path}`,
      ).toBeDefined();
    }
  });

  it('is called for every operation the editor offers', () => {
    const offered = lupenoProperties
      .filter((property) => property.name === 'operation')
      .flatMap((property) =>
        (property.displayOptions?.show?.resource as string[]).flatMap((resource) =>
          (property.options as { value: string }[]).map((option) => `${resource}.${option.value}`),
        ),
      );

    expect(offered.sort()).toEqual(Object.keys(OPERATIONS).sort());
  });

  it('sends exactly the webhook types the trigger offers', () => {
    const published = document.components.schemas.WebhookEvent?.properties?.type?.enum ?? [];

    expect(EVENT_TYPES.map((type) => type.value).sort()).toEqual([...published].sort());
  });
});

describe('package.json', () => {
  const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
    name: string;
    keywords: string[];
    license: string;
    author: string;
    dependencies?: Record<string, string>;
    peerDependencies: Record<string, string>;
    n8n: { n8nNodesApiVersion: number; credentials: string[]; nodes: string[] };
  };

  it('follows n8n’s community-node rules', () => {
    expect(manifest.name).toMatch(/^n8n-nodes-/u);
    expect(manifest.keywords).toContain('n8n-community-node-package');
    expect(manifest.license).toBe('MIT');
    // An object with a name: n8n's scanner asks for `author.name` (0.1.1's pre-check, 2026-12-20).
    expect(manifest.author).toEqual({
      name: expect.any(String),
      email: expect.stringMatching(/^[^@\s]+@[^@\s]+$/),
      url: expect.stringMatching(/^https:\/\//),
    });
    // n8n Cloud and verification accept no runtime dependencies; n8n provides n8n-workflow.
    expect(manifest.dependencies ?? {}).toEqual({});
    expect(manifest.peerDependencies).toEqual({ 'n8n-workflow': '*' });
    expect(manifest.n8n.n8nNodesApiVersion).toBe(1);
  });

  it('names a source file for every built file it lists', () => {
    for (const built of [...manifest.n8n.credentials, ...manifest.n8n.nodes]) {
      const source = join(root, built.replace(/^dist\//u, '').replace(/\.js$/u, '.ts'));

      expect(existsSync(source), source).toBe(true);
    }
  });
});
