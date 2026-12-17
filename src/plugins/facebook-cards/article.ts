import type { Post } from "../../../emdash-env";

export type Article = {
	title: string;
	excerpt: string;
	tags: string;
	brand: string;
	logo?: string;
	url: string;
	cover?: string;
};

export function normalize(text: string) {
	return text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d");
}

export function tagsFor(text: string) {
	const tags = text.split(/[,;#\n]+/).map((tag) =>
		normalize(tag)
			.replace(/[^a-z0-9]+/g, "-")
			.replace(/^-|-$/g, ""),
	);
	return [...new Set(tags.filter(Boolean))].slice(0, 4);
}

export function summary(data: Record<string, unknown>) {
	if (typeof data.excerpt === "string" && data.excerpt.trim()) return data.excerpt.trim();

	let blocks = data.content;
	if (typeof blocks === "string") {
		try {
			blocks = JSON.parse(blocks);
		} catch {
			return "";
		}
	}
	if (!Array.isArray(blocks)) return "";
	for (const block of blocks) {
		if (
			block?._type !== "block" ||
			!Array.isArray(block.children) ||
			(block.style && block.style !== "normal")
		)
			continue;
		const text = block.children
			.map((span: { text?: string }) => span?.text ?? "")
			.join("")
			.trim();
		if (text) return text.length <= 200 ? text : text.slice(0, 200).replace(/\s+\S*$/, "") + "…";
	}
	return "";
}

export function coverUrl(image: Post["featured_image"]) {
	if (image?.src) return image.src;
	const key = image?.meta?.storageKey || image?.id;
	if (typeof key === "string" && key) return "/_emdash/api/media/file/" + key;
}

export function caption(article: Article) {
	const tags = tagsFor(article.tags).map((tag) => "#" + tag.replaceAll("-", "_"));
	return [article.title.trim(), article.excerpt.trim(), article.url, tags.join(" ")]
		.filter(Boolean)
		.join("\n\n");
}
