import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../server/config';

describe('loadConfig', () => {
  it('uses documented defaults', () => {
    expect(loadConfig({})).toEqual({
      port: 3000,
      publicOrigin: null,
      databasePath: 'data/encycla.db',
      logLevel: 'info',
      tikrelayApiKey: null,
      operatorToken: null,
    });
  });

  it('trims optional LIVE secrets from the environment', () => {
    expect(
      loadConfig({
        TIKRELAY_API_KEY: '  relay-key  ',
        ENCYCLA_OPERATOR_TOKEN: '  operator-key  ',
      }),
    ).toMatchObject({
      tikrelayApiKey: 'relay-key',
      operatorToken: 'operator-key',
    });
  });

  it('rejects an invalid port', () => {
    expect(() => loadConfig({ PORT: '0' })).toThrow('Invalid PORT');
    expect(() => loadConfig({ PORT: 'not-a-port' })).toThrow('Invalid PORT');
  });
});
