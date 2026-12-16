import type { JSONContent } from "@tiptap/react";

export const site = "https://9h30-zzz.blog";
export function escapeHtml(s: string) {
	return s
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;")
		.replaceAll('"', "&quot;");
}

const tags: Record<string, string> = {
	paragraph: "p",
	heading: "h2",
	blockquote: "blockquote",
	bulletList: "ul",
	orderedList: "ol",
	listItem: "li",
	codeBlock: "pre",
};
const marks: Record<string, string> = {
	bold: "strong",
	italic: "em",
	strike: "s",
	underline: "u",
	code: "code",
};

export function renderMail(doc: JSONContent) {
	if (doc?.type !== "doc" || JSON.stringify(doc).length > 80000)
		throw Error("Nội dung không hợp lệ hoặc quá dài.");
	let text = "";
	function visit(node: JSONContent, depth = 0): string {
		if (depth > 24) throw Error("Quá nhiều cấp danh sách.");
		if (node.type === "text") {
			const raw = node.text ?? "";
			text += raw;
			let html = escapeHtml(raw);
			for (const m of node.marks ?? []) {
				if (m.type === "link") {
					const href = new URL(m.attrs?.href);
					if (!["https:", "http:", "mailto:"].includes(href.protocol))
						throw Error("Liên kết không hợp lệ.");
					html = '<a href="' + escapeHtml(href.href) + '">' + html + "</a>";
					text += " (" + href.href + ")";
				} else if (Object.hasOwn(marks, m.type)) {
					const tag = marks[m.type];
					html = "<" + tag + ">" + html + "</" + tag + ">";
				}
			}
			return html;
		}
		if (node.type === "hardBreak" || node.type === "horizontalRule") {
			text += "\n";
			return node.type === "hardBreak" ? "<br>" : "<hr>";
		}
		const inner =
			node.content?.map((child) => visit(child, depth + 1)).join("") ?? "";
		if (node.type === "doc") return inner;
		if (!node.type || !Object.hasOwn(tags, node.type))
			throw Error("Định dạng chưa hỗ trợ.");
		const tag = tags[node.type];
		text += "\n";
		return "<" + tag + ">" + inner + "</" + tag + ">";
	}
	const html = visit(doc);
	if (!text.trim()) throw Error("Hãy nhập nội dung thư.");
	return { html, text: text.trim() };
}
export function envelope(body: { html: string; text: string }, token: string) {
	const url =
		site + "/newsletter/unsubscribe?token=" + encodeURIComponent(token);
	return {
		html:
			'<div style="max-width:600px;margin:auto;font:16px/1.7 Arial;color:#213331;background:white;padding:24px"><strong style="color:#087565">Gác nhỏ của Tùng.</strong>' +
			body.html +
			'<hr><small>Bạn đã đăng ký nhận bản tin · <a href="' +
			url +
			'">Hủy đăng ký</a></small></div>',
		text: body.text + "\n\nHủy đăng ký: " + url,
	};
}
