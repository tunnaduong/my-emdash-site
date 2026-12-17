import { tagsFor, type Article } from "./article";
import { illustrate, type Theme } from "./scenes";

export const SIZE = 2048;
const X = 160,
	W = SIZE - 2 * X,
	TOP = 678,
	H = 972;
const ink = "#14171a",
	gray = "#5d6368";
const mono = 'ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace';

function sans() {
	return (
		getComputedStyle(document.documentElement).getPropertyValue("--font-emdash").trim() ||
		"system-ui"
	);
}

export async function prepareFonts() {
	const sample = "Gác nhỏ của Tùng. Được viết bằng tiếng Việt";
	await Promise.all(
		[400, 600, 700].map((weight) => document.fonts.load(`${weight} 48px ${sans()}`, sample)),
	);
}

type Context = CanvasRenderingContext2D;

function shorten(ctx: Context, text: string, width: number) {
	if (ctx.measureText(text).width <= width) return text;
	const chars = Array.from(text);
	let left = 0,
		right = chars.length;
	while (left < right) {
		const middle = Math.ceil((left + right) / 2);
		if (ctx.measureText(chars.slice(0, middle).join("") + "…").width <= width) left = middle;
		else right = middle - 1;
	}
	return chars.slice(0, left).join("").trimEnd() + "…";
}

function wrap(ctx: Context, text: string, limit: number) {
	const lines: string[] = [];
	let line = "";
	for (const word of text.normalize().trim().split(/\s+/)) {
		const candidate = line ? line + " " + word : word;
		if (ctx.measureText(candidate).width <= W) {
			line = candidate;
			continue;
		}
		if (line) lines.push(line);
		line = word;
		if (lines.length === limit || ctx.measureText(word).width > W) {
			if (lines.length < limit) lines.push(word);
			lines[lines.length - 1] = shorten(ctx, lines.at(-1)! + "…", W);
			return { lines, clipped: true };
		}
	}
	if (line) lines.push(line);
	return { lines, clipped: false };
}

function textBlock(ctx: Context, text: string, title: boolean) {
	const font = sans();
	for (let size = title ? 86 : 32; size >= (title ? 52 : 26); size -= 2) {
		ctx.font = `${title ? 600 : 400} ${size}px ${font}`;
		ctx.letterSpacing = title ? "-2px" : "0px";
		const single = title && size > 76;
		const block = wrap(ctx, text, title ? (single ? 1 : size > 60 ? 2 : 3) : 2);
		if (block.clipped && size > (title ? 52 : 26)) continue;

		ctx.fillStyle = title ? ink : gray;
		const gap = Math.round(size * (title ? 1.2 : 1.42));
		const baseline = title ? (block.lines.length === 1 ? 433 : 460) : 574;
		const start = title ? baseline - gap * (block.lines.length - 1) : baseline;
		block.lines.forEach((line, i) => ctx.fillText(line, X, start + i * gap));
		return block.clipped;
	}
}

function footer(ctx: Context, article: Article) {
	ctx.fillStyle = "#d6d8da";
	ctx.fillRect(X, 1765, W, 2);
	ctx.fillStyle = ink;
	ctx.font = "36px " + mono;
	const domain = new URL(article.url).hostname;
	ctx.fillText(domain, X, 1868);
	const tags = tagsFor(article.tags);
	const room = W - ctx.measureText(domain).width - 70;
	let right = X + W;
	ctx.font = "32px " + mono;
	const available = room - 70 * tags.length;
	const required = tags.reduce((sum, tag) => sum + ctx.measureText("#" + tag).width, 0);
	for (const tag of tags.reverse()) {
		const label =
			required <= available ? "#" + tag : shorten(ctx, "#" + tag, available / tags.length);
		const width = Math.ceil(ctx.measureText(label).width + 50);
		ctx.fillStyle = "#f4f5f6";
		ctx.fillRect(right - width, 1821, width, 68);
		ctx.fillStyle = ink;
		ctx.fillText(label, right - width + 25, 1867);
		right -= width + 19;
	}
}

export function renderCard(
	canvas: HTMLCanvasElement,
	article: Article,
	logo: HTMLImageElement,
	picture: Theme | HTMLImageElement,
) {
	const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
	ctx.save();
	ctx.fillStyle = "#fff";
	ctx.fillRect(0, 0, SIZE, SIZE);
	const scale = Math.min(240 / logo.naturalWidth, 80 / logo.naturalHeight);
	const width = Math.round(logo.naturalWidth * scale);
	const height = Math.round(logo.naturalHeight * scale);
	ctx.imageSmoothingQuality = "high";
	ctx.drawImage(logo, X, 192 - height / 2, width, height);
	ctx.fillStyle = ink;
	ctx.font = "700 48px " + sans();
	ctx.letterSpacing = "-1px";
	ctx.fillText(shorten(ctx, article.brand, W - width - 300), X + width + 26, 209);
	ctx.fillStyle = gray;
	ctx.letterSpacing = "2px";
	ctx.textAlign = "right";
	ctx.font = "34px " + mono;
	ctx.fillText("BÀI VIẾT", X + W, 204);
	ctx.textAlign = "left";
	const shortTitle = textBlock(ctx, article.title, true);
	const shortExcerpt = textBlock(ctx, article.excerpt, false);

	ctx.save();
	ctx.translate(X, TOP);
	ctx.beginPath();
	ctx.rect(0, 0, W, H);
	ctx.clip();
	if (typeof picture === "string") {
		illustrate(ctx, picture, article);
	} else {
		const scale = Math.max(W / picture.naturalWidth, H / picture.naturalHeight);
		const w = picture.naturalWidth * scale,
			h = picture.naturalHeight * scale;
		ctx.imageSmoothingQuality = "high";
		ctx.drawImage(picture, (W - w) / 2, (H - h) / 2, w, h);
	}
	ctx.restore();
	ctx.strokeStyle = "#c9cccf";
	ctx.lineWidth = 1.5;
	ctx.strokeRect(X, TOP, W, H);
	footer(ctx, article);
	ctx.restore();
	return shortTitle || shortExcerpt;
}
