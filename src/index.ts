import { getConfig, type Env } from "./config";
import { buildSrt, type WhisperSegment } from "./utils";

const INITIAL_PROMPT =
	"இப்போ video editing பண்ணணும்னா laptop வேணும் difficult software வேணும் " +
	"என்ற காலம் போயிருச்சி. ChatGPT மாதிரி A.I. tools-ஐ use பண்ணி complex work-ஐ " +
	"easy-ஆ finish பண்ணலாம். Machine learning models-க்கு training data-ஆ huge " +
	"datasets-ஐ feed பண்ணணும். Zero shot learning மூலமா new tasks-ஐ automate " +
	"பண்ண முடியும். Transformers architecture-ல attention mechanism-தான் main key. " +
	"Parallel-ல information processing பண்ணி faster-ஆ results generate பண்ணுது. " +
	"But ethical concerns-ஐ ignore பண்ண முடியாது. Artists-ஓட work-ஐ permission " +
	"இல்லாம training-க்காக use பண்றது wrong.";

interface GroqResponse {
	text?: string;
	segments?: Array<{
		start: number;
		end: number;
		text: string;
	}>;
	error?: { message: string };
}

function verifyAuth(authHeader: string | null, authToken: string): void {
	if (!authToken) return;
	if (!authHeader || !authHeader.startsWith("Bearer ")) {
		throw new AuthError("Invalid token", 401);
	}
	const token = authHeader.slice(7);
	if (token !== authToken) {
		throw new AuthError("Invalid token", 401);
	}
}

class AuthError extends Error {
	status: number;
	constructor(message: string, status: number) {
		super(message);
		this.status = status;
		this.name = "AuthError";
	}
}

class ConfigError extends Error {
	status: number;
	constructor(message: string, status: number) {
		super(message);
		this.status = status;
		this.name = "ConfigError";
	}
}

export default {
	async fetch(request: Request, env: Env): Promise<Response> {
		const url = new URL(request.url);
		const config = getConfig(env);

		try {
			if (url.pathname === "/health" && request.method === "GET") {
				return Response.json({ status: "ok" });
			}

			if (url.pathname === "/transcribe" && request.method === "POST") {
				const authHeader = request.headers.get("Authorization");
				verifyAuth(authHeader, config.authToken);

				if (!config.groqApiKey) {
					return Response.json(
						{ error: "GROQ_API_KEY not configured" },
						{ status: 500 },
					);
				}

				const formData = await request.formData();
				const fileEntry = formData.get("file");

				if (!fileEntry || typeof fileEntry === "string") {
					return Response.json(
						{ error: "No audio file provided" },
						{ status: 400 },
					);
				}

				const file = fileEntry as Blob;
				const whisperForm = new FormData();
				whisperForm.append("file", file, "audio.wav");
				whisperForm.append("model", config.whisperModel);
				whisperForm.append("response_format", "verbose_json");
				whisperForm.append("temperature", String(config.temperature));
				whisperForm.append("prompt", INITIAL_PROMPT);

				const groqRes = await fetch(
					"https://api.groq.com/openai/v1/audio/transcriptions",
					{
						method: "POST",
						headers: {
							Authorization: `Bearer ${config.groqApiKey}`,
						},
						body: whisperForm,
					},
				);

				if (!groqRes.ok) {
					const errorBody = await groqRes.text();
					return Response.json(
						{ error: `Groq API error: ${groqRes.status} - ${errorBody}` },
						{ status: groqRes.status },
					);
				}

				const data = (await groqRes.json()) as GroqResponse;

				if (!data.segments) {
					return Response.json(
						{ error: "No segments in response" },
						{ status: 500 },
					);
				}

				const segments: WhisperSegment[] = data.segments.map(
					(seg: { start: number; end: number; text: string }) => ({
						start: seg.start,
						end: seg.end,
						text: seg.text,
					}),
				);

				const srt = buildSrt(segments, config.maxDuration, config.maxChars);
				return Response.json({ srt });
			}

			return Response.json({ error: "Not Found" }, { status: 404 });
		} catch (err) {
			if (err instanceof AuthError) {
				return Response.json({ error: err.message }, { status: err.status });
			}
			if (err instanceof ConfigError) {
				return Response.json({ error: err.message }, { status: err.status });
			}
			console.error("Unhandled error:", err);
			return Response.json({ error: "Internal Server Error" }, { status: 500 });
		}
	},
};
