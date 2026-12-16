import React, { useEffect, useRef, useState } from "react";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import Image from "@tiptap/extension-image";
import StarterKit from "@tiptap/starter-kit";
import { renderMail, envelope, site } from "./newsletter-mail";
import "./newsletter.css";

const base = "/_emdash/admin/plugins/blog-newsletter/";
type Audience = {
	ready: boolean;
	rows: { email: string; status: string; created_at: string }[];
};
async function api<T>(route: string, body: object = {}) {
	const res = await fetch("/_emdash/api/plugins/blog-newsletter/" + route, {
		method: "POST",
		headers: { "X-EmDash-Request": "1", "Content-Type": "application/json" },
		body: JSON.stringify(body),
	});
	const json = (await res.json()) as { data?: T; error?: { message?: string } };
	if (!res.ok || !json.data)
		throw Error(json.error?.message || "Không thể kết nối EmDash.");
	return json.data;
}
function Page({ compose = false }) {
	const [data, set] = useState<Audience>();
	const [error, fail] = useState("");
	const [query, search] = useState("");
	const [filter, select] = useState("all");
	useEffect(() => {
		api<Audience>("audience")
			.then(set)
			.catch((e) => fail(e.message));
	}, []);
	if (!data) return <p role="status">{error || "Đang tải danh sách…"}</p>;
	const { rows, ready } = data;
	const active = rows.filter((r) => r.status === "active").length;
	const list = rows.filter(
		(r) =>
			(filter === "all" || r.status === filter) &&
			r.email.toLowerCase().includes(query.trim().toLowerCase()),
	);
	return (
		<section className="nl">
			<header>
				<div>
					<small>GÁC NHỎ CỦA TÙNG　 /　 BẢN TIN</small>
					<h1>{compose ? "Soạn bản tin" : "Người đăng ký"}</h1>
				</div>
				<a
					className="primary"
					href={base + (compose ? "subscribers" : "compose")}
				>
					{compose ? "← Danh sách" : "+ Soạn bản tin"}
				</a>
			</header>
			{!ready && (
				<p role="alert">
					Chưa kết nối dịch vụ email. Kiểm tra cấu hình Cloudflare Email.
				</p>
			)}
			{compose ? (
				<>
					<Published count={active} ready={ready} />
					<Compose count={active} ready={ready} />
				</>
			) : (
				<>
					<div className="metrics">
						{[
							["all", "Tổng đăng ký", rows.length],
							["active", "Đang nhận tin", active],
							["unsubscribed", "Đã hủy", rows.length - active],
						].map(([id, label, n]) => (
							<button
								key={id}
								aria-pressed={filter === id}
								onClick={() => select(String(id))}
							>
								{label}
								<strong>{n}</strong>
							</button>
						))}
					</div>
					<div className="panel">
						<header>
							<b>Danh sách · {list.length}</b>
							<input
								type="search"
								placeholder="Tìm theo email…"
								aria-label="Tìm theo email"
								value={query}
								onChange={(e) => search(e.target.value)}
							/>
						</header>
						<div style={{ overflowX: "auto" }}>
							<table>
								<thead>
									<tr>
										<th>Email</th>
										<th>Trạng thái</th>
										<th>Đăng ký (giờ Việt Nam)</th>
									</tr>
								</thead>
								<tbody>
									{list.map((r) => (
										<tr key={r.email}>
											<td>
												<span className="avatar">
													{r.email[0].toUpperCase()}
												</span>
												{r.email}
											</td>
											<td>
												{r.status === "active" ? (
													<span className="badge">● Đang nhận tin</span>
												) : (
													"Đã hủy"
												)}
											</td>
											<td>
												{new Date(
													r.created_at.replace(" ", "T") + "Z",
												).toLocaleString("vi-VN", {
													timeZone: "Asia/Ho_Chi_Minh",
													dateStyle: "medium",
													timeStyle: "short",
												})}
											</td>
										</tr>
									))}
								</tbody>
							</table>
						</div>
						{!list.length && <p>Không có người đăng ký phù hợp.</p>}
					</div>
				</>
			)}
		</section>
	);
}
type Post = { id: string; title: string; slug: string };
function Published({ count, ready }: { count: number; ready: boolean }) {
	const [items, set] = useState<Post[]>([]);
	const [cursor, more] = useState<string>();
	const [id, select] = useState("");
	const [busy, lock] = useState(false);
	const [message, report] = useState("");
	const post = items.find((p) => p.id === id);
	async function load(cursor?: string) {
		lock(true);
		try {
			const data = await api<{ items: Post[]; cursor?: string }>("published", {
				cursor,
			});
			set((old) => (cursor ? [...old, ...data.items] : data.items));
			more(data.cursor);
			report("");
		} catch {
			report("Không tải được danh sách bài viết.");
		} finally {
			lock(false);
		}
	}
	useEffect(() => {
		void load();
	}, []);
	async function send() {
		if (
			!post ||
			!confirm(
				"Gửi “" +
					post.title +
					"” cho tối đa " +
					count +
					" người đang nhận tin? Bài gửi bằng phiên bản cũ có thể thiếu lịch sử và được gửi lại.",
			)
		)
			return;
		lock(true);
		try {
			const r = await api<{ sent: number; failed: number; pending: number }>(
				"sendpost",
				{ id },
			);
			report(
				"Đã gửi thêm " +
					r.sent +
					" thư · " +
					r.failed +
					" lỗi · " +
					r.pending +
					" đang xử lý. Người đã có lịch sử gửi thành công được bỏ qua.",
			);
		} catch {
			report("Không xác nhận được kết quả. Bạn có thể thử lại.");
		} finally {
			lock(false);
		}
	}
	return (
		<details className="panel" style={{ padding: 20 }}>
			<summary style={{ cursor: "pointer", fontWeight: 650 }}>
				Gửi bài đã đăng
			</summary>
			<p>
				Gửi toàn bộ nội dung và liên kết bài viết. Các thư gửi từ phiên bản cũ
				có thể chưa có lịch sử.
			</p>
			<header>
				<select
					aria-label="Chọn bài viết"
					style={{ maxWidth: "100%", flex: 1, padding: 10 }}
					disabled={busy}
					value={id}
					onChange={(e) => {
						select(e.target.value);
						report("");
					}}
				>
					<option value="">Chọn bài viết…</option>
					{items.map((p) => (
						<option key={p.id} value={p.id}>
							{p.title}
						</option>
					))}
				</select>
				{cursor && (
					<button disabled={busy} onClick={() => load(cursor)}>
						Tải thêm
					</button>
				)}
				{post && (
					<a
						href={"/posts/" + encodeURIComponent(post.slug)}
						target="_blank"
						rel="noopener"
					>
						Xem bài ↗
					</a>
				)}
				<button
					className="primary"
					disabled={!ready || !count || !post || busy}
					onClick={send}
				>
					{busy ? "Đang xử lý…" : "Gửi bài này"}
				</button>
			</header>
			<span role="status">{message}</span>
		</details>
	);
}
const imageTypes = ["image/png", "image/jpeg", "image/webp", "image/gif"];
async function uploadImage(file: File) {
	const form = new FormData();
	form.append("file", file);
	form.append("ensureUniqueFilename", "true");
	const response = await fetch("/_emdash/api/media", {
		method: "POST",
		headers: { "X-EmDash-Request": "1" },
		body: form,
	});
	const result = (await response.json()) as {
		data?: { item?: { url: string } };
		error?: { message?: string };
	};
	const path = result.data?.item?.url;
	if (!response.ok || !path)
		throw Error(result.error?.message || "Tải ảnh thất bại.");
	return new URL(path, site).href;
}

