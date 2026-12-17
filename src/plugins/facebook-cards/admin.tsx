import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { caption, type Article } from "./article";
import { themes, suggestTheme, type Theme } from "./scenes";
import { prepareFonts, renderCard, SIZE } from "./render";
import "./admin.css";

type PostOption = { id: string; title: string };
type List = { items: PostOption[]; cursor?: string };
type Choice = Theme | "auto" | "cover";

async function request<T>(route: string, body: object, signal: AbortSignal) {
	const response = await fetch("/_emdash/api/plugins/facebook-cards/" + route, {
		method: "POST",
		headers: { "Content-Type": "application/json", "X-EmDash-Request": "1" },
		body: JSON.stringify(body),
		signal,
	});
	if (!response.ok) throw Error("Không thể tải bài viết từ EmDash.");
	const { data } = (await response.json()) as { data: T };
	return data;
}

function png(canvas: HTMLCanvasElement) {
	return new Promise<Blob>((resolve, reject) => {
		canvas.toBlob((blob) => (blob ? resolve(blob) : reject(Error("PNG"))), "image/png");
	});
}

// Wait for decoding before mounting the editor. Both export actions use
// exactly the same canvas as the preview, including the blog mark.
async function loadImage(url: string) {
	const image = new Image();
	image.crossOrigin = "anonymous";
	image.src = url;
	await image.decode();
	return image;
}

type CardSource = { source: Article; logo: HTMLImageElement };

function Editor({ source, logo }: CardSource) {
	const canvas = useRef<HTMLCanvasElement>(null);
	const exported = useRef<Promise<Blob> | null>(null);
	const [draft, setDraft] = useState(source);
	const [choice, choose] = useState<Choice>("auto");
	const [cover, setCover] = useState<HTMLImageElement>();
	const [coverError, setCoverError] = useState(false);
	const [notice, notify] = useState("");
	const [clipped, setClipped] = useState(false);
	const auto = suggestTheme(source);
	const waiting = choice === "cover" && !cover && !coverError;

	useEffect(() => {
		if (choice !== "cover" || !source.cover || cover) return;
		let active = true;
		loadImage(source.cover).then(
			(image) => {
				if (active) setCover(image);
			},
			() => {
				if (active) setCoverError(true);
			},
		);
		return () => {
			active = false;
		};
	}, [choice, source.cover, cover]);

	useLayoutEffect(() => {
		const picture = choice === "auto" ? auto : choice === "cover" ? cover || auto : choice;
		exported.current = null;
		setClipped(!!renderCard(canvas.current!, draft, logo, picture));
		notify("");
	}, [draft, choice, cover, auto, logo]);

	function exportPng() {
		return (exported.current ??= png(canvas.current!).catch((error) => {
			exported.current = null;
			throw error;
		}));
	}

	async function copyImage() {
		try {
			if (!navigator.clipboard?.write || !window.ClipboardItem) throw Error();
			notify("Đang sao chép ảnh…");
			// Keep the clipboard call inside the click, including in Safari.
			await navigator.clipboard.write([new ClipboardItem({ "image/png": exportPng() })]);
			notify("Đã sao chép ảnh. Dán vào ô đăng bài trên Facebook bằng ⌘V hoặc Ctrl+V.");
		} catch {
			notify("Không sao chép được ảnh. Hãy tải PNG rồi thêm ảnh vào bài đăng.");
		}
	}

	async function download() {
		try {
			notify("Đang tạo tệp PNG…");
			const url = URL.createObjectURL(await exportPng());
			const link = document.createElement("a");
			link.href = url;
			link.download = decodeURIComponent(new URL(draft.url).pathname.split("/").at(-1)!) + ".png";
			link.click();
			setTimeout(() => URL.revokeObjectURL(url), 10000);
			notify("Đã tạo tệp PNG.");
		} catch {
			notify("Không thể xuất PNG. Thử chọn một tranh nét rồi tải lại.");
		}
	}

	async function copyCaption() {
		try {
			await navigator.clipboard.writeText(caption(draft));
			notify(
				"Đã sao chép lời đăng gồm tiêu đề, mô tả, liên kết và thẻ. Bạn có thể dán vào Facebook.",
			);
		} catch {
			notify("Trình duyệt chưa cho phép sao chép. Hãy kiểm tra quyền truy cập bảng nhớ tạm.");
		}
	}

	return (
		<div className="fc-layout">
			<div className="fc-preview">
				<canvas
					ref={canvas}
					width={SIZE}
					height={SIZE}
					aria-label={"Ảnh Facebook cho bài " + draft.title}
				/>
			</div>
			<div className="fc-controls">
				<div className="fc-row">
					<h2>Nội dung ảnh</h2>
					<button
						className="fc-link"
						onClick={() => {
							setDraft(source);
							choose("auto");
							notify("");
						}}
					>
						Đặt lại
					</button>
				</div>
				<label>
					Minh họa
					<select
						value={choice}
						onChange={(event) => {
							setCoverError(false);
							choose(event.target.value as Choice);
						}}
					>
						<option value="auto">Tự động · {themes[auto]}</option>
						{source.cover && <option value="cover">Ảnh bìa bài viết</option>}
						<optgroup label="Tranh nét">
							{Object.entries(themes).map(([value, label]) => (
								<option key={value} value={value}>
									{label}
								</option>
							))}
						</optgroup>
					</select>
				</label>
				{waiting && <p role="status">Đang tải ảnh bìa…</p>}
				{choice === "cover" && coverError && (
					<p role="alert">Không đọc được ảnh bìa. Đang dùng tranh tự động.</p>
				)}
				<label>
					Tiêu đề
					<textarea
						rows={2}
						value={draft.title}
						onChange={(e) => setDraft({ ...draft, title: e.target.value })}
					/>
				</label>
				<label>
					Mô tả
					<textarea
						rows={3}
						value={draft.excerpt}
						onChange={(e) => setDraft({ ...draft, excerpt: e.target.value })}
					/>
				</label>
				{clipped && (
					<p role="status">Chữ trên ảnh đã được rút gọn. Bạn có thể sửa lại trước khi sao chép.</p>
				)}
				<label>
					Thẻ <span>· Tối đa 4 thẻ, cách nhau bằng dấu phẩy</span>
					<input
						value={draft.tags}
						onChange={(e) => setDraft({ ...draft, tags: e.target.value })}
					/>
				</label>
				<div className="fc-row fc-actions">
					<button
						className="fc-primary"
						disabled={waiting || !draft.title.trim()}
						onClick={copyImage}
					>
						<svg viewBox="0 0 24 24" aria-hidden="true">
							<rect x="8" y="8" width="13" height="13" rx="2" />
							<path d="M16 5V4a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h1" />
						</svg>
						Sao chép ảnh
					</button>
					<button disabled={waiting || !draft.title.trim()} onClick={download}>
						<svg viewBox="0 0 24 24" aria-hidden="true">
							<path d="M12 3v12m-5-5 5 5 5-5M3 16v3a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-3" />
						</svg>
						Tải PNG
					</button>
				</div>
				<div className="fc-row">
					<button className="fc-link" onClick={copyCaption}>
						Sao chép lời đăng kèm link
					</button>
					<a href={source.url} target="_blank" rel="noreferrer">
						Xem bài ↗
					</a>
				</div>
				<p role="status">
					{notice || "Chỉnh sửa ở đây chỉ áp dụng cho ảnh và lời đăng. Bài gốc được giữ nguyên."}
				</p>
			</div>
		</div>
	);
}

