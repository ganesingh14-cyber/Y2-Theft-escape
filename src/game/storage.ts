import { LevelId, SaveData } from './types';

const UNLOCKED_KEY = 'unlocked_level';
const COINS_KEY = 'total_coins';

export function loadSaveData(): SaveData {
  try {
    const rawLevel = window.localStorage.getItem(UNLOCKED_KEY);
    const rawCoins = window.localStorage.getItem(COINS_KEY);

    const parsedLevel = rawLevel ? parseInt(rawLevel, 10) : 1;
    const unlocked_level: LevelId =
      parsedLevel >= 1 && parsedLevel <= 4 ? (parsedLevel as LevelId) : 1;

    const parsedCoins = rawCoins ? parseInt(rawCoins, 10) : 0;
    const total_coins = Number.isFinite(parsedCoins) && parsedCoins >= 0 ? parsedCoins : 0;

    return { unlocked_level, total_coins };
  } catch {
    return { unlocked_level: 1, total_coins: 0 };
  }
}

export function saveUnlockedLevel(level: LevelId): SaveData {
  const current = loadSaveData();
  const nextUnlocked = Math.max(current.unlocked_level, level) as LevelId;
  try {
    window.localStorage.setItem(UNLOCKED_KEY, String(nextUnlocked));
  } catch {
    // Ignore storage quota errors
  }
  return { unlocked_level: nextUnlocked, total_coins: current.total_coins };
}

export function addSavedCoins(amount: number): SaveData {
  const current = loadSaveData();
  const nextCoins = Math.max(0, current.total_coins + amount);
  try {
    window.localStorage.setItem(COINS_KEY, String(nextCoins));
  } catch {
    // Ignore storage quota errors
  }
  return { unlocked_level: current.unlocked_level, total_coins: nextCoins };
}

export function resetSaveData(): SaveData {
  try {
    window.localStorage.setItem(UNLOCKED_KEY, '1');
    window.localStorage.setItem(COINS_KEY, '0');
  } catch {
    // Ignore storage quota errors
  }
  return { unlocked_level: 1, total_coins: 0 };
}
