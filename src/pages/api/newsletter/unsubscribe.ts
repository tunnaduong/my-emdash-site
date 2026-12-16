import type { APIRoute } from "astro";
import { env } from "cloudflare:workers";

export const POST: APIRoute = async ({ request }) => {
	const body = await request.json().catch(() => null);
	const token =
		body && typeof body === "object" && "token" in body && typeof body.token === "string"
			? body.token.trim()
			: "";

	if (!token) {
		return Response.json({ error: "Thiếu mã huỷ đăng ký." }, { status: 400 });
	}

	const db = env.DB;
	const result = await db
		.prepare(
			`UPDATE blog_newsletter_subscribers
			 SET status = 'unsubscribed', unsubscribed_at = datetime('now')
			 WHERE token = ? AND status = 'active'`
		)
		.bind(token)
		.run();

	if (!result.meta.changes) {
		return Response.json(
			{ error: "Liên kết không hợp lệ hoặc bạn đã huỷ đăng ký trước đó." },
			{ status: 404 }
		);
	}

	return Response.json({
		ok: true,
		message: "Bạn đã huỷ đăng ký nhận tin qua email.",
	});
};
