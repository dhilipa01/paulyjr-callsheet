import app from '../src/server/app.js'

// Vercel runs this as the one function behind /api/*. The Hono app itself knows nothing about Vercel.
export default app
