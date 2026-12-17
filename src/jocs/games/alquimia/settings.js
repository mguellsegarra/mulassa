// ⚙ Configuració on Alchemy's menu: the games' settings (src/jocs/settings.js) under Alchemy's name and words, loaded as one chunk
// while the boot screen runs (main.js).
import { setupSettings } from '../../settings.js';
import { t } from './i18n.js';

export const { openSettings, warm, openAccount, openProfile, deviceHint, mockNamed, onAccount } = await setupSettings({ game: 'alchemy', t });
