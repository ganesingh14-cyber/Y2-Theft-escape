import { useCallback, useState } from 'react';
import { EndingScreen } from './components/EndingScreen';
import { GameView } from './components/GameView';
import { TitleScreen } from './components/TitleScreen';
import { soundEngine } from './game/audio';
import {
  addSavedCoins,
  loadSaveData,
  resetSaveData,
  saveUnlockedLevel,
} from './game/storage';
import { LevelId, SaveData, ScreenMode } from './game/types';

export default function App() {
  const [screen, setScreen] = useState<ScreenMode>('TITLE');
  const [activeLevel, setActiveLevel] = useState<LevelId>(1);
  const [saveData, setSaveData] = useState<SaveData>(() => loadSaveData());
  const [muted, setMuted] = useState<boolean>(false);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      return next;
    });
  }, []);

  const handleSelectLevel = useCallback((levelId: LevelId) => {
    soundEngine.unlock();
    setActiveLevel(levelId);
    setScreen('PLAYING');
  }, []);

  const handleAddCoins = useCallback((count: number) => {
    const updated = addSavedCoins(count);
    setSaveData(updated);
  }, []);

  const handleLevelComplete = useCallback((clearedLevel: LevelId) => {
    if (clearedLevel < 4) {
      const next = (clearedLevel + 1) as LevelId;
      const updated = saveUnlockedLevel(next);
      setSaveData(updated);
    }
  }, []);

  const handleAutoAdvance = useCallback((target: LevelId | 'ENDING') => {
    if (target === 'ENDING') {
      setScreen('ENDING');
    } else {
      setActiveLevel(target);
      setScreen('PLAYING');
    }
  }, []);

  const handleResetSave = useCallback(() => {
    const fresh = resetSaveData();
    setSaveData(fresh);
  }, []);

  if (screen === 'ENDING') {
    return (
      <EndingScreen
        saveData={saveData}
        onPlayAgain={() => handleSelectLevel(1)}
        onBackToTitle={() => setScreen('TITLE')}
      />
    );
  }

  if (screen === 'PLAYING') {
    return (
      <GameView
        levelId={activeLevel}
        saveData={saveData}
        muted={muted}
        onToggleMute={handleToggleMute}
        onAddCoins={handleAddCoins}
        onLevelComplete={handleLevelComplete}
        onAutoAdvance={handleAutoAdvance}
        onExitToTitle={() => setScreen('TITLE')}
      />
    );
  }

  return (
    <TitleScreen
      saveData={saveData}
      muted={muted}
      onToggleMute={handleToggleMute}
      onSelectLevel={handleSelectLevel}
      onResetSave={handleResetSave}
    />
  );
}
