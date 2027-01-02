import { app, BrowserWindow, screen } from 'electron';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

let floatingWindow: BrowserWindow | null = null;
let mainWindow: BrowserWindow | null = null;
let pageOrigin = 'app://bitchord';

interface WindowBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

const boundsPath = () => join(app.getPath('userData'), 'floating-player.json');

function validBounds(value: unknown): value is WindowBounds {
  if (!value || typeof value !== 'object') return false;
  const b = value as Partial<WindowBounds>;
  return [b.x, b.y, b.width, b.height].every((n) => typeof n === 'number' && Number.isFinite(n)) &&
    b.width! >= 300 && b.width! <= 620 && b.height! >= 120 && b.height! <= 420;
}

function restoreBounds(): WindowBounds {
  try {
    const parsed: unknown = JSON.parse(readFileSync(boundsPath(), 'utf8'));
    if (validBounds(parsed)) {
      const area = screen.getDisplayMatching(parsed).workArea;
      const width = Math.min(parsed.width, area.width);
      const height = Math.min(parsed.height, area.height);
      return {
        x: Math.max(area.x, Math.min(parsed.x, area.x + area.width - width)),
        y: Math.max(area.y, Math.min(parsed.y, area.y + area.height - height)),
        width,
        height,
      };
    }
  } catch {
    // First launch, unavailable display, or an invalid settings file: use defaults.
  }
  return { x: 0, y: 0, width: 380, height: 148 };
}

function saveBounds(window: BrowserWindow): void {
  if (window.isDestroyed()) return;
  try {
    mkdirSync(app.getPath('userData'), { recursive: true });
    writeFileSync(boundsPath(), JSON.stringify(window.getBounds()), 'utf8');
  } catch (error) {
    console.warn('BitChord: could not save floating-player bounds', error);
  }
}

export function setFloatingPlayerMainWindow(window: BrowserWindow | null): void {
  mainWindow = window;
}

export function toggleFloatingPlayer(): void {
  if (floatingWindow && !floatingWindow.isDestroyed()) {
    if (floatingWindow.isVisible()) floatingWindow.hide();
    else {
      floatingWindow.show();
      floatingWindow.focus();
    }
    return;
  }
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const bounds = restoreBounds();
  floatingWindow = new BrowserWindow({
    ...bounds,
    minWidth: 300,
    minHeight: 120,
    maxWidth: 620,
    maxHeight: 420,
    title: 'BitChord Mini Player',
    show: false,
    frame: false,
    resizable: true,
    alwaysOnTop: true,
    backgroundColor: '#171717',
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, 'preload.cjs'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });
  floatingWindow.on('move', () => floatingWindow && saveBounds(floatingWindow));
  floatingWindow.on('resize', () => floatingWindow && saveBounds(floatingWindow));
  floatingWindow.once('ready-to-show', () => floatingWindow?.show());
  floatingWindow.on('closed', () => {
    floatingWindow = null;
  });
  void floatingWindow.loadURL(`${pageOrigin}/?floating-player=1`);
}

export function setFloatingPlayerOrigin(origin: string): void {
  pageOrigin = origin;
}

export function isFloatingPlayerSender(senderId: number): boolean {
  return Boolean(floatingWindow && !floatingWindow.isDestroyed() && floatingWindow.webContents.id === senderId);
}

export function sendFloatingPlayerSnapshot(snapshot: unknown): void {
  if (floatingWindow && !floatingWindow.isDestroyed()) {
    floatingWindow.webContents.send('bitchord-floating:snapshot', snapshot);
  }
}

export function sendFloatingPlayerCommand(command: unknown): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('bitchord-floating:command', command);
  }
}

export function sendFloatingPlayerVisibility(): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('bitchord-floating:visibility', Boolean(floatingWindow && !floatingWindow.isDestroyed() && floatingWindow.isVisible()));
  }
}

export function closeFloatingPlayer(): void {
  if (floatingWindow && !floatingWindow.isDestroyed()) floatingWindow.close();
}
