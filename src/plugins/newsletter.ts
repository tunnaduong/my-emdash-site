import { fileURLToPath } from "node:url";

export function newsletterPlugin() {
	return {
		id: "blog-newsletter",
		entrypoint: fileURLToPath(new URL("./newsletter-runtime.ts", import.meta.url)),
	};
}
