import { describe, expect, it } from 'vitest';
import { EulerStreamTikTokChatAdapter } from '../../server/tiktok/eulerstream-adapter';

class FakeWebSocket extends EventTarget {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSING = 2;
  static readonly CLOSED = 3;

  readyState = FakeWebSocket.CONNECTING;
  closedWith: { code: number; reason: string } | null = null;

  open(): void {
    this.readyState = FakeWebSocket.OPEN;
    this.dispatchEvent(new Event('open'));
  }

  sendJson(value: unknown): void {
    this.dispatchEvent(new MessageEvent('message', { data: JSON.stringify(value) }));
  }

  close(code = 1000, reason = ''): void {
    this.closedWith = { code, reason };
    this.readyState = FakeWebSocket.CLOSED;
    const event = Object.assign(new Event('close'), { code, reason }) as CloseEvent;
    this.dispatchEvent(event);
  }
}

describe('EulerStreamTikTokChatAdapter', () => {
  it('connects to the managed WebSocket and forwards normalized chat comments', async () => {
    const fakeSocket = new FakeWebSocket();
    let socketUrl = '';
    const statuses: string[] = [];
    const comments: Array<{ userId: string; text: string }> = [];

    const adapter = new EulerStreamTikTokChatAdapter('server-only-test-key', (url) => {
      socketUrl = url;
      return fakeSocket as unknown as WebSocket;
    });

    const connection = await adapter.connect('@creator_name', {
      onStatus: (status) => statuses.push(status),
      onComment: (comment) => comments.push({ userId: comment.userId, text: comment.text }),
    });

    const parsedUrl = new URL(socketUrl);
    expect(parsedUrl.protocol).toBe('wss:');
    expect(parsedUrl.hostname).toBe('ws.eulerstream.com');
    expect(parsedUrl.searchParams.get('uniqueId')).toBe('creator_name');
    expect(parsedUrl.searchParams.get('apiKey')).toBe('server-only-test-key');
    expect(parsedUrl.searchParams.get('features.rawMessages')).toBe('false');

    fakeSocket.open();
    fakeSocket.sendJson({
      messages: [
        {
          type: 'WebcastChatMessage',
          data: {
            msgId: 'message-1',
            comment: 'A',
            user: { id: 'viewer-1', nickname: 'Viewer', uniqueId: 'viewer' },
          },
        },
      ],
    });

    await new Promise<void>((resolve) => setTimeout(resolve, 0));

    expect(statuses).toContain('connected');
    expect(comments).toEqual([{ userId: 'viewer-1', text: 'A' }]);

    await connection.disconnect();
    expect(fakeSocket.closedWith?.code).toBe(1000);
  });

  it('rejects a malformed TikTok username before opening a socket', async () => {
    let opened = false;
    const adapter = new EulerStreamTikTokChatAdapter('server-only-test-key', () => {
      opened = true;
      return new FakeWebSocket() as unknown as WebSocket;
    });

    await expect(
      adapter.connect('https://example.com/not-tiktok', {
        onStatus: () => undefined,
        onComment: () => undefined,
      }),
    ).rejects.toThrow('TikTok username');
    expect(opened).toBe(false);
  });
});