function Compose({ count, ready }: { count: number; ready: boolean }) {
	const [subject, title] = useState("");
	const [busy, lock] = useState(false);
	const [message, report] = useState("");
	const [preview, show] = useState("");
	const [id, reset] = useState(() => crypto.randomUUID());
	const [done, finish] = useState(false);
	const picker = useRef<HTMLInputElement>(null);
	const [uploading, setUploading] = useState(false);
	const editor = useEditor({
		extensions: [
			Image,
			StarterKit.configure({
				heading: { levels: [2] },
				link: { openOnClick: false },
			}),
		],
		editorProps: { attributes: { "aria-label": "Nội dung thư" } },
	});
	const current = useEditorState({
		editor,
		selector: ({ editor: e }) => e?.state,
	});
	if (!editor || !current) return null;
	async function insertImages(files: File[]) {
		if (!editor || !editor.isEditable || !files.length) return;
		if (files.some((file) => !imageTypes.includes(file.type))) {
			report("Hãy chọn ảnh PNG, JPG, WebP hoặc GIF.");
			return;
		}
		setUploading(true);
		editor.setEditable(false);
		const position = editor.state.selection;
		try {
			const images = [];
			for (const file of files) {
				report(
					"Đang tải ảnh " + (images.length + 1) + "/" + files.length + "…",
				);
				images.push({
					type: "image",
					attrs: { src: await uploadImage(file), alt: "" },
				});
			}
			if (editor.isDestroyed) return;
			if (
				!editor.commands.insertContentAt(
					{ from: position.from, to: position.to },
					[...images, { type: "paragraph" }],
				)
			)
				throw Error("Không chèn được ảnh ở vị trí này.");
			report("Đã lưu ảnh vào thư viện EmDash.");
		} catch (error) {
			report(
				error instanceof Error
					? error.message
					: "Không tải được ảnh. Hãy thử lại.",
			);
		} finally {
			if (!editor.isDestroyed) {
				editor.setEditable(true);
				editor.commands.focus();
			}
			setUploading(false);
		}
	}
	const commands: [string, string, () => void][] = [
		[
			"H2",
			"heading",
			() => editor.chain().focus().toggleHeading({ level: 2 }).run(),
		],
		["Đậm", "bold", () => editor.chain().focus().toggleBold().run()],
		["Nghiêng", "italic", () => editor.chain().focus().toggleItalic().run()],
		[
			"Gạch chân",
			"underline",
			() => editor.chain().focus().toggleUnderline().run(),
		],
		[
			"• Danh sách",
			"bulletList",
			() => editor.chain().focus().toggleBulletList().run(),
		],
		[
			"1. Thứ tự",
			"orderedList",
			() => editor.chain().focus().toggleOrderedList().run(),
		],
		[
			"❝ Trích dẫn",
			"blockquote",
			() => editor.chain().focus().toggleBlockquote().run(),
		],
		[
			"Liên kết",
			"link",
			() => {
				const href = prompt(
					"Địa chỉ liên kết",
					editor.getAttributes("link").href || "https://",
				);
				if (href === null) return;
				const chain = editor.chain().focus().extendMarkRange("link");
				if (!href) chain.unsetLink().run();
				else chain.setLink({ href }).run();
			},
		],
		["↶", "undo", () => editor.chain().focus().undo().run()],
		["↷", "redo", () => editor.chain().focus().redo().run()],
	];
	async function send() {
		if (
			!editor ||
			busy ||
			!confirm("Gửi “" + subject + "” tới " + count + " người đang nhận tin?")
		)
			return;
		lock(true);
		try {
			const result = await api<{
				sent: number;
				failed: number;
				pending: number;
			}>("broadcast", { subject, id, doc: editor.getJSON() });
			report(
				"Đã gửi thêm " +
					result.sent +
					" thư · " +
					result.failed +
					" lỗi · " +
					result.pending +
					" đang xử lý.",
			);
			finish(!result.failed && !result.pending);
		} catch (e) {
			report(e instanceof Error ? e.message : "Chưa xác nhận được kết quả.");
		} finally {
			lock(false);
		}
	}
	return (
		<div className="panel">
			<header>
				<b>Tới · {count} người đang nhận tin</b>
				<span>Gác nhỏ của Tùng.</span>
			</header>
			<input
				className="subject"
				aria-label="Tiêu đề thư"
				placeholder="Tiêu đề thư"
				maxLength={180}
				disabled={!!preview}
				value={subject}
				onChange={(e) => title(e.target.value)}
			/>
			{preview ? (
				<iframe title="Xem trước bản tin" sandbox="" srcDoc={preview} />
			) : (
				<>
					<div className="toolbar">
						<input
							hidden
							ref={picker}
							type="file"
							multiple
							accept={imageTypes.join(",")}
							aria-label="Chọn ảnh từ máy"
							onChange={(event) => {
								const files = Array.from<File>(event.currentTarget.files ?? []);
								event.currentTarget.value = "";
								void insertImages(files);
							}}
						/>
						<button
							disabled={uploading}
							onClick={() => picker.current?.click()}
							title="Chọn ảnh từ máy hoặc dán trực tiếp vào thư"
						>
							Chèn ảnh
						</button>
						{commands.map(([label, type, run]) => (
							<button
								key={type}
								disabled={uploading}
								aria-pressed={editor.isActive(type)}
								onClick={run}
							>
								{label}
							</button>
						))}
					</div>
					<div
						onPasteCapture={(event) => {
							const files = Array.from<File>(event.clipboardData.files).filter(
								(file) => file.type.startsWith("image/"),
							);
							if (!files.length) return;
							event.preventDefault();
							event.stopPropagation();
							void insertImages(files);
						}}
					>
						<EditorContent editor={editor} />
					</div>
				</>
			)}
			<footer>
				<span role="status">
					{message ||
						"Dán ảnh bằng ⌘V hoặc Ctrl+V. Ảnh được lưu vào thư viện EmDash."}
				</span>
				{done ? (
					<a className="primary" href={base + "compose"}>
						Soạn thư mới
					</a>
				) : preview ? (
					<>
						<button
							disabled={busy}
							onClick={() => {
								show("");
								report("");
								reset(crypto.randomUUID());
							}}
						>
							Sửa thành thư mới
						</button>
						<button
							className="primary"
							disabled={!count || !ready || busy}
							onClick={send}
						>
							{busy
								? "Đang gửi…"
								: message
									? "Thử lại người chưa nhận"
									: "Gửi bản tin"}
						</button>
					</>
				) : (
					<button
						className="primary"
						disabled={uploading || !subject.trim() || editor.isEmpty}
						onClick={() => {
							try {
								show(envelope(renderMail(editor.getJSON()), "preview").html);
								report("");
							} catch (e) {
								report(String(e));
							}
						}}
					>
						Xem trước →
					</button>
				)}
			</footer>
		</div>
	);
}
export const pages = {
	"/subscribers": Page,
	"/compose": () => <Page compose />,
};
