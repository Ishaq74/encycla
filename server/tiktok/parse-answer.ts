export type TikTokAnswerLetter = 'A' | 'B' | 'C' | 'D';
export type TikTokChoiceIndex = 0 | 1 | 2 | 3;

export interface ParsedTikTokAnswer {
  letter: TikTokAnswerLetter;
  choiceIndex: TikTokChoiceIndex;
}

const ANSWERS: Readonly<Record<TikTokAnswerLetter, TikTokChoiceIndex>> = {
  A: 0,
  B: 1,
  C: 2,
  D: 3,
};

/**
 * Accept only a single A/B/C/D token after Unicode NFKC normalization and
 * trimming. Deliberately rejects phrases, punctuation, mentions and emojis
 * to avoid treating ordinary chat as a game answer.
 */
export function parseTikTokAnswer(comment: string): ParsedTikTokAnswer | null {
  const normalized = comment.normalize('NFKC').trim().toUpperCase();

  if (normalized.length !== 1 || !Object.hasOwn(ANSWERS, normalized)) {
    return null;
  }

  const letter = normalized as TikTokAnswerLetter;
  return { letter, choiceIndex: ANSWERS[letter] };
}
