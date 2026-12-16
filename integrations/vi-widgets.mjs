// These built-in EmDash widgets expose no translation props. Limit replacements
// to the widget templates, keeping CMS content and the admin bundle untouched.
const translations = {
	"Search.astro": [
		['"Search..."', '"Tìm bài viết…"'],
		['aria-label="Search"', 'aria-label="Tìm kiếm"'],
		[">Search</button>", ">Tìm kiếm</button>"],
	],
	"Categories.astro": [["No categories yet", "Chưa có chuyên mục"]],
	"Tags.astro": [["No tags yet", "Chưa có thẻ"]],
	"RecentPosts.astro": [
		["Astro.currentLocale ?? getI18nConfig()?.defaultLocale", '"vi-VN"'],
		["settings?.timezone", 'settings?.timezone ?? "Asia/Ho_Chi_Minh"'],
	],
	"Archives.astro": [
		["{archive.label}", '{archive.url.replace(/^\\/archives\\/(\\d{4})\\/(\\d{2})$/, "Tháng $2 năm $1").replace("/archives/", "")}'],
	],
};

export default function vietnameseWidgets() {
	return {
		name: "vi-emdash-widgets",
		enforce: "pre",
		transform(source, id) {
			const file = id.split("/emdash/src/components/widgets/")[1];
			if (!translations[file]) return;
			for (const [original, translated] of translations[file]) {
				if (!source.includes(original)) this.warn(`Check translation in ${file}: ${original}`);
				source = source.replace(original, () => translated);
			}
			return { code: source, map: null };
		},
	};
}
