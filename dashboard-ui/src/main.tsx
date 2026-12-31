import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles.css';
import type { DashboardPayload } from './types';

function loadEmbeddedData(): DashboardPayload | null {
  const el = document.getElementById('ledger-data');
  if (!el) return null;
  const raw = (el.textContent || '').trim();
  if (!raw || raw.startsWith('__LEDGER_')) return null;
  try {
    return JSON.parse(raw) as DashboardPayload;
  } catch {
    return null;
  }
}

async function bootstrap() {
  const root = ReactDOM.createRoot(document.getElementById('root')!);
  let data = loadEmbeddedData();
  if (!data && import.meta.env.DEV) {
    try {
      const r = await fetch('/__dev_ledger_data.json');
      if (r.ok) data = (await r.json()) as DashboardPayload;
    } catch {
      // ignore in dev
    }
  }
  root.render(
    <React.StrictMode>
      <App data={data} />
    </React.StrictMode>,
  );
}

bootstrap();
