import { createRoot } from 'react-dom/client'
import '@fontsource/pixelify-sans/latin-400.css'
import '@fontsource/pixelify-sans/latin-600.css'
import '@fontsource/pixelify-sans/latin-700.css'
import '@fontsource-variable/dm-sans/wght.css'
import App from './App'
import { appConfig } from './config/appConfig'
import { animation } from './config/animationConfig'
import './styles.css'
import './games.css'
const root = document.documentElement
for (const [k, v] of Object.entries(appConfig.palette)) root.style.setProperty('--' + k, v)
for (const [k, v] of Object.entries(animation)) root.style.setProperty('--' + k, v + 'ms')
document.title = appConfig.name
createRoot(document.getElementById('root')!).render(<App />)
if (import.meta.env.PROD && 'serviceWorker' in navigator)
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js').catch(() => undefined)
  })
