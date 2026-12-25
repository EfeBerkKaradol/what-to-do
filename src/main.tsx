import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { startShell } from './lib/shell'
import { paintSaved } from './lib/theme'
import './styles.css'

// The look saved in this browser, before the first paint.
paintSaved()

startShell()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
