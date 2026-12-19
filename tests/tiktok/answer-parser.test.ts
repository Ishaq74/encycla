import { describe, expect, it } from 'vitest';
import { parseTikTokAnswer } from '../../server/tiktok/answer-parser';

describe('parseTikTokAnswer', () => {
  it.each([
    ['A', 0],
    ['b', 1],
    [' C ', 2],
    ['d\n', 3],
  ])('maps %s to choice index %i', (text, expected) => {
    expect(parseTikTokAnswer(text)).toBe(expected);
  });

  it.each([
    '',
    ' ',
    'A!',
    'answer A',
    'AB',
    'E',
    '1',
    null,
    undefined,
    2,
  ])('rejects non-answer input %s', (text) => {
    expect(parseTikTokAnswer(text)).toBeNull();
  });
});
