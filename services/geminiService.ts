import { GoogleGenAI } from "@google/genai";

if (!process.env.API_KEY) {
    throw new Error("API_KEY environment variable is not set.");
}

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const PROMPT = (startTimeSeconds: number) => `
You are an expert audio transcription service. Your task is to transcribe the provided audio chunk and identify distinct speakers.
Follow these instructions precisely:
1.  Transcribe the spoken content accurately.
2.  Identify each speaker and label them generically as "Speaker A", "Speaker B", and so on. Be consistent with speaker labels across the entire transcript if possible.
3.  Format each line of the transcript as follows: [HH:MM:SS] Speaker X: Text
4.  The timestamp [HH:MM:SS] must be calculated relative to the start of the entire audio file, NOT the start of this chunk. The provided start time of this chunk is ${startTimeSeconds} seconds. You must add the time within the chunk to this offset.
5.  Do not include any other text, preamble, or explanation in your response. Only provide the formatted transcript.

Example output:
[00:15:32] Speaker A: Hello, can you hear me?
[00:15:35] Speaker B: Yes, loud and clear.
`;

const MAX_RETRIES = 5;
const INITIAL_DELAY_MS = 2000;

export const transcribeAudio = async (audioBase64: string, startTime: number): Promise<string> => {
  let retries = 0;
  let delay = INITIAL_DELAY_MS;

  while (retries < MAX_RETRIES) {
    try {
      const response = await ai.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: {
              parts: [
                  { text: PROMPT(startTime) },
                  {
                      inlineData: {
                          mimeType: 'audio/wav',
                          data: audioBase64,
                      },
                  },
              ],
          },
      });
      return response.text || ''; // Success
    } catch (error) {
      const errorMessage = (error instanceof Error ? error.message : String(error)).toLowerCase();
      const isRateLimitError = errorMessage.includes('429') || errorMessage.includes('resource_exhausted');

      if (isRateLimitError && retries < MAX_RETRIES - 1) {
        retries++;
        console.warn(`Rate limit hit. Retrying in ${delay / 1000}s... (Attempt ${retries}/${MAX_RETRIES - 1})`);
        await new Promise(resolve => setTimeout(resolve, delay));
        delay *= 2; // Double the delay for the next retry
      } else {
        // Not a rate-limit error or max retries reached, rethrow the error.
        console.error("Error calling Gemini API:", error);
        throw new Error("Failed to get a response from the AI model.");
      }
    }
  }
  
  // This should not be reached, but is a fallback.
  throw new Error("Failed to get a response from the AI model after exhausting all retries.");
};