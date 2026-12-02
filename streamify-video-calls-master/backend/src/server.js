import { app } from "./app.js";
import { ensureBackendReady } from "./lib/bootstrap.js";

const port = Number(process.env.PORT) || 5001;

await ensureBackendReady();
app.listen(port, "0.0.0.0", () => {
  console.log(`API server listening on port ${port}`);
});
