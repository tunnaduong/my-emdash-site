import { fileURLToPath } from "node:url";
import type { PluginDescriptor } from "emdash";

export function newsletterPlugin(): PluginDescriptor {
	return {
		id: "blog-newsletter",
		version: "0.1.0",
		format: "native",
		adminEntry: fileURLToPath(
			new URL("./newsletter-admin.tsx", import.meta.url),
		),
		entrypoint: fileURLToPath(
			new URL("./newsletter-runtime.ts", import.meta.url),
		),
		capabilities: ["content:read", "email:send"],
	};
}
