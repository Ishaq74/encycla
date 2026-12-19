import { describe, expect, it } from 'vitest';
import { adminTokenProblem, loadConfig, validateConfig } from '../../server/config';

// Built at runtime so secret scanners do not mistake a test value for a leaked token.
const STRONG = 'k7Qm2Xv9'.repeat(8);

describe('loadConfig', () => {
  it('uses documented defaults', () => {
    expect(loadConfig({})).toEqual({
      port: 3000,
      publicOrigin: null,
      databasePath: 'data/encycla.db',
      logLevel: 'info',
      adminToken: null,
      tiktokEnabled: false,
      tiktokAdapter: 'tikrelay',
      tikrelayApiKey: null,
      tiktokUsername: null,
      tiktokSessionCookie: null,
      tiktokSignApiKey: null,
      trustProxy: false,
      rateLimit: true,
      staticDir: 'dist/client',
      imageCacheDir: 'data/image-cache',
      imageCacheMaxBytes: 512 * 1024 * 1024,
      imageTokenSecret: null,
      backupDir: 'data/backups',
      backupIntervalMs: 6 * 3_600_000,
      backupKeep: 28,
    });
  });

  it('configures online backups, or turns them off', () => {
    const custom = loadConfig({
      BACKUP_DIR: '/backups',
      BACKUP_INTERVAL_HOURS: '0.5',
      BACKUP_KEEP: '7',
    });
    expect(custom).toMatchObject({
      backupDir: '/backups',
      backupIntervalMs: 1_800_000,
      backupKeep: 7,
    });
    expect(loadConfig({ BACKUP_DIR: '' }).backupDir).toBeNull();
    expect(loadConfig({ DATABASE_PATH: '/app/data/db/encycla.db' }).backupDir).toBe(
      '/app/data/db/backups',
    );
    expect(loadConfig({ DATABASE_PATH: ':memory:' }).backupDir).toBeNull();
    expect(loadConfig({ BACKUP_INTERVAL_HOURS: '0' }).backupIntervalMs).toBe(0);
    expect(() => loadConfig({ BACKUP_KEEP: '0' })).toThrow('Invalid BACKUP_KEEP');
    expect(() => loadConfig({ BACKUP_KEEP: '2.5' })).toThrow('Invalid BACKUP_KEEP');
    expect(() => loadConfig({ BACKUP_INTERVAL_HOURS: 'often' })).toThrow(
      'Invalid BACKUP_INTERVAL_HOURS',
    );
  });

  it('never accepts the placeholder or a short admin token', () => {
    expect(loadConfig({ ADMIN_TOKEN: 'change-me' }).adminToken).toBeNull();
    expect(loadConfig({ ADMIN_TOKEN: 'short' }).adminToken).toBeNull();
    expect(loadConfig({ ADMIN_TOKEN: 'a-long-enough-admin-token' }).adminToken).toBe(
      'a-long-enough-admin-token',
    );
  });

  it("uses Render's generated public URL when PUBLIC_ORIGIN is not explicitly set", () => {
    expect(loadConfig({ RENDER_EXTERNAL_URL: 'https://encycla.onrender.com' }).publicOrigin).toBe(
      'https://encycla.onrender.com',
    );
    expect(
      loadConfig({
        PUBLIC_ORIGIN: 'https://custom.example',
        RENDER_EXTERNAL_URL: 'https://encycla.onrender.com',
      }).publicOrigin,
    ).toBe('https://custom.example');
  });

  it('trusts a bounded number of proxies, never every hop', () => {
    expect(loadConfig({}).trustProxy).toBe(false);
    expect(loadConfig({ TRUST_PROXY: 'false' }).trustProxy).toBe(false);
    expect(loadConfig({ TRUST_PROXY: 'true' }).trustProxy).toBe(1);
    expect(loadConfig({ TRUST_PROXY: '2' }).trustProxy).toBe(2);
    expect(() => loadConfig({ TRUST_PROXY: 'yes' })).toThrow('Invalid TRUST_PROXY');
  });

  it('rejects an invalid port', () => {
    expect(() => loadConfig({ PORT: '0' })).toThrow('Invalid PORT');
    expect(() => loadConfig({ PORT: 'not-a-port' })).toThrow('Invalid PORT');
  });
});

