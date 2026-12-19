import { describe, expect, it } from 'vitest';
import { TikTokVoteGate } from '../../server/tiktok/vote-gate';

describe('TikTokVoteGate', () => {
  it('accepts one answer per user for the active question', () => {
    const gate = new TikTokVoteGate();
    gate.beginQuestion('question-1');

    expect(gate.claim('question-1', 'user-1', 'event-1')).toBe('accepted');
    expect(gate.claim('question-1', 'user-1', 'event-2')).toBe('already-answered');
    expect(gate.claim('question-1', 'user-2', 'event-3')).toBe('accepted');
  });

  it('rejects duplicate event delivery before checking the voter', () => {
    const gate = new TikTokVoteGate();
    gate.beginQuestion('question-1');

    expect(gate.claim('question-1', 'user-1', 'event-1')).toBe('accepted');
    expect(gate.claim('question-1', 'user-2', 'event-1')).toBe('duplicate-event');
  });

  it('rejects events for a stale question and resets on the next question', () => {
    const gate = new TikTokVoteGate();
    gate.beginQuestion('question-1');

    expect(gate.claim('old-question', 'user-1', 'event-1')).toBe('stale-question');

    gate.beginQuestion('question-2');
    expect(gate.claim('question-2', 'user-1', 'event-1')).toBe('accepted');
  });

  it('validates required IDs', () => {
    const gate = new TikTokVoteGate();
    gate.beginQuestion('question-1');

    expect(() => gate.claim('question-1', '', 'event-1')).toThrow();
    expect(() => gate.claim('question-1', 'user-1', '')).toThrow();
    expect(() => gate.beginQuestion('')).toThrow();
  });
});
