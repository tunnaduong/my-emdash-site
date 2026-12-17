import {
	definePlugin,
	portableTextToProsemirror,
	type PluginContext,
} from "emdash";
import {
	site,
	welcomeMail,
	articleBody,
	envelope,
	renderMail,
} from "./newsletter-mail";

async function subscribers() {
	const {
		env: { DB },
	} = await import("cloudflare:workers");
	if (
		!(await DB.prepare(
			"SELECT 1 FROM sqlite_master WHERE type='table' AND name='blog_newsletter_subscribers'",
		).first())
	)
		return [];
	return (
		await DB.prepare(
			"SELECT id,email,status,created_at,token FROM blog_newsletter_subscribers ORDER BY created_at DESC",
		).all<{
			id: string;
			email: string;
			status: string;
			created_at: string;
			token: string;
		}>()
	).results;
}

async function deliver(
	ctx: PluginContext,
	key: string,
	subject: string,
	body: { html: string; text: string },
) {
	const email = ctx.email;
	if (!email) throw Error("Chưa kết nối dịch vụ email.");
	const {
		env: { DB },
	} = await import("cloudflare:workers");
	await DB.prepare(
		"CREATE TABLE IF NOT EXISTS newsletter_delivery (campaign TEXT, subscriber TEXT, state TEXT, PRIMARY KEY(campaign,subscriber))",
	).run();
	const record = (id: string, state: string) =>
		DB.prepare(
			"INSERT INTO newsletter_history(subscriber,kind,subject,state,created_at) SELECT id,?,?,?,datetime('now') FROM blog_newsletter_subscribers WHERE id=?",
		).bind(key.startsWith("sent:") ? "post" : "manual", subject, state, id);
	let sent = 0,
		failed = 0,
		pending = 0;
	for (const row of await subscribers()) {
		if (row.status !== "active") continue;
		const claim = await DB.prepare(
			"INSERT OR IGNORE INTO newsletter_delivery(campaign,subscriber,state) SELECT ?,id,'sending' FROM blog_newsletter_subscribers WHERE id=? AND status='active'",
		)
			.bind(key, row.id)
			.run();
		if (!claim.meta.changes) {
			const prior = await DB.prepare(
				"SELECT state FROM newsletter_delivery WHERE campaign=? AND subscriber=?",
			)
				.bind(key, row.id)
				.first("state");
			if (prior === "sending") pending++;
			continue;
		}
		try {
			await email.send({
				to: row.email,
				subject,
				...envelope(body, row.token),
			});
		} catch (err) {
			ctx.log.error("Newsletter delivery failed", { error: String(err) });
			await DB.batch([
				DB.prepare(
					"DELETE FROM newsletter_delivery WHERE campaign=? AND subscriber=?",
				).bind(key, row.id),
				record(row.id, "failed"),
			]);
			failed++;
			continue;
		}
		await DB.batch([
			DB.prepare(
				"UPDATE newsletter_delivery SET state='sent' WHERE campaign=? AND subscriber=?",
			).bind(key, row.id),
			record(row.id, "sent"),
		]);
		sent++;
	}
	return { sent, failed, pending };
}

async function enqueue(ctx: PluginContext, id: string, manual: boolean) {
	const key = "sent:" + id;
	if (!manual && (await ctx.kv.get(key))) return;
	const {
		env: { DB },
	} = await import("cloudflare:workers");
	const result = await DB.prepare(
		`INSERT INTO newsletter_delivery(campaign,subscriber,state,due)
 SELECT ?,id,'queued',unixepoch() FROM blog_newsletter_subscribers WHERE status='active'
 ON CONFLICT(campaign,subscriber) DO UPDATE SET state='queued',due=unixepoch(),attempts=0
 WHERE ?=1 AND state IN ('failed','cancelled')`,
	)
		.bind(key, manual ? 1 : 0)
		.run();
	await ctx.kv.set(key, "1");
	return { queued: result.meta.changes };
}

