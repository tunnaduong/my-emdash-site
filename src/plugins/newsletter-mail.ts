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

export function renderMail(doc: JSONContent, article = false) {
	if (doc?.type !== "doc" || (!article && JSON.stringify(doc).length > 80000))
		throw Error("Nội dung không hợp lệ hoặc quá dài.");
	let text = "";
	function visit(node: JSONContent, depth = 0): string {
		if (depth > 24) throw Error("Quá nhiều cấp danh sách.");
		if (node.type === "image") {
			const src = String(node.attrs?.src || "");
			if (!src) throw Error("Ảnh thiếu đường dẫn.");
			const url = new URL(src, site);
			if (!["http:", "https:"].includes(url.protocol))
				throw Error("Hãy tải ảnh lên thư viện trước khi gửi.");
			const caption = String(node.attrs?.caption || "");
			const alt = String(node.attrs?.alt || "");
			text += "\n" + (caption || alt) + " " + url.href + "\n";
			return (
				'<img style="display:block;width:100%;height:auto;margin:20px 0" src="' +
				escapeHtml(url.href) +
				'" alt="' +
				escapeHtml(alt) +
				'">' +
				(caption
					? '<p style="font-size:14px;color:#666">' +
						escapeHtml(caption) +
						"</p>"
					: "")
			);
		}
		if (node.type === "text") {
			const raw = node.text ?? "";
			text += raw;
			let html = escapeHtml(raw);
			for (const m of node.marks ?? []) {
				if (m.type === "link") {
					const href = new URL(m.attrs?.href, site);
					if (!["https:", "http:", "mailto:"].includes(href.protocol))
						throw Error("Liên kết không hợp lệ.");
					html =
						'<a style="color:#171717;text-decoration:underline" href="' +
						escapeHtml(href.href) +
						'">' +
						html +
						"</a>";
					text += " (" + href.href + ")";
				} else if (Object.hasOwn(marks, m.type)) {
					const tag = marks[m.type];
					html = "<" + tag + ">" + html + "</" + tag + ">";
				}
			}
			return html.replaceAll("\n", "<br>");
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
		const tag =
			node.type === "heading" && [2, 3, 4, 5, 6].includes(node.attrs?.level)
				? "h" + node.attrs?.level
				: tags[node.type];
		if (tag === "blockquote")
			return (
				'<blockquote style="margin:20px 0;border-left:3px solid #171717;padding-left:18px">' +
				inner +
				"</blockquote>"
			);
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
	const logo =
		site +
		"/_emdash/api/media/file/01M9Y4P8NBRBRCBE0B5WS787YF.01M9Y4P8SZC6NXRPTWF8XXH64D.png";
	return {
		html: `<div lang="vi" style="background:#fafafa;color:#171717;padding:16px 0">
<div style="max-width:640px;margin:auto;background:#fff;border:1px solid #e5e5e5;font:16px/1.75 Inter,Arial,sans-serif;overflow-wrap:anywhere">
<div style="padding:22px 24px;border-bottom:1px solid #e5e5e5">
<a href="${site}" style="font-size:19px;font-weight:700;letter-spacing:-.6px;color:#171717;text-decoration:none"><img src="${logo}" alt="" width="32" height="32" style="vertical-align:middle;margin-right:10px">Gác nhỏ của Tùng.</a></div>
<div style="padding:12px 24px 24px">${body.html}</div>
<div style="padding:18px 24px;border-top:1px solid #e5e5e5;font-size:13px;color:#666">Bạn đã đăng ký nhận thư từ Gác nhỏ của Tùng. · <a style="color:#171717" href="${url}">Hủy đăng ký</a></div></div></div>`,
		text: "Gác nhỏ của Tùng.\n\n" + body.text + "\n\nHủy đăng ký: " + url,
	};
}

export function articleBody(
	title: string,
	body: { html: string; text: string },
	url: string,
	label: string,
) {
	return {
		text: title + "\n\n" + body.text + "\n\n" + url,
		html: `<h1 style="font-size:28px;line-height:1.25;letter-spacing:-.7px">${escapeHtml(title)}</h1>${body.html}<p style="margin-top:32px"><a style="color:#171717" href="${escapeHtml(url)}">${escapeHtml(label)} →</a></p>`,
	};
}

export function welcomeMail(token: string) {
	const subject = "Bạn đã đăng ký nhận thư thành công!";
	const paragraphs = [
		"Chào bạn,",
		"Cảm ơn bạn đã ghé Gác nhỏ của Tùng và để lại địa chỉ email. Mình rất vui vì từ giờ có thêm bạn đọc những câu chuyện mình viết.",
		"Mỗi khi có bài mới, mình sẽ gửi trọn bài vào hộp thư của bạn. Trong lúc chờ lá thư tiếp theo, mời bạn ghé đọc vài bài cũ nhé.",
		"Hẹn gặp lại bạn trong thư tới,",
		"Tùng",
	];
	const body = renderMail(
		{
			type: "doc",
			content: [
				{
					type: "image",
					attrs: {
						src: "/images/bia/cuoi-nam.webp",
						alt: "Bên cuốn sổ lúc hoàng hôn",
					},
				},
				...paragraphs.map((text) => ({
					type: "paragraph",
					content: [{ type: "text", text }],
				})),
			],
		},
		true,
	);
	return {
		subject,
		...envelope(
			articleBody(subject, body, site + "/posts", "Đọc các bài viết"),
			token,
		),
	};
}
