import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

try {
  registerSW({ immediate: true });
} catch {
  // Service worker registration may be skipped in restricted sandboxed previews
}

createRoot(document.getElementById('root')!).render(<App />);
