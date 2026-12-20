import { ViewTitle } from '../components/game/Shell';

const REVEAL_MAIN_CLASS =
  'expedition-view expedition-view-reveal mx-auto w-full max-w-shell space-y-4 p-4 lg:p-8';
import { Avatar } from '../components/ui/Avatar';
import { CheckIcon, CrossIcon, FlameIcon, HeartIcon } from '../components/ui/Icons';
import { ImageFrame } from '../components/ui/ImageFrame';
import { OptionButton, type OptionState } from '../components/ui/OptionButton';
import { TextWithTerm } from '../components/ui/Term';
import { contentAttributes, useTranslation } from '../i18n';
import { useMe } from '../lib/useMe';
import { useGameStore } from '../store/gameStore';

export function RevealView() {
  const { t } = useTranslation();
  const { room, me, playerId } = useMe();
  const lockedChoice = useGameStore((state) => state.lockedChoice);
  const reveal = room?.reveal ?? null;
  if (!room || !reveal) return null;

  const results = room.results ?? [];
  const mine = results.find((result) => result.playerId === playerId) ?? null;
  const chosenIndex =
    mine?.choiceIndex ??
    (lockedChoice?.questionId === reveal.questionId ? lockedChoice.index : null);

  let verdict: { text: string; tone: string; icon: 'check' | 'cross' } | null = null;
  if (mine) {
    verdict = mine.timedOut
      ? { text: t('verdict.timeout'), tone: 'border-danger text-danger', icon: 'cross' }
      : mine.correct
        ? { text: t('verdict.correct'), tone: 'border-success text-success', icon: 'check' }
        : { text: t('verdict.incorrect'), tone: 'border-danger text-danger', icon: 'cross' };
  }

  const fastestCorrectMs = results.reduce<number | null>((fastest, result) => {
    if (!result.correct || result.responseTimeMs === null) return fastest;
    return fastest === null
      ? result.responseTimeMs
      : Math.min(fastest, result.responseTimeMs);
  }, null);
  const playersByOption = reveal.options.map((_, index) =>
    results
      .filter((result) => result.choiceIndex === index)
      .flatMap((result) => {
        const player = room.players.find((entry) => entry.id === result.playerId);
        return player ? [{ player, result }] : [];
      })
      .sort(
        (a, b) =>
          (a.result.responseTimeMs ?? Number.MAX_SAFE_INTEGER) -
          (b.result.responseTimeMs ?? Number.MAX_SAFE_INTEGER),
      ),
  );
  const timedOutPlayers = results.flatMap((result) => {
    if (!result.timedOut) return [];
    const player = room.players.find((entry) => entry.id === result.playerId);
    return player ? [player] : [];
  });

  return (
    <main className={REVEAL_MAIN_CLASS}>
      <div className="grid gap-4 lg:grid-cols-[55fr_45fr]">
        <ImageFrame
          image={reveal.image}
          language={room.language}
          className="h-60 sm:h-72 lg:h-[26rem]"
        />
        <div className="space-y-4">
          {verdict ? (
            <div
              className={[
                'flex items-center gap-2 rounded-md border-2 px-4 py-2 text-xl font-bold',
                verdict.tone,
              ].join(' ')}
              role="status"
            >
              {verdict.icon === 'check' ? <CheckIcon /> : <CrossIcon />}
              <ViewTitle>{verdict.text}</ViewTitle>
              {mine && mine.pointsAwarded > 0 ? (
                <span className="tabular ms-auto font-mono">+{mine.pointsAwarded}</span>
              ) : null}
            </div>
          ) : (
            <ViewTitle>{t('reveal.title')}</ViewTitle>
          )}
          <h2 className="text-xl sm:text-2xl" {...contentAttributes(room.language)}>
            {reveal.questionText}
          </h2>
          <div role="group" aria-label={t('reveal.answers')} className="grid gap-3">
            {reveal.options.map((option, index) => {
              let state: OptionState = 'muted';
              if (index === reveal.correctIndex) state = 'correct';
              else if (chosenIndex === index) state = 'incorrect';
              const markers = playersByOption[index] ?? [];
              return (
                <div className="expedition-reveal-option" key={`${reveal.questionId}-${index}`}>
                  <OptionButton
                    index={index}
                    text={option}
                    state={state}
                    language={room.language}
                    form={reveal.optionForms?.[index]}
                    disabled
                  />
                  {markers.length > 0 ? (
                    <div
                      className="expedition-answer-markers"
                      aria-label={markers.map(({ player }) => player.displayName).join(', ')}
                    >
                      {markers.map(({ player, result }) => {
                        const isFastest =
                          result.correct &&
                          result.responseTimeMs !== null &&
                          result.responseTimeMs === fastestCorrectMs;
                        return (
                          <span
                            className={[
                              'expedition-answer-player',
                              result.correct ? 'is-correct' : 'is-wrong',
                            ].join(' ')}
                            key={player.id}
                            title={player.displayName}
                          >
                            <span className="expedition-answer-avatar">
                              <Avatar emoji={player.avatar} size={36} />
                              {isFastest ? (
                                <span
                                  className="expedition-answer-fastest"
                                  aria-label={t('common.fastest')}
                                >
                                  ⚡
                                </span>
                              ) : null}
                            </span>
                            <bdi className="expedition-answer-name" title={player.displayName}>
                              {player.displayName}
                            </bdi>
                            <span className="expedition-answer-meta">
                              {result.pointsAwarded > 0 ? (
                                <span className="expedition-answer-points">
                                  +{result.pointsAwarded}
                                </span>
                              ) : null}
                              {result.correct && player.streak > 1 ? (
                                <span
                                  className="expedition-answer-flame"
                                  aria-label={t('reveal.streak', { count: player.streak })}
                                  title={t('reveal.streak', { count: player.streak })}
                                >
                                  🔥{player.streak}
                                </span>
                              ) : null}
                            </span>
                          </span>
                        );
                      })}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
          {timedOutPlayers.length > 0 ? (
            <div
              className="expedition-timeout-players"
              role="list"
              aria-label={t('verdict.timeout')}
            >
              <span className="text-sm text-ink-2">⏱</span>
              {timedOutPlayers.map((player) => (
                <span
                  className="expedition-timeout-player"
                  key={player.id}
                  title={player.displayName}
                >
                  <Avatar emoji={player.avatar} size={24} />
                  <span>{player.displayName}</span>
                </span>
              ))}
            </div>
          ) : null}
          <p className="text-ink-2" {...contentAttributes(room.language)}>
            <TextWithTerm
              text={reveal.explanation}
              term={reveal.subject}
              form={reveal.subjectForm}
            />
          </p>
          {me ? (
            <div className="flex flex-wrap items-center gap-4 text-sm text-ink-2">
              {me.streak > 1 ? (
                <span className="flex items-center gap-1 text-warning">
                  <FlameIcon /> {t('reveal.streak', { count: me.streak })}
                </span>
              ) : null}
              {room.mode !== 'CONTEST' ? (
                <span className="flex items-center gap-1 text-danger">
                  <HeartIcon /> {t('reveal.lives', { count: me.lives })}
                </span>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </main>
  );
}
