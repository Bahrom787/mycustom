import '@fontsource-variable/onest';
import '@aether/design-tokens/tokens.css';
import '@aether/ui/styles.css';
import './app.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { App } from './App';
import { desktopApi } from './desktop/api';
import { browserStorage } from './settings/settings';

const root = document.getElementById('root');
if (!root) throw new Error('index.html has no #root element.');

createRoot(root).render(
  <StrictMode>
    <App storage={browserStorage()} systemLanguages={navigator.languages} desktop={desktopApi()} />
  </StrictMode>,
);
