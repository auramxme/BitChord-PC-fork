import { BrowserWindow } from 'electron';
import { join } from 'node:path';

let floatingWindow: BrowserWindow | null = null;
let mainWindow: BrowserWindow | null = null;
let pageOrigin = 'app://bitchord';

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
  floatingWindow = new BrowserWindow({
    width: 380,
    height: 148,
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