function formatPost(content: { slug?: unknown; data?: unknown }) {
	const data = (content.data ?? {}) as Record<string, unknown>;
	const title = String(data?.title || "Bài viết mới").replace(/[\r\n]/g, " ");
	const url = new URL(
		"/posts/" + encodeURIComponent(String(content.slug)),
		site,
	).href;
	const blocks =
		typeof data.content === "string" ? JSON.parse(data.content) : data.content;
	if (!Array.isArray(blocks) || !blocks.length)
		throw Error("Bài viết chưa có nội dung.");
	const converted = portableTextToProsemirror(
		blocks.map((block) => {
			if (block._type !== "embed") return block;
			return {
				_type: "block",
				style: "normal",
				markDefs: [{ _type: "link", _key: "media", href: block.url || url }],
				children: [
					{
						_type: "span",
						marks: ["media"],
						text:
							block.provider === "youtube"
								? "Xem video trên YouTube"
								: "Xem nội dung nhúng",
					},
				],
			};
		}),
	);
	const doc = converted as Parameters<typeof renderMail>[0];
	const cover = data.featured_image as
		{ src?: string; alt?: string; meta?: { storageKey?: string } } | undefined;
	const src =
		cover?.src ||
		(cover?.meta?.storageKey &&
			"/_emdash/api/media/file/" + cover.meta.storageKey);
	if (src)
		doc.content?.unshift({ type: "image", attrs: { src, alt: cover?.alt } });
	const article = renderMail(doc, true);
	return { title, body: articleBody(title, article, url, "Xem bài trên blog") };
}

// A short batch bounds SMTP connections per tick. A lease survives worker termination.
async function drain(ctx: PluginContext) {
	const {
		env: { DB },
	} = await import("cloudflare:workers");
	if (!ctx.email || !ctx.content)
		throw Error("Newsletter provider unavailable");
	const { results } = await DB.prepare(
		`SELECT campaign,subscriber,attempts FROM newsletter_delivery
 WHERE due<=unixepoch() AND campaign LIKE 'sent:%' ORDER BY due LIMIT 3`,
	).all<{ campaign: string; subscriber: string; attempts: number }>();
	for (const { campaign, subscriber, attempts } of results) {
		const user = await DB.prepare(
			"SELECT email,token FROM blog_newsletter_subscribers WHERE id=? AND status='active'",
		)
			.bind(subscriber)
			.first<{ email: string; token: string }>();
		const post = user
			? await ctx.content.get("posts", campaign.slice(5))
			: null;
		if (
			!user ||
			!post ||
			post.status !== "published" ||
			!post.slug ||
			attempts >= 4
		) {
			await DB.prepare(
				"UPDATE newsletter_delivery SET state=?,due=NULL WHERE campaign=? AND subscriber=? AND attempts=? AND due<=unixepoch()",
			)
				.bind(
					attempts >= 4 ? "failed" : "cancelled",
					campaign,
					subscriber,
					attempts,
				)
				.run();
			continue;
		}
		const claim = await DB.prepare(
			`UPDATE newsletter_delivery SET state='sending',due=unixepoch()+600,attempts=attempts+1
 WHERE campaign=? AND subscriber=? AND attempts=? AND due<=unixepoch()
 AND EXISTS(SELECT 1 FROM blog_newsletter_subscribers WHERE id=? AND status='active' AND token=?)`,
		)
			.bind(campaign, subscriber, attempts, subscriber, user.token)
			.run();
		if (!claim.meta.changes) continue;
		let subject = String(post.data.title || post.slug);
		let state = "sent";
		try {
			const mail = formatPost(post);
			subject = mail.title;
			await ctx.email.send({
				to: user.email,
				subject,
				...envelope(mail.body, user.token),
			});
		} catch {
			state = "failed";
			ctx.log.error("Newsletter attempt failed", {
				campaign,
				attempt: attempts + 1,
			});
		}
		const retry = state === "failed" && attempts < 3;
		await DB.batch([
			DB.prepare(
				`INSERT INTO newsletter_history(subscriber,kind,subject,state,created_at)
 SELECT subscriber,'post',?,?,datetime('now') FROM newsletter_delivery WHERE campaign=? AND subscriber=? AND state='sending' AND attempts=?`,
			).bind(subject, state, campaign, subscriber, attempts + 1),
			DB.prepare(
				`UPDATE newsletter_delivery SET state=?,due=unixepoch()+? WHERE campaign=? AND subscriber=? AND state='sending' AND attempts=?`,
			).bind(
				retry ? "queued" : state,
				retry ? 60 * 4 ** attempts : null,
				campaign,
				subscriber,
				attempts + 1,
			),
		]);
	}
	return { processed: results.length };
}