describe('validateConfig', () => {
  it('accepts development defaults', () => {
    expect(validateConfig(loadConfig({}), {})).toEqual([]);
  });

  it('requires ADMIN_TOKEN and PUBLIC_ORIGIN in production', () => {
    const problems = validateConfig(loadConfig({ NODE_ENV: 'production' }), {
      NODE_ENV: 'production',
    });
    expect(problems).toHaveLength(2);
    expect(problems.join(' ')).toContain('ADMIN_TOKEN');
    expect(problems.join(' ')).toContain('PUBLIC_ORIGIN');
    const env = {
      NODE_ENV: 'production',
      ADMIN_TOKEN: STRONG,
      PUBLIC_ORIGIN: 'https://encycla.example.com',
    };
    expect(validateConfig(loadConfig(env), env)).toEqual([]);

    const renderEnv = {
      NODE_ENV: 'production',
      ADMIN_TOKEN: STRONG,
      RENDER_EXTERNAL_URL: 'https://encycla.onrender.com',
    };
    expect(validateConfig(loadConfig(renderEnv), renderEnv)).toEqual([]);
  });

  it('requires a long IMAGE_TOKEN_SECRET when one is set', () => {
    const short = { IMAGE_TOKEN_SECRET: 'too-short' };
    expect(validateConfig(loadConfig(short), short)).toEqual([
      expect.stringContaining('IMAGE_TOKEN_SECRET'),
    ]);
    const long = { IMAGE_TOKEN_SECRET: 'a'.repeat(64) };
    expect(loadConfig(long).imageTokenSecret).toBe('a'.repeat(64));
    expect(validateConfig(loadConfig(long), long)).toEqual([]);
  });

  it('refuses to disable rate limiting in production', () => {
    const env = {
      NODE_ENV: 'production',
      ADMIN_TOKEN: STRONG,
      PUBLIC_ORIGIN: 'https://encycla.example.com',
      RATE_LIMIT: 'off',
    };
    expect(validateConfig(loadConfig(env), env)).toHaveLength(1);
    expect(validateConfig(loadConfig({ RATE_LIMIT: 'off' }), {})).toEqual([]);
  });

  it('validates hosted TikRelay by API key and keeps the legacy session connector opt-in', () => {
    expect(validateConfig(loadConfig({ TIKTOK_ENABLED: 'true' }), {})).toEqual([
      expect.stringContaining('TIKRELAY_API_KEY'),
    ]);
    const hosted = { TIKTOK_ENABLED: 'true', TIKRELAY_API_KEY: 'server-only-key' };
    expect(validateConfig(loadConfig(hosted), hosted)).toEqual([]);
    const anyLive = {
      TIKTOK_ENABLED: 'true',
      TIKTOK_ADAPTER: 'live',
      TIKTOK_SESSION_COOKIE: 'sessionid=abc',
    };
    expect(validateConfig(loadConfig(anyLive), {})).toEqual([]);
    expect(
      validateConfig(loadConfig({ ...anyLive, TIKTOK_USERNAME: 'not a handle!' }), {}),
    ).toHaveLength(1);
    const bad = { TIKTOK_ENABLED: 'true', TIKTOK_ADAPTER: 'nope' };
    expect(validateConfig(loadConfig(bad), bad)).toHaveLength(2);
    const fake = { TIKTOK_ENABLED: 'true', TIKTOK_ADAPTER: 'fake' };
    expect(validateConfig(loadConfig(fake), fake)).toEqual([]);
    const env = {
      TIKTOK_ENABLED: 'true',
      TIKTOK_USERNAME: 'game',
      TIKTOK_ADAPTER: 'live',
      TIKTOK_SESSION_COOKIE: 'sessionid=abc',
    };
    expect(validateConfig(loadConfig(env), {})).toEqual([]);
  });

  it('fails fast on a weak ADMIN_TOKEN in production instead of disabling the admin routes', () => {
    const base = { NODE_ENV: 'production', PUBLIC_ORIGIN: 'https://encycla.example.com' };
    for (const token of ['change-me', 'a-long-enough-admin-token', 'a'.repeat(40), `${STRONG} x`]) {
      const env = { ...base, ADMIN_TOKEN: token };
      const problems = validateConfig(loadConfig(env), env);
      expect(problems, token).toHaveLength(1);
      expect(problems[0]).toMatch(/^ADMIN_TOKEN /);
      expect(problems[0]).not.toContain(token);
    }
  });

  it('outside production tolerates the .env.example placeholder but rejects other weak tokens', () => {
    expect(
      validateConfig(loadConfig({ ADMIN_TOKEN: 'change-me' }), { ADMIN_TOKEN: 'change-me' }),
    ).toEqual([]);
    expect(
      validateConfig(loadConfig({ ADMIN_TOKEN: 'short' }), { ADMIN_TOKEN: 'short' }),
    ).toHaveLength(1);
    const ok = { ADMIN_TOKEN: 'a-long-enough-admin-token' };
    expect(validateConfig(loadConfig(ok), ok)).toEqual([]);
  });

  it('requires an https PUBLIC_ORIGIN without a path in production', () => {
    for (const origin of ['http://encycla.example.com', 'https://encycla.example.com/app']) {
      const env = { NODE_ENV: 'production', ADMIN_TOKEN: STRONG, PUBLIC_ORIGIN: origin };
      expect(validateConfig(loadConfig(env), env).join(' '), origin).toContain('PUBLIC_ORIGIN');
    }
  });

  it('explains what is wrong with a token', () => {
    expect(adminTokenProblem('changeme', false)).toMatch(/placeholder/);
    expect(adminTokenProblem('abcdefghijklmnop', true)).toMatch(/32/);
    expect(adminTokenProblem('abababababababababababababababab', true)).toMatch(/random/);
    expect(adminTokenProblem(STRONG, true)).toBeNull();
  });

  it('reads the optional TikTok signing key', () => {
    expect(loadConfig({ TIKTOK_SIGN_API_KEY: ' key ' }).tiktokSignApiKey).toBe('key');
  });
});
