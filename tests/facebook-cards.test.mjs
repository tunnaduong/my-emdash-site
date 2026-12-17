import assert from "node:assert/strict";
import test from "node:test";
import { caption, coverUrl, summary, tagsFor } from "../src/plugins/facebook-cards/article.ts";

test("Vietnamese tags are normalized and deduplicated before the four-tag limit", () => {
	assert.deepEqual(tagsFor("Đời thường, #đời-thường, Hà Nội, Cà phê, Thư, Tùng"), [
		"doi-thuong",
		"ha-noi",
		"ca-phe",
		"thu",
	]);
	assert.deepEqual(tagsFor(" # , "), []);
});

test("caption keeps the article link and uses underscores for multiword hashtags", () => {
	const url = "https://9h30-zzz.blog/posts/thu";
	assert.equal(
		caption({ title: "Thư", excerpt: "", url, tags: "Chuyện đời, Thư" }),
		"Thư\n\n" + url + "\n\n#chuyen_doi #thu",
	);
});

test("a missing excerpt falls back to the first paragraph in Portable Text", () => {
	const content = [
		{ _type: "image" },
		{ _type: "block", style: "h2", children: [{ text: "Tiêu đề" }] },
		{ _type: "block", style: "normal", children: [{ text: "Chào " }, { text: "Tùng." }] },
	];
	assert.equal(summary({ excerpt: " Mở bài. ", content }), "Mở bài.");
	assert.equal(summary({ content }), "Chào Tùng.");
	assert.equal(summary({ content: JSON.stringify(content) }), "Chào Tùng.");
	assert.equal(summary({ content: "invalid" }), "");
});

test("cover paths handle migrated images and EmDash uploads", () => {
	assert.equal(coverUrl({ src: "/images/cover.webp", id: "" }), "/images/cover.webp");
	assert.equal(
		coverUrl({ id: "abc", meta: { storageKey: "key.png" } }),
		"/_emdash/api/media/file/key.png",
	);
	assert.equal(coverUrl(undefined), undefined);
});
