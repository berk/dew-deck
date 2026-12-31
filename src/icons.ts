/** Line icons on a 24 × 24 grid, drawn with strokes. */
export const ICONS = {
	command: "M9 6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3z",
	openIn: "M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5",
	page: "M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6",
	globe: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M3 12h18M12 3c-5 5-5 13 0 18M12 3c5 5 5 13 0 18",
	volume: "M4 9h4l5-4v14l-5-4H4zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12",
	mute: "M4 9h4l5-4v14l-5-4H4zM17 9.5l5 5M22 9.5l-5 5",
	pin: "M9 3h6l-1 6 4 4v2H6v-2l4-4zM12 15v6",
	grid: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
	layers: "M12 3l9 5-9 5-9-5zM3 12.5l9 5 9-5M3 17l9 5 9-5",
	next: "M5 12h14M13 6l6 6-6 6",
	previous: "M19 12H5M11 6l-6 6 6 6",
	down: "M12 5v14M6 13l6 6 6-6",
	up: "M12 19V5M6 11l6-6 6 6",
	incognito: "M3 11h18M6 11l2-7h8l2 7M7 14a3 3 0 1 0 0 6a3 3 0 1 0 0-6M17 14a3 3 0 1 0 0 6a3 3 0 1 0 0-6M10 17h4",
	tidy: "M4 6h16M4 12h10M4 18h6M17 13l1.2 2.8L21 17l-2.8 1.2L17 21l-1.2-2.8L13 17l2.8-1.2z",
	compass: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M15.5 8.5l-2 5-5 2 2-5z",
	reload: "M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5",
	history: "M4 12a8 8 0 1 0 2.3-5.7M4 4v5h5M12 8v4l3 2",
	undo: "M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3",
	check: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M8 12l3 3 5-6",
	link: "M10 14a4 4 0 0 0 6 0l3-3a4.2 4.2 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4.2 4.2 0 0 0 6 6l1-1",
	copy: "M9 9h11v11H9zM5 15H4V4h11v1",
	move: "M3 6h6l2 2h10v11H3zM9 13.5h7M13 10.5l3 3-3 3",
	home: "M4 11l8-7 8 7M6 10v10h12V10M10 20v-6h4v6",
	layout: "M3 4h18v16H3zM9 4v16",
	focus: "M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5M12 10a2 2 0 1 0 0 4a2 2 0 1 0 0-4",
	split: "M3 4h18v16H3zM12 4v16M15 12h3M16.5 10l1.5 2-1.5 2",
	swap: "M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4",
	popout: "M11 5H4v15h15v-7M14 3h7v7h-7zM14 10l-6 6",
	search: "M11 4a7 7 0 1 0 0 14a7 7 0 1 0 0-14M16 16l5 5",
	sparkle: "M11 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM19 16v5M16.5 18.5h5",
	summary: "M5 5h14M5 10h14M5 15h9M5 20h6",
	translate: "M3 6h10M8 4v2M11 6c-1 5-4 8-7 9M6 9c1 3 3 5 6 6M12 21l4.5-11L21 21M13.5 17.5h6",
	send: "M21 3L10 14M21 3l-7 18-4-7-7-4z",
	pip: "M21 10V5H3v14h6M13 13h8v6h-8z",
	play: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M10 8.5l5.5 3.5-5.5 3.5z",
	plus: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 8v8M8 12h8",
	video: "M3 7h12v10H3zM15 10.5l6-3.5v10l-6-3.5",
	calendar: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M12 13v4M10 15h4",
	code: "M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16",
	terminal: "M3 4h18v16H3zM7 9l3 3-3 3M13 15h4",
	activity: "M3 12h4l3-8 4 16 3-8h4",
	bookmark: "M6 3h12v18l-6-4-6 4z",
	drop: "M12 3s-7 8-7 12a7 7 0 0 0 14 0c0-4-7-12-7-12z",
} as const;

export type IconName = keyof typeof ICONS;

export type Tone = "default" | "active" | "alert" | "idle";

const TONES: Record<Tone, [string, string, string]> = {
	default: ["#1f6f8b", "#0d2b45", "#bff3ff"],
	active: ["#2aa7c9", "#14607f", "#ffffff"],
	alert: ["#b4483f", "#5c1d22", "#ffe1dc"],
	idle: ["#3a4650", "#1c2228", "#8d9aa5"],
};

export function svgUrl(svg: string): string {
	return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/** A key background with an icon above the title. */
export function keySvg(icon: IconName, { tone = "default", lines = 1 }: { tone?: Tone; lines?: number } = {}): string {
	const [top, bottom, color] = TONES[tone];
	const centerY = lines === 0 ? 72 : lines > 1 ? 48 : 56;
	return (
		`<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144">` +
		`<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient></defs>` +
		`<rect width="144" height="144" fill="url(#g)"/>` +
		`<g transform="translate(42 ${centerY - 30}) scale(2.5)" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${ICONS[icon]}"/></g></svg>`
	);
}
