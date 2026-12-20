import React, { useEffect, useRef, useState } from "react";
import {
	Badge,
	Banner,
	Button,
	Collapsible,
	Empty,
	Input,
	LayerCard,
	LinkButton,
	Select,
	Table,
	Text,
} from "@cloudflare/kumo";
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
		<div className="nl-stack">
			<div className="nl-header">
				<Text variant="heading" as="h2">{recipient ? recipient.email : "Tất cả người nhận"}</Text>
				<Button variant="secondary" onClick={back}>← Người đăng ký</Button>
			</div>
			<Text variant="secondary">
				Giờ Việt Nam · “Đã gửi” nghĩa là dịch vụ gửi thư đã tiếp nhận. Thư vẫn
				có thể bị trả lại sau đó.
			</Text>
			{notice && <Banner variant="default">{notice}</Banner>}
			{error && <Banner variant="error">{error}</Banner>}
			{!result && !error && <Text variant="secondary">Đang tải lịch sử…</Text>}
			{result && (
				<>
					<div className="nl-table-scroll">
						<Table>
							<Table.Header>
								<Table.Row>
									<Table.Head>Người nhận</Table.Head>
									<Table.Head>Thư</Table.Head>
									<Table.Head>Trạng thái</Table.Head>
									<Table.Head>Thời gian</Table.Head>
									<Table.Head>Thao tác</Table.Head>
								</Table.Row>
							</Table.Header>
							<Table.Body>
								{result.rows.map((r) => (
									<Table.Row key={r.id}>
										<Table.Cell>{r.email}</Table.Cell>
										<Table.Cell className="mail-subject">
											<b>{r.subject || "Không lưu tiêu đề"}</b>
											<Text variant="secondary" size="sm">
												{
													{
														post: "Bài viết",
														manual: "Thư soạn tay",
														welcome: "Xác nhận đăng ký",
													}[r.kind]
												}
											</Text>
										</Table.Cell>
										<Table.Cell>
											{r.state === "sent" ? (
												<Badge variant="success">Đã gửi</Badge>
											) : r.state === "failed" ? (
												<Badge variant="error">Gửi lỗi</Badge>
											) : (
												<Badge variant="info">Đang xử lý</Badge>
											)}
										</Table.Cell>
										<Table.Cell>
											{r.created_at
												? new Date(
														r.created_at.replace(" ", "T") + "Z",
													).toLocaleString("vi-VN", {
														timeZone: "Asia/Ho_Chi_Minh",
														dateStyle: "short",
														timeStyle: "short",
													})
												: "Không ghi nhận"}
										</Table.Cell>
										<Table.Cell>
											{r.retryable === 1 && (
												<Button size="sm" loading={busy} onClick={() => retry(r)}>
													Gửi lại xác nhận
												</Button>
											)}
												<Button
												variant="secondary-destructive"
												loading={busy}
												onClick={() =>
													clear({ id: r.subscriber, email: r.email })
												}
											>
												Xóa lịch sử người này
											</Button>
										</Table.Cell>
									</Table.Row>
								))}
							</Table.Body>
						</Table>
					</div>
					{!result.rows.length && <Empty title="Chưa có lịch sử gửi" description="Các thư gửi sẽ xuất hiện ở đây." />}
					{(page > 0 || result.more) && (
						<div className="nl-pagination">
							<Button variant="secondary" disabled={busy || !page} onClick={() => setPage(page - 1)}>
								Trang trước
							</Button>
							<Text variant="secondary">Trang {page + 1}</Text>
							<Button variant="secondary" disabled={busy || !result.more} onClick={() => setPage(page + 1)}>
								Trang sau
							</Button>
						</div>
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
	if (!data) return error ? <Banner variant="error">{error}</Banner> : <Text variant="secondary">Đang tải danh sách…</Text>;
	const { rows, ready } = data;
	const active = rows.filter((r) => r.status === "active").length;
	const list = rows.filter(
		(r) =>
			(filter === "all" || r.status === filter) &&
			r.email.toLowerCase().includes(query.trim().toLowerCase()),
	);
	return (
		<section className="nl-stack">
			<div className="nl-header">
				<div>
					<Text variant="secondary" size="xs" bold>GÁC NHỎ CỦA TÙNG　/　BẢN TIN</Text>
					<Text variant="heading" as="h1" size="lg">
						{compose
							? "Soạn bản tin"
							: history !== undefined
								? "Lịch sử gửi email"
								: "Người đăng ký"}
					</Text>
				</div>
				<div className="nl-actions">
					{!compose && history !== null && (
						<Button variant="secondary" onClick={() => view(null)}>Lịch sử gửi email</Button>
					)}
					<LinkButton
						variant="primary"
						href={base + (compose ? "subscribers" : "compose")}
					>
						{compose ? "← Danh sách" : "+ Soạn bản tin"}
					</LinkButton>
				</div>
			</div>
			{error && <Banner variant="error">{error}</Banner>}
			{!ready && (
				<Banner variant="alert">
					Chưa kết nối dịch vụ email. Kiểm tra cấu hình Cloudflare Email.
				</Banner>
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
					<div className="nl-metrics">
						{[
							["all", "Tổng đăng ký", rows.length],
							["active", "Đang nhận tin", active],
							["unsubscribed", "Đã hủy", rows.length - active],
						].map(([id, label, n]) => (
							<LayerCard key={id} className="nl-metric">
								<Text variant="secondary" size="sm">{label}</Text>
								<Text variant="heading" as="p" size="lg">{n}</Text>
								<Button
									variant={filter === id ? "primary" : "ghost"}
									size="sm"
									aria-pressed={filter === id}
									onClick={() => select(String(id))}
								>
									{filter === id ? "Đang xem" : "Xem danh sách"}
								</Button>
							</LayerCard>
						))}
					</div>
					<LayerCard className="nl-card">
						<div className="nl-header nl-card-header">
							<Text variant="heading" as="h2">Danh sách người đăng ký <Badge variant="secondary">{list.length}</Badge></Text>
							<Input
								type="search"
								placeholder="Tìm theo email…"
								aria-label="Tìm theo email"
								className="nl-search"
								value={query}
								onChange={(e) => search(e.target.value)}
							/>
						</div>
						<div className="nl-table-scroll">
							<Table>
								<Table.Header>
									<Table.Row>
										<Table.Head>Email</Table.Head>
										<Table.Head>Trạng thái</Table.Head>
										<Table.Head>Đăng ký (giờ Việt Nam)</Table.Head>
										<Table.Head>Thao tác</Table.Head>
									</Table.Row>
								</Table.Header>
								<Table.Body>
									{list.map((r) => (
										<Table.Row key={r.email}>
											<Table.Cell>
												{r.email}
											</Table.Cell>
											<Table.Cell>
												{r.status === "active" ? (
													<Badge variant="success">Đang nhận tin</Badge>
												) : (
													<Badge variant="outline">Đã hủy</Badge>
												)}
											</Table.Cell>
											<Table.Cell>
												{new Date(
													r.created_at.replace(" ", "T") + "Z",
												).toLocaleString("vi-VN", {
													timeZone: "Asia/Ho_Chi_Minh",
													dateStyle: "medium",
													timeStyle: "short",
												})}
											</Table.Cell>
											<Table.Cell>
												<div className="nl-actions">
													<Button variant="secondary" size="sm" onClick={() => view(r)}>Lịch sử</Button>
													<Button
														variant="secondary-destructive"
														loading={deleting}
														onClick={() => remove(r)}
													>
														Xóa
													</Button>
												</div>
											</Table.Cell>
										</Table.Row>
									))}
								</Table.Body>
							</Table>
						</div>
						{!list.length && <Empty title="Không tìm thấy người đăng ký" description="Hãy đổi trạng thái hoặc từ khóa tìm kiếm." />}
					</LayerCard>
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
			const r = await api<{ queued: number }>("sendpost", { id });
			report(
				"Đã thêm " +
					r.queued +
					" thư vào hàng đợi. Hệ thống xử lý mỗi phút và bỏ qua người đã gửi thành công hoặc đang chờ.",
			);
		} catch {
			report("Không xác nhận được kết quả. Bạn có thể thử lại.");
		} finally {
			lock(false);
		}
	}
	return (
			<LayerCard className="nl-card">
				<Collapsible.Root>
					<Collapsible.DefaultTrigger>Gửi bài đã đăng</Collapsible.DefaultTrigger>
					<Collapsible.DefaultPanel>
						<div className="nl-stack">
							<Text variant="secondary">Gửi toàn bộ nội dung và liên kết bài viết. Các thư gửi từ phiên bản cũ có thể chưa có lịch sử.</Text>
							<div className="nl-actions nl-published-actions">
								<Select
									label="Chọn bài viết"
									disabled={busy}
									placeholder="Chọn bài viết…"
									value={id || undefined}
									onValueChange={(value) => {
										select(String(value ?? ""));
										report("");
									}}
								>
									{items.map((p) => <Select.Option key={p.id} value={p.id}>{p.title}</Select.Option>)}
								</Select>
								{cursor && <Button variant="secondary" disabled={busy} onClick={() => load(cursor)}>Tải thêm</Button>}
								{post && <LinkButton variant="outline" href={"/posts/" + encodeURIComponent(post.slug)} external>Xem bài</LinkButton>}
								<Button variant="primary" loading={busy} disabled={!ready || !count || !post} onClick={send}>Gửi bài này</Button>
							</div>
							{message && <Banner variant="default" role="status">{message}</Banner>}
						</div>
					</Collapsible.DefaultPanel>
				</Collapsible.Root>
			</LayerCard>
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
		<LayerCard className="nl-card nl-compose">
			<div className="nl-header nl-compose-header">
				<div>
					<Text variant="heading" as="h2">Soạn bản tin</Text>
					<Text variant="secondary" size="sm">Gửi tới {count} người đang nhận tin</Text>
				</div>
				<Badge variant="secondary">Gác nhỏ của Tùng.</Badge>
			</div>
			<Input
				className="nl-subject"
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
					<div className="nl-toolbar">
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
						<Button
							variant="secondary"
							disabled={uploading}
							onClick={() => picker.current?.click()}
							title="Chọn ảnh từ máy hoặc dán trực tiếp vào thư"
						>
							Chèn ảnh
						</Button>
						{commands.map(([label, type, run]) => (
							<Button
								key={type}
								variant={editor.isActive(type) ? "secondary" : "ghost"}
								disabled={uploading}
								aria-pressed={editor.isActive(type)}
								onClick={run}
							>
								{label}
							</Button>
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
				<div className="nl-footer">
					<Text variant={message ? "body" : "secondary"} size="sm" role="status">
					{message ||
						"Dán ảnh bằng ⌘V hoặc Ctrl+V. Ảnh được lưu vào thư viện EmDash."}
					</Text>
				{done ? (
						<LinkButton variant="primary" href={base + "compose"}>
						Soạn thư mới
						</LinkButton>
				) : preview ? (
					<>
							<Button
								variant="secondary"
							disabled={busy}
							onClick={() => {
								show("");
								report("");
								reset(crypto.randomUUID());
							}}
						>
							Sửa thành thư mới
							</Button>
							<Button
								variant="primary"
								loading={busy}
								disabled={!count || !ready}
							onClick={send}
						>
							{busy
								? "Đang gửi…"
								: message
									? "Thử lại người chưa nhận"
									: "Gửi bản tin"}
							</Button>
					</>
				) : (
						<Button
							variant="primary"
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
						</Button>
				)}
			</div>
		</LayerCard>
	);
}
export const pages = {
	"/subscribers": Page,
	"/compose": () => <Page compose />,
};
