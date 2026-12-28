import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/manrope'
import '@fontsource-variable/space-grotesk'
import '@fontsource-variable/noto-sans-arabic'
import './styles.css'
import App from './App'
import { applyTheme, readThemePreference, resolveTheme, systemPrefersDark } from './theme'

applyTheme(resolveTheme(readThemePreference(), systemPrefersDark()))

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <App />
  </StrictMode>
)
