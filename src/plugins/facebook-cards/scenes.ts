import { normalize, type Article } from "./article";

export const themes = {
	code: "Lập trình",
	phone: "Điện thoại",
	travel: "Chuyến đi",
	meal: "Bữa cơm",
	coffee: "Cà phê",
	letter: "Lá thư",
	plan: "Dự định",
	home: "Gia đình",
	books: "Sách và nhật ký",
};
export type Theme = keyof typeof themes;

const topics: [Theme, RegExp][] = [
	["phone", /dien thoai|smartphone|iphone|android/],
	["travel", /ha noi|chu du|du lich|di bui|dap xe|chuyen di|hanh trinh di/],
	["meal", /bua |com |nau |am thuc|mon an|vao bep/],
	["code", /lap trinh|cong nghe|phan mem|chatgpt|\b(ai tao sinh|code|blog|web|dev|may tinh)\b/],
	["coffee", /ca phe|coffee|cafe|tach tra/],
	["letter", /di chuc|\bthu gui|gui |loi nhan|tam thu|la thu|ky uc|qua khu|truoc day/],
	["plan", /cuoi nam|dau nam|du dinh|ke hoach|muc tieu|nam moi|tu lap|thoi gian/],
	["home", /\b(me|bo me|gia dinh|cha|mai am|nha)\b/],
	["books", /sach|viet|nhat ky|hoc|sinh vien|bach khoa|truong/],
];

export function suggestTheme(article: Article): Theme {
	for (const field of [article.title, article.tags, article.excerpt]) {
		const text = normalize(field);
		const match = topics.find(([, pattern]) => pattern.test(text));
		if (match) return match[0];
	}
	return "books";
}

