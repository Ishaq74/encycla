export type TikTokAnswerChoice = 0 | 1 | 2 | 3;

/**
 * Parse a single-letter answer from a TikTok LIVE comment.
 *
 * Only A, B, C or D are accepted. Surrounding whitespace and letter casing
 * are ignored; messages such as "A!", "answer A" or "AB" are not commands.
 */
export function parseTikTokAnswer(text: unknown): TikTokAnswerChoice | null {
  if (typeof text !== 'string') {
    return null;
  }

  switch (text.trim().toUpperCase()) {
    case 'A':
      return 0;
    case 'B':
      return 1;
    case 'C':
      return 2;
    case 'D':
      return 3;
    default:
      return null;
  }
}
