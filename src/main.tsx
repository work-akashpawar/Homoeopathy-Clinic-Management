import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary';
import { loadRuntimeConfig } from './services/runtimeConfig';
import './index.css';

async function bootstrap() {
  if (import.meta.env.DEV && typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    navigator.serviceWorker.getRegistrations().then((regs) => {
      regs.forEach((reg) => {
        void reg.unregister();
      });
    }).catch(() => {});
  }

  const runtimeConfig = await loadRuntimeConfig();

  if (runtimeConfig.appTitle) {
    document.title = runtimeConfig.appTitle;
  }

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <ErrorBoundary>
        <App runtimeConfig={runtimeConfig} />
      </ErrorBoundary>
    </StrictMode>
  );
}

void bootstrap();
