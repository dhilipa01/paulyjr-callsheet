import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// styles.css declares the cascade layer order, so it must load before any component CSS.
// Otherwise the layers are ordered by first appearance and reset rules beat component rules.
import './styles.css'
import './print.css'
import { App } from './App'

const root = document.getElementById('root')
if (!root) throw new Error('Missing #root element')

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
