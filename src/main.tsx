import {createRoot} from 'react-dom/client';
import {inject} from '@vercel/analytics';
import App from './App.tsx';
import './index.css';

// Initialize Vercel Web Analytics
inject();

// Register service worker for PWA support
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => {
      console.warn('PWA service worker registration failed:', err);
    });
  });
}

createRoot(document.getElementById('root')!).render(<App />);
