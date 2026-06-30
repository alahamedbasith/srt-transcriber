export interface Env {
	GROQ_API_KEY: string;
	AUTH_TOKEN: string;
	WHISPER_MODEL: string;
	TEMPERATURE: string;
	MAX_DURATION: string;
	MAX_CHARS: string;
}

export function getConfig(env: Env) {
	return {
		groqApiKey: env.GROQ_API_KEY ?? "",
		authToken: env.AUTH_TOKEN ?? "",
		whisperModel: env.WHISPER_MODEL || "whisper-large-v3",
		temperature: parseFloat(env.TEMPERATURE || "0"),
		maxDuration: parseFloat(env.MAX_DURATION || "4"),
		maxChars: parseInt(env.MAX_CHARS || "70", 10),
	};
}
