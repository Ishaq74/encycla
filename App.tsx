import React, { useState } from 'react';
import { GameState, GameMode, Category, Difficulty } from './types';
import { EncyclopediaHome } from './components/EncyclopediaHome';
import { EncyclaGame } from './components/EncyclaGame';
import { LiveApp } from './components/live/LiveApp';

const MainApp: React.FC = () => {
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
      {gameState === GameState.MENU && (
        <a
          href="/live"
          className="absolute right-4 top-4 z-50 rounded-full border border-cyan-400/60 bg-slate-900/90 px-4 py-2 text-xs font-extrabold uppercase tracking-wider text-cyan-200 shadow-xl"
        >
          TikTok LIVE
        </a>
      )}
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

const App: React.FC = () => {
  const pathname = window.location.pathname;
  if (pathname === '/live' || pathname.startsWith('/live/')) {
    return <LiveApp />;
  }
  return <MainApp />;
};

export default App;
