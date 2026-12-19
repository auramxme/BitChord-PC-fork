import { Monitor } from 'lucide-react';
import { PageHeader } from '@/components/PageHeader';
import { desktop, useDesktopSettings, useSetDesktopSettings } from '@/desktop';
import { ShortcutSettings } from '@/shell/ShortcutSettings';
import { Toggle } from './IntegrationSettings';
import { settingsUi } from './settingsStyles';

/** Desktop app window, tray/menu bar, and keyboard shortcut behaviour. */
export default function DesktopSettingsPage() {
  const settings = useDesktopSettings();
  const set = useSetDesktopSettings();
  const mac = desktop?.platform === 'darwin';

  return (
    <div className={settingsUi.centered}>
      <PageHeader title="Desktop" back fallback="/settings" />
      <div className={settingsUi.body}>
        <section className={settingsUi.group}>
          <Toggle
            label={mac ? 'Keep in Menu Bar When Closed' : 'Keep in System Tray When Closed'}
            detail={
              mac
                ? 'Closing the window keeps the music playing. Quit from the menu bar icon or with ⌘Q.'
                : 'Closing the window keeps the music playing. Quit from the tray icon.'
            }
            icon={<Monitor size={18} />}
            checked={settings.data?.closeToTray ?? true}
            onChange={(on) => set.mutate({ closeToTray: on })}
          />
        </section>
        <h2 className={settingsUi.sectionHeaderFirst}>Keyboard</h2>
        <ShortcutSettings />
      </div>
    </div>
  );
}