// The three objects share a ground plane. Draw at full export resolution so
// the thin pen strokes stay crisp even when the editor preview is small.
export function illustrate(ctx: CanvasRenderingContext2D, theme: Theme, article: Article) {
	const ink = "#191d21",
		paper = "#fcfcfc",
		pale = "#edf0f2",
		shade = "#d9dfe3";
	const stroke = (shape: Path2D, fill?: string, weight = 2.6) => {
		if (fill) {
			ctx.fillStyle = fill;
			ctx.fill(shape);
		}
		ctx.lineWidth = weight / Math.min(1, Math.abs(ctx.getTransform().d));
		ctx.strokeStyle = ink;
		ctx.stroke(shape);
	};
	function path(d: string, fill?: string, weight?: number) {
		stroke(new Path2D(d), fill, weight);
	}
	function oval(x: number, y: number, rx: number, ry: number, fill?: string, weight?: number) {
		const shape = new Path2D();
		shape.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
		stroke(shape, fill, weight);
	}
	function box(
		x: number,
		y: number,
		w: number,
		h: number,
		r: number,
		fill = paper,
		weight?: number,
	) {
		const shape = new Path2D();
		shape.roundRect(x, y, w, h, r);
		stroke(shape, fill, weight);
	}
	function steam(x: number, y: number) {
		for (let i = -1; i <= 1; i++) {
			path(`M${x + 64 * i} ${y} c66 -67 -63 -89 5 ${i ? -150 : -196}`, undefined, 3);
		}
	}

	function laptop() {
		// Lid, keyboard deck, and screen use separate oblique projections.
		path("M-330 -469 l17 -8 74 300 -18 7Z", shade);
		path(
			"M-256 -171 L-327 -459 Q-332 -479 -313 -482 L136 -563 Q157 -567 161 -547 L231 -254Z",
			pale,
		);
		path("M-236 -196 L-300 -458 138 -537 202 -272Z", paper);
		ctx.save();
		ctx.transform(1, -0.18, 0.244, 1, -300, -458);
		path("M0 39H438 M84 39V261 M271 39V261", undefined, 2);
		for (let i = 0; i < 3; i++) oval(21 + 19 * i, 19, 4.8, 4.8, i ? paper : ink, 2);
		for (let row = 0; row < 5; row++) {
			box(16, 62 + 34 * row, 47 - 4 * (row % 3), 7, 2, shade, 1.4);
		}
		for (let i = 0; i < 9; i++) {
			const indent = [0, 1, 1, 2, 2, 1, 0, 0, 1][i];
			const start = 105 + indent * 19;
			const end = [189, 209, 223, 246, 207, 177, 150, 231, 202][i];
			path(`M${start} ${66 + i * 21} H${end}`, undefined, 3.5);
		}
		path("M326 119l-28 23 28 23 M386 119l28 23 -28 23 M368 99l-27 86", undefined, 6);
		ctx.restore();
		path("M-256 -171V-154L-86 -21Q-77 -14 -53 -18L375 -99Q392 -102 392 -121V-134Z", shade);
		path("M-256 -171 L230 -257 387 -145 Q401 -134 380 -129 L-63 -44 Q-80 -41 -91 -49Z", pale);
		path("M-76 -44V-16 M116 -80l10 5 83 -16 5 -7 M-228 -138l34 27 M-181 -101l12 9");
		ctx.save();
		ctx.transform(1, -0.181, 1.3, 1, -211, -165);
		for (let row = 0; row < 5; row++) {
			for (let col = 0; col < 13; col++) {
				if (row === 4 && col > 3 && col < 9) continue;
				box(33 * col, row * 14, row === 4 && col === 3 ? 193 : 27, 10, 1.5, paper, 1.7);
			}
		}
		box(151, 78, 135, 34, 3, pale, 1.8);
		ctx.restore();
	}

	function calendar() {
		path("M254 -553L342 -161 167 -92Z", shade);
		path("M254 -553L342 -161 329 -156 249 -526Z", pale);
		path("M169 -95L293 -142 234 -133Z", pale);
		ctx.save();
		ctx.transform(1, -0.16, -0.188, 1, -196, -481);
		box(0, 0, 450, 461, 6, shade);
		box(0, 0, 450, 434, 5, pale);
		box(0, 0, 450, 421, 5, paper);
		path("M0 92H450 M33 58H144 M380 58H418");
		for (let i = 0; i < 7; i++) {
			const x = 48 + 59 * i;
			oval(x, 22, 7, 7, shade);
			path(`M${x} 22 c-15 -49 14 -75 26 -23`, undefined, 5);
			for (let row = 0; row < 5; row++) {
				const slot = row * 7 + i;
				if (slot < 2 || slot > 32) continue;
				box(x - 19, 123 + row * 56, 39, 36, 2, i === 6 ? shade : pale, 1.8);
			}
		}
		oval(284, 309, 37, 35, paper, 4);
		path("M266 305l16 17 34 -43", undefined, 5);
		ctx.restore();
	}

	function letter() {
		ctx.save();
		ctx.transform(1, -0.16, 0, 1, -280, -28);
		path("M0 -305L269 -537 Q280 -546 291 -537L560 -305V0H0Z", shade);
		path("M54 -133V-510H442L506 -446V-103Z", paper);
		path("M442 -510V-446H506Z", pale);
		path("M106 -427H244 M106 -372H451 M106 -337H451 M106 -302H387 M106 -267H423 M106 -232H302");
		path("M0 -305L268 -123Q280 -114 292 -123L560 -305V0H0Z", pale);
		path("M0 0L228 -149 M560 0L332 -149");
		oval(280, -131, 34, 35, paper);
		oval(280, -131, 23, 24, pale, 1.6);
		ctx.restore();
	}

	function books() {
		for (let i = 0; i < 4; i++) {
			ctx.save();
			ctx.translate(i % 2 ? -13 : 12, -i * 84);
			ctx.transform(i % 2 ? 1 : -1, 0, 0, 1, 0, 0);
			path("M-280 -103L-268 -190 272 -173 278 -92 52 -16Z", pale);
			path("M-274 -108L52 -32 52 -88 -274 -166Z", shade);
			path("M-268 -114L52 -39 266 -112V-171L52 -98 -268 -173Z", paper);
			path("M52 -98V-39 M-226 -147L51 -81 208 -133 M-132 -104L52 -60 235 -123", undefined, 1.6);
			path("M-281 -179L-61 -256 278 -179 52 -101Z", i % 2 ? paper : pale);
			path("M-281 -179L52 -101V-17L-281 -96 Q-303 -136 -281 -179Z", i % 2 ? pale : shade);
			path(
				"M-246 -170Q-269 -135 -246 -88 M-220 -165Q-242 -127 -220 -82 M15 -110Q-5 -62 15 -26 M-161 -110L-40 -81",
			);
			if (i === 3) {
				path("M-140 -185L-30 -221 137 -183 30 -146Z", paper);
				path("M-65 -185L66 -156 M-30 -197L44 -180");
			}
			ctx.restore();
		}
	}

	function coffee() {
		oval(-24, -107, 249, 94, shade);
		oval(-24, -121, 249, 94, paper);
		oval(-24, -121, 195, 68, pale);
		path("M118 -323C331 -419 307 -158 110 -144L115 -184C257 -208 269 -348 115 -280Z", pale);
		path("M-190 -326 Q-177 -125 -127 -109 Q-20 -70 82 -109 Q131 -126 146 -326Z", paper);
		path("M-172 -264Q-134 -96 -53 -101Q-120 -96 -138 -123Q-155 -149 -172 -264", pale, 1.3);
		oval(-22, -326, 168, 58, paper);
		oval(-22, -326, 151, 45, shade);
		path("M-164 -311C-96 -353 74 -346 120 -311C83 -270 -114 -272 -164 -311Z", "#a4abb0", 1.4);
		steam(-18, -393);
	}

	function meal() {
		oval(0, -70, 114, 38, shade);
		path("M-113 -95V-68Q0 -18 113 -68V-95", pale);
		path("M-266 -318Q-248 -60 0 -62Q248 -60 266 -318Z", paper);
		path("M-260 -276 C-160 -169 160 -169 260 -276 M-252 -252C-138 -154 138 -154 252 -252");
		oval(0, -318, 266, 81, pale);
		path(
			"M-244 -316Q-241 -371 -179 -381Q-143 -432 -72 -412Q-8 -463 63 -419Q142 -431 177 -386Q252 -371 244 -316C199 -240 -199 -240 -244 -316Z",
			paper,
		);
		path(
			"M-163 -354l17 -7 M-137 -311l19 6 M-62 -374l12 7 M-13 -337l-17 5 M39 -306l11 -7 M117 -351l12 4 M157 -320l19 8",
		);
		path("M43 -368L287 -617 302 -601 53 -359Z M72 -349L338 -558 350 -540 81 -338Z", shade);
		steam(-76, -451);
	}

	function phone() {
		ctx.save();
		ctx.transform(1, -0.2, 0, 1, -160, -32);
		box(-20, -534, 316, 536, 38, shade);
		box(0, -528, 316, 536, 38, paper);
		box(15, -513, 286, 507, 27, pale);
		box(109, -494, 98, 21, 12, ink);
		path("M-20 -412l10 3v58l-10 -3 M-20 -328l10 3v58l-10 -3 M123 -28H193", undefined, 4);
		for (let i = 0; i < 6; i++) {
			box(43 + (i % 3) * 84, -212 + Math.floor(i / 3) * 74, 56, 54, 12, i % 2 ? paper : shade);
		}
		box(43, -421, 224, 151, 13, paper);
		oval(209, -377, 21, 21, pale);
		path("M54 -290l64 -87 51 65 31 -31 53 53Z", shade);
		ctx.restore();
	}

	function map() {
		path("M-309 -306L-100 -249 98 -312 309 -251V-22L98 -83 -100 -20 -309 -77Z", paper);
		path("M-100 -249L98 -312V-83L-100 -20Z", shade);
		path(
			"M-270 -294L-270 -195 -100 -148 98 -211 309 -150 M-309 -157L-100 -100 98 -163 309 -102 M-184 -272V-46M-20 -162V-45 M157 -295V-191 M249 -119V-40",
			undefined,
			1.6,
		);
		ctx.setLineDash([10, 10]);
		path("M-235 -134 Q-134 -56 -50 -131 T76 -196 Q174 -149 235 -196", undefined, 4);
		ctx.setLineDash([]);
		oval(-235, -134, 13, 9, ink);
		oval(235, -196, 13, 9, ink);
		oval(-2, -181, 62, 16, pale);
		path("M-2 -181Q-159 -354 -159 -433 A157 157 0 0 1 155 -433Q155 -354 -2 -181Z", pale);
		path("M-2 -181Q-132 -353 -132 -434Q-132 -566 -4 -590", undefined, 2);
		oval(6, -437, 75, 78, paper);
		oval(11, -437, 67, 77, paper, 1.6);
	}

	function house() {
		path("M-263 -306L-98 -478 104 -312V-17L-263 -106Z", paper);
		path("M104 -312L278 -394V-99L104 -17Z", shade);
		path("M-301 -310L-101 -535 123 -339V-304L-101 -495 -301 -278Z", pale);
		path("M-101 -535L82 -598 306 -416 123 -339Z", pale);
		path("M123 -339L306 -416V-385L123 -304Z", shade);
		for (let i = 1; i <= 6; i++)
			path(`M${-101 + 26 * i} ${-535 - i * 9} l224 ${196 - i * 2}`, undefined, 1.6);
		path("M-80 -62V-270L34 -242V-34Z", shade);
		oval(11, -138, 6, 6, ink);
		path("M-228 -302L-134 -279V-169L-228 -192Z M150 -271L235 -312V-200L150 -159Z", pale);
		path("M-181 -290V-181 M-228 -247L-134 -224 M193 -291V-179 M150 -215L235 -256");
		oval(-88, -365, 41, 40, pale);
		path("M-129 -365H-47M-88 -405V-325");
	}

	const scenes = {
		code: [books, laptop, coffee],
		letter: [coffee, letter, calendar],
		plan: [books, calendar, coffee],
		coffee: [letter, coffee, books],
		books: [calendar, books, letter],
		travel: [phone, map, coffee],
		home: [books, house, letter],
		meal: [house, meal, books],
		phone: [laptop, phone, letter],
	};

	ctx.save();
	ctx.lineJoin = "round";
	ctx.lineCap = "round";
	const sky = ctx.createLinearGradient(0, 0, 0, 972);
	sky.addColorStop(0, "#f6f7f8");
	sky.addColorStop(1, "#eef0f2");
	ctx.fillStyle = sky;
	ctx.fillRect(0, 0, 1728, 972);
	ctx.strokeStyle = "#d6dadd";
	ctx.lineWidth = 1.2;
	ctx.beginPath();
	for (let i = -6; i <= 14; i++) {
		const x = 864 + i * 144;
		ctx.moveTo(x, 428);
		ctx.lineTo(x - 1088, 972);
		ctx.moveTo(1728 - x, 428);
		ctx.lineTo(2816 - x, 972);
	}
	ctx.stroke();
	ctx.setLineDash([13, 13]);
	path("M256 679 C256 858 793 897 864 784 C942 911 1468 842 1468 679", undefined, 3);
	ctx.setLineDash([]);
	path("M548 843l-31 -15 6 12 -9 10Z M1210 838l-32 -7 9 11 -6 12Z", ink, 1.4);
	const positions = [
		[256, 650, 0.61],
		[864, 756, 1],
		[1468, 650, 0.61],
	];
	// A second subject in the headline can replace a default side object.
	const objects = [...scenes[theme]];
	const headline = normalize(article.title);
	const related = topics.find(
		([key, pattern]) => pattern.test(headline) && !objects.includes(scenes[key][1]),
	);
	if (related) objects[0] = scenes[related[0]][1];
	objects.forEach((draw, i) => {
		const [x, y, scale] = positions[i];
		ctx.save();
		ctx.translate(x, y);
		ctx.scale(scale, scale);
		ctx.fillStyle = "rgba(40,55,65,0.074)";
		ctx.fill(new Path2D("M-319 -95L25 -167 340 -74 30 6Z"));
		draw();
		ctx.restore();
	});
	ctx.restore();
}
