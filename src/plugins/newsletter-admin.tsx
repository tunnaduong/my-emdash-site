import React, { useEffect, useRef, useState } from "react";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import Image from "@tiptap/extension-image";
import StarterKit from "@tiptap/starter-kit";
import { renderMail, envelope, site } from "./newsletter-mail";
import "./newsletter.css";

const base = "/_emdash/admin/plugins/blog-newsletter/";
type Audience = {
	ready: boolean;
	rows: { id: string; email: string; status: string; created_at: string }[];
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
type Recipient = { id: string; email: string };
type Entry = {
	id: number;
	subscriber: string;
	retryable: number;
	email: string;
	subject: string | null;
	created_at: string | null;
	kind: "post" | "manual" | "welcome";
	state: string;
};
function History({
	recipient,
	back,
}: {
	recipient: Recipient | null;
	back: () => void;
}) {
	const [revision, refresh] = useState(0);
	const [notice, notify] = useState("");
	const [page, setPage] = useState(0);
	const [result, set] = useState<{ rows: Entry[]; more: boolean }>();
	const [error, fail] = useState("");
	const [busy, lock] = useState(false);
	useEffect(() => {
		let active = true;
		set(undefined);
		fail("");
		api<{ rows: Entry[]; more: boolean }>("history", {
			id: recipient?.id,
			offset: page * 50,
		})
			.then((data) => {
				if (active) set(data);
			})
			.catch((e) => {
				if (active) fail(e.message);
			});
		return () => {
			active = false;
		};
	}, [recipient, page, revision]);
	async function retry(row: Entry) {
		if (!confirm("Gửi lại thư xác nhận tới " + row.email + "?")) return;
		lock(true);
		notify("");
		try {
			const result = await api<{ state: string }>("retrywelcome", {
				id: row.id,
			});
			notify(
				result.state === "sent"
					? "Dịch vụ đã tiếp nhận thư xác nhận."
					: "Gửi lại thất bại. Kiểm tra cài đặt SMTP.",
			);
			setPage(0);
			refresh((n) => n + 1);
		} catch (e) {
			fail(String(e));
		} finally {
			lock(false);
		}
	}
	async function clear(person: Recipient) {
		if (
			!confirm(
				"Xóa toàn bộ lịch sử gửi của " +
					person.email +
					"? Người này vẫn nhận bản tin và hệ thống vẫn ngăn gửi trùng. Không thể hoàn tác.",
			)
		)
			return;
		lock(true);
		fail("");
		try {
			await api("remove", { id: person.id, action: "history" });
			set(
				(old) =>
					old && {
						...old,
						rows: old.rows.filter((r) => r.subscriber !== person.id),
					},
			);
			setPage(0);
		} catch (e) {
			fail(String(e));
		} finally {
			lock(false);
		}
	}
	return (
		<div className="panel">
			<header>
				<b>{recipient ? recipient.email : "Tất cả người nhận"}</b>
				<button onClick={back}>← Người đăng ký</button>
			</header>
			<p>
				Giờ Việt Nam · “Đã gửi” nghĩa là dịch vụ gửi thư đã tiếp nhận. Thư vẫn
				có thể bị trả lại sau đó.
			</p>
			{notice && <p role="status">{notice}</p>}
			{error && <p role="alert">{error}</p>}
			{!result && !error && <p>Đang tải lịch sử…</p>}
			{result && (
				<>
					<div style={{ overflowX: "auto" }}>
						<table>
							<thead>
								<tr>
									<th>Người nhận</th>
									<th>Thư</th>
									<th>Trạng thái</th>
									<th>Thời gian</th>
									<th>Thao tác</th>
								</tr>
							</thead>
							<tbody>
								{result.rows.map((r) => (
									<tr key={r.id}>
										<td>{r.email}</td>
										<td className="mail-subject">
											<b>{r.subject || "Không lưu tiêu đề"}</b>
											<div>
												{
													{
														post: "Bài viết",
														manual: "Thư soạn tay",
														welcome: "Xác nhận đăng ký",
													}[r.kind]
												}
											</div>
										</td>
										<td>
											{r.state === "sent" ? (
												<span className="badge">Đã gửi</span>
											) : r.state === "failed" ? (
												<strong className="danger">Gửi lỗi</strong>
											) : (
												"Đang xử lý"
											)}
										</td>
										<td>
											{r.created_at
												? new Date(
														r.created_at.replace(" ", "T") + "Z",
													).toLocaleString("vi-VN", {
														timeZone: "Asia/Ho_Chi_Minh",
														dateStyle: "short",
														timeStyle: "short",
													})
												: "Không ghi nhận"}
										</td>
										<td>
											{r.retryable === 1 && (
												<button disabled={busy} onClick={() => retry(r)}>
													Gửi lại xác nhận
												</button>
											)}
											<button
												disabled={busy}
												className="danger"
												onClick={() =>
													clear({ id: r.subscriber, email: r.email })
												}
											>
												Xóa lịch sử người này
											</button>
										</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
					{!result.rows.length && <p>Chưa có lịch sử gửi.</p>}
					{(page > 0 || result.more) && (
						<footer>
							<button
								disabled={busy || !page}
								onClick={() => setPage(page - 1)}
							>
								Trang trước
							</button>
							Trang {page + 1}
							<button
								disabled={busy || !result.more}
								onClick={() => setPage(page + 1)}
							>
								Trang sau
							</button>
						</footer>
					)}
				</>
			)}
		</div>
	);
}
function Page({ compose = false }) {
	const [data, set] = useState<Audience>();
	const [error, fail] = useState("");
	const [history, view] = useState<Recipient | null | undefined>(undefined);
	const [deleting, lock] = useState(false);
	async function remove(person: Recipient) {
		if (
			!confirm(
				"Xóa " +
					person.email +
					" khỏi danh sách cùng toàn bộ lịch sử gửi? Người này sẽ không nhận bản tin tiếp theo. Không thể hoàn tác.",
			)
		)
			return;
		lock(true);
		fail("");
		try {
			await api("remove", { id: person.id, action: "subscriber" });
			set(
				(old) =>
					old && { ...old, rows: old.rows.filter((r) => r.id !== person.id) },
			);
		} catch (e) {
			fail(String(e));
		} finally {
			lock(false);
		}
	}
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
					<h1>
						{compose
							? "Soạn bản tin"
							: history !== undefined
								? "Lịch sử gửi email"
								: "Người đăng ký"}
					</h1>
				</div>
				<div className="actions">
					{!compose && history !== null && (
						<button onClick={() => view(null)}>Lịch sử gửi email</button>
					)}
					<a
						className="primary"
						href={base + (compose ? "subscribers" : "compose")}
					>
						{compose ? "← Danh sách" : "+ Soạn bản tin"}
					</a>
				</div>
			</header>
			{error && <p role="alert">{error}</p>}
			{!ready && (
				<p role="alert">
					Chưa kết nối dịch vụ email. Kiểm tra cấu hình Cloudflare Email.
				</p>
			)}
			{history !== undefined ? (
				<History recipient={history} back={() => view(undefined)} />
			) : compose ? (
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
										<th>Thao tác</th>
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
											<td>
												<div className="actions">
													<button onClick={() => view(r)}>Lịch sử</button>
													<button
														className="danger"
														disabled={deleting}
														onClick={() => remove(r)}
													>
														Xóa
													</button>
												</div>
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