export function createPlugin() {
	return definePlugin({
		id: "blog-newsletter",
		version: "0.1.0",
		displayName: "Blog Newsletter",
		capabilities: ["content:read", "email:send"],
		admin: {
			pages: [
				{ path: "/subscribers", label: "Người đăng ký", icon: "mail" },
				{ path: "/compose", label: "Soạn bản tin", icon: "mail" },
			],
		},
		routes: {
			drain: {
				permission: "plugins:manage",
				handler: async (ctx) => {
					if (ctx.request.method !== "POST") throw Error("POST required");
					return drain(ctx);
				},
			},
			audience: {
				permission: "plugins:manage",
				handler: async (ctx) => ({
					ready: !!ctx.email,
					rows: (await subscribers()).map(
						({ id, email, status, created_at }) => ({
							id,
							email,
							status,
							created_at,
						}),
					),
				}),
			},
			history: {
				permission: "plugins:manage",
				handler: async (ctx) => {
					const {
						env: { DB },
					} = await import("cloudflare:workers");
					const { id, offset = 0 } = ctx.input as {
						id?: string;
						offset?: number;
					};
					if (
						!Number.isSafeInteger(offset) ||
						offset < 0 ||
						(id !== undefined && typeof id !== "string")
					)
						throw Error("Bộ lọc không hợp lệ.");
					const { results } = await DB.prepare(
						`SELECT h.id,h.subscriber,s.email,h.kind,h.subject,h.state,h.created_at,
 (h.kind='welcome' AND h.state='failed' AND s.status='active' AND NOT EXISTS
 (SELECT 1 FROM newsletter_history n WHERE n.subscriber=h.subscriber AND n.kind='welcome' AND n.id>h.id)) AS retryable
 FROM newsletter_history h JOIN blog_newsletter_subscribers s ON s.id=h.subscriber
 WHERE (? IS NULL OR h.subscriber=?) ORDER BY h.id DESC LIMIT 51 OFFSET ?`,
					)
						.bind(id ?? null, id ?? null, offset)
						.all();
					return { rows: results.slice(0, 50), more: results.length > 50 };
				},
			},
			retrywelcome: {
				permission: "plugins:manage",
				handler: async (ctx) => {
					const id = (ctx.input as { id: number })?.id;
					if (
						ctx.request.method !== "POST" ||
						!Number.isSafeInteger(id) ||
						!ctx.email
					)
						throw Error("Không thể gửi lại.");
					const {
						env: { DB },
					} = await import("cloudflare:workers");
					const row = await DB.prepare(
						`SELECT s.email,s.token FROM blog_newsletter_subscribers s JOIN newsletter_history h ON h.subscriber=s.id WHERE h.id=? AND h.kind='welcome' AND h.state='failed' AND s.status='active'`,
					)
						.bind(id)
						.first<{ email: string; token: string }>();
					if (!row) throw Error("Không còn thư cần gửi lại.");
					const mail = welcomeMail(row.token);
					const claim = await DB.prepare(
						`INSERT INTO newsletter_history(subscriber,kind,subject,state,created_at)
 SELECT h.subscriber,'welcome',?,'sending',datetime('now') FROM newsletter_history h
 JOIN blog_newsletter_subscribers s ON s.id=h.subscriber WHERE h.id=? AND s.status='active' AND s.token=?
 AND NOT EXISTS(SELECT 1 FROM newsletter_history n WHERE n.subscriber=h.subscriber AND n.kind='welcome' AND n.id>h.id)`,
					)
						.bind(mail.subject, id, row.token)
						.run();
					if (!claim.meta.changes) throw Error("Thư đã được xử lý.");
					let state = "sent";
					try {
						await ctx.email.send({ to: row.email, ...mail });
					} catch {
						state = "failed";
					}
					await DB.prepare("UPDATE newsletter_history SET state=? WHERE id=?")
						.bind(state, claim.meta.last_row_id)
						.run();
					return { state };
				},
			},
			remove: {
				permission: "plugins:manage",
				handler: async (ctx) => {
					const { id, action } = ctx.input as { id: string; action: string };
					if (
						ctx.request.method !== "POST" ||
						typeof id !== "string" ||
						!id ||
						!["history", "subscriber"].includes(action)
					)
						throw Error("Yêu cầu không hợp lệ.");
					const {
						env: { DB },
					} = await import("cloudflare:workers");
					const statements = [
						DB.prepare(
							"DELETE FROM newsletter_history WHERE subscriber=?",
						).bind(id),
					];
					if (action === "subscriber")
						statements.push(
							DB.prepare(
								"DELETE FROM newsletter_delivery WHERE subscriber=?",
							).bind(id),
							DB.prepare(
								"DELETE FROM blog_newsletter_subscribers WHERE id=?",
							).bind(id),
						);
					await DB.batch(statements);
					return { ok: true };
				},
			},
			published: {
				permission: "plugins:manage",
				handler: async (ctx) => {
					const cursor = (ctx.input as { cursor?: string })?.cursor;
					const result = await ctx.content!.list("posts", {
						where: { status: "published" },
						limit: 50,
						cursor,
					});
					return {
						cursor: result.cursor,
						items: result.items
							.filter((p) => p.status === "published" && p.slug)
							.map((p) => ({
								id: p.id,
								title: String(p.data.title || p.slug),
								slug: p.slug,
							})),
					};
				},
			},
			sendpost: {
				permission: "plugins:manage",
				handler: async (ctx) => {
					const id = (ctx.input as { id: string })?.id;
					if (ctx.request.method !== "POST" || typeof id !== "string" || !id)
						throw Error("Thiếu mã bài viết.");
					const post = await ctx.content!.get("posts", id);
					if (!post || post.status !== "published" || !post.slug)
						throw Error("Bài viết không còn công khai.");
					// Old versions set a global sent flag even on failure. Manual recovery uses per-recipient receipts.
					return enqueue(ctx, post.id, true);
				},
			},
			broadcast: {
				permission: "plugins:manage",
				handler: async (ctx) => {
					const input = ctx.input as {
						id: string;
						subject: string;
						doc: Parameters<typeof renderMail>[0];
					};
					if (
						ctx.request.method !== "POST" ||
						!/^[-a-f0-9]{36}$/.test(input.id) ||
						typeof input.subject !== "string" ||
						!input.subject.trim() ||
						input.subject.length > 180 ||
						/[\r\n]/.test(input.subject)
					)
						throw Error("Yêu cầu không hợp lệ.");
					return deliver(
						ctx,
						"manual:" + input.id,
						input.subject.trim(),
						renderMail(input.doc),
					);
				},
			},
		},
		hooks: {
			"content:afterPublish": async ({ collection, content }, ctx) => {
				if (collection !== "posts" || typeof content.id !== "string") return;
				await enqueue(ctx, content.id, false);
			},
		},
	});
}
