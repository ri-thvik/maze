import { useCallback, useState } from "react";
import { audio } from "./game/audio";
import { LEVELS } from "./game/levels";
import { loadSave, resetProgress, type SaveData } from "./game/storage";
import { GameView } from "./ui/GameView";
import { HowToPlay, LevelSelect, MainMenu } from "./ui/Menu";

type Screen = "menu" | "levels" | "game";

export default function App() {
  const [screen, setScreen] = useState<Screen>("menu");
  const [howTo, setHowTo] = useState(false);
  const [save, setSave] = useState<SaveData>(() => loadSave());
  const [sound, setSound] = useState(() => audio.on);
  const [run, setRun] = useState({ id: 0, level: 0 });

  const toggleSound = useCallback(() => {
    audio.unlock();
    const next = !audio.on;
    audio.setEnabled(next);
    setSound(next);
    if (next) window.setTimeout(() => audio.ui(), 40);
  }, []);

  const startGame = useCallback((level: number) => {
    audio.unlock();
    setRun((r) => ({ id: r.id + 1, level }));
    setScreen("game");
  }, []);

  const exitGame = useCallback(() => {
    setSave(loadSave());
    setScreen("menu");
  }, []);

  return (
    <div className="h-full w-full bg-[#04020d]">
      {screen === "menu" && (
        <MainMenu
          unlocked={save.unlocked}
          sound={sound}
          onPlay={() => startGame(Math.min(save.unlocked, LEVELS.length) - 1)}
          onLevels={() => setScreen("levels")}
          onHow={() => setHowTo(true)}
          onToggleSound={toggleSound}
        />
      )}
      {screen === "levels" && (
        <LevelSelect
          save={save}
          onPick={startGame}
          onBack={() => setScreen("menu")}
          onReset={() => setSave(resetProgress())}
        />
      )}
      {screen === "game" && (
        <GameView key={run.id} startLevel={run.level} sound={sound} onToggleSound={toggleSound} onExit={exitGame} />
      )}
      {howTo && <HowToPlay onClose={() => setHowTo(false)} />}
    </div>
  );
}
