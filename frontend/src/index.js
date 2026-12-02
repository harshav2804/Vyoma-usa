import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './app/App';

import './styles/variables.css';
import './styles/global.css';
import './styles/public.css';
import './styles/responsive.css';
import './styles/premium.css';
import './styles/luxury.css';
import './styles/mobile.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);
