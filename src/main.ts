import './styles/main.css';
import { GameEngine } from './game/GameEngine';
import { HudController } from './ui/HudController';

const app = document.getElementById('app');
if (!app) {
  throw new Error('Missing #app root element');
}

const hud = new HudController(app);
const viewport = app.querySelector('#viewport') as HTMLElement;

const engine = new GameEngine(viewport, {
  onSnapshot: (snap, mode, lockOn, fps) => hud.updateSnapshot(snap, mode, lockOn, fps),
  onCallout: (text, color) => hud.pushCallout(text, color),
  onSaveChanged: (save) => hud.syncSaveUi(save),
  onOpenArmory: () => hud.openArmoryPublic(),
});

hud.attach(engine);

// Expose clean debug reference for automated visual checks
(window as unknown as { __ASHEN_CROWN__?: GameEngine }).__ASHEN_CROWN__ = engine;
