import { fileURLToPath } from "node:url";
import type { PluginDescriptor } from "emdash";

export function facebookCards(): PluginDescriptor {
	return {
		id: "facebook-cards",
		version: "1.0.0",
		format: "native",
		capabilities: ["content:read", "taxonomies:read"],
		adminEntry: fileURLToPath(new URL("./admin.tsx", import.meta.url)),
		entrypoint: fileURLToPath(new URL("./runtime.ts", import.meta.url)),
	};
}
