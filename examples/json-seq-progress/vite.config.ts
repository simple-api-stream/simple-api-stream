import { defineConfig } from "vite";
import { handleJobRequest } from "./server.ts";

export default defineConfig({
  plugins: [
    {
      name: "json-seq-progress-api",
      configureServer(server) {
        server.middlewares.use("/api/job", (req, res, next) => {
          if (req.method !== "POST") {
            next();
            return;
          }
          void handleJobRequest(req, res);
        });
      },
    },
  ],
});
