import type { CloudflareConfig } from "cf/config";

export default {
  worker: {
    "name": "shortlist",
    "entrypoint": "./server/worker.js",
    "compatibilityDate": "2026-12-08",
    "observability": {
      "enabled": true
    },
    "assets": {
      "notFoundHandling": "single-page-application",
      "runWorkerFirst": ["/api/rewrite-resume", "/api/jobs"]
    },
    "env": {
      "AI": {"type": "ai", "dev": {"remote": true}},
      "ASSETS": {"type": "assets"}
    }
  }
} satisfies CloudflareConfig;
