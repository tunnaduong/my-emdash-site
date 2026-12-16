import type { APIRoute } from "astro";
import { env } from "cloudflare:workers";
import { reactions } from "../../utils/reactions";

const cookie = "blog-visitor";

const handle: APIRoute = async ({ url, request, cookies }) => {
	const post = url.searchParams.get("post");
	if (!post || !/^[A-Z0-9]{26}$/.test(post)) return new Response(null, { status: 400 });

	const write = request.method === "POST";
	let choice: string | null = null;
	if (write) {
		if (request.headers.get("Origin") !== url.origin ||
			request.headers.get("Content-Type") !== "application/json") {
			return new Response(null, { status: 403 });
		}
		const body = await request.json().catch(() => null);
		if (!body || typeof body !== "object" || !("reaction" in body)) {
			return new Response(null, { status: 400 });
		}
		const value = body.reaction;
		if (value !== null && (typeof value !== "string" || !reactions.some(r => r.key === value))) {
			return new Response(null, { status: 400 });
		}
		choice = typeof value === "string" ? value : null;
	}

	const db = env.DB;
	const published = await db.prepare(
		"SELECT 1 FROM ec_posts WHERE id = ? AND status = 'published' AND deleted_at IS NULL"
	).bind(post).first();
	if (!published) return new Response(null, { status: 404 });

	const visitor = cookies.get(cookie)?.value || crypto.randomUUID();
	const queries = [];
	if (write) {
		queries.push(choice === null
			? db.prepare("DELETE FROM blog_reactions WHERE post_id = ? AND visitor = ?").bind(post, visitor)
			: db.prepare(`INSERT INTO blog_reactions(post_id, visitor, reaction) VALUES (?, ?, ?)
				ON CONFLICT(post_id, visitor) DO UPDATE SET reaction = excluded.reaction`).bind(post, visitor, choice));
	}
	queries.push(db.prepare(`SELECT reaction, COUNT(*) AS count, MAX(visitor = ?) AS mine
		FROM blog_reactions WHERE post_id = ? GROUP BY reaction`).bind(visitor, post));
	const results = await db.batch<{ reaction: string; count: number; mine: number }>(queries);
	if (write && choice) cookies.set(cookie, visitor, {
		path: "/", httpOnly: true, sameSite: "lax", secure: url.protocol === "https:", maxAge: 31536000,
	});
	const rows = results[results.length - 1].results;
	return Response.json({
		selected: rows.find(row => row.mine)?.reaction ?? null,
		counts: Object.fromEntries(rows.map(row => [row.reaction, row.count])),
	}, { headers: { "Cache-Control": "private, no-store" } });
};

export const GET = handle;
export const POST = handle;
