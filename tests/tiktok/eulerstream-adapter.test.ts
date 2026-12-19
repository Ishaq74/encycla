import { describe, expect, it } from 'vitest';
import { parseEulerStreamChatBundle } from '../../server/tiktok/eulerstream-adapter';

describe('parseEulerStreamChatBundle', () => {
  it('extracts chat messages from a bundled provider response', () => {
    const comments = parseEulerStreamChatBundle(
      {
        messages: [
          {
            type: 'WebcastChatMessage',
            data: {
              msgId: 'message-123',
              comment: ' B ',
              user: {
                id: '100200300',
                uniqueId: 'viewer_name',
                nickname: 'Viewer Name',
              },
            },
          },
          {
            type: 'WebcastGiftMessage',
            data: {
              gift: { name: 'Rose' },
              user: { id: 'other-user', nickname: 'Other User' },
            },
          },
        ],
      },
      1_800_000_000_000,
    );

    expect(comments).toEqual([
      {
        eventId: 'message-123',
        userId: '100200300',
        displayName: 'Viewer Name',
        text: ' B ',
        receivedAt: 1_800_000_000_000,
      },
    ]);
  });

  it('supports direct single-message payloads and numeric provider ids', () => {
    const comments = parseEulerStreamChatBundle({
      type: 'WebcastChatMessage',
      data: {
        messageId: 321,
        text: 'a',
        user: { id: 987, nickname: 'Viewer', uniqueId: 'viewer' },
      },
    });

    expect(comments).toHaveLength(1);
    expect(comments[0]).toMatchObject({
      eventId: '321',
      userId: '987',
      displayName: 'Viewer',
      text: 'a',
    });
  });

  it('uses the TikTok unique ID if the numeric user ID is unavailable', () => {
    const comments = parseEulerStreamChatBundle({
      messages: [
        {
          type: 'Chat',
          data: {
            comment: 'D',
            user: { uniqueId: 'viewer_without_numeric_id', nickname: 'Viewer' },
          },
        },
      ],
    });

    expect(comments[0]).toMatchObject({
      userId: 'viewer_without_numeric_id',
      displayName: 'Viewer',
      text: 'D',
      eventId: null,
    });
  });

  it('ignores malformed events and messages without a usable viewer identity', () => {
    expect(
      parseEulerStreamChatBundle({
        messages: [
          null,
          { type: 'WebcastChatMessage', data: { comment: 'A' } },
          { type: 'WebcastChatMessage', data: { user: { nickname: 'No ID' }, comment: 'B' } },
          { type: 'WebcastGiftMessage', data: { user: { id: 'user' }, comment: 'C' } },
        ],
      }),
    ).toEqual([]);
  });
});
