// EmDash 1.8 stores the invite before calling email.send. On delivery failure,
// return its built-in manual sharing response to the same authenticated admin.
// Keep authorization, token creation and validation entirely inside EmDash.
export default function inviteFallback() {
	return {
		name: "emdash-invite-fallback",
		enforce: "pre",
		transform(source, id) {
			if (/\/@emdash-cms\/admin\/dist\/App-[^/]+\.js$/.test(id)) {
				return source.replace('id: "SzC0Gv"', 'id: "blog.manualInvite"').replace(
					"No email provider configured. Share this link manually.",
					"Không gửi được email tự động. Hãy sao chép liên kết và gửi riêng cho người được mời.",
				);
			}
			if (!id.endsWith("/emdash/dist/astro/routes/api/auth/invite/index.mjs")) return;

			const send = '(message) => emdash.email.send(message, "system")';
			const success = "if (emailSend) return apiSuccess(";
			if (!source.includes(send) || !source.includes(success)) {
				throw new Error("Review invite fallback after updating EmDash.");
			}
			return source
				.replace("const emailSend =", "let deliveryFailed = false; const emailSend =")
				.replace(send, `async (message) => {
					try {
						await emdash.email.send(message, "system");
					} catch {
						deliveryFailed = true;
						console.warn("[invite] Email delivery failed. Manual sharing requested.");
					}
				}`)
				.replace(success, "if (emailSend && !deliveryFailed) return apiSuccess(")
				.replace("No email provider configured — share the link manually.", "Share the link manually.");
		},
	};
}
