import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.tsx'

const root = document.getElementById('root')!
const app = (
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>
)

// `npm run build` writes each page's full HTML into #root and records its path in data-path.
// Attach to that HTML when it belongs to this URL. Otherwise (dev server, 404 page, or a host that
// serves one file for every URL) start clean.
const here = window.location.pathname.replace(/\/+$/, '') || '/'
if (root.dataset.path === here) {
  hydrateRoot(root, app)
} else {
  root.replaceChildren()
  createRoot(root).render(app)
}
