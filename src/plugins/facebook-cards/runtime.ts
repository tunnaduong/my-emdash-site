import { definePlugin, getSiteSettings } from "emdash";
import { resolveBlogSiteIdentity } from "../../utils/site-identity";
import { summary, coverUrl, type Article } from "./article";
import type { Post } from "../../../emdash-env";

export function createPlugin() {
	return definePlugin({
		id: "facebook-cards",
		version: "1.0.0",
		displayName: "Ảnh Facebook",
		capabilities: ["content:read", "taxonomies:read"],
		admin: {
			pages: [{ path: "/create", label: "Ảnh Facebook", icon: "image" }],
		},
		routes: {
			posts: {
				permission: "content:read",
				methods: ["POST"],
				handler: async (ctx) => {
					const cursor = (ctx.input as { cursor?: unknown })?.cursor;
					const result = await ctx.content!.list("posts", {
						where: { status: "published" },
						orderBy: { publishedAt: "desc" },
						limit: 50,
						cursor: typeof cursor === "string" ? cursor : undefined,
					});
					return {
						cursor: result.cursor,
						items: result.items
							.filter((post) => post.status === "published" && post.slug)
							.map((post) => ({ id: post.id, title: String(post.data.title || post.slug) })),
					};
				},
			},
			article: {
				permission: "content:read",
				methods: ["POST"],
				handler: async (ctx) => {
					const id = (ctx.input as { id?: unknown })?.id;
					if (typeof id !== "string" || !id) throw Error("Thiếu mã bài viết.");
					const post = await ctx.content!.get("posts", id);
					if (post?.status !== "published" || !post.slug) return { article: null };

					const [terms, settings] = await Promise.all([
						ctx.taxonomies!.getEntryTerms("posts", post.id, {
							taxonomy: "tag",
							locale: post.locale ?? undefined,
						}),
						getSiteSettings(),
					]);
					const { siteTitle, siteLogo } = resolveBlogSiteIdentity(settings);
					const article: Article = {
						brand: siteTitle,
						logo: siteLogo?.url,
						url: new URL("/posts/" + encodeURIComponent(post.slug), "https://9h30-zzz.blog").href,
						title: String(post.data.title || post.slug),
						excerpt: summary(post.data),
						tags: terms.map((term) => term.label).join(", "),
						cover: coverUrl(post.data.featured_image as Post["featured_image"]),
					};
					return { article };
				},
			},
		},
	});
}
