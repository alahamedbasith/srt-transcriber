export function toSrtTime(secs: number): string {
	const h = Math.floor(secs / 3600);
	const m = Math.floor((secs % 3600) / 60);
	const s = Math.floor(secs % 60);
	const ms = Math.round((secs - Math.floor(secs)) * 1000);
	return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")},${ms.toString().padStart(3, "0")}`;
}

export function splitText(text: string, maxChars: number = 70): string[] {
	let parts = text.split(/(?<=[.?!])\s+/);
	if (parts.length <= 1) {
		parts = text.split(/\s*(?:,|\s*(?:மற்றும்|அப்புறம்|மேலும்|அதனால்|ஆக)\s*)/);
	}
	if (parts.length <= 1) {
		const words = text.split(/\s+/);
		parts = [];
		for (const w of words) {
			if (parts.length > 0 && parts[parts.length - 1].length + w.length < maxChars) {
				parts[parts.length - 1] += " " + w;
			} else {
				parts.push(w);
			}
		}
	}
	return parts.map((p) => p.trim()).filter((p) => p.length > 0);
}

export interface WhisperSegment {
	start: number;
	end: number;
	text: string;
}

export function buildSrt(
	segments: WhisperSegment[],
	maxDuration: number,
	maxChars: number,
): string {
	const srtLines: string[] = [];
	let idx = 1;

	for (const seg of segments) {
		const text = seg.text.trim();
		if (!text) continue;

		const duration = seg.end - seg.start;

		if (duration > maxDuration || text.length > maxChars) {
			const chunks = splitText(text, maxChars);
			const totalChars = chunks.reduce((sum, c) => sum + c.length, 0);
			let cum = 0;

			for (const c of chunks) {
				const ratio = totalChars > 0 ? c.length / totalChars : 0.5;
				const s = seg.start + duration * cum;
				let e = Math.min(seg.start + duration * (cum + ratio), seg.end);
				if (e - s < 1.0) e = s + 1.0;

				srtLines.push(`${idx}\n${toSrtTime(s)} --> ${toSrtTime(e)}\n${c}`);
				idx++;
				cum += ratio;
			}
		} else {
			srtLines.push(
				`${idx}\n${toSrtTime(seg.start)} --> ${toSrtTime(seg.end)}\n${text}`,
			);
			idx++;
		}
	}

	return srtLines.join("\n\n");
}
