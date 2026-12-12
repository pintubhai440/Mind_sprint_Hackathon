import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { LanguageProvider } from './context/LanguageContext';
import { ErrorBoundary } from './components/ErrorBoundary';

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary moduleName="Nir-ikshan Portal">
    <LanguageProvider>
      <App />
    </LanguageProvider>
  </ErrorBoundary>
);
