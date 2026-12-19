import React, { useState } from 'react';
import { GameState, GameMode, Category, Difficulty } from './types';
import { EncyclopediaHome } from './components/EncyclopediaHome';
import { EncyclaGame } from './components/EncyclaGame';
import { TikTokStage } from './components/TikTokStage';
import { TikTokControl } from './components/TikTokControl';

const App: React.FC = () => {
  const params = new URLSearchParams(window.location.search);
  const routeMode = params.get('mode');
  const roomCode = params.get('room');

  if (routeMode === 'stage') {
    return roomCode ? <TikTokStage roomCode={roomCode} /> : <TikTokStageUnavailable />;
  }
  if (routeMode === 'control') {
    return <TikTokControl roomCode={roomCode} />;
  }
  return <LegacyGameApp />;
};

const LegacyGameApp: React.FC = () => {
  const [gameState, setGameState] = useState<GameState>(GameState.MENU);
  const [mode, setMode] = useState<GameMode>(GameMode.CLASSIC);
  const [category, setCategory] = useState<Category | null>(null);
  const [difficulty, setDifficulty] = useState<Difficulty>(Difficulty.NOVICE);

  const handleStartGame = (
    selectedMode: GameMode,
    selectedCat: Category | null,
    selectedDiff: Difficulty,
  ) => {
    setMode(selectedMode);
    setCategory(selectedCat);
    setDifficulty(selectedDiff);
    setGameState(GameState.PLAYING);
  };

  const handleExit = () => {
    setGameState(GameState.MENU);
  };

  return (
    <div className="fixed inset-0 h-full w-full select-none touch-none overflow-hidden bg-black font-sans">
      {gameState === GameState.MENU ? (
        <EncyclopediaHome onStart={handleStartGame} />
      ) : (
        <EncyclaGame
          mode={mode}
          initialCategory={category}
          initialDifficulty={difficulty}
          onExit={handleExit}
        />
      )}
    </div>
  );
};

const TikTokStageUnavailable: React.FC = () => (
  <main className="flex min-h-screen items-center justify-center bg-slate-950 px-6 text-center text-slate-50">
    <div>
      <h1 className="text-2xl font-black">Code de room manquant</h1>
      <p className="mt-2 text-sm text-slate-400">
        Ouvre le lien Stage fourni lors de la création de la room.
      </p>
    </div>
  </main>
);

export default App;
