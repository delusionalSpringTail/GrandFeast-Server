import app from "./app.js";
import { env } from "./config/env.js";

/** Local listen only — on Vercel the exported app is the handler. */
export function startServer() {
  return app.listen(env.port, () => {
    console.log(`GrandFeast server listening on port ${env.port}`);
  });
}

export default app;