function FacebookCards() {
	const [posts, setPosts] = useState<PostOption[]>();
	const [id, select] = useState("");
	const [card, setCard] = useState<CardSource>();
	const [error, fail] = useState("");
	const [retry, refresh] = useState(0);

	useEffect(() => {
		const controller = new AbortController();
		const { signal } = controller;
		async function load() {
			const items: PostOption[] = [];
			let cursor: string | undefined;
			do {
				const page = await request<List>("posts", { cursor }, signal);
				items.push(...page.items);
				cursor = page.cursor;
			} while (cursor);
			await prepareFonts().catch(() => {});
			if (!signal.aborted) {
				setPosts(items);
				select(items[0]?.id || "");
			}
		}
		load().catch(() => {
			if (!signal.aborted) fail("Không tải được danh sách bài viết.");
		});
		return () => controller.abort();
	}, [retry]);

	useEffect(() => {
		if (!id) return;
		const controller = new AbortController();
		const { signal } = controller;
		request<{ article: Article | null }>("article", { id }, signal)
			.then(async ({ article }) => {
				if (signal.aborted) return;
				if (!article) return fail("Bài viết này không còn được công khai.");
				const fallback = "/images/logo-blog.png";
				const logo = article.logo
					? await loadImage(article.logo).catch(() => loadImage(fallback))
					: await loadImage(fallback);
				if (!signal.aborted) setCard({ source: article, logo });
			})
			.catch(() => {
				if (!signal.aborted) fail("Không tải được nội dung bài viết.");
			});
		return () => controller.abort();
	}, [id]);

	return (
		<section className="fc" lang="vi">
			<header className="fc-row">
				<h1>Ảnh Facebook</h1>
				<span>PNG · 2048 × 2048 px</span>
			</header>
			{!!posts?.length && (
				<label>
					Bài đã đăng
					<select
						value={id}
						onChange={(e) => {
							fail("");
							setCard(undefined);
							select(e.target.value);
						}}
					>
						{posts.map((post) => (
							<option key={post.id} value={post.id}>
								{post.title}
							</option>
						))}
					</select>
				</label>
			)}
			{error ? (
				<p role="alert">
					{error}{" "}
					<button
						className="fc-link"
						onClick={() => {
							fail("");
							setPosts(undefined);
							select("");
							refresh((n) => n + 1);
						}}
					>
						Thử lại
					</button>
				</p>
			) : posts?.length === 0 ? (
				<p>Chưa có bài nào được đăng.</p>
			) : card ? (
				<Editor key={id} {...card} />
			) : (
				<p role="status">Đang tải bài viết…</p>
			)}
		</section>
	);
}

export const pages = { "/create": FacebookCards };
