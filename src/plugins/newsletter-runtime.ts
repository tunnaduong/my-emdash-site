import { definePlugin } from "emdash";

export function createPlugin() {
	return definePlugin({
	id: "blog-newsletter",
	version: "0.1.0",
	name: "Blog Newsletter",
	capabilities: ["content:read", "email:send"],
	admin: {
		pages: [
			{
				path: "/subscribers",
				label: "Người đăng ký",
				icon: "mail",
			},
		],
	},
	routes: {
		admin: {
			handler: async () => {
			try {
				const { env } = await import("cloudflare:workers");
				const db = env.DB;
				const tableExists = await db
					.prepare(
						"SELECT name FROM sqlite_master WHERE type='table' AND name='blog_newsletter_subscribers'"
					)
					.first();

				if (!tableExists) {
					return {
						blocks: [
							{ type: "header", text: "Danh sách người đăng ký email" },
							{
								type: "section",
								text: "Chưa có ai đăng ký nhận tin qua email.",
							},
						],
					};
				}

				const { results } = await db
					.prepare(
						"SELECT email, status, created_at FROM blog_newsletter_subscribers ORDER BY created_at DESC LIMIT 200"
					)
					.all<{ email: string; status: string; created_at: string }>();

				const activeCount = results.filter((r) => r.status === "active").length;

				if (!results.length) {
					return {
						blocks: [
							{ type: "header", text: "Danh sách người đăng ký email" },
							{
								type: "section",
								text: "Chưa có ai đăng ký nhận tin qua email.",
							},
						],
					};
				}

				return {
					blocks: [
						{ type: "header", text: "Danh sách người đăng ký email" },
						{
							type: "section",
							text: `Tổng số: ${results.length} người đăng ký (${activeCount} đang hoạt động).`,
						},
						{
							type: "table",
							columns: [
								{ key: "email", label: "Email" },
								{ key: "status", label: "Trạng thái" },
								{ key: "created_at", label: "Ngày đăng ký" },
							],
							rows: results.map((r) => ({
								email: r.email,
								status: r.status === "active" ? "Đang hoạt động" : "Đã huỷ",
								created_at: r.created_at,
							})),
						},
					],
				};
			} catch (err) {
				return {
					blocks: [
						{ type: "header", text: "Danh sách người đăng ký email" },
						{
							type: "section",
							text: `Không thể tải danh sách: ${err instanceof Error ? err.message : String(err)}`,
						},
					],
				};
			}
			},
		},
	},
	hooks: {
		"content:afterSave": async (
			event: {
				collection: string;
				content: { id: string; status: string; slug: string; data?: Record<string, unknown> };
			},
			ctx: {
				kv: { get: (k: string) => Promise<unknown>; set: (k: string, v: string) => Promise<void> };
				content?: { getPublicUrl?: (c: string, id: string) => Promise<string | null> };
				email?: { send: (msg: { to: string; subject: string; html: string }) => Promise<unknown> };
				log: { error: (msg: string, meta?: Record<string, unknown>) => void };
			}
		) => {
			if (event.collection !== "posts" || event.content.status !== "published") {
				return;
			}

			const postId = event.content.id;
			const sentKey = `sent:${postId}`;
			const alreadySent = await ctx.kv.get(sentKey);
			if (alreadySent) {
				return;
			}

			const { env } = await import("cloudflare:workers");
			const db = env.DB;
			const tableExists = await db
				.prepare(
					"SELECT name FROM sqlite_master WHERE type='table' AND name='blog_newsletter_subscribers'"
				)
				.first();
			if (!tableExists) {
				return;
			}

			const { results: subscribers } = await db
				.prepare(
					"SELECT email, token FROM blog_newsletter_subscribers WHERE status = 'active'"
				)
				.all<{ email: string; token: string }>();

			if (!subscribers.length) {
				await ctx.kv.set(sentKey, "1");
				return;
			}

			const data = (event.content.data ?? {}) as Record<string, unknown>;
			const title = typeof data.title === "string" ? data.title : "Bài viết mới";
			const excerpt = typeof data.excerpt === "string" ? data.excerpt : "";
			const slug = event.content.slug;
			const postUrl =
				(await ctx.content?.getPublicUrl?.("posts", postId)) ??
				`https://9h30-zzz.blog/posts/${slug}`;
			const origin = new URL(postUrl).origin;

			for (const sub of subscribers) {
				const unsubscribeUrl = `${origin}/newsletter/unsubscribe?token=${encodeURIComponent(sub.token)}`;
				try {
					await ctx.email?.send({
						to: sub.email,
						subject: `Bài viết mới: ${title}`,
						html: `
							<div style="font-family: sans-serif; max-width: 560px; margin: 0 auto; color: #18181b; line-height: 1.6;">
								<p style="font-size: 12px; text-transform: uppercase; letter-spacing: 0.08em; color: #71717a; margin-bottom: 8px;">Gác nhỏ của Tùng.</p>
								<h2 style="font-size: 22px; margin: 0 0 12px;">${title}</h2>
								${excerpt ? `<p style="color: #3f3f46; margin: 0 0 20px;">${excerpt}</p>` : ""}
								<p style="margin: 0 0 28px;">
									<a href="${postUrl}" style="display: inline-block; padding: 10px 18px; background: #18181b; color: #ffffff; text-decoration: none; border-radius: 6px; font-size: 14px;">
										Đọc bài viết →
									</a>
								</p>
								<p style="font-size: 12px; color: #71717a; border-top: 1px solid #e4e4e7; padding-top: 16px;">
									Bạn nhận được email này vì đã đăng ký theo dõi blog.
									<a href="${unsubscribeUrl}" style="color: #18181b;">Huỷ đăng ký</a>
								</p>
							</div>
						`.trim(),
					});
				} catch (err) {
					ctx.log.error("Failed to send newsletter email", {
						email: sub.email,
						error: String(err),
					});
				}
			}

			await ctx.kv.set(sentKey, "1");
		},
	},
	});
}
