import { envelope } from "../../../plugins/newsletter-mail";
import type { APIRoute } from "astro";
import { env } from "cloudflare:workers";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function ensureTable(db: D1Database) {
	await db
		.prepare(
			`CREATE TABLE IF NOT EXISTS blog_newsletter_subscribers (
				id TEXT PRIMARY KEY,
				email TEXT NOT NULL UNIQUE,
				status TEXT NOT NULL DEFAULT 'active',
				token TEXT NOT NULL,
				created_at TEXT NOT NULL DEFAULT (datetime('now')),
				unsubscribed_at TEXT
			)`
		)
		.run();
}

async function sendWelcomeEmail(email: string, token: string) {
	const emailBinding = (env as unknown as Record<string, unknown>).EMAIL as
		| { send?: (msg: unknown) => Promise<unknown> }
		| undefined;
	if (!emailBinding?.send) return;

	const welcome = "Cảm ơn bạn đã đăng ký! Từ giờ, mỗi khi có bài mới, mình sẽ gửi toàn bộ bài viết đến hộp thư của bạn.";
	try {
		await emailBinding.send({
			from: { email: "tung@9h30-zzz.blog", name: "Gác nhỏ của Tùng." },
			to: email,
			subject: "Chào mừng bạn đến với Gác nhỏ của Tùng.",
			...envelope({ html: "<p>" + welcome + "</p>", text: welcome }, token),
		});
	} catch {
		// Ignore email delivery errors so subscription still succeeds
	}
}

export const POST: APIRoute = async ({ request }) => {
	const contentType = request.headers.get("Content-Type") ?? "";
	if (!contentType.includes("application/json")) {
		return Response.json({ error: "Yêu cầu không hợp lệ." }, { status: 400 });
	}

	const body = await request.json().catch(() => null);
	const rawEmail =
		body && typeof body === "object" && "email" in body && typeof body.email === "string"
			? body.email.trim().toLowerCase()
			: "";

	if (!rawEmail || rawEmail.length > 254 || !EMAIL_RE.test(rawEmail)) {
		return Response.json(
			{ error: "Vui lòng nhập địa chỉ email hợp lệ." },
			{ status: 400 }
		);
	}

	const db = env.DB;
	await ensureTable(db);

	const existing = await db
		.prepare("SELECT id, status, token FROM blog_newsletter_subscribers WHERE email = ?")
		.bind(rawEmail)
		.first<{ id: string; status: string; token: string }>();

	if (existing) {
		if (existing.status === "active") {
			return Response.json({
				ok: true,
				alreadySubscribed: true,
				message: "Email này đã đăng ký nhận tin rồi.",
			});
		}

		await db
			.prepare(
				"UPDATE blog_newsletter_subscribers SET status = 'active', unsubscribed_at = NULL WHERE id = ?"
			)
			.bind(existing.id)
			.run();

		await sendWelcomeEmail(rawEmail, existing.token);

		return Response.json({
			ok: true,
			message: "Đăng ký lại thành công! Cảm ơn bạn đã quay lại.",
		});
	}

	const id = crypto.randomUUID();
	const token = crypto.randomUUID();

	await db
		.prepare(
			"INSERT INTO blog_newsletter_subscribers (id, email, status, token) VALUES (?, ?, 'active', ?)"
		)
		.bind(id, rawEmail, token)
		.run();

	await sendWelcomeEmail(rawEmail, token);

	return Response.json(
		{
			ok: true,
			message: "Đăng ký thành công! Bạn sẽ nhận được email khi có bài viết mới.",
		},
		{ status: 201 }
	);
};
