import { fileURLToPath } from "node:url";
import type { PluginDescriptor } from "emdash";

export function newsletterPlugin(): PluginDescriptor {
	return {
		id: "blog-newsletter",
		version: "0.1.0",
		format: "native",
		entrypoint: fileURLToPath(new URL("./newsletter-runtime.ts", import.meta.url)),
		capabilities: ["content:read", "email:send"],
	};
}
