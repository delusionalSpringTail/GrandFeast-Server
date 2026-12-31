import app, { startServer } from "./src/server.js";

// Vercel imports this file as the serverless handler (see vercel.json);
// locally `node index.js` starts the HTTP server.
if (!process.env.VERCEL) {
  startServer();
}

export default app;
