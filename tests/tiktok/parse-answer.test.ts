import { describe, expect, it } from 'vitest';
import { parseTikTokAnswer } from '../../server/tiktok/parse-answer';

describe('parseTikTokAnswer', () => {
  it.each([
    ['A', { letter: 'A', choiceIndex: 0 }],
    ['b', { letter: 'B', choiceIndex: 1 }],
    [' C ', { letter: 'C', choiceIndex: 2 }],
    ['Ｄ', { letter: 'D', choiceIndex: 3 }],
  ])('parses %j', (comment, expected) => {
    expect(parseTikTokAnswer(comment)).toEqual(expected);
  });

  it.each(['', 'AB', 'answer A', 'A!', '@A', 'A 😊', 'A\nB', '1', 'A B'])(
    'rejects non-command comment %j',
    (comment) => {
      expect(parseTikTokAnswer(comment)).toBeNull();
    },
  );
});
