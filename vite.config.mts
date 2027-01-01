import { cloudflare } from "@cloudflare/vite-plugin";
import { defineConfig } from "vite";

export default defineConfig({
	plugins: [cloudflare()],
	worker: { format: "es" },
	environments: {
		client: {
			build: { rollupOptions: { input: { home: "index.html", ats: "ats-resume-checker/index.html", match: "resume-job-description-match/index.html", parser: "resume-parser/index.html", comparison: "resume-parser-vs-ats/index.html", guide: "resume-parsing-guide/index.html" } } },
		},
	},
});
