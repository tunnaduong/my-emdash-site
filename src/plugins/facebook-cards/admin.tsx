import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
	Badge,
	Banner,
	Button,
	Empty,
	Input,
	InputArea,
	LayerCard,
	LinkButton,
	Select,
	Text,
} from "@cloudflare/kumo";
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
			<LayerCard className="fc-controls">
				<div className="fc-heading">
					<Text variant="heading" as="h2">Nội dung ảnh</Text>
					<Button
						variant="ghost"
						size="sm"
						onClick={() => {
							setDraft(source);
							choose("auto");
							notify("");
						}}
					>
						Đặt lại
					</Button>
				</div>
				<Select
					label="Minh họa"
					value={choice}
					onValueChange={(value) => {
						setCoverError(false);
						choose(value as Choice);
					}}
				>
					<Select.Option value="auto">Tự động · {themes[auto]}</Select.Option>
					{source.cover && <Select.Option value="cover">Ảnh bìa bài viết</Select.Option>}
					<Select.Group>
						<Select.GroupLabel>Tranh nét</Select.GroupLabel>
						{Object.entries(themes).map(([value, label]) => <Select.Option key={value} value={value}>{label}</Select.Option>)}
					</Select.Group>
				</Select>
				{waiting && <Text variant="secondary" role="status">Đang tải ảnh bìa…</Text>}
				{choice === "cover" && coverError && (
					<Banner variant="alert">Không đọc được ảnh bìa. Đang dùng tranh tự động.</Banner>
				)}
				<InputArea
					label="Tiêu đề"
					rows={2}
					value={draft.title}
					onChange={(e) => setDraft({ ...draft, title: e.target.value })}
				/>
				<InputArea
					label="Mô tả"
					rows={3}
					value={draft.excerpt}
					onChange={(e) => setDraft({ ...draft, excerpt: e.target.value })}
				/>
				{clipped && (
					<Banner variant="alert" role="status">Chữ trên ảnh đã được rút gọn. Bạn có thể sửa lại trước khi sao chép.</Banner>
				)}
				<Input
					label="Thẻ"
					description="Tối đa 4 thẻ, cách nhau bằng dấu phẩy"
					value={draft.tags}
					onChange={(e) => setDraft({ ...draft, tags: e.target.value })}
				/>
				<div className="fc-actions">
					<Button
						variant="primary"
						disabled={waiting || !draft.title.trim()}
						onClick={copyImage}
					>
						Sao chép ảnh
					</Button>
					<Button variant="secondary" disabled={waiting || !draft.title.trim()} onClick={download}>
						Tải PNG
					</Button>
				</div>
				<div className="fc-links">
					<Button variant="ghost" size="sm" onClick={copyCaption}>
						Sao chép lời đăng kèm link
					</Button>
					<LinkButton variant="outline" href={source.url} external>Xem bài</LinkButton>
				</div>
				<Text variant={notice ? "body" : "secondary"} role="status">
					{notice || "Chỉnh sửa ở đây chỉ áp dụng cho ảnh và lời đăng. Bài gốc được giữ nguyên."}
				</Text>
			</LayerCard>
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
			<div className="fc-heading">
				<div>
					<Text variant="heading" as="h1" size="lg">Ảnh Facebook</Text>
					<Text variant="secondary">Tạo ảnh chia sẻ từ bài viết đã đăng.</Text>
				</div>
				<Badge variant="outline">PNG · 2048 × 2048 px</Badge>
			</div>
			{!!posts?.length && (
				<LayerCard className="fc-post-picker">
					<Select
						label="Bài đã đăng"
						value={id}
						onValueChange={(value) => {
							fail("");
							setCard(undefined);
							select(String(value ?? ""));
						}}
					>
						{posts.map((post) => (
							<Select.Option key={post.id} value={post.id}>
								{post.title}
							</Select.Option>
						))}
					</Select>
				</LayerCard>
			)}
			{error ? (
				<Banner variant="error" role="alert">
					{error} {" "}
					<Button
						variant="secondary"
						onClick={() => {
							fail("");
							setPosts(undefined);
							select("");
							refresh((n) => n + 1);
						}}
					>
						Thử lại
					</Button>
				</Banner>
			) : posts?.length === 0 ? (
				<Empty title="Chưa có bài nào được đăng" description="Đăng bài trước rồi quay lại để tạo ảnh chia sẻ." />
			) : card ? (
				<Editor key={id} {...card} />
			) : (
				<Text variant="secondary" role="status">Đang tải bài viết…</Text>
			)}
		</section>
	);
}

export const pages = { "/create": FacebookCards };
