
export interface TranscriptSegment {
  timestamp: string;
  speaker: string;
  text: string;
}

export type AppStatus = 'idle' | 'ready' | 'processing' | 'complete' | 'error';
