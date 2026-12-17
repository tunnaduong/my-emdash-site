import { EmDashWorker } from "@emdash-cms/cloudflare/worker";
export {
	EmDashRoom,
	EmDashRoomSite,
	PluginBridge,
} from "@emdash-cms/cloudflare/worker";

export default class BlogWorker extends EmDashWorker {
	override async scheduled(controller: ScheduledController) {
		await super.scheduled(controller);
		const { withEmDashRuntime } = await import("emdash/middleware");
		await withEmDashRuntime(async (runtime) => {
			const result = await runtime.handlePluginApiRoute(
				"blog-newsletter",
				"POST",
				"/drain",
				new Request("https://internal/drain", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: "{}",
				}),
			);
			if (!result.success && result.error?.code !== "NOT_FOUND")
				throw Error("Newsletter queue failed: " + result.error?.code);
		});
	}
}
