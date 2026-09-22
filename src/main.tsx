import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { getSavedFontScale, applyFontScale } from './utils/fontScale';

// Initialize global display and font scale before React render
applyFontScale(getSavedFontScale());

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <App />
);

